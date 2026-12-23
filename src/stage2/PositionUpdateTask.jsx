import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { Button, IconButton, Modal, useToast } from "../stage1/ui";
import { Composer, HunterReply, TaskActivity, UserMessage } from "./automation-ui";
import { TaskAreaNav } from "./TaskAreaNav";
import { TaskReadingWorkspace } from "./TaskReadingWorkspace";
import { TaskTimeline } from "./TaskConversation";
import { executionApprovalKey, TaskExecutionApproval } from "./TaskExecutionApproval";
import { TaskInputBadge, useTaskInputReminder } from "./TaskInputBadge";
import { useTaskPresentation } from "./task-presentation-store";
import { nods, pendingReply, resumesDeclined } from "./typed-reply";
import { TASK_DEMO_STAGE_MS } from "./task-timing";
import { getOpportunityPermission, getOpportunitySnapshot, runOpportunityCommand, useOpportunityState } from "../stage4/opportunity-store";
import {
  answerAboutPosition,
  baseline,
  changeLines,
  colleagueSalary,
  conflictingFields,
  conflictRows,
  positionUpdateId,
  rematchTitle,
  replyToPositionDraft,
  requested,
} from "./position-update-dialogue";

const goal = "把灵巧手结构工程师的年薪改成 90–120 万，工作地点加上上海。改好后按新要求重新匹配一次人选。";
const scenes = ["changed", "checking", "checking-missing"];
const source = (label) => ({ id: "task-update-position", kind: "task", label });
const findPosition = () => getOpportunitySnapshot().positions.find((item) => item.id === positionUpdateId);
const sessionKey = (scene) => `hunter-position-update-${scene}`;
const pick = (position) => ({ salary: position.salary || "", location: position.location || "" });

function savePosition(patch, label) {
  const position = findPosition();
  runOpportunityCommand("position.update", { id: position.id, expectedVersion: position.version, patch, source: source(label) });
}

// Every scene starts from the same saved position, whichever scene was opened before.
function restoreBaseline() {
  const position = findPosition();
  if (!position.deletedAt && !getOpportunityPermission() && Object.keys(baseline).some((field) => (position[field] || "") !== baseline[field]))
    savePosition(baseline, "恢复示例资料");
}

const newSession = () => ({
  messages: [],
  draft: { kind: "update", version: 1, patch: requested, before: baseline, edited: [], conflict: false },
  queued: true,
  verification: "",
  simulated: false,
  checks: 0,
});

function readSession(key) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) || "null");
    if (saved?.messages && "draft" in saved) return saved;
  } catch { /* An unreadable demo session starts again. */ }
  return newSession();
}

export function PositionUpdateTask({ taskId }) {
  const [params] = useSearchParams();
  const scene = scenes.includes(params.get("state")) ? params.get("state") : "default";
  const [round, setRound] = useState(0);
  const restart = () => {
    sessionStorage.removeItem(sessionKey(scene));
    setRound((value) => value + 1);
  };
  // A new key also cancels a turn that is still being processed, so it cannot act on the restarted demo.
  return <PositionUpdateConversation key={`${scene}-${round}`} taskId={taskId} scene={scene} onRestart={restart} />;
}

