import { useRef, useState } from "react";
import { Button } from "../stage1/ui";
import { StateBanner } from "../stage4/asset-ui";
import { singleAssetDecision } from "../stage4/single-asset-confirmation";
import { howToResume, nods, pendingReply, resumesDeclined } from "./typed-reply";
import { Composer, HunterReply, UserMessage } from "./automation-ui";
import { TaskTimeline } from "./TaskConversation";
import { TaskReadingColumns } from "./TaskReadingWorkspace";
import { executionApprovalKey, TaskExecutionApproval } from "./TaskExecutionApproval";

export function InitialPeriodicPlan({ task, onBack, onConfirm }) {
  const [value, setValue] = useState("");
  const [authMode, setAuthMode] = useState("confirm");
  const [files, setFiles] = useState([]);
  const [notice, setNotice] = useState("");
  const [declined, setDeclined] = useState(false);
  const [replies, setReplies] = useState([]);
  const busy = useRef(false);
  const confirm = () => {
    if (busy.current || authMode === "analysis") return false;
    busy.current = true;
    const result = onConfirm();
    if (!result) busy.current = false;
    return result;
  };
  const decline = (text) => {
    setDeclined(true);
    setReplies(items => [...items, { text, result: `好的，首轮先不开始，计划已保留。${howToResume("task-plan")}` }]);
  };
  return <aside className="s2-periodic-detail s2-run-detail">
    <Button size="sm" tone="ghost" icon="chevronLeft" className="s2-task-history-back" onClick={onBack}>返回任务详情</Button>
    <header><div><small>{declined ? "首轮计划暂不执行" : "首轮计划待确认"}</small><h2>{task.title}</h2></div></header>
    <TaskReadingColumns conversationKey={`initial-plan:${task.id}`}>
      <TaskTimeline className="s2-run-timeline">
        <HunterReply markdown={`## 首轮执行计划\n\n- **任务目标：** ${task.prompt}\n- **执行周期：** ${task.schedule}\n- **时区：** 中国标准时间（Asia/Shanghai）\n\n确认后开始首轮，后续按设定周期运行。`} />
        {declined ? null : <TaskExecutionApproval action="task-plan" requestKey={executionApprovalKey(task.id, [task.prompt, task.schedule])}
          scope={[`任务目标：${task.prompt}`, `执行周期：${task.schedule}`]} authMode={authMode}
          hasUnsentChanges={Boolean(value.trim() || files.length)}
          boundary="后续对外发送和业务资料写入仍遵循原有授权与确认。"
          onApprove={() => { if (!confirm()) throw Error("首轮尚未开始，请核对后重试。"); }} onDecline={(_, event) => decline(`已点击：${event.label}`)} />}
        {replies.map((reply, index) => <div className="s2-decision-thread" key={index}><UserMessage time="刚刚">{reply.text}</UserMessage><HunterReply markdown={reply.result} /></div>)}
        {notice ? <StateBanner title={notice} /> : null}
      </TaskTimeline>
    <div className="s2-run-composer-dock">
      <Composer value={value} onChange={setValue} authMode={authMode} onAuthChange={setAuthMode}
        attachments={files} onAttachmentsChange={setFiles}
        onSend={(text, attachments) => {
          if (attachments.length) { setNotice("请先核对附件和更新后的计划，再确认执行。"); return; }
          const answer = singleAssetDecision(text, "task-plan");
          if (declined ? resumesDeclined(text, "task-plan") : answer === "confirm") {
            if (authMode === "analysis") { setNotice("当前为仅分析，首轮尚未开始。"); return; }
            confirm();
          } else if (answer === "decline" && !declined) decline(text);
          else if (declined) setReplies(items => [...items, { text, result: answer === "decline" || nods(text) ? "好的，首轮没有开始，计划保留着。" : `首轮没有开始，计划保留着。${howToResume("task-plan")}` }]);
          else setReplies(items => [...items, { text, result: pendingReply(text, "task-plan") || "首轮尚未开始，计划已保留，仍等待你的确认。" }]);
          setValue("");
        }} />
    </div>
    </TaskReadingColumns>
  </aside>;
}
