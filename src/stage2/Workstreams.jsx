import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { Button, IconButton, Modal, useToast } from "../stage1/ui";
import {
  Composer,
  createMarkdownTable,
  DecisionRequest,
  EmailDraftReview,
  HunterReply,
  IdentityConflictReview,
  TaskActivity,
  UserMessage,
} from "./automation-ui";
import {
  candidates,
  evidenceRows,
  internalTasks,
  planSteps,
} from "./data";
import { InspectionPanel } from "./ReviewWorkspace";
import { TaskReadingWorkspace } from "./TaskReadingWorkspace";
import { TaskQuestion, TaskTimeline } from "./TaskConversation";
import { taskInitialStepMs } from "./task-timing";
import { clearTaskPlayback, readCompletedTaskPhase, useTaskPlaybackState } from "./task-playback";
import { TaskResultReader, candidateReadingRows } from "./TaskResultReader";
import { TaskAreaNav } from "./TaskAreaNav";
import { adjustNames, approvalReply, choiceReply, howToResume, nods, pendingReply, resumesDeclined, skipsQuestion } from "./typed-reply";
import { useTaskPresentation } from "./task-presentation-store";
import { TaskInputBadge, useTaskInputReminder } from "./TaskInputBadge";
import { getOpportunityPermission, getOpportunitySnapshot, runOpportunityCommand, useOpportunityState } from "../stage4/opportunity-store";
import { executionApprovalKey, TaskExecutionApproval } from "./TaskExecutionApproval";
import { dialogueActor, stageNameById } from "../stage4/pipeline-relations";
import { sourcingCandidates } from "./recruiting-review-data";
import { blockedItems, draftMarkdown, parsePipelineMessage, readyItems, replyToDraft, resultMarkdown, splitChanged } from "./pipeline-dialogue";

const defaultPrompt =
  "为星澜机器人“具身智能 VLA 算法负责人”岗位做多渠道找人。优先北京，候选人要有机器人学习或多模态策略经验，也要真正做过产品落地和团队管理。本轮先给我 20 位以内值得判断的人选，不要直接联系。";

function CandidateReviewEntry({ onOpen }) {
  return (
    <div className="s2-markdown-action-row">
      <Button tone="primary" icon="users" onClick={onOpen}>
        查看候选人结果（18）
      </Button>
      <small>
        在原对话说明要求，例如“将 85
        分以上的人加入岗位储备，但不选赵星羽”。
      </small>
    </div>
  );
}

