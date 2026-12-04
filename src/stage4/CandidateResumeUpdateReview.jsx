import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { AssetLongText } from "./AssetLongText";
import { Button, CustomCheckbox, FieldGroup, Modal, NotFoundState, StateBanner, StatusBadge } from "./asset-ui";
import { applyResumeUpdateDemo, recompareResumeUpdateDemo, resumeDemoTargetIsCurrent, resumeUpdateDemo, saveResumeUpdateDemo } from "./resume-update-demo";
import { openFilePreview } from "./file-preview";
import { inspectResumeReviewChange, inspectResumeReviewSnapshot, resumeReviewCoverageNotice, resumeReviewEvidence, resumeReviewFamilies, resumeReviewFieldLabel, resumeReviewFields, resumeReviewFollowupDescription, resumeReviewValue } from "./resume-review-values";

export function CandidateResumeUpdateReview() {
  const [params] = useSearchParams();
  const { candidateId } = useParams();
  return <ResumeReview key={`${candidateId}:${params.get("job")}`} candidateId={candidateId} jobId={params.get("job")} initialConflict={params.get("state") === "conflict"} />;
}

function ResumeReview({ candidateId, jobId, initialConflict }) {
  const navigate = useNavigate();
  const [job, setJob] = useState(() => resumeUpdateDemo(jobId));
  const [forcedConflict, setConflict] = useState(initialConflict);
  const [, refreshFacts] = useState(0);
  useEffect(() => {
    const changed = () => refreshFacts(value => value + 1);
    window.addEventListener("hunter-demo-candidate-changed", changed);
    return () => window.removeEventListener("hunter-demo-candidate-changed", changed);
  }, []);
  const [evidence, setEvidence] = useState(null);
  const [error, setError] = useState("");
  if (!job || job.candidateId !== candidateId) return <NotFoundState label="本次简历审核" onBack={() => navigate("/candidates/candidate-linhao?tab=files")} />;
  const save = (patch) => {
    try { const next = { ...job, ...patch }; saveResumeUpdateDemo(next); setJob(next); setError(""); return next; }
    catch { if (!patch.step) setJob({ ...job, ...patch }); setError("未能保存本次审核，请保留当前选择后重试。"); }
  };
  const back = () => navigate(`/candidates/${job.candidateId}?tab=files`);
  const comparison = job.comparison;
  if (!comparison?.target?.fields || !comparison?.staged?.fields || !Array.isArray(comparison.changes) || !Array.isArray(job.selected) || comparison.changes.some(change => !change || typeof change !== "object" || Array.isArray(change))) return <div className="s4-review-workspace"><StateBanner tone="danger" title="有内容暂无法完整展示，暂不能确认；本次结果已保留" action={<Button onClick={back}>返回候选人</Button>} /></div>;
  const target = comparison.target, staged = comparison.staged, changes = comparison.changes;
  const coverageNotice = resumeReviewCoverageNotice(staged.coverage);
  const conflict = forcedConflict || !resumeDemoTargetIsCurrent(job);
  const context = { works: [...(Array.isArray(target.experiences) ? target.experiences : []), ...(Array.isArray(staged.experiences) ? staged.experiences : [])].filter(row => row && typeof row === "object" && !Array.isArray(row)), acceptedWorks: Array.isArray(target.experiences) ? target.experiences : [] };
  const snapshotInvalid = !Number.isSafeInteger(job.revision) || job.revision < 1 || target.candidate_id !== candidateId || staged.job_id !== job.id || comparison.revision !== job.revision || staged.job_revision !== job.revision || !(target.updated_at === null || typeof target.updated_at === "string") || typeof target.profile_version !== "string" || !target.profile_version || new Set(changes.map(change => change.id)).size !== changes.length || inspectResumeReviewSnapshot(target).length > 0 || inspectResumeReviewSnapshot(staged).length > 0;
  const invalid = new Set(changes.filter(change => inspectResumeReviewChange(change).length).map(change => change.id));
  const selectedInvalid = job.selected.some(id => invalid.has(id) || !changes.some(change => change.id === id));
  const name = typeof target.fields.full_name === "string" ? target.fields.full_name : "本次简历";
  const fullComparison = [
    ...resumeReviewFields.map(field => [field, target.fields[field], staged.fields[field]]),
    ...resumeReviewFamilies.map(field => [field, target[field], staged[field]]),
  ];
  const finished = ["applied", "rejected", "deferred"].includes(job.step);
  return <div className="s4-review-workspace">
    <header className="s4-review-header"><button type="button" onClick={back}><Icon name="chevronLeft" />返回候选人</button><span><small>简历资料审核</small><h1>{name} · {job.step === "identity" ? "核对简历归属" : "审核资料变化"}</h1><p>{job.filename} · 确认前不修改正式资料。</p></span><StatusBadge tone="warning">{finished ? "已记录决定" : "等待确认"}</StatusBadge></header>
    <p className="s4-prototype-note">【原型说明，正式实现不展示】这里模拟虚构示例的解析和审核，不实际解析所选文件，不调用模型；正式实现必须读取真实暂存快照。</p>
    {coverageNotice && <StateBanner tone="warning" icon="warning" title={coverageNotice.title} description={coverageNotice.description} />}
    {error && <StateBanner tone="danger" title={error} />}
    {(snapshotInvalid || invalid.size > 0) && !finished && <StateBanner tone="danger" title="有内容暂无法完整展示，暂不能确认；本次结果已保留" />}
    {conflict && <StateBanner tone="warning" title="资料已更新，请重新比较后再确认" description="当前选择仍保留，未自动写入或重新上传。" action={<Button size="sm" onClick={() => { try { if (save(recompareResumeUpdateDemo(job))) setConflict(false); } catch (e) { setError(e.message); } }}>重新比较</Button>} />}
    {finished ? <StateBanner tone={job.step === "applied" ? "success" : "info"} title={job.step === "applied" ? `已应用${job.applied.length}项变化，原件已保存` : job.step === "rejected" ? "已标记不是此人，当前候选人未改变" : "已暂存本次审核，正式资料未改变"} description={job.step === "applied" ? resumeReviewFollowupDescription(job.followups, job.receipt) : undefined} action={<Button size="sm" onClick={job.step === "deferred" ? () => save({ step: "identity", selected: [] }) : back}>{job.step === "deferred" ? "继续审核" : "返回候选人"}</Button>} /> : job.step === "identity" ? <div className="s4-field-change-table is-structured">
      <header><span>资料</span><span>当前候选人</span><span>本次简历资料</span><span>来源</span></header>
      {fullComparison.map(([field, current, incoming]) => <article key={field} data-review-field={field} aria-label={`${resumeReviewFieldLabel(field)}资料对比`}><b>{resumeReviewFieldLabel(field)}{target.manual_fields?.includes(field) && <StatusBadge tone="warning">已有人工维护内容</StatusBadge>}</b><AssetLongText value={resumeReviewValue(field, current, { context, nameSource: target.fields.name_en_source })} /><AssetLongText value={resumeReviewValue(field, incoming, { context, role: "staged", nameSource: staged.fields.name_en_source })} /><Button size="sm" onClick={() => openFilePreview({ id: job.fileId, name: job.filename, source: "本次暂存简历" })}>查看原件</Button></article>)}
    </div> : <>
      <div className="s4-field-change-table is-structured"><header><span>字段</span><span>当前内容</span><span>本次内容</span><span>处理</span></header>
        {changes.map((change) => <article key={change.id} data-review-field={change.field} data-review-change={change.id} aria-label={`${resumeReviewFieldLabel(change.field)}变化`}><b>{resumeReviewFieldLabel(change.field)}{change.protected && <StatusBadge tone="warning">已有人工维护内容</StatusBadge>}<button type="button" onClick={() => setEvidence(change)}>查看依据</button></b><AssetLongText value={resumeReviewValue(change.field, change.before, { context, nameSource: target.fields.name_en_source })} /><AssetLongText value={resumeReviewValue(change.field, change.after, { context, nameSource: staged.fields.name_en_source, incoming: true, operation: change.operation })} /><span><small>{change.operation === "append" ? "新增一项" : change.operation === "update" ? "更新该项" : Array.isArray(change.after) ? "更新整组" : "更新字段"}</small><CustomCheckbox label="采用" checked={job.selected.includes(change.id)} disabled={invalid.has(change.id) || snapshotInvalid} onChange={(checked) => save({ selected: checked ? [...job.selected, change.id] : job.selected.filter((id) => id !== change.id) })} /></span></article>)}
      </div><FieldGroup title="本次原件"><CustomCheckbox label="同时设为当前原件" checked={job.makeCurrent} onChange={(checked) => save({ makeCurrent: checked })} /></FieldGroup>
    </>}
    {!finished && <footer className="s4-review-footer"><span><b>{job.step === "identity" ? "尚未写入正式资料" : `将写入${job.selected.length}项变化`}</b><small>{job.step === "identity" ? "本次上传资料不是第二个候选人档案" : job.makeCurrent ? "同时选用本次原件" : "保留原有当前原件"}</small></span><div>
      <Button onClick={() => save({ step: "deferred", deferredFrom: job.step })}>暂不处理</Button>
      {job.step === "identity" ? <><Button disabled={conflict} onClick={() => save({ step: "rejected" })}>不是此人</Button><Button tone="primary" disabled={conflict || snapshotInvalid} onClick={() => save({ step: "fields", comparison: { ...comparison, identity: { ...comparison.identity, source: "manual", decision: "belongs" } } })}>属于此人</Button></> : <Button tone="primary" disabled={conflict || snapshotInvalid || selectedInvalid} onClick={() => { try { setJob(applyResumeUpdateDemo(job)); } catch { setError("应用失败，本次已解析结果和选择仍保留，请重试。"); } }}>{job.selected.length ? "应用所选变化" : job.makeCurrent ? "设为当前原件" : "保存原件"}</Button>}
    </div></footer>}
    <Modal open={Boolean(evidence)} close={() => setEvidence(null)} title={`${evidence ? resumeReviewFieldLabel(evidence.field) : "字段"}的来源依据`} description={job.filename} footer={<Button onClick={() => setEvidence(null)}>关闭</Button>}><AssetLongText value={resumeReviewEvidence(evidence)} /></Modal>
  </div>;
}
