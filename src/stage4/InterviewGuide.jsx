import { useEffect, useRef, useState } from "react";
import { Icon } from "../components/Icon";
import { Button, Drawer, FieldGroup, FormField, Modal, SelectMenu, StateBanner, TextArea, StatusBadge, useToast } from "./asset-ui";
import { downloadBlob } from "./attachment-demo";
import { exampleGuide, guideSources } from "./interview-guide-demo";
import "./interview-guide.css";

const origin = sources => sources.records
  ? `岗位 JD · ${sources.records} 条沟通记录 · ${sources.attachments} 份${sources.missing.length ? "可读" : ""}附件`
  : "仅依据岗位 JD";
const versionName = (guide, latest) => guide.version + (guide === latest ? "（最新）" : "");
const exampleNote = "【原型说明，正式实现不展示】使用虚构示例演示，未调用 AI 或识别上传内容。";

function GuideActions({ guide, compact, onOpen, canEdit }) {
  const notify = useToast();
  const size = compact ? "sm" : "md";
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(guide.markdown);
      notify(`已复制 ${guide.version} 面试指南`, "success");
    } catch {
      notify("复制失败，请在预览中选择正文复制。", "error");
    }
  };
  return <>
    {onOpen && <Button size={size} onClick={onOpen}>{canEdit ? "查看与修改" : "在线查看"}</Button>}
    <Button size={size} icon="copy" onClick={copy}>复制文案</Button>
    <Button size={size} icon="download" onClick={() =>
      downloadBlob(guide.fileName, new Blob([guide.markdown], { type: "text/markdown;charset=utf-8" }))}>下载</Button>
  </>;
}

function SourceNotice({ missing }) {
  if (!missing.length) return null;
  return <StateBanner tone="warning" title="部分文件未读取"
    description={missing.join("、") + "。可先更换文件，或仅用可读资料继续。"} />;
}

function GuideDocument({ guide }) {
  return <article className="s4-interview-guide-document ax-paper" aria-label="候选人版正文">
    <header><h2>{guide.title}</h2></header>
    {guide.sections.map(({ title, lines }) => <section key={title}>
      <h3>{title}</h3>
      <ul>{lines.map(line => <li key={line}>{line}</li>)}</ul>
    </section>)}
  </article>;
}