export function WorkstreamHeader({
  taskId = "position-vla",
  title = "具身智能 VLA 算法负责人",
  object = "星澜机器人 · 北京",
  status,
  statusTone,
  onReset,
  onArchive,
  onDelete,
  phase,
}) {
  const presentation = useTaskPresentation();
  const needsInput = status === "等待用户";
  useTaskInputReminder(taskId, needsInput);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  useEffect(() => {
    if (!menuOpen) return undefined;
    const close = (event) => {
      if (!menuRef.current?.contains(event.target)) setMenuOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [menuOpen]);
  return (
    <>
      <TaskAreaNav value="tasks" />
      <header className="s2-workstream-header" data-prototype-phase={phase}>
        <div>
          <h1>{presentation[taskId]?.title || title}</h1>
          <small>{object}</small>
        </div>
        <div>
          <TaskInputBadge needsInput={needsInput} />
          <div className="s2-more-wrap" ref={menuRef}>
            <IconButton
              icon="more"
              label="更多任务操作"
              onClick={() => setMenuOpen((open) => !open)}
            />
            {menuOpen ? (
              <div className="s2-more-menu">
                <button
                  type="button"
                  onClick={() => {
                    onReset();
                    setMenuOpen(false);
                  }}
                >
                  <Icon name="refresh" />
                  重新演示本轮流程
                </button>
                {onArchive ? (
                  <button
                    type="button"
                    onClick={() => {
                      onArchive();
                      setMenuOpen(false);
                    }}
                  >
                    <Icon name="folder" />
                    归档任务
                  </button>
                ) : null}
                <button
                  type="button"
                  className="is-danger"
                  onClick={() => {
                    onDelete();
                    setMenuOpen(false);
                  }}
                >
                  <Icon name="trash" />
                  删除任务
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </header>
    </>
  );
}

// Example used by the “对话中推进” prototype entry (#/tasks/position-vla?state=pipeline-dialogue).
const pipelineDialogueExample = "陈楚宁约了一面，梁辰二面过了、进谈薪，周明远客户没通过";
// Some people in the batch cannot be moved yet, and one is moved by somebody else before the confirmation.
const pipelineCheckExample = "陈楚宁约了一面，梁辰二面过了、进谈薪，周明远淘汰，李明约了二面";
const ingestionOptions = [
  { value: "write-only", label: "仅写入", description: "不启动岗位匹配。", match: /(?:仅|只)(?:写入|导入|入库)/, matchNot: /匹配/ },
  { value: "all", label: "写入后匹配全部招聘中岗位", description: "仅匹配成功写入、身份明确的人选。", match: /(?:全部|所有).*岗位/ },
  { value: "selected", label: "写入后匹配具身智能VLA算法负责人岗位", description: "只匹配当前岗位。", match: /VLA|(?:当前|这个|该)岗位/i },
];
// How a decision shows in the conversation: the user's own words when typed, the button when clicked.
const spoken = (event, text) => event?.said || (event ? `已点击：${event.label}` : text);
const pipelineCheckStages = [["candidate-chenchuning", "recommended"], ["candidate-liangchen", "interview-2"], ["candidate-zhoumingyuan", "interview-1"]];
const pipelineExamples = { "pipeline-dialogue": pipelineDialogueExample, "pipeline-check": pipelineCheckExample };

export function AutomationWorkspace() {
  const opportunityState = useOpportunityState();
  const talentResult = opportunityState.positions.find((item) => item.id === "position-vla")?.talentMap;
  const reviewPositionVersion = useRef(opportunityState.positions.find((item) => item.id === "position-vla")?.version).current;
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const notify = useToast();
  const forcedState = params.get("state");
  const completedOnOpen = useRef(readCompletedTaskPhase("hunter-workstream", 5));
  const [phase, setPhase] = useState(() => {
    if (forcedState === "stream-error") return 1;
    if (forcedState === "limited") return 2;
    if (forcedState === "resume-batch") return 3;
    if (forcedState === "merge-conflict") return 4;
    if (forcedState === "review") return 4;
    if (pipelineExamples[forcedState]) return 4;
    if (forcedState === "no-candidate") return 4;
    if (forcedState === "waiting" || forcedState === "candidate-reply")
      return 5;
    return completedOnOpen.current ?? 0;
  });
  const [outputBusy, onOutputBusyChange] = useTaskPlaybackState("hunter-workstream", phase, !forcedState);
  const [paused, setPaused] = useState(
    () =>
      !forcedState &&
      completedOnOpen.current !== null &&
      sessionStorage.getItem("hunter-workstream-paused") === "1",
  );
  const [terminated, setTerminated] = useState(false);
  const [inspection, setInspection] = useState(() => {
    if (!forcedState && completedOnOpen.current === null) return null;
    try {
      const saved = JSON.parse(
        sessionStorage.getItem("hunter-workstream-inspection") || "null",
      );
      return saved?.kind === "task" ? null : saved;
    } catch {
      return null;
    }
  });
  const [reviewOpen, setReviewOpen] = useState(
    () => (forcedState || completedOnOpen.current !== null) && sessionStorage.getItem("hunter-review-open") === "1",
  );
  const [authMode, setAuthMode] = useState(
    () => sessionStorage.getItem("hunter-workstream-auth") || "confirm",
  );
  const [composer, setComposer] = useState(() =>
    pipelineExamples[forcedState]
      ? pipelineExamples[forcedState]
      : sessionStorage.getItem("hunter-workstream-draft") || "",
  );
  // A pending batch of stage moves waiting for 是 / 否 / per-person changes (06 §7.5).
  const [pipelineDraft, setPipelineDraft] = useState(null);
  const colleagueMoved = useRef(false);
  useEffect(() => {
    // The scene changes these three people when it ends, so opening it again puts them back first.
    if (forcedState !== "pipeline-check" || getOpportunityPermission()) return;
    const pipeline = getOpportunitySnapshot().positions.find((item) => item.id === "position-vla")?.pipeline || [];
    const moves = pipelineCheckStages.filter(([id, stage]) => pipeline.some((item) => item.candidateId === id && item.stage !== stage))
      .map(([candidateId, stage]) => ({ candidateId, stage, note: "恢复示例阶段" }));
    if (moves.length) runOpportunityCommand("pipeline.move", { positionId: "position-vla", moves, actor: "原型演示" });
  }, [forcedState]);
  // A batch “加入岗位储备” said in the conversation waits for 是 / 否 too (02 §7.14: list first, then confirm).
  const [reserveDraft, setReserveDraft] = useState(null);
  const [attachments, setAttachments] = useState([]);
  const [userDecisions, setUserDecisions] = useState([]);
  const [planAdjusted, setPlanAdjusted] = useState(
    () =>
      !forcedState &&
      completedOnOpen.current !== null &&
      sessionStorage.getItem("hunter-workstream-plan-adjusted") === "1",
  );
  const [latestPlanRequirement, setLatestPlanRequirement] = useState(
    () =>
      (!forcedState &&
        sessionStorage.getItem("hunter-workstream-plan-requirement")) ||
      "",
  );
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [terminateOpen, setTerminateOpen] = useState(false);
  const [streamStopped, setStreamStopped] = useState(false);
  const [streamError, setStreamError] = useState(
    forcedState === "stream-error",
  );
  const [contactStage, setContactStage] = useState(() => {
    if (forcedState === "waiting") return "waiting";
    if (forcedState === "candidate-reply") return "reply";
    return completedOnOpen.current >= 5 ? sessionStorage.getItem("hunter-workstream-contact-stage") || "idle" : "idle";
  });
  const [ingestionDecision, setIngestionDecision] = useState("");
  const [ingestionDraft, setIngestionDraft] = useState(null);
  // The range that was declined last; its card and the choice above it stay closed until the user asks again.
  const [ingestionDeclined, setIngestionDeclined] = useState(null);
  const [ingestionSkipped, setIngestionSkipped] = useState(false);
  const ingestionClosed = !ingestionDraft && !ingestionDecision && (Boolean(ingestionDeclined) || ingestionSkipped);
  const [localError, setLocalError] = useState(forcedState === "error");
  const scrollRef = useRef(null);
  const initialScroll = useRef(null);
  const prompt =
    sessionStorage.getItem("hunter-new-workstream-prompt") || defaultPrompt;

  // Messages after this position are about the email draft. `null` means there is no draft yet.
  const [mailFrom, setMailFrom] = useState(() => (["authorization", "declined"].includes(contactStage) ? 0 : null));
  const [mailCount, setMailCount] = useState(3);
  useEffect(() => {
    if (forcedState === "stream-error") {
      setPhase(1);
      setPaused(false);
      setStreamError(true);
      setStreamStopped(false);
    } else if (forcedState === "limited") {
      setPhase(2);
      setPaused(false);
      setStreamError(false);
      setStreamStopped(false);
    } else if (forcedState === "resume-batch") {
      setPhase(3);
    } else if (forcedState === "candidate-ingestion") {
      setPhase(3);
    } else if (forcedState === "merge-conflict") {
      setPhase(4);
    } else if (forcedState === "review" || pipelineExamples[forcedState]) {
      setPhase(4);
    } else if (forcedState === "waiting") {
      setPhase(5);
      setContactStage("waiting");
    } else if (forcedState === "candidate-reply") {
      setPhase(5);
      setContactStage("reply");
    } else if (forcedState === "error") {
      setPhase(3);
      setLocalError(true);
    }
  }, [forcedState]);

  useEffect(() => {
    if (forcedState && forcedState !== "stream-error") return undefined;
    if (paused || terminated || streamStopped || streamError || outputBusy || phase >= 4)
      return undefined;
    const timer = window.setTimeout(
      () => setPhase((current) => current + 1),
      taskInitialStepMs(phase),
    );
    return () => window.clearTimeout(timer);
  }, [forcedState, paused, phase, streamError, streamStopped, terminated, outputBusy]);

  useEffect(() => {
    sessionStorage.setItem("hunter-workstream-draft", composer);
  }, [composer]);

  useEffect(() => {
    sessionStorage.setItem(
      "hunter-workstream-inspection",
      JSON.stringify(inspection),
    );
  }, [inspection]);

  useEffect(() => {
    sessionStorage.setItem("hunter-review-open", reviewOpen ? "1" : "0");
  }, [reviewOpen]);

  useEffect(() => {
    sessionStorage.setItem("hunter-workstream-auth", authMode);
  }, [authMode]);

  useEffect(() => {
    sessionStorage.setItem("hunter-workstream-contact-stage", contactStage);
  }, [contactStage]);

  useEffect(() => {
    if (!forcedState) {
      sessionStorage.setItem("hunter-workstream-paused", paused ? "1" : "0");
      sessionStorage.setItem(
        "hunter-workstream-plan-adjusted",
        planAdjusted ? "1" : "0",
      );
      sessionStorage.setItem(
        "hunter-workstream-plan-requirement",
        latestPlanRequirement,
      );
    }
  }, [forcedState, latestPlanRequirement, paused, planAdjusted]);

  useEffect(() => {
    const key = forcedState || "initial";
    if (phase > 0 && initialScroll.current !== key) {
      initialScroll.current = key;
      scrollRef.current?.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: "instant",
      });
    }
  }, [forcedState, phase]);

  const resetDemo = () => {
    clearTaskPlayback("hunter-workstream");
    completedOnOpen.current = null;
    setPhase(0);
    setPaused(false);
    setTerminated(false);
    setInspection(null);
    setReviewOpen(false);
    setUserDecisions([]);
    setPlanAdjusted(false);
    setLatestPlanRequirement("");
    setStreamStopped(false);
    setStreamError(false);
    setContactStage("idle");
    setLocalError(false);
    sessionStorage.removeItem("hunter-workstream-phase");
    sessionStorage.removeItem("hunter-workstream-draft");
    sessionStorage.removeItem("hunter-workstream-inspection");
    sessionStorage.removeItem("hunter-review-open");
    sessionStorage.removeItem("hunter-workstream-paused");
    sessionStorage.removeItem("hunter-workstream-plan-adjusted");
    sessionStorage.removeItem("hunter-workstream-plan-requirement");
    sessionStorage.removeItem("hunter-workstream-contact-stage");
    notify("已从第一条输入重新演示", "info");
  };

  const completeDecision = (text, result, decisionEvent) => {
    setUserDecisions((items) => [...items, { text: spoken(decisionEvent, text), result, decisionEvent }]);
    setPhase(5);
    setReviewOpen(false);
    setInspection(null);
    setPlanAdjusted(false);
    setLatestPlanRequirement("");
    setPaused(false);
    // Confirming one thing must not drop an email that is still waiting, declined or already sent.
    setContactStage((current) => ["authorization", "declined", "waiting"].includes(current) ? current : "scope");
  };

  const applyCandidateReview = (selected, text, summary, event) => {
    try {
      const result = runOpportunityCommand("recruiting.legacy-review", { positionId: "position-vla", taskId: "position-vla", reviewIds: selected, authMode, expectedVersion: reviewPositionVersion });
      completeDecision(text, `已应用审核决定：${summary || `${result.candidateIds.length} 位候选人已加入或保留在岗位流程`}。已有推进阶段不会回退；未选择的人选继续保留在本轮审核结果中，尚未对外联系。\n\n[查看岗位储备](#/positions/position-vla?tab=pipeline)`, event);
      return true;
    } catch (error) { notify(error.message, "danger"); return false; }
  };

  const reply = (text, result, decisionEvent) => {
    setUserDecisions((items) => [...items, { text: spoken(decisionEvent, text), result, decisionEvent }]);
    setComposer("");
    setAttachments([]);
  };

  // Lists who would be added and who already has a stage before writing anything.
  const draftReserve = (text, people, excludedNames, opening) => {
    if (!people.length) {
      setReserveDraft(null);
      reply(text, "名单里已经没有人选了，这次不加入，审核结果保持原样。");
      return;
    }
    const position = opportunityState.positions.find((item) => item.id === "position-vla");
    const lines = people.map((person) => {
      const assetId = sourcingCandidates.find((item) => item.reviewId === person.id)?.id;
      const stage = position?.pipeline.find((entry) => entry.candidateId === assetId)?.stage;
      return `- ${person.name} · ${person.score} 分 · ${stage ? `已在${stageNameById[stage] || stage}，保持原阶段` : "加入储备"}`;
    });
    const kept = lines.filter((line) => line.includes("保持原阶段")).length;
    setReserveDraft({
      ids: people.map((person) => person.id),
      excludedNames,
      summary: `${excludedNames.length ? `未选择${excludedNames.join("、")}，` : ""}新增 ${people.length - kept} 位岗位储备并同步人才梳理，${kept} 位保持原阶段；未发送联系消息`,
    });
    reply(text, `${opening}：\n\n${lines.join("\n")}\n\n本次新增 ${people.length - kept} 位储备，${kept} 位保持原阶段。回复“是”就执行，也可以点击下方按钮，或继续说明要增减哪几位。`);
  };

  // Stage moves said in the conversation: draft first, write only after the user confirms (02 §7.14).
  const handlePipelineMessage = (text, throwErrors = false, event) => {
    const position = opportunityState.positions.find((item) => item.id === "position-vla");
    if (pipelineDraft) {
      const answer = replyToDraft(text, pipelineDraft);
      if (answer.action === "decline") {
        setPipelineDraft(null);
        reply(text, "好的，这次不改，岗位流程保持原样。", event);
        return true;
      }
      if (answer.action === "redraft") {
        if (!answer.draft.items.length) {
          setPipelineDraft(null);
          reply(text, "好的，这几位都先不动，岗位流程保持原样。");
          return true;
        }
        setPipelineDraft(answer.draft);
        reply(text, draftMarkdown(answer.draft, position.name));
        return true;
      }
      if (answer.action === "apply") {
        const excluded = blockedItems({ items: answer.items });
        const wanted = readyItems({ items: answer.items }).filter((item) => item.add || item.from !== item.stage);
        if (excluded.length && !wanted.length) {
          reply(text, "还没有执行：这几位都还不能改，原因见下方。", event);
          return true;
        }
        let items = wanted, skipped = [];
        try {
          if (authMode === "analysis") throw Error("当前仅分析，没有执行岗位流程更新。");
          if (forcedState === "pipeline-check" && !colleagueMoved.current) {
            // Somebody else moves one of these people on the board while the card is waiting.
            colleagueMoved.current = true;
            if (position.pipeline.find((item) => item.candidateId === "candidate-liangchen")?.stage === "interview-2")
              runOpportunityCommand("pipeline.move", { positionId: position.id, moves: [{ candidateId: "candidate-liangchen", stage: "joined", note: "已办理入职" }], actor: "岗位页手动调整" });
          }
          ({ items, skipped } = splitChanged(wanted, getOpportunitySnapshot().positions.find((item) => item.id === position.id).pipeline));
          const additions = items.filter((item) => item.add).map((item) => item.candidateId);
          if (additions.length)
            runOpportunityCommand("pipeline.add", { positionId: position.id, candidateIds: additions });
          if (items.length)
            runOpportunityCommand("pipeline.move", {
              positionId: position.id,
              moves: items.map((item) => ({ candidateId: item.candidateId, stage: item.stage, note: item.note })),
              actor: dialogueActor,
              taskId: "position-vla",
            });
        } catch (error) {
          notify(error.message, "danger");
          if (throwErrors) throw error;
          return true;
        }
        setPipelineDraft(null);
        reply(text, resultMarkdown(items, answer.held, position.id, position.name, [...skipped, ...excluded.map((item) => ({ name: item.name, reason: item.blocked }))]), event);
        return true;
      }
      const known = new Set(pipelineDraft.items.map((item) => item.candidateId));
      const added = parsePipelineMessage(text, position).filter((item) => !known.has(item.candidateId));
      if (added.length) {
        const next = { ...pipelineDraft, items: [...pipelineDraft.items.map((item) => ({ ...item, edited: false })), ...added.map((item) => ({ ...item, edited: true }))] };
        setPipelineDraft(next);
        reply(text, draftMarkdown(next, position.name));
        return true;
      }
      const kept = /85|八十五/.test(text) ? "" : pendingReply(text, "pipeline");
      if (!kept) return false;
      reply(text, kept);
      return true;
    }
    const items = parsePipelineMessage(text, position);
    if (!items.length) return false;
    const draft = { positionId: position.id, items };
    setPipelineDraft(draft);
    reply(text, draftMarkdown(draft, position.name));
    return true;
  };

  const send = (text, files, event) => {
    if (forcedState === "candidate-ingestion" && !ingestionDecision && !files.length) {
      const action = ingestionDraft === "write-only" ? "import" : "import-match";
      const answer = ingestionDraft ? approvalReply(text, action) : "";
      if (answer === "confirm") {
        if (authMode === "analysis") { reply(text, "当前仅分析，没有写入或匹配。这份范围还保留着，切换为“执行前确认”后可以继续确认。", event); return; }
        setIngestionDecision(ingestionDraft); setIngestionDraft(null);
        reply(text, "本版本地演示范围已确认，身份未明确的记录仍保留。真实写入、匹配与逐对象回执尚未接入。", event); return;
      }
      if (answer === "decline") {
        setIngestionDeclined(ingestionDraft);
        setIngestionDraft(null);
        reply(text, `好的，这批资料先不导入，原始文件和解析结果保留。${howToResume(action, true)}也可以换一个处理范围。`, event); return;
      }
      if (ingestionClosed) {
        const last = ingestionDeclined === "write-only" ? "import" : "import-match";
        if (nods(text) || approvalReply(text, last) === "decline") { reply(text, "好的，这批资料没有导入，原始文件和解析结果都保留着。"); return; }
        if (ingestionDeclined && resumesDeclined(text, last)) {
          setIngestionDraft(ingestionDeclined); setIngestionDeclined(null);
          reply(text, "已重新打开刚才的处理范围，还没有导入。核对后回复“是”，或说明要改哪里。"); return;
        }
      }
      const reading = choiceReply(text, ingestionOptions);
      const option = reading?.values[0];
      if (!option) {
        if (!ingestionDraft && skipsQuestion(text)) setIngestionSkipped(true);
        reply(text, !ingestionDraft && skipsQuestion(text) ? "好的，这批资料先不处理，原始文件和解析结果都保留。需要时直接说明处理范围。" : pendingReply(text, action) || (ingestionDraft
          ? "好的，这条要求会单独处理。这批资料还没有导入，下面的范围仍在等你确认。"
          : "请说明本批仅写入，还是成功写入后匹配全部招聘中岗位或指定岗位。当前没有执行；本地演示不解析未声明的额外范围。"));
        return;
      }
      setIngestionDraft(option); setIngestionDeclined(null); setIngestionSkipped(false);
      reply(text, `### 待确认的本批处理范围\n\n对象：12份简历中的9位新候选人与2位资料补充建议；身份有冲突的1位不提前写入或匹配。\n\n后续：${option === "write-only" ? "仅写入，不启动匹配" : option === "all" ? "成功写入后匹配全部8个招聘中岗位" : "成功写入后匹配当前具身智能VLA算法负责人岗位"}。本地模拟尚未真实写入；请确认或修改。${event?.extra || reading.extra ? "\n\n另外提到的要求已记下，先处理这批资料的导入范围。" : ""}`, event); return;
    }
    const attachmentText = files.length
      ? `；附带 ${files.map((file) => file.name).join("、")}`
      : "";
    if (reserveDraft && files.length) setReserveDraft(null);
    else if (reserveDraft) {
      const answer = approvalReply(text, "reserve");
      if (answer === "confirm") {
        if (applyCandidateReview(reserveDraft.ids, text, reserveDraft.summary)) setReserveDraft(null);
        setComposer("");
        return;
      }
      if (answer === "decline") {
        setReserveDraft(null);
        reply(text, "好的，这次不加入，审核结果保持原样。", event);
        return;
      }
      if (!parsePipelineMessage(text, opportunityState.positions.find((item) => item.id === "position-vla")).length && !/85|八十五/.test(text)) {
        const included = candidates.filter((person) => reserveDraft.ids.includes(person.id));
        const next = adjustNames(text, included, candidates);
        if (next) {
          const left = candidates.filter((person) => !next.includes(person) && (included.includes(person) || reserveDraft.excludedNames.includes(person.name)));
          draftReserve(text, next, left.map((person) => person.name), `名单已调整，现在是 ${next.length} 位`);
          return;
        }
        const kept = pendingReply(text, "reserve");
        if (kept) { reply(text, kept); return; }
      }
      // Anything else is handled as usual below. The draft stays until a new range replaces it.
    }
    if (!files.length && handlePipelineMessage(text, false, event)) return;
    if (phase < 4) {
      setUserDecisions((items) => [
        ...items,
        {
          text: `${text}${attachmentText}`,
          result:
            "已记录新信息，并暂停受影响的候选人匹配步骤。Hunter 将先说明影响范围，再局部重做。",
        },
      ]);
      setPaused(true);
      setPlanAdjusted(true);
      setLatestPlanRequirement(`${text}${attachmentText}`);
    } else if (/85|八十五/.test(text)) {
      const omitted = /赵星羽/.test(text);
      const people = candidates.filter((person) => person.score >= 85 && (!omitted || person.name !== "赵星羽"));
      draftReserve(`${text}${attachmentText}`, people, omitted ? ["赵星羽"] : [], `已核对 85 分以上的 ${people.length} 位人选${omitted ? "（未选择赵星羽）" : ""}`);
      return;
    } else if (contactStage === "waiting") {
      setUserDecisions((items) => [
        ...items,
        {
          text: `${text}${attachmentText}`,
          result:
            "已收到候选人回复或新资料。我会先展示档案变化与合并结果，再只重做受影响的身份检查和岗位匹配。",
        },
      ]);
      setContactStage("reply");
    } else if (/联系|沟通|邮件/.test(text)) {
      setUserDecisions((items) => [
        ...items,
        {
          text: `${text}${attachmentText}`,
          result:
            "已整理联系范围并生成邮件草稿。邮件不会自动发送，请先确认收件人、主题和正文。",
        },
      ]);
      if (!["authorization", "declined"].includes(contactStage)) setMailFrom(userDecisions.length + 1);
      setContactStage("authorization");
    } else {
      setUserDecisions((items) => [
        ...items,
        {
          text: `${text}${attachmentText}`,
          result:
            reserveDraft || pipelineDraft
              ? "好的，这条要求会单独处理。下面的内容还没有执行，仍在等你确认，不影响你先做别的。"
              : "我已记录这项决定。当前描述仍涉及多个候选人范围，我会保留审核结果，并在执行前明确列出将受影响的人选和动作。",
        },
      ]);
    }
    setComposer("");
    setAttachments([]);
  };

  const plan = planSteps.map((step, index) => {
    let status = "pending";
    if (phase >= 5) status = "done";
    else if (phase >= 4) status = index < 4 ? "done" : "waiting-user";
    else if (phase === 3)
      status = index < 2 ? "done" : index === 2 ? "running" : "pending";
    else if (phase === 2)
      status = index < 1 ? "done" : index === 1 ? "running" : "pending";
    else if (phase === 1) status = index === 0 ? "running" : "pending";

    // Nothing runs after the user decided not to import.
    if (ingestionClosed && status === "running") status = "pending";
    if (paused && status === "running") {
      status = planAdjusted ? "adjusted" : "paused";
    }

    return {
      ...step,
      status,
      statusDetail:
        status === "adjusted"
          ? "新增信息只影响当前步骤；已完成步骤和已有结果继续保留。"
          : status === "paused"
            ? "当前检查点和已有结果已保留，继续后从该步骤恢复。"
            : status === "waiting-user"
              ? "等待审核决定后再检查后续动作和授权。"
              : undefined,
    };
  });

  const planUpdate = planAdjusted
    ? {
        title: "计划已根据新信息调整",
        detail:
          "保留已经完成的步骤，只暂停并重做受影响的当前步骤；继续后从此检查点推进。",
        requirement: latestPlanRequirement,
        changes: [
          {
            title: "候选人召回范围",
            detail: "按补充要求增量查找受影响的人选，不重复已经完成的检索。",
          },
          {
            title: "补全、查重与匹配门禁",
            detail: "只对新增或受影响的人选重新处理，并重新合并审核结果。",
          },
        ],
        unchanged: "本轮最多 20 位、北京优先、先审核且不直接联系。",
        time: "刚刚",
        tone: "warning",
      }
    : paused
      ? {
          title: "计划已暂停",
          detail:
            "当前步骤、检查点和已有结果均已保留，继续后不会重复已完成步骤。",
          time: "刚刚",
          tone: "warning",
        }
      : phase >= 5
        ? {
            title: "用户决定已应用",
            detail: "候选人处理结果已保留，外部联系继续停在授权检查点。",
            time: "刚刚",
            tone: "info",
          }
        : phase >= 4
          ? {
              title: "计划进入候选人审核节点",
              detail: "召回、补全、查重和门禁已完成，等待用户决定处理范围。",
              time: "09:08",
              tone: "info",
            }
          : phase >= 3
            ? {
                title: "并行召回已完成",
                detail: "计划继续执行候选人补全、身份查重和匹配门禁。",
                time: "09:05",
                tone: "info",
              }
            : phase >= 2
              ? {
                  title: "岗位边界已确认",
                  detail:
                    "系统候选人、知识图谱和公开资料检索已经开始；用户上传的新简历会随时并入当前任务。",
                  time: "09:02",
                  tone: "info",
                }
              : null;

  const reservePosition = opportunityState.positions.find(item => item.id === "position-vla");
  const reservePeople = (reserveDraft?.ids || []).map(id => {
    const person = candidates.find(item => item.id === id);
    const assetId = sourcingCandidates.find(item => item.reviewId === id)?.id;
    return { name: person?.name || id, stage: reservePosition?.pipeline.find(item => item.candidateId === assetId)?.stage };
  });
  const reserveNew = reservePeople.filter(person => !person.stage);
  const reserveKept = reservePeople.filter(person => person.stage);
  const decisionThread = (items, start) => items.map((decision, index) => (
    <div className="s2-decision-thread" key={`${decision.text}-${start + index}`}>
      <UserMessage time="刚刚">{decision.text}</UserMessage>
      <HunterReply markdown={decision.result} />
    </div>
  ));
  const approvalDraft = ingestionDraft ? { kind: "ingestion", action: ingestionDraft === "write-only" ? "import" : "import-match", value: ingestionDraft, scope: ["新建 9 位候选人，补充 2 位已有候选人的资料；1 位身份冲突资料不写入、不参与匹配。", ingestionDraft === "write-only" ? "仅写入候选人资产，不启动匹配。" : ingestionDraft === "all" ? "成功写入的 11 位匹配全部 8 个招聘中岗位。" : "成功写入的 11 位匹配当前具身智能 VLA 算法负责人岗位。"] } : reserveDraft ? { kind: "reserve", action: "reserve", value: reserveDraft, title: reserveNew.length === 1 ? `将${reserveNew[0].name}加入岗位储备？` : undefined, scope: ["目标岗位：星澜机器人 · " + reservePosition.name, `新增 ${reserveNew.length} 位：${reserveNew.map(person => person.name).join("、") || "无"}。`, `保持 ${reserveKept.length} 位原阶段：${reserveKept.map(person => `${person.name}（${stageNameById[person.stage] || person.stage}）`).join("、") || "无"}。`, ...(reserveDraft.excludedNames?.length ? [reserveDraft.excludedNames.join("、") + "不在本次范围；未列出的人选不变。"] : []), "新增储备关系同步到该岗位人才梳理，不发送联系消息。"],
    pendingNext: pipelineDraft ? "保存人选的阶段调整。" : "" } : pipelineDraft ? { kind: "pipeline", action: "pipeline", value: pipelineDraft,
    title: blockedItems(pipelineDraft).length && readyItems(pipelineDraft).length ? `先保存其余 ${readyItems(pipelineDraft).length} 位的阶段调整？` : undefined,
    approveLabel: blockedItems(pipelineDraft).length && readyItems(pipelineDraft).length ? `保存其余 ${readyItems(pipelineDraft).length} 位` : undefined,
    excluded: blockedItems(pipelineDraft).map(item => ({ name: item.name, reason: item.blocked })),
    scope: [`岗位：${reservePosition.company} · ${reservePosition.name}`, ...readyItems(pipelineDraft).map(item => {
      const text = `${item.name}：${stageNameById[item.from] || "未加入"} → ${stageNameById[item.stage] || item.stage}`;
      return item.edited ? { text, tag: "刚调整" } : text;
    })] } : null;
  const approvalKey = approvalDraft ? executionApprovalKey("position-vla", [approvalDraft.kind, approvalDraft.value, reviewPositionVersion]) : null;

  if (forcedState === "loading") {
    return (
      <div className="s2-page s2-workspace-loading">
        <aside>
          <span />
          <span />
          <span />
          <span />
        </aside>
        <section>
          <header>
            <span />
            <i />
          </header>
          <main>
            <span />
            <span />
            <span />
          </main>
          <footer>
            <span />
          </footer>
        </section>
      </div>
    );
  }

  return (
    <>
      <TaskReadingWorkspace taskId="position-vla" onOutputBusyChange={onOutputBusyChange} resumeHistory={!forcedState && completedOnOpen.current !== null} inspection={Boolean(inspection)} result={inspection ? <InspectionPanel item={inspection} onClose={() => setInspection(null)} /> : reviewOpen ? <TaskResultReader title="候选人结果" rows={candidateReadingRows(candidates)} onClose={() => setReviewOpen(false)} /> : null} header={<WorkstreamHeader
          status={
            contactStage === "waiting"
              ? "等待外部"
              : (contactStage === "declined" || ingestionClosed) && !approvalDraft
                ? "可继续"
              : forcedState === "candidate-ingestion" && !ingestionDecision
                ? "等待用户"
                : phase < 4
                  ? "运行中"
                  : "等待用户"
          }
          statusTone={
            contactStage === "waiting"
              ? "neutral"
              : (contactStage === "declined" || ingestionClosed) && !approvalDraft
                ? "neutral"
              : forcedState === "candidate-ingestion" && !ingestionDecision
                ? "warning"
                : phase < 4
                  ? "info"
                  : "warning"
          }
          onReset={resetDemo}
          onArchive={() => {
            navigate("/tasks");
            notify("任务已归档，可从任务历史中的归档入口恢复", "success");
          }}
          onDelete={() => setDeleteOpen(true)}
        />}>
        <div className="s2-conversation" ref={scrollRef}>
          <TaskTimeline>
            <UserMessage>{prompt}</UserMessage>
            {phase >= 1 ? (
              <HunterReply
                streaming={phase === 1 && !streamStopped}
                markdown={`已读取已确认的岗位资料，硬要求与可放宽条件需要分别判断。本轮查找系统候选人、知识图谱、论文专利和公开网络资料；你主动上传的新简历也会进入同一套身份核验与匹配流程。${
                  phase >= 2
                    ? `

本轮按以下边界处理：

- 最多交付 20 位经过补全、查重和角色门禁的候选人。
- 北京优先；异地候选人保留地点意愿风险。
- 只形成审核结果，不执行对外联系。`
                    : ""
                }`}
              />
            ) : null}
            {streamError ? (
              <div role="alert">
                <HunterReply markdown={"### 回复生成中断\n\n已经生成的内容和输入已保留，可以从当前检查点继续。"} />
                <Button
                  tone="secondary"
                  size="sm"
                  icon="refresh"
                  onClick={() => setStreamError(false)}
                >
                  继续生成
                </Button>
              </div>
            ) : null}
            {streamStopped ? (
              <HunterReply markdown={"### 本轮执行已停止\n\n已经生成的内容和当前上下文不会丢失。请在下方输入新的要求后继续。"} />
            ) : null}
            {forcedState === "limited" ? (
              <HunterReply markdown={"### 部分公开来源暂不可用\n\n系统候选人、知识图谱和已获得的公开结果继续保留。失败来源可以稍后单独重试，也可以直接上传补充简历。"} />
            ) : null}
            {localError ? (
              <div role="alert">
                <HunterReply markdown={"### 论文与专利人物线索处理失败\n\n系统候选人、知识图谱、公开资料和用户上传简历已经保留。可以只重试失败来源，不重新执行整轮任务。"} />
                <Button
                  tone="secondary"
                  size="sm"
                  icon="refresh"
                  onClick={() => setLocalError(false)}
                >
                  重试失败来源
                </Button>
              </div>
            ) : null}
            {phase >= 2 ? (
              <HunterReply
                markdown={`## 本轮检索范围已确定

本轮覆盖系统候选人、知识图谱、论文、专利和公开网络资料，不包含需要登录的人才网站。后续按来源核实人物身份、查重和匹配；你上传的简历会进入同一流程，不作为额外一份重复人选。`}
              />
            ) : null}
            {forcedState === "resume-batch" ? (
              <UserMessage time="今天 09:04">
                <span>补充这批候选人简历，请和当前结果一起查重和匹配。</span>
                <span className="s2-message-file">
                  <Icon name="file" />
                  <span>
                    <b>VLA 候选人简历（12 份）.zip</b>
                    <small>ZIP · 18.6 MB</small>
                  </span>
                </span>
              </UserMessage>
            ) : null}
            {phase >= 3 ? (
              <HunterReply
                markdown={`## 候选人结果正在持续合并

公开来源和用户上传资料不需要同时到齐。每批资料到达后，Hunter 都会执行身份检查、去重、资料合并和最新岗位匹配，再把新增或变化的人选交给你审核。

| 来源 | 本批结果 | 合并后变化 |
| --- | --- | --- |
| 系统候选人 | 8 位 | 新增 5 位，更新 2 位，合并重复 1 位 |
| 论文、专利与公开网络 | 14 位人物线索 | 转为候选人 4 位，保留线索 10 位 |
| 用户上传简历 | 12 位 | 新增 9 位，更新 2 位，合并重复 1 位 |

> 上传的简历文件由用户主动提供。Hunter 不会从需要认证的人才网站自动获取资料，也不保存认证页面链接。`}
              >
                <button
                  type="button"
                  className="s2-markdown-link"
                  onClick={() =>
                    setInspection({
                      title: "候选人来源与合并记录",
                      rows: evidenceRows,
                      kind: "evidence",
                    })
                  }
                >
                  查看完整来源证据 <Icon name="chevronRight" />
                </button>
                {phase === 3 ? (
                  <p className="s2-progress-line">
                    <span />
                    正在处理新到达批次，并更新候选人审核结果…
                  </p>
                ) : null}
              </HunterReply>
            ) : null}
            {forcedState === "candidate-ingestion" && !ingestionDecision ? (
              <HunterReply
                markdown={`## 12 份简历已经完成身份判断

本批资料将新建 9 位候选人、补充 2 位已有候选人，另有 1 位需要先完成人工身份确认。匹配只会在正式写入成功后启动；待确认记录不会进入匹配。`}
              >
                <p>本批尚未写入。请在原对话说明仅写入、写入后匹配全部招聘中岗位，或指定要匹配的岗位；先核对本版范围，再确认。</p>
                {!ingestionDraft && !ingestionDeclined ? <TaskQuestion questionKey="resume-batch-scope" title="这批简历接下来怎样处理？" description="先明确处理范围，提交回答不会直接导入。随后仍需核对并确认。" allowCustom={false} onSkip={() => setIngestionSkipped(true)}
                  options={ingestionOptions}
                  onAnswer={({ values, text, said }) => send(ingestionOptions.find(option => option.value === values[0]).label, [], said ? { said, extra: Boolean(text) } : undefined)} /> : null}
              </HunterReply>
            ) : null}
            {forcedState === "candidate-ingestion" && ingestionDecision ? (
              <div className="s2-decision-thread">
                <UserMessage time="刚刚">
                  {ingestionDecision === "all"
                    ? "写入后匹配全部招聘中岗位。"
                    : ingestionDecision === "selected"
                      ? "写入后先匹配具身智能 VLA 算法负责人岗位。"
                      : "本批只写入候选人，暂不匹配岗位。"}
                </UserMessage>
                <HunterReply
                  markdown={
                    ingestionDecision === "write-only"
                      ? "已确认。本批会先完成身份审核和正式写入，不启动人岗匹配；之后仍可从候选人详情发起。"
                      : `已确认。我会先完成身份审核和正式写入，再对成功写入的 11 位候选人启动匹配。身份待确认的 1 位候选人不会提前进入匹配。\n\n> 匹配失败不会回滚已经写入的候选人资料，可以从候选人详情的 AI 处理记录单独重试。`
                  }
                />
              </div>
            ) : null}
            {phase >= 4 && forcedState !== "no-candidate" ? (
              <HunterReply
                markdown={`## 首批候选人已经可以审核

共召回 34 位人物，合并重复身份后保留 21 位，其中 3 位因明确不满足角色硬门槛被跳过，18 位进入本轮审核。

审核列表按匹配分从高到低排，不分档；先联系谁，由你看分数和依据判断。

> 已完成身份检查、重复合并、角色门禁和匹配评分。被硬门槛跳过的 3 位候选人不进入本轮审核。`}
              >
                <CandidateReviewEntry onOpen={() => { setInspection(null); setReviewOpen(true); }} />
              </HunterReply>
            ) : null}
            {forcedState === "merge-conflict" ? (
              <HunterReply>
                <IdentityConflictReview
                  title="合并前资料对比"
                  description="以下两份资料可能属于同一位候选人，但有两项内容不能自动确认。"
                  records={[
                    {
                      label: "系统候选人记录",
                      name: "林昊",
                      organization: "拓界机器人",
                      role: "机器人学习负责人",
                      source: "候选人库",
                      updatedAt: "2026-08-14 更新",
                    },
                    {
                      label: "用户上传简历",
                      name: "林昊",
                      organization: "拓界机器人 · 具身智能中心",
                      role: "VLA 算法负责人",
                      source: "用户上传 · 原来源标记为猎聘",
                      updatedAt: "2026-08-21 获取",
                    },
                  ]}
                  differences={[
                    {
                      field: "手机号后四位",
                      current: "2816",
                      incoming: "2816",
                      assessment: "一致",
                      tone: "same",
                    },
                    {
                      field: "当前公司与部门",
                      current: "拓界机器人",
                      incoming: "拓界机器人 · 具身智能中心",
                      assessment: "可能是部门补充",
                      tone: "supplement",
                    },
                    {
                      field: "当前职位",
                      current: "机器人学习负责人",
                      incoming: "VLA 算法负责人",
                      assessment: "可能是职务更新",
                      tone: "supplement",
                    },
                    {
                      field: "最近项目时间",
                      current: "2024.03–2025.12",
                      incoming: "2024.05–2025.12",
                      assessment: "开始时间相差 2 个月",
                      tone: "conflict",
                    },
                    {
                      field: "教育经历",
                      current: "清华大学 · 自动化 · 硕士",
                      incoming: "清华大学 · 自动化 · 硕士",
                      assessment: "一致",
                      tone: "same",
                    },
                  ]}
                  note="如果确认合并，Hunter 会保留两个原始来源；一致字段直接复用，补充字段按较新资料更新，项目时间冲突保留在变化记录中。"
                />
                <DecisionRequest
                  title="这两份林昊的资料属于同一个人吗？"
                  description="请先明确身份判断。回答不会直接合并档案，实际修改仍需核对本版范围并确认。"
                  options={[
                    {
                      value: "merge",
                      label: "判断为同一个人",
                      description: "合并前仍需保留来源并核对冲突字段。",
                      match: /同一个?人|合并/,
                    },
                    {
                      value: "separate",
                      label: "判断为不同的人",
                      description: "先保留不同身份，不据此自动改写档案。",
                      match: /不同的?人|两个人/,
                      matchNot: /同一个?人|合并|不同的?人/,
                    },
                  ]}
                  onSelect={(option) => {
                    const result = "已记录本轮身份判断；尚未合并档案或改写人物资料。";
                    if (option.said) reply(option.said, `${result}\n\n本次判断：${option.label}。`);
                    else notify(result, "success");
                  }}
                />
              </HunterReply>
            ) : null}
            {phase >= 4 && forcedState === "no-candidate" ? (
              <HunterReply
                markdown={`## 本轮没有候选人通过岗位门禁

四个渠道共召回 16 位人物，合并重复身份后保留 11 位；其中 7 位角色层级不匹配，4 位缺少真机产品落地经历，因此没有进入候选人审核。

| 未进入审核原因 | 人数 |
| --- | --- |
| 角色层级明显不匹配 | 7 |
| 缺少真机产品落地经历 | 4 |

> 可以补充新的渠道或调整岗位边界后重做受影响步骤；Hunter 不会为了凑数量放宽已经确认的硬门槛。`}
              />
            ) : null}
            {phase >= 4 && talentResult && !userDecisions.length ? <HunterReply markdown={`## 岗位找人结果已保存\n\n已保留 ${talentResult.rows.length} 位已审核人选的匹配依据、风险和来源；岗位流程状态同步显示。\n\n[查看岗位储备](#/positions/position-vla?tab=pipeline)`} /> : null}
            {decisionThread(userDecisions.slice(0, mailFrom ?? undefined), 0)}
            {phase >= 5 ? (
              <HunterReply
                markdown={`## 已从当前检查点继续

审核结果和岗位储备关系已经保存。下一步可以直接告诉我需要给哪些候选人发邮件；发送前仍会逐项确认收件人、主题、正文和附件。`}
              />
            ) : null}
            {["authorization", "declined"].includes(contactStage) ? (
              <HunterReply>
                <EmailDraftReview
                  sender="沈岚 <shenlan@hunter-mail.cn>"
                  initialRecipients="linhao@tuojie-robotics.com, mingyuan.zhou@qiongding.ai, chuning.chen@lingyue-robotics.com"
                  initialSubject="北京具身智能 VLA 算法负责人机会"
                  initialBody={`你好，\n\n我正在协助星澜机器人寻找具身智能 VLA 算法负责人。岗位重点关注机器人学习、多模态策略、真机产品落地和团队管理经验。\n\n你的经历与岗位方向有较高匹配度。如果你愿意了解，我可以先介绍团队范围、汇报关系和岗位目标，再由你判断是否继续。\n\n沈岚`}
                  people={[
                    { name: "林昊", email: "linhao@tuojie-robotics.com" },
                    { name: "周明远", email: "mingyuan.zhou@qiongding.ai" },
                    { name: "陈楚宁", email: "chuning.chen@lingyue-robotics.com" },
                  ]}
                  authMode={authMode}
                  onReply={reply}
                  declined={contactStage === "declined"}
                  otherPending={Boolean(approvalDraft)}
                  onCancel={() => setContactStage("declined")}
                  onReopen={() => setContactStage("authorization")}
                  onSend={({ recipients }) => {
                    setMailCount(recipients.split(/[,，;；]/).filter((item) => item.trim()).length);
                    setContactStage("waiting");
                    notify("邮件已发送，后续回复会回到当前任务", "success");
                  }}
                />
              </HunterReply>
            ) : null}
            {/* The draft is tall, so what is said about it goes below it, next to the input box. */}
            {mailFrom === null ? null : decisionThread(userDecisions.slice(mailFrom), mailFrom)}
            {contactStage === "waiting" ? (
              <HunterReply markdown={"## 等待 " + mailCount + " 位候选人回复邮件\n\n邮件已发送，岗位储备关系没有变化。收到邮件回复后会回到当前任务；猎头在系统外获得的新信息也可以作为普通跟进记录补充。\n\n最近检查：刚刚 · 下次检查：6 小时后 · 3 个工作日后建议跟进 · 7 天后标记长期未回复"} />
            ) : null}
            {contactStage === "reply" ? (
              <>
                {forcedState === "candidate-reply" ? (
                  <UserMessage time="今天 16:42">
                    <span>
                      林昊愿意继续了解岗位，这是他刚发来的最新简历，请更新资料并重新匹配。
                    </span>
                    <span className="s2-message-file">
                      <Icon name="file" />
                      <span>
                        <b>林昊_机器人学习负责人_2026.pdf</b>
                        <small>PDF · 1.8 MB</small>
                      </span>
                    </span>
                  </UserMessage>
                ) : null}
                <HunterReply
                  markdown={`## 林昊的新简历已合并并完成局部重匹配

新简历补充了最近 8 个月的团队扩张和真机数据闭环项目，没有创建重复候选人档案。原始简历版本继续保留。

| 变化 | 影响 |
| --- | --- |
| 团队规模从 8 人更新为 15 人 | 团队管理分项提高 |
| 新增量产双臂机器人项目 | 产品落地风险降低 |
| 明确只考虑北京或远程 | 地点风险已更新 |

> 正式推荐、面试安排、薪资承诺、Offer 和推进阶段仍由猎头手动处理。`}
                />
              </>
            ) : null}
            {approvalDraft && !terminated ? <TaskExecutionApproval key={approvalKey} requestKey={approvalKey}
              action={approvalDraft.action} title={approvalDraft.title}
              approveLabel={approvalDraft.approveLabel} excluded={approvalDraft.excluded} pendingNext={approvalDraft.pendingNext}
              scope={approvalDraft.scope} authMode={authMode} hasUnsentChanges={Boolean(composer.trim() || attachments.length)}
              disabledReason={getOpportunityPermission() ? "当前工作空间不能执行写入，请先确认访问权限。" : reservePosition.version !== reviewPositionVersion ? "岗位版本已变化，请先重新核对范围。" : approvalDraft.kind === "reserve" && !reserveNew.length ? "这些人选已在岗位流程中，没有新增储备关系需要确认。" : approvalDraft.kind === "pipeline" && !readyItems(pipelineDraft).length ? "这几位都还不能改，请先按上面的说明补充。" : ""}
              boundary="只执行本版列出的操作，未列出的人选不变；不对外联系，不改变任务授权模式。"
              onApprove={(_, event) => {
                if (reserveDraft) {
                  if (!applyCandidateReview(reserveDraft.ids, "确认", reserveDraft.summary, event)) throw Error("本次操作未完成，原范围已保留，请核对提示后重试。");
                  setReserveDraft(null);
                } else if (pipelineDraft) handlePipelineMessage("确认", true, event);
                else send("确认", [], event);
              }} onDecline={(_, event) => send("否", [], event)} /> : null}
            {terminated ? (
              <HunterReply markdown={"### 任务已终止\n\n对话、任务、审核结果和正式资产引用已保留。需要新目标时请新建任务。"} />
            ) : null}
          </TaskTimeline>
        </div>
        <div className="s2-composer-wrap">
          {phase >= 1 ? (
            <TaskActivity plan={plan} paused={paused || streamStopped} state={terminated ? "stopped" : streamError ? "error" : undefined} />
          ) : null}
          <Composer
            value={composer}
            onChange={setComposer}
            onSend={send}
            authMode={authMode}
            onAuthChange={(mode) => {
              setAuthMode(mode);
              notify(
                `授权模式已切换为“${mode === "analysis" ? "仅分析" : mode === "auto" ? "自动执行" : "执行前确认"}”，只影响尚未执行的动作`,
                "info",
              );
            }}
            attachments={attachments}
            onAttachmentsChange={setAttachments}
            streaming={phase === 1 && !streamStopped}
            onStop={() => setStreamStopped(true)}
            disabled={terminated}
          />
        </div>
      </TaskReadingWorkspace>
      <Modal
        open={terminateOpen}
        close={() => setTerminateOpen(false)}
        title="终止任务"
        description="终止表示这项业务不再继续，不会删除历史和已确认成果。"
        footer={
          <>
            <Button tone="secondary" onClick={() => setTerminateOpen(false)}>
              取消
            </Button>
            <Button
              tone="danger"
              onClick={() => {
                setTerminated(true);
                setPaused(false);
                setTerminateOpen(false);
              }}
            >
              终止任务
            </Button>
          </>
        }
      >
        <div className="s2-confirm-copy">
          <p>
            将停止 1 个等待审核的内部处理；18
            位候选人审核结果、已写入的正式资产和来源证据继续保留。
          </p>
          <p>本轮没有已经发生且无法撤销的外部动作。</p>
        </div>
      </Modal>
      <Modal
        open={deleteOpen}
        close={() => setDeleteOpen(false)}
        title="删除任务"
        description="删除只适用于误建或不希望保留的内容。"
        footer={
          <>
            <Button tone="secondary" onClick={() => setDeleteOpen(false)}>
              取消
            </Button>
            <Button
              tone="danger"
              onClick={() => {
                setDeleteOpen(false);
                navigate("/home");
                notify("任务已移入回收站，30 天内可以恢复", "success");
              }}
            >
              删除并移入回收站
            </Button>
          </>
        }
      >
        <div className="s2-confirm-copy">
          <p>
            当前内部处理将安全停止；尚未写入正式资产的对话、计划和专属文件随任务进入回收站。
          </p>
          <p>已确认写入的候选人、岗位和其他正式业务资产不会删除。</p>
        </div>
      </Modal>
    </>
  );
}
