import { useEffect, useId, useRef, useState } from "react";
import { Button, StatusBadge } from "../stage1/ui";
import "./task-execution-approval.css";
import { executionApprovalCopy } from "./execution-approval-copy";
import { useTaskConversation, useTaskPresentationGate } from "./TaskConversation";

export const executionApprovalKey = (taskId, scope) =>
  JSON.stringify([taskId, scope]);

// A scope line is plain text, or { text, tag } when the user just asked to change it.
const scopeText = (line) => (typeof line === "string" ? line : line?.text);

// What the confirmation is waiting for, beyond the plain “待确认” state:
// - conflict: someone changed the same content after the draft was prepared; nothing was saved.
// - excluded: people or records in the batch that this confirmation will not touch, each with a reason.
// - pendingNext: the next item that also waits for the user. Only one card is open at a time.
// - verification: "checking" | "unavailable" while the outcome of a submitted request is unknown,
//   "missing" once it is known that nothing was saved. The page owns it, so it survives a reload.
export function TaskExecutionApproval({
  requestKey,
  action,
  title,
  scope,
  boundary = "仅执行以上操作，不对外联系，也不授权后续步骤。",
  authMode = "confirm",
  disabledReason = "",
  hasUnsentChanges = false,
  onApprove,
  onDecline,
  approveLabel,
  declineLabel,
  conflict = null,
  excluded = [],
  excludedUnit = "位",
  pendingNext = "",
  verification = "",
  onVerify,
}) {
  const conversation = useTaskConversation();
  const presentationReady = useTaskPresentationGate(requestKey);
  const id = useId();
  const copy = Object.hasOwn(executionApprovalCopy, action)
    ? executionApprovalCopy[action]
    : null;
  const analysisAllowed = copy?.choice === true;
  const invalid =
    !copy ||
    !requestKey ||
    !Array.isArray(scope) ||
    !scope.length ||
    scope.some((line) => typeof scopeText(line) !== "string" || !scopeText(line).trim()) ||
    typeof onApprove !== "function" ||
    typeof onDecline !== "function" ||
    !["confirm", "auto", "analysis", "analyze", "analyze_only"].includes(
      authMode,
    );
  const [status, setStatus] = useState("ready");
  const unresolved = ["checking", "unavailable"].includes(verification);
  const labels = {
    approve: approveLabel || copy?.approve || "暂不可执行",
    decline: declineLabel || copy?.decline || "暂不可执行",
  };
  if (conversation?.turn && status === "ready") disabledReason = "正在处理你刚才的消息，处理完后可以确认。";
  if (conversation?.outputBusy && status === "ready") disabledReason = "回复正在输出，请读完本版范围后再确认。";
  if (conversation?.outputStopped && status === "ready") disabledReason = "本轮输出已停止，请先在原对话重新明确本次要求。";
  useEffect(() => {
    if (verification === "checking") return conversation?.registerWait(id, "正在核对是否已完成");
    if (verification === "unavailable") return conversation?.registerWait(id, "等待再次核对");
    if (status === "ready") return conversation?.registerWait(id, "等待你的确认，也可以直接回复");
  }, [conversation?.registerWait, id, status, verification]);
  const [error, setError] = useState("");
  const lock = useRef(false);
  useEffect(() => {
    // The earlier request is known to have saved nothing, so the same draft can be confirmed again.
    if (verification !== "missing") return;
    lock.current = false;
    setStatus("ready");
  }, [verification]);
  const latest = useRef(null);
  latest.current = {
    requestKey,
    action,
    authMode,
    analysisAllowed,
    disabledReason,
    hasUnsentChanges,
    invalid,
    unresolved,
  };
  const blocked =
    (invalid ? "操作范围不完整，请先在原对话核对。" : "") ||
    disabledReason ||
    (!analysisAllowed &&
    ["analysis", "analyze", "analyze_only"].includes(authMode)
      ? "当前为仅分析，请先切换授权模式，再核对本次范围。"
      : hasUnsentChanges
        ? "输入框中有未发送的修改或附件，请先发送或清空，再核对本次范围。"
        : "");
  const act = async (decision) => {
    const current = latest.current;
    if (
      lock.current ||
      status !== "ready" ||
      current.requestKey !== requestKey ||
      current.action !== action ||
      current.invalid ||
      current.disabledReason ||
      current.hasUnsentChanges ||
      current.unresolved ||
      (decision === "approve" &&
        !current.analysisAllowed &&
        ["analysis", "analyze", "analyze_only"].includes(current.authMode))
    )
      return;
    lock.current = true;
    setError("");
    setStatus(decision === "approve" ? "submitting" : "declining");
    try {
      const event = {
        requestKey,
        action,
        decision,
        label: labels[decision],
      };
      const execute = () => (decision === "approve" ? onApprove : onDecline)(requestKey, event);
      const result = conversation ? await conversation.run(`已点击：${event.label}`, [], execute) : await execute();
      if (result?.stopped) throw Error("处理已停止，本次确认尚未执行。请核对后重新确认。");
      if (result?.failed) throw Error(result.message || "本次操作未完成，请核对结果后重试。");
      if (latest.current.requestKey === requestKey)
        setStatus(decision === "approve" ? "submitted" : "declined");
    } catch (failure) {
      if (latest.current.requestKey === requestKey) {
        setStatus("ready");
        setError(
          failure instanceof Error
            ? failure.message
            : "确认未能提交，请核对处理状态后重试。",
        );
        lock.current = false;
      }
    }
  };
  if (!presentationReady) return null;
  return (
    <section
      className="s2-execution-approval"
      aria-label={analysisAllowed ? "本次业务选择" : "本次操作确认"}
      aria-busy={status === "submitting" || status === "declining"}
    >
      <header>
        <h3>{title || copy?.title || "操作范围待核对"}</h3>
        <StatusBadge
          tone={
            unresolved || status === "submitted"
              ? "info"
              : status === "declined"
                ? "neutral"
                : "warning"
          }
        >
          {verification === "checking"
            ? "正在核对"
            : verification === "unavailable"
              ? "结果待核对"
              : status === "submitted"
                ? "已提交"
                : status === "declined"
                  ? "暂不执行"
                  : conflict
                    ? "资料已变化"
                    : "待确认"}
        </StatusBadge>
      </header>
      <ul>
        {(Array.isArray(scope) ? scope : []).map((line, index) => (
          <li key={index}>
            {scopeText(line)}
            {line?.tag ? <StatusBadge tone="info" dot={false}>{line.tag}</StatusBadge> : null}
          </li>
        ))}
      </ul>
      {conflict ? (
        <table className="s2-approval-conflict">
          <thead>
            <tr>
              <th scope="col">内容</th>
              <th scope="col">整理草稿时</th>
              <th scope="col">现在</th>
              <th scope="col">准备保存</th>
            </tr>
          </thead>
          <tbody>
            {conflict.map((row) => (
              <tr key={row.label} data-changed={row.drafted !== row.current ? "true" : undefined}>
                <th scope="row">{row.label}</th>
                <td data-label="整理草稿时">{row.drafted}</td>
                <td data-label="现在">{row.current}</td>
                <td data-label="准备保存">{row.next}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {excluded.length ? (
        <div className="s2-approval-excluded">
          <b>这 {excluded.length} {excludedUnit}这次不会改动</b>
          <ul>
            {excluded.map((item) => (
              <li key={item.name}>{item.name}：{item.reason}</li>
            ))}
          </ul>
        </div>
      ) : null}
      <p>{boundary}</p>
      {pendingNext ? (
        <p className="s2-approval-next">处理完这一项后，还有 1 项待确认：{pendingNext}</p>
      ) : null}
      {blocked && !unresolved ? (
        <p className="s2-execution-approval-notice">{blocked}</p>
      ) : null}
      {verification === "missing" && status === "ready" ? (
        <p className="s2-execution-approval-notice" role="status">已核对，上次提交没有保存，可以重新确认。</p>
      ) : null}
      {error ? (
        <p className="s2-execution-approval-error" role="alert">
          {error}
        </p>
      ) : null}
      {unresolved ? (
        <>
          <p role="status" aria-live="polite">
            {verification === "checking"
              ? "提交后网络中断，正在核对是否已完成。核对结束前不会重复执行。"
              : "暂时无法核对是否已完成。为避免重复执行，请核对后再决定。"}
          </p>
          {verification === "unavailable" ? (
            <footer>
              <Button tone="primary" icon="refresh" onClick={() => onVerify?.()}>
                再次核对
              </Button>
            </footer>
          ) : null}
        </>
      ) : status === "submitted" || status === "declined" ? (
        <p role="status">
          {status === "submitted"
            ? "已提交本次决定，请查看任务后续处理结果。"
            : "本次没有执行，已有结果保留；可以在原对话提出新的要求。"}
        </p>
      ) : (
        <footer>
          <Button
            tone="primary"
            icon="check"
            loading={status === "submitting"}
            disabled={Boolean(blocked) || status !== "ready"}
            onClick={() => act("approve")}
          >
            {labels.approve}
          </Button>
          <Button
            disabled={
              invalid ||
              Boolean(disabledReason) ||
              hasUnsentChanges ||
              status !== "ready"
            }
            loading={status === "declining"}
            onClick={() => act("decline")}
          >
            {labels.decline}
          </Button>
        </footer>
      )}
    </section>
  );
}
