import { useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { Button } from "../stage1/ui";
import { Composer, HunterReply, TaskActivity, UserMessage } from "./automation-ui";
import { genericContents } from "./generic-task-data";
import { answerAboutContent, answerQuestion, contentRows, contentScope, replyToContent } from "./generic-dialogue";
import { InspectionPanel } from "./ReviewWorkspace";
import { TaskAreaNav } from "./TaskAreaNav";
import { TaskQuestion, TaskTimeline } from "./TaskConversation";
import { executionApprovalKey, TaskExecutionApproval } from "./TaskExecutionApproval";
import { TaskInputBadge, useTaskInputReminder } from "./TaskInputBadge";
import { TaskReadingWorkspace } from "./TaskReadingWorkspace";
import { TaskResultReader } from "./TaskResultReader";
import { howToResume, nods, pendingReply, resumesDeclined, skipsQuestion } from "./typed-reply";

// The shared interactions for content nobody designed a page for: a question, a confirmation and the details on
// the right all come from the data in `content`. Nothing below may depend on which content is shown.
const sessionKey = (scene) => `hunter-generic-task-${scene}`;
const newSession = (content) => ({
  stage: "question",
  messages: [],
  versions: [{ version: 1, items: content.items }],
  edited: [],
  // Raised whenever the same question or card has to be shown again.
  round: 0,
});

function readSession(key, content) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) || "null");
    if (saved?.versions?.length && Array.isArray(saved.messages)) return saved;
  } catch { /* An unreadable demo session starts again. */ }
  return newSession(content);
}

export function GenericTask({ taskId }) {
  const [params] = useSearchParams();
  const scene = params.get("state") === "batch" ? "batch" : "single";
  const [round, setRound] = useState(0);
  const restart = () => {
    sessionStorage.removeItem(sessionKey(scene));
    setRound((value) => value + 1);
  };
  return <GenericConversation key={`${scene}-${round}`} taskId={taskId} scene={scene} content={genericContents[scene]} onRestart={restart} />;
}

