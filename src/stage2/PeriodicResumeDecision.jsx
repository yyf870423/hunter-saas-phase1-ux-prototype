import { useEffect, useRef, useState } from "react";
import { Button, CustomRadio, Modal, StateBanner } from "../stage4/asset-ui";
import { AssetLongText } from "../stage4/AssetLongText";
import { useDialogFocus } from "../stage1/useDialogFocus";
import "./schedule-editor.css";

const localTime = value => value ? new Intl.DateTimeFormat("zh-CN", {
  timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23",
}).format(new Date(value)) : "未记录";

export function PeriodicResumeDecision({ open, close, taskTitle, preview, previewState = "ready", onReload, onConfirm, onCheckResult }) {
  const [choice, setChoice] = useState("");
  const [issue, setIssue] = useState(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const contentRef = useRef(null);
  const signature = `${preview?.task_id}/${preview?.schedule_revision}/${preview?.missed_through}`;
  useEffect(() => { setChoice(""); setIssue(null); }, [open, signature]);
  const dismiss = () => { if (!busyRef.current) close(); };
  useDialogFocus(contentRef, open, dismiss);
  const ready = previewState === "ready" && Boolean(preview);
  const locked = busy || ["unknown", "conflict", "forbidden"].includes(issue?.kind);
  const lockedRef = useRef(locked);
  lockedRef.current = locked;
  const choose = value => { if (!busyRef.current && !lockedRef.current) setChoice(value); };
  const confirm = async () => {
    if (!ready || lockedRef.current || (preview.requires_choice && !choice) || busyRef.current) return;
    busyRef.current = true; setBusy(true); setIssue(null);
    try {
      await onConfirm({ catch_up: preview.requires_choice ? choice : null, missed_through: preview.missed_through });
      close();
    } catch (error) {
      const kind = ["rejected", "conflict", "forbidden"].includes(error?.kind) ? error.kind : "unknown";
      const messages = {
        rejected: "本次恢复未成功，请核对后重试。",
        conflict: "执行安排已变化，请重新核对后决定。",
        forbidden: "当前没有恢复权限，本次恢复未提交。",
        unknown: "恢复结果尚未确认，请先核对结果，不要重复提交。",
      };
      setIssue({ kind, message: messages[kind] });
    } finally { busyRef.current = false; setBusy(false); }
  };
  const checkResult = async () => {
    if (!onCheckResult || busyRef.current) return;
    busyRef.current = true; setBusy(true);
    try {
      const outcome = await onCheckResult();
      if (outcome === "applied") close();
      else if (outcome === "not_applied") setIssue({ kind: "rejected", message: "已核对本次恢复尚未生效，请重新确认。" });
    } catch {
      setIssue({ kind: "unknown", message: "仍无法核对恢复结果，请稍后再查看。" });
    } finally { busyRef.current = false; setBusy(false); }
  };
  return <Modal open={open} close={dismiss} closeDisabled={busy} title="恢复周期任务" description={taskTitle}
    footer={<><Button onClick={dismiss} disabled={busy}>取消</Button>
      {issue?.kind === "unknown" ? <Button tone="primary" icon="refresh" disabled={busy || !onCheckResult} onClick={checkResult}>{busy ? "核对中…" : "核对恢复结果"}</Button>
        : <Button tone="primary" icon="play" disabled={!ready || locked || (preview.requires_choice && !choice)} onClick={confirm}>{busy ? "恢复中…" : "确认恢复"}</Button>}</>}>
    <div ref={contentRef} className="s4-detail-stack s2-resume-decision">
      {previewState === "loading" || (!preview && previewState === "ready") ? <StateBanner title="正在核对暂停期间的执行安排" /> : null}
      {previewState === "error" ? <StateBanner tone="danger" title="暂时无法读取恢复安排" description="尚未发起恢复或补查。" action={<Button size="sm" icon="refresh" onClick={onReload}>重新读取</Button>} /> : null}
      {issue ? <StateBanner tone={issue.kind === "unknown" ? "warning" : "danger"} title={issue.message}
        action={["conflict", "forbidden"].includes(issue.kind) ? <Button size="sm" icon="refresh" disabled={busy} onClick={onReload}>读取最新安排</Button> : null} /> : null}
      {ready ? <>
        <dl className="s2-schedule-preview">
          <div><dt>暂停时间</dt><dd>{localTime(preview.paused_at)}</dd></div>
          <div><dt>核对范围</dt><dd>{localTime(preview.missed_from || preview.paused_at)} — {localTime(preview.missed_through)}</dd></div>
          <div><dt>补查范围</dt><dd><AssetLongText value={preview.scope} /></dd></div>
        </dl>
        <small className="s2-schedule-note">中国标准时间。补查按暂停时的执行安排核对；暂停期间修改的周期在恢复后生效。</small>
        {preview.missed_times.length ? <section><h3>错过的执行时点</h3><ul className="s2-resume-times">{preview.missed_times.map(time => <li key={time}>{localTime(time)}</li>)}</ul></section> : null}
        {preview.more_missed ? <p className="s2-schedule-note">还有未列出的执行时点；选择补查时会合并处理，不逐次重跑。</p> : null}
        {preview.requires_choice ? <div className="s2-resume-options" role="radiogroup" aria-label="暂停期间的补查方式">
          <CustomRadio label="不补查" description="跳过错过的时点，只恢复后续周期。" checked={choice === "skip"} disabled={locked} onChange={() => choose("skip")} />
          <CustomRadio label="合并补查一次" description="把核对范围内错过的内容合并处理一次，再按原周期继续。" checked={choice === "merge"} disabled={locked} onChange={() => choose("merge")} />
        </div> : !preview.missed_times.length && !preview.more_missed ? <StateBanner title="暂停期间没有错过执行时点" description="确认后按原周期继续运行。" /> : null}
      </> : null}
    </div>
  </Modal>;
}