export function InterviewGuide({ position, records, versions, saveVersions, scenario, storageKey, readOnly, active }) {
  const notify = useToast();
  const latest = versions[0];
  const sources = guideSources(records);
  const hasJD = Boolean(position.jd?.trim()) && scenario !== "missing";
  const [setup, setSetup] = useState(false);
  const [requirements, setRequirements] = useState("");
  const [history, setHistory] = useState(false);
  const [preview, setPreview] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const pendingKey = storageKey + ":pending";
  const [unconfirmed, setUnconfirmed] = useState(() => JSON.parse(sessionStorage.getItem(pendingKey)));
  const firstAttempt = useRef(!unconfirmed);
  const review = useRef(null);
  const timer = useRef(null);
  const next = "v" + (versions.length + 1);
  const text = drafts[preview?.version] || "";
  const disabled = readOnly || !hasJD || busy || Boolean(unconfirmed);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    review.current?.closest(".s1-modal-body")?.scrollTo(0, 0);
  }, [preview]);
  const open = item => {
    setHistory(false);
    setPreview(item);
    setError("");
  };

  function publish(created, base) {
    try {
      if (!versions.some(v => v.version === created.version)) saveVersions([created, ...versions]);
      sessionStorage.removeItem(pendingKey);
    } catch {
      setError("无法保存新版本，原有内容未变。");
      return;
    }
    setSetup(false);
    setRequirements("");
    setUnconfirmed(null);
    if (base) {
      setDrafts(old => ({ ...old, [base.version]: "" }));
      open(created);
    }
    notify("面试指南已更新为 " + created.version, "success");
  }

  function submit(base) {
    if (disabled || timer.current || (base && !text.trim())) return;
    const created = exampleGuide(position, sources, next, base, base ? text : requirements);
    if (base && base.markdown === created.markdown) {
      setError("【原型说明，正式实现不展示】示例正文没有变化。请试试“突出故障定位”“强调个人贡献”“精简内容”或“增加反问”。");
      return;
    }
    // Only simulate a lost response after the original result can be recovered.
    if (scenario === "unknown" && firstAttempt.current) {
      try {
        sessionStorage.setItem(pendingKey, JSON.stringify({ created, base }));
      } catch {
        setError("无法保存本次操作，未生成新版本。");
        return;
      }
    }
    setError("");
    setBusy(true);
    timer.current = setTimeout(() => {
      timer.current = null;
      setBusy(false);
      const simulate = firstAttempt.current;
      firstAttempt.current = false;
      if (scenario === "error" && simulate) {
        setError("整理失败，未生成新版本。请重试。");
        return;
      }
      if (scenario === "unknown" && simulate) {
        setUnconfirmed({ created, base });
        setSetup(false);
        setPreview(null);
        return;
      }
      publish(created, base);
    }, 950);
  }

  const missingJD = !hasJD && <StateBanner tone="warning" title="请先补充岗位 JD" description="已有版本仍可查看。" />;
  const failure = error && <div role="alert"><StateBanner tone="danger" title={error} /></div>;
  const checkResult = unconfirmed && <StateBanner tone="warning" title="保存结果待核对"
    action={<Button size="sm" onClick={() => publish(unconfirmed.created, unconfirmed.base)}>核对本次结果</Button>} />;
  if (!active) return null;
  return <>
    <FieldGroup title="当前面试指南" description="候选人版内容不包含其他候选人的身份、薪资、内部评价或客户保密信息。"
      action={<div className="s4-interview-guide-actions">
        <Button size="sm" disabled={!latest || busy} onClick={() => setHistory(true)}>历史版本</Button>
        {!readOnly && <Button tone="primary" icon="sparkles" size="sm" disabled={disabled}
          onClick={() => { setError(""); setRequirements(""); setSetup(true); }}>整理与更新</Button>}
      </div>}>
      <div className="ax-guide-info">
        {missingJD}
        {checkResult}
        {unconfirmed && !preview && failure}
        {latest ? <>
          <div className="s4-interview-guide-file">
            <i><Icon name="file" /></i>
            <span><b>{latest.fileName}</b><small>{latest.createdAt}{latest.base && " · 由 " + latest.base + " 修改"}</small></span>
            <div><GuideActions guide={latest} compact canEdit={!disabled} onOpen={() => open(latest)} /></div>
          </div>
          <div className="s4-interview-guide-outline">
            <section><small>岗位重点</small><b>{position.name}</b><p>{latest.sections[0].lines[0]}</p></section>
            <section><small>准备方向</small><b>{latest.sections.find(s => s.title === "建议重点准备").lines.length} 项</b>
              <p>{latest.sections.find(s => s.title === "建议重点准备").lines.map(l => l.split("：")[0]).join("、")}</p></section>
            <section><small>整理依据</small><b>{origin(latest.sources)}</b>
              <p>{latest.sources.missing.length ? "未读取：" + latest.sources.missing.join("、") :
                latest.sources.records ? "仅使用整理时仍适用的记录。" : "面试安排以客户通知为准。"}</p></section>
          </div>
        </> : hasJD && <StateBanner title="还没有面试指南" description={sources.records
          ? "可结合岗位 JD 和仍适用的资料生成面试指南。" : "可先根据岗位 JD 整理准备建议。"} />}
      </div>
    </FieldGroup>

    <Modal open={setup} close={() => { if (!busy) setSetup(false); }} closeDisabled={busy}
      title="整理面试指南" description={origin(sources)}
      footer={<>
        <Button disabled={busy} onClick={() => setSetup(false)}>取消</Button>
        <Button tone="primary" icon="sparkles" loading={busy} disabled={disabled} onClick={() => submit(null)}>
          {busy ? "正在整理面试指南 " + next : sources.missing.length ? "仅用可读资料整理" : "开始整理"}
        </Button>
      </>}>
      <div className="ax-guide-info">
        <FormField label="整理要求（选填）">
          <TextArea rows={5} value={requirements} disabled={busy}
            placeholder="例如：突出现场故障定位，增加两个反问。"
            onChange={value => { setRequirements(value); setError(""); }} />
        </FormField>
        <SourceNotice missing={sources.missing} />
        {failure}
      </div>
    </Modal>

    <Drawer open={history} close={() => setHistory(false)} title="面试指南历史版本" className="s4-interview-history-drawer">
      <div className="s4-interview-history-list">{versions.map(guide =>
        <button type="button" key={guide.version} onClick={() => open(guide)}>
          <i><Icon name="file" /></i>
          <span><b>{guide.fileName}</b><small>{guide.createdAt} · {origin(guide.sources)}</small></span>
          {latest === guide && <StatusBadge tone="success">当前版本</StatusBadge>}
          <Icon name="chevronRight" />
        </button>)}</div>
    </Drawer>

    <Modal open={!!preview} close={() => { if (!busy) open(null); }} closeDisabled={busy}
      size="xl" title="在线查看面试指南" description={preview?.fileName}
      footer={preview && <div className="ax-guide-tools">
        <GuideActions guide={preview} />
        <Button onClick={() => open(null)} disabled={busy}>关闭</Button>
      </div>}>
      {preview && <div className="ax-review" ref={review}>
        <div className="ax-reading" key={preview.version} tabIndex={0}><GuideDocument guide={preview} /></div>
        <div className="ax-editor">
          <FormField label="查看版本">
            <SelectMenu ariaLabel="查看版本" label="选择版本" disabled={busy}
              options={versions.map(g => versionName(g, latest))} value={versionName(preview, latest)}
              onChange={name => { const found = versions.find(g => versionName(g, latest) === name); if (found) open(found); }} />
          </FormField>
          <div className="ax-origin">
            <b>{preview.createdAt}{preview.base && " · 由 " + preview.base + " 修改"}</b>
            {!!preview.sources.missing.length && <span>未读取：{preview.sources.missing.join("、")}</span>}
          </div>
          {missingJD}
          {checkResult}
          {unconfirmed && failure}
          {!readOnly && hasJD && !unconfirmed && <>
            <FormField label="修改意见">
              <TextArea rows={5} value={text} onChange={value => {
                setDrafts(old => ({ ...old, [preview.version]: value }));
                setError("");
              }} disabled={busy} placeholder="例如：突出现场故障定位，增加两个反问，其他内容保留。" />
            </FormField>
            <span>以 {preview.version} 为底稿，结合当前 JD 和有效资料另存为 {next}。</span>
            <SourceNotice missing={sources.missing} />
            {failure}
            <Button icon="filePen" tone="primary" loading={busy} disabled={!text.trim() || disabled}
              onClick={() => submit(preview)}>
              {busy ? "正在修改 " + next : sources.missing.length ? "仅用可读资料修改" : "按意见修改"}
            </Button>
            <small className="s4-prototype-note">{exampleNote}</small>
          </>}
        </div>
      </div>}
    </Modal>
  </>;
}