function PositionUpdateConversation({ taskId, scene, onRestart }) {
  const storageKey = sessionKey(scene);
  const navigate = useNavigate();
  const notify = useToast();
  const presentation = useTaskPresentation();
  const opportunityState = useOpportunityState();
  const position = opportunityState.positions.find((item) => item.id === positionUpdateId);
  const [resumed] = useState(() => sessionStorage.getItem(storageKey) !== null);
  const [session, setSession] = useState(() => readSession(storageKey));
  const [composer, setComposer] = useState("");
  const [attachments, setAttachments] = useState([]);
  const [authMode, setAuthMode] = useState("confirm");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const latest = useRef(session);
  const { messages, draft, queued, verification } = session;
  const needsInput = Boolean(draft) && verification !== "checking";
  useTaskInputReminder(taskId, needsInput);
  useEffect(() => { if (!resumed) restoreBaseline(); }, [resumed]);

  const update = (patch) => {
    latest.current = { ...latest.current, ...patch };
    sessionStorage.setItem(storageKey, JSON.stringify(latest.current));
    setSession(latest.current);
  };
  const say = (text, reply, patch = {}) =>
    update({ ...patch, messages: [...latest.current.messages, ...(text ? [{ role: "user", text }] : []), ...(reply ? [{ role: "hunter", text: reply }] : [])] });

  const savedReply = (patch, before, lead = "岗位资料已保存。") =>
    `${lead}\n\n${changeLines(patch, before).map((line) => `- ${line}`).join("\n")}\n\n[查看岗位](#/positions/${positionUpdateId})`;
  const afterSave = () => latest.current.queued ? { kind: "rematch", version: 1 } : null;

  // The outcome of a submitted request is looked up by its request number; it is never sent twice.
  useEffect(() => {
    if (verification !== "checking") return undefined;
    const timer = setTimeout(() => {
      const { draft: pending, checks } = latest.current;
      if (scene === "checking-missing" && !checks) { update({ verification: "unavailable", checks: 1 }); return; }
      if (scene === "checking-missing") { update({ verification: "missing" }); return; }
      say("", savedReply(pending.patch, pending.before, "已核对，刚才的修改已经保存，没有重复执行。"), { draft: afterSave(), queued: false, verification: "" });
    }, TASK_DEMO_STAGE_MS);
    return () => clearTimeout(timer);
  }, [verification]);

  const confirm = (text) => {
    const { draft: shown, simulated } = latest.current;
    // Confirming the conflict card accepts the current values as the new starting point.
    const pending = shown.conflict ? { ...shown, before: shown.base } : shown;
    if (authMode === "analysis") {
      say(text, "当前是仅分析，没有执行。这份内容还保留着；把授权模式切换为“执行前确认”后，可以继续确认。");
      return;
    }
    if (pending.kind === "rematch") {
      const running = findPosition().processing?.some((item) => item.type === "matching" && item.status === "running");
      if (!running) runOpportunityCommand("position.match", { id: positionUpdateId, phase: "start" });
      say(text, `已开始按新要求匹配人选，不会联系候选人，也不改变任何人的推进阶段。\n\n[查看匹配进度](#/positions/${positionUpdateId}?tab=matching)`, { draft: null });
      return;
    }
    if (scene === "changed" && !simulated) {
      // Somebody else saves the same position while this card is waiting.
      savePosition({ salary: colleagueSalary }, "岗位页手动修改");
      update({ simulated: true });
    }
    const current = findPosition();
    if (conflictingFields(pending, current).length) {
      say(text, "没有保存。这份草稿整理好以后，岗位的年薪又被改过，请按现在的资料重新核对。\n\n只想改工作地点的话，可以回复“年薪按现在的”。", {
        draft: { ...pending, version: pending.version + 1, base: pick(current), conflict: true, edited: [] },
      });
      return;
    }
    if (scene.startsWith("checking") && !simulated) {
      // The connection drops after the request is sent, so the page does not know the outcome yet.
      if (scene === "checking") savePosition(pending.patch, "任务确认后保存");
      say(text, "", { verification: "checking", simulated: true });
      return;
    }
    savePosition(pending.patch, "任务确认后保存");
    say(text, savedReply(pending.patch, pending.before), { draft: afterSave(), queued: false, verification: "" });
  };

  const decline = (text) => {
    const { draft: pending } = latest.current;
    if (pending.kind === "rematch") {
      say(text, "好的，这次不重新匹配，已有的匹配结果保持不变。", { draft: null, declined: { kind: "rematch", version: pending.version } });
      return;
    }
    // What was declined stays available, so saying what was wrong continues from it instead of starting over.
    say(text, `好的，这次不保存，岗位资料保持不变。${latest.current.queued ? "重新匹配也不再进行，因为它依赖这次修改。" : ""}\n\n如果是内容不对，直接说改哪里，我会接着改。`, {
      draft: null, declined: { kind: "update", version: pending.version, patch: pending.patch, queued: latest.current.queued }, queued: false, verification: "",
    });
  };

  const send = (text, files) => {
    setComposer("");
    setAttachments([]);
    const { draft: pending, verification: outcome } = latest.current;
    const shown = [text, ...files.map((file) => file.name)].filter(Boolean).join("\n");
    const { declined } = latest.current;
    if (!pending && declined && !files.length) {
      if (nods(text)) { say(shown, declined.kind === "rematch" ? "好的，没有重新匹配。" : "好的，岗位资料保持不变。"); return; }
      if (resumesDeclined(text, declined.kind)) {
        say(shown, `已重新打开刚才的内容，还没有${declined.kind === "rematch" ? "开始匹配" : "保存"}，请核对。`, {
          draft: declined.kind === "rematch" ? { kind: "rematch", version: declined.version + 1 }
            : { kind: "update", version: declined.version + 1, patch: declined.patch, before: pick(findPosition()), edited: [], conflict: false },
          declined: null, queued: Boolean(declined.queued),
        });
        return;
      }
    }
    const revived = !pending && declined && declined.kind !== "rematch" && !files.length
      ? replyToPositionDraft(text, { ...declined, kind: "update" }, pick(findPosition())) : null;
    if (revived?.action === "edit" && Object.keys(revived.patch).length) {
      say(shown, "已接着刚才的内容调整，还没有保存，请核对。", {
        draft: { kind: "update", version: declined.version + 1, patch: revived.patch, before: pick(findPosition()), edited: revived.edited, conflict: false },
        declined: null, queued: declined.queued,
      });
      return;
    }
    if (!pending) { say(shown, "补充要求已保留在这个任务里，没有改动岗位资料。"); return; }
    const answer = files.length ? { action: "other" } : replyToPositionDraft(text, pending, pick(findPosition()));
    if (answer.action === "question") { say(shown, answerAboutPosition(text, findPosition())); return; }
    if (["checking", "unavailable"].includes(outcome)) { say(shown, "上一次提交的结果还在核对，核对结束前不会再次保存，也不能修改这份内容。"); return; }
    if (answer.action === "confirm") confirm(shown);
    else if (answer.action === "decline") decline(shown);
    else if (["wait", "unsure"].includes(answer.action)) say(shown, pendingReply(text, pending.kind));
    else if (answer.action === "edit") {
      if (!Object.keys(answer.patch).length) { say(shown, "这样就没有需要保存的修改了，岗位资料保持不变。", { draft: null, queued: false, verification: "" }); return; }
      say(shown, "已按你的要求调整，还没有保存，请核对新的内容。", {
        draft: { kind: "update", version: pending.version + 1, patch: answer.patch, before: pick(findPosition()), edited: answer.edited, conflict: false }, verification: "",
      });
    } else say(shown, `好的，这条要求会单独处理。${pending.kind === "update" ? "岗位资料的修改还没有保存" : "重新匹配还没有开始"}，仍在下面等你确认，不影响你先做别的。\n\n> 【原型说明，正式实现不展示】本地演示不实际执行这条新要求。`);
  };

  const approvalKey = draft ? executionApprovalKey(taskId, [draft.kind, draft.version]) : "";
  const place = `岗位：${position.company} · ${position.name}`;
  const card = !draft ? null : draft.kind === "rematch" ? {
    action: "rematch",
    scope: [place, "范围：人才库中的候选人，已经排除的人不参与。"],
    boundary: "只更新匹配结果，不联系候选人，不改变已有的推进阶段。",
  } : {
    action: "update",
    title: draft.conflict ? "岗位资料有变化，仍按你的修改保存？" : undefined,
    scope: draft.conflict ? [place] : [place, ...changeLines(draft.patch, draft.before).map((text, index) =>
      draft.edited.includes(Object.keys(draft.patch)[index]) ? { text, tag: "刚调整" } : text)],
    conflict: draft.conflict ? conflictRows(draft, position) : null,
    approveLabel: draft.conflict ? "仍按我的修改保存" : undefined,
    declineLabel: draft.conflict ? "保留现在的内容" : undefined,
    boundary: "只保存以上内容，其他岗位资料不变。",
    pendingNext: queued ? `${rematchTitle}。` : "",
  };
  const plan = [{ id: "write", title: "等待确认", status: draft ? "waiting-user" : "done" }];

  return (
    <TaskReadingWorkspace taskId={taskId} resumeHistory={resumed} header={<><TaskAreaNav value="tasks" />
      <header className="s2-detail-header">
        <button type="button" onClick={() => navigate("/tasks")}>
          <Icon name="chevronLeft" />
          返回全部任务
        </button>
        <div>
          <h1>{presentation[taskId]?.title || "更新灵巧手岗位的年薪和地点"}</h1>
          <p>关联：{position.company} · {position.name}</p>
        </div>
        <div>
          <TaskInputBadge needsInput={needsInput} />
          <IconButton icon="trash" label="删除任务" onClick={() => setDeleteOpen(true)} />
        </div>
      </header></>}>
      <div className="s2-task-detail-layout">
        <section className="s2-task-conversation">
          <TaskTimeline className="s2-task-timeline">
            <p className="s2-prototype-reset">
              【原型说明，正式实现不展示】可以点按钮，也可以直接打字。
              <Button icon="refresh" onClick={onRestart}>重新演示</Button>
            </p>
            <UserMessage time="今天 10:12">{goal}</UserMessage>
            <HunterReply markdown="整理出两处修改，还没有保存。重新匹配要等岗位资料保存后再进行，到时会另外请你确认。" />
            {messages.map((message, index) => message.role === "user"
              ? <UserMessage key={index} time="刚刚">{message.text}</UserMessage>
              : <HunterReply key={index} markdown={message.text} />)}
            {card ? (
              <TaskExecutionApproval
                key={approvalKey}
                requestKey={approvalKey}
                {...card}
                authMode={authMode}
                hasUnsentChanges={Boolean(composer.trim() || attachments.length)}
                disabledReason={getOpportunityPermission() ? "当前工作空间不能执行写入。" : position.deletedAt ? "这个岗位已在回收站，恢复后才能继续。" : ""}
                verification={verification}
                onVerify={() => update({ verification: "checking" })}
                onApprove={(_, event) => confirm(`已点击：${event.label}`)}
                onDecline={(_, event) => decline(`已点击：${event.label}`)}
              />
            ) : null}
          </TaskTimeline>
          <div className="s2-task-composer-dock">
            <TaskActivity plan={plan} />
            <Composer
              value={composer}
              onChange={setComposer}
              onSend={send}
              authMode={authMode}
              onAuthChange={setAuthMode}
              attachments={attachments}
              onAttachmentsChange={setAttachments}
              placeholder="可以追问、调整内容，或直接回复确认"
            />
          </div>
        </section>
      </div>
      <Modal
        open={deleteOpen}
        close={() => setDeleteOpen(false)}
        title="删除任务"
        description="任务将进入回收站，30 天内可以恢复。"
        footer={
          <>
            <Button tone="secondary" onClick={() => setDeleteOpen(false)}>取消</Button>
            <Button tone="danger" onClick={() => { setDeleteOpen(false); navigate("/tasks"); notify("任务已移入回收站", "success"); }}>
              删除并移入回收站
            </Button>
          </>
        }
      >
        <div className="s2-confirm-copy">
          <p>还没有确认的修改不会保存。</p>
          <p>已经保存的岗位资料不会删除。</p>
        </div>
      </Modal>
    </TaskReadingWorkspace>
  );
}