function GenericConversation({ taskId, scene, content, onRestart }) {
  const storageKey = sessionKey(scene);
  const navigate = useNavigate();
  const [resumed] = useState(() => sessionStorage.getItem(storageKey) !== null);
  const [session, setSession] = useState(() => readSession(storageKey, content));
  const [composer, setComposer] = useState("");
  const [attachments, setAttachments] = useState([]);
  const [authMode, setAuthMode] = useState("confirm");
  const [panel, setPanel] = useState("");
  const [viewed, setViewed] = useState(null);
  const latest = useRef(session);
  const { stage, messages, versions, edited, round } = session;
  const current = versions.at(-1);
  const shownVersion = versions.find((item) => item.version === viewed) || current;
  const needsInput = ["question", "confirm"].includes(stage);
  useTaskInputReminder(taskId, needsInput);

  const update = (patch) => {
    latest.current = { ...latest.current, ...patch };
    sessionStorage.setItem(storageKey, JSON.stringify(latest.current));
    setSession(latest.current);
  };
  const say = (text, reply, patch = {}) =>
    update({ ...patch, messages: [...latest.current.messages, { role: "user", text }, { role: "hunter", text: reply }] });
  const items = () => latest.current.versions.at(-1).items;
  // Changed content is a new version, and a new version needs its own confirmation.
  const revise = (next, changed = []) => {
    // The details on the right follow the conversation, even when an earlier version was open.
    setViewed(null);
    return {
      stage: "confirm", edited: changed, round: latest.current.round + 1,
      versions: [...latest.current.versions, { version: latest.current.versions.length + 1, items: next }],
    };
  };
  const again = () => ({ round: latest.current.round + 1 });

  const answer = ({ values, text, labels, said }) => {
    const next = answerQuestion(content.question, items(), values, said ? "" : text);
    const words = said || [...labels, text].filter(Boolean).join("；");
    if (!next) { say(words, "这次能写入的只有上面几类，请从中选择；其他内容可以另外说明，我会单独整理。", again()); return; }
    const note = text && !said && values.length ? "补充说明已记下。" : "";
    say(words, `好的，按你的选择整理好了。${note}还没有执行，请核对。`, revise(next));
  };
  const skip = (words) => say(words, content.question.pick
    ? "好的，先按查到的内容都整理进来，还没有执行，请核对。不需要的可以直接说去掉。"
    : "好的，这一项先不写。其余内容已经整理好，还没有执行，请核对。", revise(items()));

  const confirm = (text) => {
    if (authMode === "analysis") {
      say(text, "当前是仅分析，没有执行。这份内容还保留着；把授权模式切换为“执行前确认”后，可以继续确认。");
      return;
    }
    const lines = contentScope(content.operation, items()).slice(1).map((line) => `- ${line}`).join("\n");
    say(text, `已执行：${content.operation}。\n\n${lines}\n\n> 【原型说明，正式实现不展示】本地演示没有写入业务资料。`, { stage: "done", edited: [] });
  };
  const decline = (text) => say(text, `好的，这次没有执行，整理好的内容还保留着。${howToResume("general", true)}`, { stage: "declined", edited: [] });

  const send = (text, files) => {
    setComposer("");
    setAttachments([]);
    const now = latest.current.stage;
    const shown = [text, ...files.map((file) => file.name)].filter(Boolean).join("\n");
    if (files.length) {
      say(shown, `附件已保留在这个任务里。${needsInput ? "刚才的内容还没有执行，仍在等你处理。" : ""}\n\n> 【原型说明，正式实现不展示】本地演示不读取附件。`, again());
      return;
    }
    if (now === "question" && skipsQuestion(text)) { skip(shown); return; }
    if (now === "declined" && nods(text)) { say(shown, "好的，没有执行。"); return; }
    if (now === "declined" && resumesDeclined(text, "general")) {
      say(shown, "已重新打开刚才的内容，还没有执行，请核对。", { stage: "confirm", ...again() });
      return;
    }
    if (now === "done") { say(shown, answerAboutContent(text, items()) || "这条要求已保留在任务里，没有再次执行刚才的操作。"); return; }
    const reply = replyToContent(text, items(), content.items);
    if (reply.action === "edit") { say(shown, "已按你的要求调整，还没有执行，请核对新的内容。", revise(reply.items, reply.edited)); return; }
    if (reply.action === "which") { say(shown, `要改哪一项的${reply.label}？可以带上名称再说一次，例如“${items()[0].name}的${reply.label}改成……”。`, again()); return; }
    if (reply.action === "empty") { say(shown, "这样就没有可以执行的内容了，我先保留原来的内容。都不需要的话，回复“暂不执行”。", again()); return; }
    if (reply.action === "same") { say(shown, "现在的内容已经是这样，没有变化。", again()); return; }
    const known = reply.action === "question" ? answerAboutContent(text, items()) : "";
    if (now === "question") {
      const { field, options } = content.question;
      const label = field && content.items[0].fields.find((item) => item.key === field).label;
      say(shown, known || (reply.action === "wait" ? "好的，先等你。这道题会一直保留。"
        : reply.action === "question" ? "这道题会一直保留。\n\n> 【原型说明，正式实现不展示】本地演示不能回答任意问题；正式产品由 Hunter 结合任务资料回答。"
          : `还没有看出选的是哪一项，所以没有替你选。可以说选项名称或序号，例如“${options[0].label}”“第一个”${label ? `，也可以直接写“${label}：……”` : ""}。`),
      ["question", "wait"].includes(reply.action) ? {} : again());
      return;
    }
    if (now === "declined") { say(shown, known || "这条要求已保留在任务里。刚才放弃的内容没有执行。"); return; }
    if (reply.action === "confirm") confirm(shown);
    else if (reply.action === "decline") decline(shown);
    else say(shown, known || pendingReply(text, "general") || "好的，这条要求会单独处理。下面的内容还没有执行，仍在等你确认。\n\n> 【原型说明，正式实现不展示】本地演示不实际执行这条新要求。");
  };

  const approvalKey = executionApprovalKey(taskId, [scene, current.version, round]);
  const side = panel === "details" ? (
    <TaskResultReader
      expandSingle
      title={content.detailTitle}
      rows={contentRows(shownVersion.items)}
      version={shownVersion.version}
      latest={current.version}
      onVersion={(version) => setViewed(version === current.version ? null : version)}
      onClose={() => setPanel("")}
    />
  ) : panel === "evidence" ? <InspectionPanel item={{ kind: "evidence", ...content.evidence }} onClose={() => setPanel("")} /> : null;

  return (
    <TaskReadingWorkspace taskId={taskId} resumeHistory={resumed} result={side} inspection={panel === "evidence"} header={<><TaskAreaNav value="tasks" />
      <header className="s2-detail-header">
        <button type="button" onClick={() => navigate("/tasks")}>
          <Icon name="chevronLeft" />
          返回全部任务
        </button>
        <div>
          <h1>{content.title}</h1>
          <p>关联：{content.related}</p>
        </div>
        <div><TaskInputBadge needsInput={needsInput} /></div>
      </header></>}>
      <div className="s2-task-detail-layout">
        <section className="s2-task-conversation">
          <TaskTimeline className="s2-task-timeline">
            <p className="s2-prototype-reset">
              【原型说明，正式实现不展示】这项内容没有单独设计过，选择题、确认卡和右侧详情都是通用样式。可以点，也可以直接打字。
              <Button icon="refresh" onClick={onRestart}>重新演示</Button>
              <Button onClick={() => navigate(scene === "batch" ? "/tasks/task-generic" : "/tasks/task-generic?state=batch")}>{scene === "batch" ? "换成单条内容" : "换成多条内容"}</Button>
            </p>
            <UserMessage time="今天 10:20">{content.goal}</UserMessage>
            <HunterReply markdown={content.intro} />
            {messages.map((message, index) => message.role === "user"
              ? <UserMessage key={index} time="刚刚">{message.text}</UserMessage>
              : <HunterReply key={index} markdown={message.text} />)}
            <div className="s2-markdown-action-row">
              <Button size="sm" icon="file" onClick={() => { setViewed(null); setPanel("details"); }}>查看详细内容{current.items.length > 1 ? `（${current.items.length}）` : ""}</Button>
              <Button size="sm" icon="search" onClick={() => setPanel("evidence")}>查看来源证据</Button>
            </div>
            {stage === "question" ? (
              <TaskQuestion
                key={round}
                questionKey={`${taskId}-${scene}-${round}`}
                {...content.question}
                onAnswer={answer}
                onSkip={() => skip("暂不回答")}
              />
            ) : null}
            {stage === "confirm" ? (
              <TaskExecutionApproval
                key={approvalKey}
                requestKey={approvalKey}
                action="general"
                scope={contentScope(content.operation, current.items, edited)}
                excluded={content.excluded}
                excludedUnit="项"
                boundary="只执行以上内容，其他资料不变，也不对外联系。"
                authMode={authMode}
                hasUnsentChanges={Boolean(composer.trim() || attachments.length)}
                onApprove={(_, event) => confirm(`已点击：${event.label}`)}
                onDecline={(_, event) => decline(`已点击：${event.label}`)}
              />
            ) : null}
          </TaskTimeline>
          <div className="s2-task-composer-dock">
            <TaskActivity plan={[{ id: "run", title: "等待处理", status: needsInput ? "waiting-user" : "done" }]} />
            <Composer
              value={composer}
              onChange={setComposer}
              onSend={send}
              authMode={authMode}
              onAuthChange={setAuthMode}
              attachments={attachments}
              onAttachmentsChange={setAttachments}
              placeholder="可以回答、追问、调整内容，或直接回复确认"
            />
          </div>
        </section>
      </div>
    </TaskReadingWorkspace>
  );
}
