import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button, FileDrop, Modal, PostWriteMatchingNotice, PostWriteMatchingOptions, SourceList, StateBanner } from "./asset-ui";
import { candidateBatchFileErrors, candidateBatchFileLimit } from "./candidate-batch-import";
import { CandidateImportExampleLink } from "./CandidateImportExampleLink";
import { BatchMatchingSummary } from "./AutoMatching";
import { importedPeople } from "./auto-matching-demo";
import { abandonedBatchTask, advanceImportSample, createUploadedImportSample, importCounts } from "./import-task-details";
import { addImportTask, useImportTasks } from "./import-task-store";
import "./candidate-batch-import.css";
import { ResumeBatchWorkflow } from "./ResumeBatchWorkflow";
import { usePostWriteMatching } from "./usePostWriteMatching";
import { clearResumeBatch, createResumeBatch, readResumeBatch, resumeBatchExamples, saveResumeBatch } from "./resume-batch-demo";

export function CandidateBatchImport() {
  const navigate = useNavigate();
  const [files, setFiles] = useState([]);
  const [params] = useSearchParams();
  const matching = usePostWriteMatching("candidate", params);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [createdId, setCreatedId] = useState("");
  const [tasks, setTasks] = useImportTasks();
  const created = tasks.find(task => task.id === createdId) || null;
  const counts = created ? importCounts(created) : null;
  const updateCreated = change => setTasks(current => current.map(task => task.id === createdId ? change(task) : task));
  const [resumeBatch, setResumeBatch] = useState(readResumeBatch);
  const [showResumeIntake, setShowResumeIntake] = useState(false);
  const [interrupted, setInterrupted] = useState(false);
  const timer = useRef(null);
  const submitting = useRef(false);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  // 停在本页时模拟后台处理：写入后岗位匹配直接在这里更新。
  useEffect(() => {
    if (!counts?.active) return undefined;
    const processing = window.setTimeout(() => updateCreated(advanceImportSample), 2000);
    return () => window.clearTimeout(processing);
  }, [created]);
  const errors = files.length ? candidateBatchFileErrors(files) : [];
  const inspect = () => {
    if (!files.length || errors.length) return;
    if (matching.validate()) setConfirmOpen(true);
  };
  const finish = () => {
    if (submitting.current) return;
    if (files.every(file => /\.(pdf|docx)$/i.test(file.name))) {
      submitting.current = true;
      const added = createResumeBatch(files, interrupted);
      const next = resumeBatch ? { ...resumeBatch, items: [...resumeBatch.items, ...added.items] } : added;
      next.matching = matching.value;
      saveResumeBatch(next);
      setResumeBatch(next);
      setShowResumeIntake(false);
      setConfirmOpen(false);
      return;
    }
    submitting.current = true;
    setBusy(true);
    timer.current = window.setTimeout(() => {
      const task = {
        ...createUploadedImportSample("候选人", files),
        matching: matching.value,
      };
      addImportTask(task);
      setCreatedId(task.id);
      setConfirmOpen(false);
      setBusy(false);
      submitting.current = false;
    }, 450);
  };

  const chooseFiles = next => { setFiles(next); setInterrupted(false); };
  const chooseExamples = cut => { chooseFiles(resumeBatchExamples.map(name => new File(["fictional prototype fixture"], name, { type: name.endsWith(".pdf") ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }))); setInterrupted(cut); };
  const reselect = () => { setShowResumeIntake(true); setFiles([]); submitting.current = false; };
  const abandon = batch => { addImportTask(abandonedBatchTask(batch)); clearResumeBatch(); setResumeBatch(null); reselect(); };

  if (resumeBatch && !showResumeIntake) return <ResumeBatchWorkflow key={resumeBatch.id} initialBatch={resumeBatch} onBatchChange={setResumeBatch} onContinue={reselect} onAbandon={abandon} />;

  return <>
    <header><h2>批量导入候选人</h2><p>导入多份简历、简历压缩包或候选人表格，统一查看每一项的处理结果。</p></header>
    <p className="s4-import-prototype-note s4-candidate-batch-note">【原型说明，正式实现不展示】仅演示文件选择、确认和任务状态；不上传文件、不解析正文或写入真实候选人。</p>
    {created ? <div className="s4-import-step">
      <StateBanner tone="success" icon="check" title="导入任务已创建" description={`已接收 ${files.length} 份文件，候选人条目数量将在解析后确定。`} />
      <StateBanner title="可在数据导入中继续查看" description="处理中、成功、失败原因和待确认条目会在同一个任务中展示；关闭页面不会重复创建任务。" />
      {created.matching?.enabled ? <BatchMatchingSummary batchId={created.id} matching={created.matching} people={importedPeople(created)}
        writing={Boolean(counts.active)} pending={counts.pending} onChange={next => updateCreated(task => ({ ...task, matching: next }))} /> : null}
      <div className="s4-command-actions">
        <Button tone="primary" icon="task" onClick={() => navigate(`/data/imports?detail=${encodeURIComponent(created.id)}`)}>查看任务详情</Button>
        <Button icon="upload" onClick={() => { setCreatedId(""); setFiles([]); }}>继续导入</Button>
      </div>
    </div> : <>
      <div className="s4-import-step s4-candidate-batch-import">
        {resumeBatch ? <StateBanner title="已保留前面的导入结果" action={<Button icon="arrowLeft" onClick={() => setShowResumeIntake(false)}>返回导入结果</Button>} /> : null}
        <FileDrop files={files} onFiles={chooseFiles} accept="PDF、DOCX、ZIP、XLSX" maxFiles={candidateBatchFileLimit} sizeLabel="20 MB" error={errors.join("\n")} />
        <div className="s4-candidate-batch-example"><p className="s4-import-prototype-note">【原型说明，正式实现不展示】可使用四份虚构演示文件查看新增、疑似重复、不同人及单文件失败的完整流程。</p><Button icon="file" onClick={() => chooseExamples(false)}>使用演示文件</Button><Button icon="file" onClick={() => chooseExamples(true)}>演示上传中断</Button></div>
        <PostWriteMatchingOptions {...matching.optionProps} />
        <CandidateImportExampleLink />
      </div>
      <footer><Button tone="primary" disabled={!files.length || errors.length > 0} onClick={inspect}>校验并继续</Button></footer>
    </>}
    <Modal open={confirmOpen} close={() => setConfirmOpen(false)} closeDisabled={busy} size="xl" title="确认导入" description="是否导入以下文件？" footer={<>
      <Button disabled={busy} onClick={() => setConfirmOpen(false)}>返回</Button>
      <Button tone="primary" loading={busy} onClick={finish}>确认导入</Button>
    </>}>
      <div className="s4-import-summary s4-candidate-batch-import">
        {matching.enabled ? <PostWriteMatchingNotice entityType="candidate" matching={matching.value} /> : null}
        <SourceList items={files.map((file, index) => ({ id: String(index), icon: "file", title: file.name }))} />
      </div>
    </Modal>
  </>;
}
