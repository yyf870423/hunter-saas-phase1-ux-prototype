import { useEffect, useMemo, useRef, useState } from "react";
import { periodicOverridesKey, periodicRunsKey, readPeriodicDrafts, readPeriodicOverrides, readPeriodicRuns } from "./periodic-draft";
import { parseScheduleRule, schedulePreviewLabel } from "./schedule-rule";
import { PeriodicResumeDecision } from "./PeriodicResumeDecision";
import { InitialPeriodicPlan } from "./InitialPeriodicPlan";
import { PeriodicTaskHistory } from "./PeriodicTaskHistory";
import "./periodic-task-history.css";
import { resumePreviewDemo } from "./periodic-resume-demo";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import {
  Button,
  EmptyState,
  IconButton,
  Modal,
  SearchField,
  Skeleton,
  StatusBadge,
  useToast,
} from "../stage1/ui";
import { StateBanner } from "../stage4/asset-ui";
import {
  Composer,
  DecisionRequest,
  HunterReply,
  TaskActivity,
  UserMessage,
} from "./automation-ui";
import { TaskAreaNav } from "./TaskAreaNav";
import { TaskReadingColumns } from "./TaskReadingWorkspace";
import { TaskTimeline } from "./TaskConversation";
import { executionApprovalKey, TaskExecutionApproval } from "./TaskExecutionApproval";
import { InspectionPanel } from "./ReviewWorkspace";
import { approvalReply, choiceReply, nods, pendingReply } from "./typed-reply";
import { signals as seedSignals } from "./data";
import { pendingGroup, resolveUpdates, roundUpdates } from "../stage4/pending-updates";
import {
  addHandled,
  classifyHandling,
  handledToday,
  markerText,
  undoHandled,
  viewSignal,
} from "./signal-handling";

const timeRangeOptions = [
  "全部时间",
  "近一天",
  "近三天",
  "近一周",
  "近两周",
  "近一个月",
  "自定义",
];
const referenceDate = new Date("2026-09-03T23:59:59+08:00");
const rangeDays = {
  近一天: 1,
  近三天: 3,
  近一周: 7,
  近两周: 14,
  近一个月: 30,
};

function runInTimeRange(run, range, customStart, customEnd) {
  if (range === "全部时间") return true;
  const runDate = new Date(`${run.startedAtDate}T12:00:00+08:00`);
  if (range === "自定义") {
    const start = customStart
      ? new Date(`${customStart}T00:00:00+08:00`)
      : null;
    const end = customEnd ? new Date(`${customEnd}T23:59:59+08:00`) : null;
    return (!start || runDate >= start) && (!end || runDate <= end);
  }
  const days = rangeDays[range] || 7;
  const start = new Date(referenceDate);
  start.setDate(start.getDate() - days + 1);
  start.setHours(0, 0, 0, 0);
  return runDate >= start && runDate <= referenceDate;
}

const periodicTasks = [
  {
    id: "periodic-startups",
    title: "每周发现具身智能创业公司与招聘机会",
    prompt:
      "每周检查中国大陆具身智能创业公司、融资与核心团队招聘变化，核验后整理高价值公司、招聘机会和负责人线索。",
    scenarios: ["客户开发", "洞察发现"],
    schedule: "每周一 09:00",
    nextRun: "9 月 7 日 09:00",
    lastRun: "今天 09:00",
    status: "已启用",
    tone: "success",
    destination: "新公司和招聘机会进入洞察中心，你点“处理”在这段对话里决定后，公司、联系人才出草稿等你确认；已有公司的资料变化放进该公司的待审核",
    memory:
      "已覆盖 86 家公司；忽略工业设备经销商；同一公司 30 天内无实质变化不重复提醒。",
  },
  {
    id: "periodic-position-refresh",
    title: "每 3 天更新招聘中岗位的人岗匹配",
    prompt:
      "检查招聘中岗位和最近更新的候选人，只重算受影响的匹配关系，并汇总分数、门槛和推荐建议的变化。",
    scenarios: ["岗位招聘", "人岗匹配"],
    schedule: "每 3 天 10:00",
    nextRun: "9 月 6 日 10:00",
    lastRun: "9 月 1 日 10:00",
    status: "等待用户",
    tone: "warning",
    destination: "更新岗位匹配结果；冲突项等待确认",
    memory:
      "只处理招聘中岗位；角色层级硬门槛保持不变；已人工标记不合适的人选不重复推荐。",
  },
  {
    id: "periodic-graph-refresh",
    title: "每月更新机器人行业知识图谱",
    prompt:
      "结合新增公司、候选人、论文和专利，更新机器人行业公司关系、人才流动和学术合作关系。",
    scenarios: ["知识图谱", "关系更新"],
    schedule: "每月 1 日 08:30",
    nextRun: "10 月 1 日 08:30",
    lastRun: "9 月 1 日 08:30",
    status: "已启用",
    tone: "success",
    destination: "高可信关系自动更新；疑似关系进入对应图谱审核",
    memory:
      "以正式资产和可追溯证据为输入；用户否认的关系不会在证据未变化时再次提出。",
  },
  {
    id: "periodic-candidate-change",
    title: "按周期核验收藏夹“重点候选人”的公开变化",
    prompt:
      "跟进范围：收藏夹“重点候选人”（当前 36 人）。核验公开任职、成果和团队变化，只保留有证据、值得猎头注意的变化。",
    scenarios: ["候选人", "洞察发现"],
    schedule: "每周一、周三、周五 09:00",
    scheduleRule: { version: 1, frequency: "weekly", timezone: "Asia/Shanghai", hour: 9, minute: 0, weekdays: [1, 3, 5], monthdays: [] },
    nextRun: "已暂停",
    lastRun: "8 月 31 日 09:00",
    status: "已暂停",
    tone: "neutral",
    destination: "影响进行中任务、需要你决定的发现进洞察中心；资料变化放进各候选人的待审核，由你确认后才写入",
    memory: "仅核验收藏夹“重点候选人”；不把用户主动录入的资料生成为洞察。",
  },
  {
    id: "periodic-mailbox",
    title: "邮箱：读取 shenlan@qq.com 的邮件",
    system: true,
    prompt:
      "连接发件邮箱时系统自动建立。定期读取邮箱里的所有邮件：回复回到原任务，发现的机会和待处理事项写入洞察中心；只保存和工作相关的邮件，其他邮件读完就丢，只记邮件编号。",
    scenarios: ["邮箱", "洞察发现"],
    schedule: "每 30 分钟",
    nextRun: "今天 10:00",
    lastRun: "今天 09:30",
    status: "已启用",
    tone: "success",
    destination: "回复回到原任务；机会和待处理事项进入洞察中心；邮件里的简历按外部资料处理：新的人走建档（身份、查重，你确认后创建），已有候选人走补全审核，都要你确认",
    memory: "随邮箱连接运行，不能单独暂停或删除；断开邮箱后停止读取，已保存的邮件、洞察和对话保留。",
  },
];

const periodicRuns = [
  {
    id: "run-startups-active",
    taskId: "periodic-startups",
    task: "每周发现具身智能创业公司与招聘机会",
    startedAt: "今天 09:26",
    startedAtDate: "2026-09-03",
    duration: "运行 7 分钟",
    status: "正在运行",
    tone: "info",
    summary: "正在核验新成立公司、融资动态与核心团队招聘变化。",
    scope: "中国大陆 · 具身智能 · 新成立至 B 轮",
    result: "已核验 43 / 86 家公司，正在合并重复线索",
    memory: "本轮完成前不会覆盖上一次成功记忆和处理水位。",
  },
  {
    id: "run-position-waiting",
    taskId: "periodic-position-refresh",
    task: "每 3 天更新招聘中岗位的人岗匹配",
    startedAt: "今天 10:00",
    startedAtDate: "2026-09-03",
    duration: "运行 14 分钟",
    status: "等待用户",
    tone: "warning",
    summary: "两位候选人的身份合并结论冲突，确认后才能继续更新匹配结果。",
    scope: "8 个招聘中岗位 · 31 位资料有变化的候选人",
    result: "已完成 6 个岗位；2 个岗位等待身份冲突处理",
    memory: "等待期间不覆盖上次成功结果；后续触发会合并为一次补跑。",
  },
  {
    id: "run-startups-success",
    taskId: "periodic-startups",
    task: "每周发现具身智能创业公司与招聘机会",
    startedAt: "今天 09:00",
    startedAtDate: "2026-09-03",
    duration: "12 分 36 秒",
    status: "已完成",
    tone: "success",
    summary: "核验 73 家公司，合并 19 条重复线索，有 7 条新发现。",
    scope: "中国大陆 · 具身智能 · 新成立至 B 轮",
    result: "3 条洞察写入洞察中心，另有 4 条证据不足，留在这一轮记录里不提醒",
    memory: "覆盖水位已更新至今天 09:00。",
  },
  {
    id: "run-mailbox-0903",
    taskId: "periodic-mailbox",
    task: "邮箱：读取 shenlan@qq.com 的邮件",
    startedAt: "今天 09:30",
    startedAtDate: "2026-09-03",
    duration: "1 分 12 秒",
    status: "已完成",
    tone: "success",
    summary: "读取 14 封新邮件：保存 3 封工作相关的，其余 11 封读完就丢，只记邮件编号。",
    scope: "收件箱 · 上次读到 09:00 之后",
    result: "1 封客户新需求写入洞察中心；1 封回复回到原任务；1 份简历放进建档等你确认",
    memory: "读取位置推进到 09:30；不会重复读取同一封邮件。",
  },
  {
    id: "run-graph-sept",
    taskId: "periodic-graph-refresh",
    task: "每月更新机器人行业知识图谱",
    startedAt: "9 月 1 日 08:30",
    startedAtDate: "2026-09-01",
    duration: "22 分 05 秒",
    status: "已完成",
    tone: "success",
    summary: "发现 3 条关系变化：2 条来自已确认的资产资料，已同步；1 条人才流动来自公开资料，放进图谱“更新与审核”等你确认，不进洞察中心。",
    scope: "12 张知识图谱 · 214 个正式节点",
    result: "同步 2 条关系；1 条关系变化待审核",
    memory: "成功水位已推进至 9 月 1 日。",
  },
  {
    id: "run-graph-empty",
    taskId: "periodic-graph-refresh",
    task: "每月更新机器人行业知识图谱",
    startedAt: "8 月 1 日 08:30",
    startedAtDate: "2026-08-01",
    duration: "8 分 42 秒",
    status: "无变化",
    tone: "neutral",
    summary: "本轮没有发现足以更新正式关系的新证据。",
    scope: "12 张知识图谱 · 208 个正式节点",
    result: "0 条更新；已记录本轮核验范围",
    memory: "成功水位已推进，下一轮不会重复核验相同资料。",
  },
  {
    id: "run-candidate-partial",
    taskId: "periodic-candidate-change",
    task: "每两周核验收藏夹“重点候选人”的公开变化",
    startedAt: "8 月 28 日 17:00",
    startedAtDate: "2026-08-28",
    duration: "18 分 03 秒",
    status: "部分完成",
    tone: "warning",
    summary: "已核验 31 位候选人，5 位的公开来源暂不可用。",
    scope: "重点候选人收藏夹 · 36 人",
    result: "2 条写入洞察中心；陈松、赵星羽的资料变化放进各自的待审核；失败来源可在下轮增量重试",
    memory: "只推进已成功对象的水位，失败对象保留原水位。",
  },
  {
    id: "run-startups-stopped",
    taskId: "periodic-startups",
    task: "每周发现具身智能创业公司与招聘机会",
    startedAt: "8 月 24 日 09:00",
    startedAtDate: "2026-08-24",
    duration: "运行 4 分 21 秒",
    status: "已停止",
    tone: "neutral",
    summary: "用户在检索阶段停止了本轮运行，已保留证据和处理水位。",
    scope: "已核验 21 家公司",
    result: "本轮未写入洞察或正式资产",
    memory: "未覆盖上次成功记忆；下轮从上次成功水位继续。",
  },
  {
    id: "run-position-catchup",
    taskId: "periodic-position-refresh",
    task: "每 3 天更新招聘中岗位的人岗匹配",
    startedAt: "8 月 22 日 10:00",
    startedAtDate: "2026-08-22",
    duration: "21 分 15 秒",
    status: "补跑完成",
    tone: "success",
    summary: "合并等待期间错过的 2 次触发，一次覆盖上次成功以来的全部变化。",
    scope: "5 天增量 · 11 个岗位 · 44 位候选人",
    result: "更新 23 条匹配结果，没有创建重复运行",
    memory: "连续记忆和成功水位均已更新。",
  },
  {
    id: "run-startups-0817",
    taskId: "periodic-startups",
    task: "每周发现具身智能创业公司与招聘机会",
    startedAt: "8 月 17 日 09:00",
    startedAtDate: "2026-08-17",
    duration: "10 分 48 秒",
    status: "已完成",
    tone: "success",
    summary: "核验 65 家公司，合并 14 条重复线索，产生 5 条新洞察。",
    scope: "中国大陆 · 具身智能 · 新成立至 B 轮",
    result: "5 条新洞察，已处理 2 条",
    memory: "覆盖水位已更新至 8 月 17 日 09:00。",
  },
];

const runOrderKey = (run) => {
  const time = (run.startedAt || "").match(/(\d{1,2}):(\d{2})/);
  return `${run.startedAtDate || "2026-09-03"} ${time ? time[1].padStart(2, "0") + ":" + time[2] : "23:59"}`;
};

function StateView({ state, onReset }) {
  if (state === "loading") {
    return (
      <section
        className="s2-periodic-state is-loading"
        aria-label="周期性任务正在加载"
      >
        <Skeleton className="s1-sk-title" />
        {[1, 2, 3, 4].map((item) => (
          <Skeleton className="s1-sk-row" key={item} />
        ))}
      </section>
    );
  }
  if (state === "empty") {
    return (
      <EmptyState
        icon="refresh"
        title="还没有周期性任务"
        description="用自然语言说明要重复完成的猎头工作和执行周期，Hunter 会整理成可确认的计划。"
        action={
          <Button tone="primary" icon="plus" onClick={onReset}>
            新建任务
          </Button>
        }
      />
    );
  }
  return (
    <section className="s2-periodic-state" role="alert">
      <Icon name={state === "disabled" ? "lock" : "warning"} />
      <div>
        <h2>
          {state === "disabled" ? "周期性任务暂不可用" : "周期性任务加载失败"}
        </h2>
        <p>
          {state === "disabled"
            ? "当前工作空间没有创建周期性任务的权限，已有运行记录仍可查看。"
            : "任务和运行记录没有丢失，可以重新加载当前页面。"}
        </p>
      </div>
      <Button tone="secondary" icon="refresh" onClick={onReset}>
        {state === "disabled" ? "查看运行记录" : "重新加载"}
      </Button>
    </section>
  );
}

function PeriodicTaskDetail({ task, runs, onRun, onToggle, onDelete, onBack, onOpenInitialPlan, onOpenHistory, onOpenRun }) {
  const navigate = useNavigate();
  return (
    <aside className="s2-periodic-detail">
      <button
        type="button"
        className="s2-periodic-mobile-back"
        onClick={onBack}
      >
        <Icon name="chevronLeft" />
        返回周期任务
      </button>
      <header>
        <div>
          <h2>{task.title}</h2>
        </div>
        <StatusBadge tone={task.tone}>{task.status}</StatusBadge>
      </header>
      <div className="s2-periodic-metrics">
        <div>
          <small>执行周期</small>
          <b>{task.schedule}</b>
        </div>
        <div>
          <small>下次运行</small>
          <b>{task.nextRun}</b>
        </div>
        <div>
          <small>上次运行</small>
          <b>{task.lastRun}</b>
        </div>
      </div>
      <div className="s2-periodic-actions">
        <Button tone="primary" icon="play" onClick={onRun}>
          立即运行
        </Button>
        {task.system ? (
          // The mailbox task follows the mailbox connection: no separate pause or delete
          // (connecting = consent; disconnecting = withdrawal, decision 12.2).
          <Button
            tone="secondary"
            icon="settings"
            onClick={() => navigate("/settings/connections")}
          >
            管理邮箱连接
          </Button>
        ) : (
          <>
            <Button
              tone="secondary"
              icon={task.status === "已暂停" ? "play" : "pause"}
              onClick={onToggle}
            >
              {task.status === "已暂停" ? "继续" : "暂停"}
            </Button>
            <Button
              tone="secondary"
              icon="edit"
              onClick={() => navigate(`/new?edit=${task.id}&originalPrompt=${encodeURIComponent(task.prompt)}&schedule=${encodeURIComponent(task.schedule)}`)}
            >
              调整任务
            </Button>
            <Button tone="secondary" icon="clock" onClick={onOpenHistory}>
              运行记录（{runs.filter(run => run.taskId === task.id).length}）
            </Button>
            <Button tone="ghost" icon="trash" onClick={onDelete}>
              删除
            </Button>
          </>
        )}
        {task.system ? <Button tone="secondary" icon="clock" onClick={onOpenHistory}>运行记录（{runs.filter(run => run.taskId === task.id).length}）</Button> : null}
      </div>
      {task.system ? (
        <p className="s2-periodic-system-note">
          连接发件邮箱时自动建立，随连接运行：不能单独暂停或删除，不想被读取就在设置里断开邮箱。
        </p>
      ) : null}
      <div className="s2-periodic-body">
        <section>
          <h3>任务要求</h3>
          <p>{task.prompt}</p>
        </section>
        <section>
          <h3>连续记忆</h3>
          <p>{task.memory}</p>
          <small>失败或停止的运行不会覆盖上一次成功记忆。</small>
        </section>
        <section>
          <div className="s2-task-runs-heading">
            <h3>运行记录<small>{runs.filter(run => run.taskId === task.id).length} 条</small></h3>
            <Button size="sm" tone="ghost" icon="clock" onClick={onOpenHistory}>查看全部</Button>
          </div>
          <div className="s2-periodic-recent-runs">
            {task.awaitingInitialPlan ? <button type="button" onClick={onOpenInitialPlan}>
              <span><b>首轮计划待确认</b><small>尚未产生运行记录，确认后才开始执行。</small></span>
              <Icon name="chevronRight" />
            </button> : null}
            {runs
              .filter((run) => run.taskId === task.id)
              .slice(0, 3)
              .map((run) => (
                <button
                  type="button"
                  key={run.id}
                  onClick={() => onOpenRun(run)}
                >
                  <span>
                    <b>{run.status}</b>
                    <small>
                      {run.startedAt} · {run.duration}
                    </small>
                  </span>
                  <Icon name="chevronRight" />
                </button>
              ))}
          </div>
        </section>
      </div>
    </aside>
  );
}

const identityOptions = [
  { value: "merge", label: "按较新资料合并", description: "保留两个来源和冲突记录，继续更新受影响的匹配结果。", match: /合并|同一个?人/ },
  { value: "separate", label: "保留为不同人物", description: "不合并档案，并继续处理剩余岗位。", match: /不同的?人|两个人|分开/, matchNot: /合并|同一个?人|不同的?人/ },
  { value: "skip", label: "跳过本轮冲突项", description: "先完成其他结果，冲突项留待以后处理。", match: /跳过|以后再/ },
  { value: "custom", label: "我来补充其他要求", description: "在下方输入你掌握的信息或指定处理方式。" },
];

// Finished rounds are read-only. A round stays open for replies when it waits for the user, when the user has just
// answered in it, or when the user came from an insight (“处理”) to deal with what it found.
const needsReply = (run, quote) => run.status !== "已停止" && (run.status === "等待用户" || Boolean(quote || run.decision || run.followUps?.length));
const identityDeclinedNote = "好的，这次先不处理，两份资料保持原样。可以重新说明怎样处理。";
const identityNote = (option) => `好的，这一轮按“${option.label}”处理。请核对下面的内容，回复“是”就执行。`;

function buildRunPlan(run, resolved, followUpCount, stopped) {
  const completed = ["已完成", "无变化", "部分完成", "补跑完成"].includes(
    run.status,
  );
  const waiting = run.status === "等待用户" && !resolved;
  const running = run.status === "正在运行" && !stopped;
  const stoppedRun = run.status === "已停止" || stopped;
  const followUpRunning = followUpCount > 0 && running;

  return [
    {
      id: "prepare",
      title: "读取连续记忆与最新资产",
      detail: "读取上次成功结论、处理水位和当前正式业务数据。",
      status: "done",
    },
    {
      id: "execute",
      title: "执行本轮任务范围",
      detail: run.scope,
      status: waiting
        ? "done"
        : running || followUpRunning
          ? "running"
          : stoppedRun
            ? "paused"
            : "done",
      statusLabel: followUpRunning ? "继续核验" : undefined,
    },
    {
      id: "deliver",
      title: "整理结果并更新连续记忆",
      detail: "交付本轮结果；只有成功完成后才更新连续记忆和处理水位。",
      status: waiting
        ? "waiting-user"
        : running || followUpRunning
          ? "pending"
          : stoppedRun
            ? "pending"
            : completed
              ? "done"
              : "pending",
    },
  ];
}

function roundFindings(runId) {
  return seedSignals
    .filter((signal) => signal.sourceTask?.runId === runId)
    .map((signal) => viewSignal(signal));
}

function quoteReply(message, signal) {
  const object = signal?.object || "这条洞察";
  if (message.kind === "update") {
    const rows = (signal?.changes || []).map((change) => {
      const [field, value] = change.includes("：") ? change.split("：") : ["变化", change];
      const [from, to] = value.includes("→") ? value.split("→").map((item) => item.trim()) : ["—", value];
      return `| ${field} | ${from} | ${to} | ${signal?.sources?.[0] || "来源证据"} |`;
    });
    return `## 资料更新草稿\n\n| 字段 | 当前 | 新值 | 来源 |\n| --- | --- | --- | --- |\n${rows.join("\n")}\n\n确认后写入${object.split(" · ")[0]}的资料，形成新版本。证据再充分也要你确认，我不会自动写入。`;
  }
  if (message.kind === "outbound") {
    const name = object.split(" · ")[0];
    return `## 邮件草稿\n\n- **收件人：** ${name}（已有联系方式）\n- **标题：** 关于近期的合作机会\n- **正文：** 您好，注意到${signal?.summary || "贵司近期的变化"}，想约 15 分钟交流一下招聘方面的合作。\n\n每封邮件都要你确认收件人、标题、正文和附件后才会发出，自动执行也不跳过。`;
  }
  if (message.kind === "undo") return `已撤销这条洞察的“已处理”标记，它回到“未处理”。已经写入的资料不会撤回。`;
  if (message.kind === "start" && message.marker?.text.startsWith("交给"))
    return `好的，已把${object}的这条洞察交给那个任务继续，相关上下文一并带过去。\n\n这条洞察已标记“${markerText(message.marker)}”。`;
  if (message.kind === "start") return `好的，开始围绕${object}做客户开发：先核实招聘负责人和合作意愿，再列出潜在机会请你确认。\n\n这条洞察已标记“${markerText(message.marker)}”。`;
  if (message.kind === "recheck") return `已记下复查时间，到时我在这段对话里复查${object}的变化。\n\n这条洞察已标记“${markerText(message.marker)}”。`;
  if (message.kind === "conclusion") return `已记成这条洞察的处理结论。\n\n这条洞察已标记“${markerText(message.marker)}”。`;
  return `（原型示意）根据已有证据：${signal?.summary || ""}\n\n这条要记个结论吗？回复“知道了”就记成“已知情”。`;
}

function RunDetail({ run, runs, onBack, onUpdate }) {
  const [inspection, setInspection] = useState(null);
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [composer, setComposer] = useState("");
  const [attachments, setAttachments] = useState([]);
  const authMode = run.authMode || "confirm";
  const readOnly = run.scoped ? run.readOnly : run.readOnly === true || ["已完成", "无变化", "部分完成", "补跑完成", "已停止", "失败"].includes(run.status);
  const [identityChoice, setIdentityChoice] = useState(null);
  const [, setHandledVersion] = useState(0);
  const notify = useToast();
  const rounds = useMemo(
    () =>
      (readOnly || run.scoped ? [run] : runs)
        .filter((item) => item.taskId === run.taskId)
        .sort((a, b) => runOrderKey(a).localeCompare(runOrderKey(b))),
    [run, runs, readOnly],
  );
  const quoteId = params.get("quote");
  const quotedSeed = seedSignals.find((signal) => signal.id === quoteId);
  const quoted = quotedSeed ? viewSignal(quotedSeed) : null;
  const followUps = run.followUps || [];
  const stopped = run.status === "已停止";
  const resolved = Boolean(run.decision);
  useEffect(() => {
    setComposer("");
    setAttachments([]);
    setIdentityChoice(null);
    const messageId = params.get("msg");
    const target =
      (messageId && document.getElementById(`msg-${messageId}`)) ||
      document.getElementById(
        quotedSeed?.sourceTask?.runId === run.id ? `finding-${quotedSeed.id}` : `round-${run.id}`,
      );
    if (target?.scrollIntoView) target.scrollIntoView({ block: "start" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run.id]);
  useEffect(() => {
    const refresh = () => setHandledVersion((value) => value + 1);
    window.addEventListener("hunter-signal-handling", refresh);
    return () => window.removeEventListener("hunter-signal-handling", refresh);
  }, []);
  const plan = buildRunPlan(run, resolved, followUps.length, stopped);
  const removeQuote = () => {
    const next = new URLSearchParams(params);
    next.delete("quote");
    setParams(next, { replace: true });
  };
  const quoteSignal = (signal) => {
    const next = new URLSearchParams(params);
    next.set("quote", signal.id);
    setParams(next, { replace: true });
  };
  const applyIdentity = (text) => {
    const saved = onUpdate(run.id, { decision: identityChoice.option.label, status: "正在运行", tone: "info", followUps: [...followUps, { id: crypto.randomUUID(), text, files: [], decision: true }] });
    if (saved) setIdentityChoice(null);
    return saved;
  };
  const send = (text, files) => {
    const normalized = text.trim();
    const last = followUps[followUps.length - 1];
    // Adds the user's words and Hunter's answer without touching what still waits for a decision.
    const note = (content, extra = {}) => {
      if (onUpdate(run.id, { followUps: [...followUps, { id: crypto.randomUUID(), text: normalized, files: [], note: content, ...extra }] })) setComposer("");
    };
    if (!files.length && run.status === "等待用户" && !run.decision) {
      if (identityChoice?.roundId === run.id) {
        const answer = approvalReply(normalized, "identity");
        if (answer === "confirm") {
          if (authMode === "analysis") { notify("当前仅分析，未修改身份关系。", "warning"); return; }
          if (applyIdentity(normalized)) setComposer("");
          return;
        }
        if (answer === "decline") { setIdentityChoice(null); note(identityDeclinedNote, { declined: true }); return; }
      }
      if (last?.declined && nods(normalized)) { note("好的，两份资料保持原样，没有处理。"); return; }
      const picked = choiceReply(normalized, identityOptions);
      if (picked) {
        const option = identityOptions.find((item) => item.value === picked.values[0]);
        setIdentityChoice({ roundId: run.id, option });
        note(identityNote(option)); return;
      }
      const kept = identityChoice?.roundId === run.id && pendingReply(normalized, "identity");
      if (kept) { note(kept); return; }
    }
    const pendingDraft = !files.length && !quoted
      ? followUps.findLast((item) => ["update", "outbound"].includes(item.kind) && !item.resolution) : null;
    if (pendingDraft) {
      const action = pendingDraft.kind === "outbound" ? "email" : "update";
      const decision = approvalReply(normalized, action);
      if (decision === "confirm" || decision === "decline") {
        if (decision === "confirm" && authMode === "analysis") { notify("当前仅分析，草稿未写入，也没有发送邮件。", "warning"); return; }
        resolveUpdate(pendingDraft, { value: decision === "confirm" ? "yes" : "no" }); setComposer(""); return;
      }
      if (action === "email" && /主题|标题|正文|开头|结尾|落款|语气|措辞|客气|正式|简短|改|加上|加一句|去掉/.test(normalized) && approvalReply(normalized, action) !== "question") {
        const next = followUps.map((item) => item.id === pendingDraft.id ? { ...item, edits: [...(item.edits || []), normalized] } : item);
        if (onUpdate(run.id, { followUps: [...next, { id: crypto.randomUUID(), text: normalized, files: [], note: "这条修改要求已加进邮件，还没有发出。请核对后回复“确认发送”，或继续说明要改哪里。\n\n> 【原型说明，正式实现不展示】本地演示不实际改写正文；正式产品由 Hunter 改写后再给用户核对。" }] })) setComposer("");
        return;
      }
      note(pendingReply(normalized, action) || `好的，这条要求会单独处理。${action === "email" ? "上面的邮件还没有发出" : "上面的资料更新还没有保存"}，仍在等你确认。`);
      return;
    }
    // Hunter asked “这条要记个结论吗？” after a question, or after a draft was declined.
    const pendingQuestion =
      !quoted &&
      last?.quote &&
      (last.kind === "question" || (["update", "outbound"].includes(last.kind) && last.resolution === "no"))
        ? last.quote
        : null;
    const signalId = quoted?.id || pendingQuestion;
    const signal = signalId ? seedSignals.find((item) => item.id === signalId) : null;
    const waiting = run.status === "等待用户";
    let entry = {
      id: crypto.randomUUID(),
      text: normalized,
      files: files.map((file) => ({ name: file.name, size: file.size })),
      waiting,
    };
    if (signal) {
      const handling = classifyHandling(normalized, signal);
      // The marker jumps back to the message that produced the result.
      const marker = handling.marker
        ? { ...handling.marker, time: handledToday(), route: `/tasks/periodic?view=runs&run=${run.id}&msg=${entry.id}` }
        : null;
      entry = { ...entry, quote: signal.id, quoteTitle: quoted ? signal.title : "", kind: handling.kind, marker };
      if (handling.kind === "undo") undoHandled(signal.id, viewSignal(signal).marker);
      else if (marker && !["update", "outbound"].includes(handling.kind)) addHandled(signal.id, marker);
    }
    const patch = {
      followUps: [...followUps, entry],
      ...(waiting || signal ? {} : { status: "正在运行", tone: "info" }),
    };
    if (!onUpdate(run.id, patch)) return;
    setComposer("");
    setAttachments([]);
    if (quoted) removeQuote();
  };
  const resolveUpdate = (message, option) => {
    if (option.value === "suggest") {
      setComposer("是，但");
      return;
    }
    const next = followUps.map((item) =>
      item.id === message.id ? { ...item, resolution: option.value } : item,
    );
    if (!onUpdate(run.id, { followUps: next })) return;
    if (option.value === "yes") {
      addHandled(message.quote, message.marker);
      // Confirming here also confirms the linked item in the asset's own review (topic 14, rule 5).
      const related = seedSignals.find((item) => item.id === message.quote)?.relatedUpdate;
      if (message.kind === "update" && related)
        resolveUpdates(
          related.assetId,
          Object.fromEntries((pendingGroup(related.assetId)?.open || []).map((item) => [item.id, "accepted"])),
        );
      notify(
        message.kind === "outbound" ? "邮件已从你的邮箱发出，这条洞察已标记“已处理”" : "资料已更新，这条洞察已标记“已处理”",
        "success",
      );
    } else {
      notify("草稿已保留，没有写入", "info");
    }
  };
  return (
    <aside className="s2-periodic-detail s2-run-detail">
      <Button size="sm" tone="ghost" icon="chevronLeft" className="s2-task-history-back" onClick={onBack}>返回本任务运行记录</Button>
      <header>
        <div>
          <small>{run.conversationAvailable === false ? "本次执行记录" : readOnly || run.scoped ? "本轮运行记录" : `周期任务对话 · ${rounds.length} 轮运行`}</small>
          <h2>{run.task}</h2>
          <p>
            当前定位：{run.startedAt} 那一轮
          </p>
          <p>【原型说明，正式实现不展示】本地模拟，未接入真实调度、业务写入或邮件。</p>
        </div>
        <StatusBadge tone={run.tone}>{run.status}</StatusBadge>
      </header>
      <TaskReadingColumns conversationKey={run.id} result={inspection ? <InspectionPanel item={inspection} onClose={() => setInspection(null)} /> : null} inspection={Boolean(inspection)}>
        {run.conversationAvailable === false ? <StateBanner tone="warning" title="本轮未保留独立对话记录" /> : <>
        <TaskTimeline className="s2-run-timeline">
          {!readOnly && !run.scoped ? <HunterReply
            markdown={`## 周期任务对话

这段对话记录这个周期任务的每一次运行，每次运行是其中一轮。

- 每一轮读取连续记忆和相关的那一轮，不读全部历史。
- 每一轮跑完才交出这一轮的发现，运行中不会出现半截发现；运行中只能停止。
- 你正在对话里处理时，新一轮等你停下再开始（离开这段对话，或最后一条消息后 15 分钟没有新输入），不和你的消息交错。`}
          /> : null}
          {rounds.map((round) => {
            const findings = roundFindings(round.id);
            const updates = roundUpdates(round.id);
            const roundFollowUps = round.followUps || [];
            const roundWaiting = round.status === "等待用户" && !round.decision;
            const roundMail = roundFollowUps.findLast((item) => item.kind === "outbound" && !item.resolution);
            const mailSignal = roundMail && seedSignals.find((item) => item.id === roundMail.quote);
            return (
              <section
                key={round.id}
                id={`round-${round.id}`}
                className={`s2-run-round ${round.id === run.id ? "is-current" : ""}`}
              >
                <div className="s2-run-round-divider">
                  <span>
                    {round.startedAt} 运行 · {round.status}
                    {round.id === run.id ? " · 当前定位" : ""}
                  </span>
                </div>
                <HunterReply
                  historical
                  streaming={round.status === "正在运行"}
                  markdown={`## ${round.status === "正在运行" ? "当前执行进度" : "本轮运行结果"}

${round.summary}

- **本轮范围：** ${round.scope}
- **当前结果：** ${round.result}${round.status === "正在运行" ? "\n- **本轮发现：** 跑完后一起交出，运行中不会出现半截发现。" : ""}
- **连续记忆：** ${round.memory}`}
                />
                {findings.length ? (
                  <div className="s2-run-findings">
                    <h4>本轮写入洞察中心的发现</h4>
                    <ol>
                      {findings.map((signal) => (
                        <li key={signal.id} id={`finding-${signal.id}`}>
                          <span>
                            <b>{signal.title}</b>
                            <small>
                              {signal.marker
                                ? markerText(signal.marker)
                                : signal.status === "已忽略"
                                  ? "已忽略"
                                  : "未处理"}
                            </small>
                          </span>
                          <span className="s2-run-finding-actions">
                            {round.id === run.id && !readOnly ? (
                              <Button size="sm" tone="secondary" onClick={() => quoteSignal(signal)}>
                                引用并处理
                              </Button>
                            ) : null}
                            <Button
                              size="sm"
                              tone="ghost"
                              onClick={() => window.open(`${location.pathname}${location.search}#/signals?signal=${signal.id}`, "_blank", "noopener,noreferrer")}
                            >
                              在洞察中心查看
                            </Button>
                          </span>
                        </li>
                      ))}
                    </ol>
                  </div>
                ) : null}
                {updates.length ? (
                  <div className="s2-run-findings is-updates">
                    <h4>本轮发现的资料更新（放在各资产的待审核里，不进洞察中心）</h4>
                    <ol>
                      {updates.map((update) => (
                        <li key={update.id}>
                          <span>
                            <b>{update.title}</b>
                            <small>{update.status}</small>
                          </span>
                          <span className="s2-run-finding-actions">
                            <Button size="sm" tone="ghost" onClick={() => window.open(`${location.pathname}${location.search}#${update.route}`, "_blank", "noopener,noreferrer")}>
                              去审核
                            </Button>
                          </span>
                        </li>
                      ))}
                    </ol>
                  </div>
                ) : null}
                {roundWaiting && !readOnly ? (
                  <HunterReply>
                    <DecisionRequest
                      title="确认当前两份候选人资料的身份关系"
                      description="先选择本轮处理方式，提交后再核对并确认操作；不会自动成为后续长期规则。"
                      options={identityOptions}
                      onSelect={(option) => {
                        if (option.value === "custom") {
                          if (option.text) return send(option.text, []);
                          setComposer("关于当前身份冲突，请按以下要求处理：");
                          return;
                        }
                        setIdentityChoice({ roundId: round.id, option });
                        if (option.said) onUpdate(round.id, { followUps: [...roundFollowUps, { id: crypto.randomUUID(), text: option.said, files: [], note: identityNote(option) }] });
                      }}
                    />
                  </HunterReply>
                ) : null}
                {roundFollowUps.map((message) => {
                  const signal = message.quote
                    ? seedSignals.find((item) => item.id === message.quote)
                    : null;
                  return (
                    <div className="s2-decision-thread" key={message.id} id={`msg-${message.id}`}>
                      <UserMessage time="刚刚">
                        {message.quoteTitle ? (
                          <span className="s2-message-quote">
                            <Icon name="signal" />
                            引用洞察：{message.quoteTitle}
                          </span>
                        ) : null}
                        {message.text ? <span>{message.text}</span> : null}
                        {message.files.map((file) => (
                          <span className="s2-message-file" key={file.name}>
                            <Icon name="file" />
                            <span>
                              <b>{file.name}</b>
                              <small>
                                {file.size
                                  ? `${Math.max(file.size / 1024 / 1024, 0.1).toFixed(1)} MB`
                                  : "已上传文件"}
                              </small>
                            </span>
                          </span>
                        ))}
                      </UserMessage>
                      {message.quote ? (
                        <HunterReply markdown={quoteReply(message, signal)}>
                          {message.kind === "update" && !message.resolution && !readOnly ? <p>是否按本版草稿更新资料？请在原对话确认、拒绝或提出修改建议；查看不会写入。</p> : null}
                          {message.resolution === "yes" ? (
                            <p className="s2-run-handled-note">
                              {message.kind === "outbound" ? "已发出" : "已写入"}，这条洞察已标记“{markerText(message.marker)}”。
                            </p>
                          ) : null}
                          {message.resolution === "no" ? (
                            <p className="s2-run-handled-note">草稿已保留，没有写入。这条要记个结论吗？</p>
                          ) : null}
                        </HunterReply>
                      ) : (
                        <HunterReply
                          streaming={round.status === "正在运行"}
                          markdown={message.note ? message.note : message.decision ? "## 运行已继续\n\n决定已经写入这一轮，我会从身份冲突检查点继续，不重复执行已完成的 6 个岗位。后续独立问题逐项确认，不沿用本次决定。" : message.waiting ? "补充内容已保留，尚未据此修改身份关系。请核对当前身份问题并明确选择处理方式；这一轮仍在等待确认。" : "已收到补充要求，并加入这一轮的上下文。我会保留已经完成的结果，只重新执行受影响的步骤。"}
                        />
                      )}
                    </div>
                  );
                })}
                {/* What waits for the user stays at the end, next to the input box. */}
                {roundWaiting && !readOnly && identityChoice?.roundId === round.id ? <TaskExecutionApproval requestKey={executionApprovalKey(round.id, identityChoice)} action="identity" authMode={authMode}
                  scope={["对象：本轮展示的两份候选人资料。", "本次判断：" + identityChoice.option.label, "只处理这一轮身份关系，不形成后续长期规则。"]}
                  hasUnsentChanges={Boolean(composer.trim() || attachments.length)}
                  onApprove={() => {
                    if (!onUpdate(round.id, { decision: identityChoice.option.label, status: "正在运行", tone: "info", followUps: [...roundFollowUps, { id: crypto.randomUUID(), text: identityChoice.option.label, files: [], decision: true }] })) throw Error("本轮决定未能保存，请重试。");
                    setIdentityChoice(null);
                  }} onDecline={(_, event) => {
                    onUpdate(round.id, { followUps: [...roundFollowUps, { id: crypto.randomUUID(), text: `已点击：${event.label}`, files: [], note: identityDeclinedNote, declined: true }] });
                    setIdentityChoice(null);
                  }} /> : null}
                {roundMail && !readOnly ? (
                  <TaskExecutionApproval action="email" requestKey={executionApprovalKey(round.id, roundMail)} authMode={authMode}
                    scope={["收件人：" + (mailSignal?.object || "当前联系人") + "（已有联系方式）。", "标题：关于近期的合作机会。", "正文：您好，注意到" + (mailSignal?.summary || "贵司近期的变化").replace(/。$/, "") + "，想约 15 分钟交流一下招聘方面的合作。", "附件：无。", ...(roundMail.edits || []).map((edit, index, all) => ({ text: "修改要求：" + edit, tag: index === all.length - 1 ? "刚调整" : "" }))]}
                    boundary="只确认当前这一封邮件。可以在原对话提出修改，自动执行也不能跳过逐封确认。本原型不实际发送。"
                    hasUnsentChanges={Boolean(composer.trim() || attachments.length)}
                    onApprove={() => resolveUpdate(roundMail, { value: "yes" })} onDecline={() => resolveUpdate(roundMail, { value: "no" })} />
                ) : null}
                {round.status === "已停止" ? (
                  <HunterReply markdown={readOnly ? "### 这一轮已停止\n\n本轮对话、证据和处理水位已保留。" : "### 这一轮已停止\n\n对话、证据和当前处理水位已保留，可以继续补充要求。"} />
                ) : null}
              </section>
            );
          })}
        </TaskTimeline>
        {!readOnly ? <div className="s2-run-composer-dock">
          <TaskActivity plan={plan} paused={stopped} />
          {quoted ? (
            <div className="s2-quote-chip" role="note">
              <Icon name="signal" />
              <span>
                <small>
                  引用洞察 · {quoted.marker ? markerText(quoted.marker) : quoted.status}
                </small>
                <b>{quoted.title}</b>
              </span>
              <button type="button" aria-label="移除引用" onClick={removeQuote}>
                <Icon name="close" />
              </button>
            </div>
          ) : null}
          <Composer
            value={composer}
            onChange={setComposer}
            onSend={send}
            authMode={authMode}
            onAuthChange={(mode) => {
              if (!onUpdate(run.id, { authMode: mode })) return;
              notify("本次运行的授权模式已更新", "info");
            }}
            attachments={attachments}
            onAttachmentsChange={setAttachments}
            streaming={run.status === "正在运行"}
            onStop={() => {
              if (!onUpdate(run.id, { status: "已停止", tone: "neutral" })) return;
              notify("这一轮已停止，当前进度已经保留", "info");
            }}
            placeholder={
              quoted
                ? "说说要怎么处理这条洞察，例如“更新资料”“开始客户开发”“先不跟”“下个月再看看”"
                : "继续补充信息、文件、链接或新的处理要求"
            }
          />
        </div> : null}
        </>}
      </TaskReadingColumns>
    </aside>
  );
}

export function PeriodicTasksPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const notify = useToast();
  const view = params.get("view") === "runs" ? "runs" : "tasks";
  const state = params.get("state") || "normal";
  const requestedTaskId = params.get("selected");
  const requestedRunId = params.get("run");
  const requestedRunStatus = params.get("status") || "";
  const [tasks, setTasks] = useState(() => {
    const drafts = readPeriodicDrafts();
    const overrides = readPeriodicOverrides();
    const merged = periodicTasks.map((task) => {
      const draft = drafts.find((item) => item.id === task.id);
      return draft ? { ...task, ...draft, title: draft.prompt, nextRun: schedulePreviewLabel(draft.scheduleRule || parseScheduleRule(draft.schedule)) } : task;
    });
    return [...drafts.filter((item) => !periodicTasks.some((task) => task.id === item.id)).map((item) => ({ ...item, title: item.prompt,
      scenarios: ["周期任务"], status: "已启用", tone: "success", nextRun: schedulePreviewLabel(item.scheduleRule || parseScheduleRule(item.schedule)), lastRun: "尚未运行",
      destination: "高价值变化进入洞察中心；资产草稿等待确认", memory: "尚无成功运行记录" })), ...merged]
      .filter((task) => !overrides[task.id]?.deleted)
      .map((task) => ({ ...task, awaitingInitialPlan: overrides[task.id]?.awaitingInitialPlan ?? task.awaitingInitialPlan }))
      .map((task) => overrides[task.id]?.paused === true ? { ...task, status: "已暂停", tone: "neutral", nextRun: "已暂停" }
        : overrides[task.id]?.paused === false ? { ...task, status: "已启用", tone: "success", nextRun: task.schedule } : task);
  });
  const [runs, setRuns] = useState(() => readPeriodicRuns(periodicRuns));
  const saveRuns = (next) => {
    try {
      sessionStorage.setItem(periodicRunsKey, JSON.stringify(next));
      setRuns(next);
      return true;
    } catch { notify("运行状态保存失败，尚未变更，请重试。", "error"); return false; }
  };
  const updateRun = (id, patch) => {
    if (!saveRuns(runs.map((run) => run.id === id ? { ...run, ...patch } : run))) return false;
    if (patch.status) {
      const next = new URLSearchParams(params);
      next.set("run", id);
      if (params.get("status")) {
        next.set("status", patch.status);
        setRunStatus(patch.status);
      }
      setParams(next, { replace: true });
    }
    return true;
  };
  const saveTaskChange = (id, patch) => {
    try {
      const values = readPeriodicOverrides();
      sessionStorage.setItem(periodicOverridesKey, JSON.stringify({ ...values, [id]: { ...values[id], ...patch } }));
      return true;
    } catch { notify("任务配置保存失败，尚未变更，请重试。", "error"); return false; }
  };
  const [query, setQuery] = useState("");
  const [historyQuery, setHistoryQuery] = useState("");
  const [runStatus, setRunStatus] = useState(requestedRunStatus);
  const [timeRange, setTimeRange] = useState("全部时间");
  const [customStart, setCustomStart] = useState("2026-08-28");
  const [customEnd, setCustomEnd] = useState("2026-09-03");
  const [selectedId, setSelectedId] = useState(
    requestedTaskId || periodicTasks[0].id,
  );
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [resumeTarget, setResumeTarget] = useState(null);
  const [resumePreview, setResumePreview] = useState(null);
  const [resumePreviewState, setResumePreviewState] = useState("ready");
  const [resumeScenario, setResumeScenario] = useState("normal");
  const resumeOutcome = useRef("not_applied");
  const [mobileDetailOpen, setMobileDetailOpen] = useState(
    Boolean(requestedRunId || requestedTaskId),
  );
  const creationNotified = useRef(false);
  const taskViews = useMemo(() => tasks.map((task) => {
    if (task.status === "已暂停") return task;
    const waiting = task.awaitingInitialPlan || runs.some((run) => run.taskId === task.id && run.status === "等待用户");
    return { ...task, status: waiting ? "等待用户" : "已启用", tone: waiting ? "warning" : "success" };
  }), [tasks, runs]);
  const linkedTaskId = runs.find(run => run.id === requestedRunId)?.taskId;
  const selected = taskViews.find(task => task.id === (linkedTaskId || requestedTaskId || selectedId)) || taskViews[0];
  const initialPlanOpen = params.get("context") === "initial-plan" && selected?.awaitingInitialPlan;
  const taskRuns = useMemo(() => runs.filter(run => run.taskId === selected?.id), [runs, selected?.id]);
  const runStatusOptions = useMemo(
    () => ["全部状态", ...new Set(taskRuns.map(run => run.status))],
    [taskRuns],
  );
  const visible = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return taskViews.filter(item => !keyword || `${item.title} ${item.prompt} ${item.status} ${item.scenarios.join(" ")}`.toLowerCase().includes(keyword));
  }, [query, taskViews]);
  const visibleTaskRuns = useMemo(() => taskRuns.filter(run =>
    (!runStatus || run.status === runStatus) && runInTimeRange(run, timeRange, customStart, customEnd) &&
    (!historyQuery.trim() || `${run.summary} ${run.result} ${run.status}`.toLowerCase().includes(historyQuery.trim().toLowerCase()))
  ), [taskRuns, runStatus, timeRange, customStart, customEnd, historyQuery]);
  const selectedRun = view === "runs" && requestedRunId ? taskRuns.find(run => run.id === requestedRunId) : null;
  const openHistory = () => {
    setMobileDetailOpen(true);
    setParams({ selected: selected.id, view: "runs", ...(runStatus ? { status: runStatus } : {}) });
  };
  const openRun = run => {
    setMobileDetailOpen(true);
    setParams({ selected: run.taskId, view: "runs", run: run.id, ...(runStatus ? { status: runStatus } : {}) });
  };
  const changeHistoryFilters = patch => {
    if (patch.query !== undefined) setHistoryQuery(patch.query);
    if (patch.status !== undefined) setRunStatus(patch.status);
    if (patch.timeRange !== undefined) setTimeRange(patch.timeRange);
    if (patch.start !== undefined) setCustomStart(patch.start);
    if (patch.end !== undefined) setCustomEnd(patch.end);
    const status = patch.status ?? runStatus;
    setParams({ selected: selected.id, view: "runs", ...(status ? { status } : {}) });
  };
  const resetState = () => {
    if (state === "empty") navigate("/new?mode=periodic");
    else setParams(selected ? { selected: selected.id, ...(view === "runs" ? { view: "runs" } : {}) } : {});
  };
  const closeMobileDetail = () => {
    setMobileDetailOpen(false);
    setParams({});
  };
  const startRun = (task, confirmed = false) => {
    if (task.awaitingInitialPlan && !confirmed) {
      setMobileDetailOpen(true);
      setParams({ selected: task.id, context: "initial-plan" });
      return false;
    }
    const existing = runs.find(run => run.taskId === task.id && ["正在运行", "等待用户"].includes(run.status));
    if (existing) {
      setTimeRange("全部时间"); setQuery(""); setRunStatus(""); setMobileDetailOpen(true);
      setParams({ view: "runs", selected: task.id, run: existing.id });
      return true;
    }
    const activeRun = {
      id: `run-${task.id}-${crypto.randomUUID()}`, taskId: task.id, task: task.title,
      startedAt: "刚刚", startedAtDate: "2026-09-03", duration: "运行不到 1 分钟", status: "正在运行", tone: "info",
      summary: "Hunter 正在读取任务记忆和最新正式资产。", scope: task.prompt,
      result: "正在准备本轮执行范围", memory: "本轮完成前不会覆盖上一次成功记忆和处理水位。",
    };
    if (confirmed && !saveTaskChange(task.id, { awaitingInitialPlan: false })) return false;
    if (!saveRuns([activeRun, ...runs])) {
      if (confirmed) saveTaskChange(task.id, { awaitingInitialPlan: true });
      return false;
    }
    if (confirmed) setTasks(items => items.map(item => item.id === task.id ? { ...item, awaitingInitialPlan: false } : item));
    setTimeRange("全部时间"); setQuery(""); setRunStatus(""); setMobileDetailOpen(true);
    setParams({ view: "runs", selected: task.id, run: activeRun.id });
    notify("已在周期页开始新的一轮", "info");
    return true;
  };
  useEffect(() => {
    if ((params.get("created") !== "1" && params.get("updated") !== "1") || creationNotified.current) return;
    creationNotified.current = true;
    notify(params.get("updated") === "1" ? "周期性任务已更新" : "周期性任务已创建，将按确认的计划运行", "success");
    const next = new URLSearchParams(params);
    next.delete("created");
    next.delete("updated");
    setParams(next, { replace: true });
  }, [notify, params, setParams]);
  useEffect(() => {
    if (requestedRunId) {
      if (linkedTaskId) setSelectedId(linkedTaskId);
      setMobileDetailOpen(true);
    } else if (requestedTaskId) {
      setSelectedId(requestedTaskId);
      setMobileDetailOpen(true);
    }
  }, [requestedRunId, requestedTaskId, linkedTaskId]);
  useEffect(() => {
    setRunStatus(requestedRunStatus);
  }, [requestedRunStatus]);
  return (
    <div className={`s2-page s2-periodic-page is-task-scoped ${mobileDetailOpen && (initialPlanOpen || view === "runs" && selectedRun) ? "is-run-reading" : ""}`}>
      <TaskAreaNav value="periodic" />
      <header className="s2-periodic-heading">
        <div>
          <small>按计划重复执行的猎头工作</small>
          <h1>周期性任务</h1>
          <p>
            每个周期任务是一段连续对话，每次运行是其中一轮；运行记录是这段对话的目录。
          </p>
        </div>
        <Button
          tone="primary"
          icon="plus"
          aria-label="新建任务"
          onClick={() => navigate("/new?mode=periodic")}
        >
          新建任务
        </Button>
      </header>
      {state !== "normal" ? (
        <StateView state={state} onReset={resetState} />
      ) : !tasks.length ? (
        <StateView
          state="empty"
          onReset={() => navigate("/new?mode=periodic")}
        />
      ) : (
        <section
          className={`s2-periodic-shell ${mobileDetailOpen ? "is-mobile-detail" : ""}`}
        >
          <div className="s2-periodic-list-pane">
            <div className="s2-periodic-list-tools s4-filter-scope">
              <SearchField
                value={query}
                onChange={setQuery}
                placeholder="搜索任务目标或业务场景"
              />
            </div>
            <div className="s2-periodic-list-label">
              <b>周期任务</b>
              <span>{visible.length} 项</span>
            </div>
            <div className="s2-periodic-list">
              {visible.length ? (
                visible.map((item) => {
                  const active = selected?.id === item.id;
                  return (
                    <button
                      type="button"
                      className={active ? "is-active" : ""}
                      key={item.id}
                      onClick={() => {
                        setSelectedId(item.id);
                        setHistoryQuery(""); setRunStatus(""); setTimeRange("全部时间");
                        setParams({ selected: item.id });
                        setMobileDetailOpen(true);
                      }}
                    >
                      <i className={`tone-${item.tone}`}>
                        <Icon name="refresh" />
                      </i>
                      <span>
                        <small>{item.schedule}</small>
                        <b>{item.title}</b>
                        <p>{item.prompt}</p>
                      </span>
                      <StatusBadge tone={item.tone}>{item.status}</StatusBadge>
                    </button>
                  );
                })
              ) : (
                <div className="s2-periodic-filter-empty">
                  <Icon name="search" />
                  <b>没有符合条件的周期任务</b>
                  <Button
                    size="sm"
                    tone="secondary"
                    onClick={() => {
                      setQuery("");
                    }}
                  >
                    清空筛选
                  </Button>
                </div>
              )}
            </div>
          </div>
          {initialPlanOpen ? (
            <InitialPeriodicPlan key={selected.id} task={selected}
              onBack={() => setParams({ selected: selected.id })}
              onConfirm={() => startRun(selected, true)} />
          ) : view === "runs" ? (
            selectedRun ? (
              <RunDetail run={{ ...selectedRun, scoped: true, readOnly: !needsReply(selectedRun, params.get("quote")), ...(params.get("conversation") === "unrecorded" ? { conversationAvailable: false } : {}) }} runs={taskRuns} onBack={openHistory} onUpdate={updateRun} />
            ) : requestedRunId ? (
              <aside className="s2-periodic-detail"><EmptyState icon="clock" title="该运行记录不可用"
                action={<Button size="sm" onClick={openHistory}>返回本任务运行记录</Button>} /></aside>
            ) : <PeriodicTaskHistory task={selected} runs={visibleTaskRuns} total={taskRuns.length}
              filters={{ query: historyQuery, status: runStatus, timeRange, start: customStart, end: customEnd, statusOptions: runStatusOptions, timeOptions: timeRangeOptions }}
              onFiltersChange={changeHistoryFilters} onBack={() => setParams({ selected: selected.id })} onOpen={openRun}
              state={params.get("historyState") || "normal"} onRetry={openHistory} />
          ) : (
            <PeriodicTaskDetail
              task={selected}
              runs={runs}
              onBack={closeMobileDetail}
              onOpenHistory={openHistory}
              onOpenRun={openRun}
              onOpenInitialPlan={() => { setMobileDetailOpen(true); setParams({ selected: selected.id, context: "initial-plan" }); }}
              onRun={() => startRun(selected)}
              onToggle={() => {
                if (selected.status === "已暂停") {
                  const scenario = params.get("resumeState") || "normal";
                  setResumeTarget(selected);
                  setResumePreview(resumePreviewDemo(selected, scenario));
                  setResumePreviewState(["loading", "error"].includes(scenario) ? scenario : "ready");
                  setResumeScenario(scenario);
                  resumeOutcome.current = "not_applied";
                  return;
                }
                const pause = selected.status !== "已暂停";
                if (!saveTaskChange(selected.id, { paused: pause })) return;
                setTasks((items) =>
                  items.map((item) =>
                    item.id === selected.id
                      ? {
                          ...item,
                          status: pause ? "已暂停" : "已启用",
                          tone: pause ? "neutral" : "success",
                          nextRun: pause ? "已暂停" : item.schedule,
                        }
                      : item,
                  ),
                );
                notify(
                  pause ? "周期性任务已暂停" : "周期性任务已继续",
                  "success",
                );
              }}
              onDelete={() => setDeleteOpen(true)}
            />
          )}
        </section>
      )}
      {resumeTarget ? <PeriodicResumeDecision open close={() => setResumeTarget(null)} taskTitle={resumeTarget.title}
        preview={resumePreview} previewState={resumePreviewState}
        onReload={() => {
          setResumePreview(current => ({ ...current, schedule_revision: current.schedule_revision + 1 }));
          setResumePreviewState("ready"); setResumeScenario("normal");
        }}
        onCheckResult={async () => {
          if (resumeOutcome.current === "not_applied") setResumeScenario("normal");
          return resumeOutcome.current;
        }}
        onConfirm={async decision => {
          if (resumeScenario === "saving") return new Promise(() => {});
          if (["conflict", "unknown", "rejected", "forbidden"].includes(resumeScenario)) {
            throw Object.assign(new Error("Local prototype state"), { kind: resumeScenario });
          }
          const merge = decision.catch_up === "merge";
          const active = runs.find(run => run.taskId === resumeTarget.id && ["正在运行", "等待用户"].includes(run.status));
          if (merge && active) throw Object.assign(new Error("Active round"), { kind: "rejected" });
          const mergedRun = {
            id: `run-resume-${crypto.randomUUID()}`, taskId: resumeTarget.id, task: resumeTarget.title,
            startedAt: "刚刚", startedAtDate: "2026-09-03", duration: "运行不到 1 分钟", status: "正在运行", tone: "info",
            summary: "合并补查暂停期间错过的内容。", scope: resumePreview.scope,
            result: "正在准备一次合并补查", memory: "本轮完成前不覆盖上一次成功记忆和处理水位。",
          };
          resumeOutcome.current = "unknown";
          if (merge && !saveRuns([mergedRun, ...runs])) { resumeOutcome.current = "not_applied"; throw Object.assign(new Error("Local save failed"), { kind: "rejected" }); }
          if (!saveTaskChange(resumeTarget.id, { paused: false })) {
            if (!merge || saveRuns(runs)) resumeOutcome.current = "not_applied";
            throw Object.assign(new Error("Local save failed"), { kind: resumeOutcome.current === "not_applied" ? "rejected" : "unknown" });
          }
          setTasks(items => items.map(item => item.id === resumeTarget.id ? {
            ...item, status: "已启用", tone: "success", nextRun: schedulePreviewLabel(item.scheduleRule || parseScheduleRule(item.schedule)),
          } : item));
          resumeOutcome.current = "applied";
          notify(merge ? "周期任务已恢复，已合并发起一次补查" : "周期任务已恢复，未发起补查", "success");
        }} /> : null}
      <Modal
        open={deleteOpen}
        close={() => setDeleteOpen(false)}
        title="删除周期性任务"
        description="删除会停止后续触发，已经写入的资产、洞察和运行记录不会被删除。"
        footer={
          <>
            <Button onClick={() => setDeleteOpen(false)}>取消</Button>
            <Button
              tone="danger"
              onClick={() => {
                if (!selected || !saveTaskChange(selected.id, { deleted: true })) return;
                const remaining = tasks.filter(
                  (item) => item.id !== selected.id,
                );
                setTasks(remaining);
                setSelectedId(remaining[0]?.id || "");
                setDeleteOpen(false);
                notify("周期性任务已删除", "success");
              }}
            >
              确认删除
            </Button>
          </>
        }
      >
        <p className="s1-modal-copy">
          将删除“{selected?.title}”。最近一次成功记忆会随任务配置停止使用。
        </p>
      </Modal>
    </div>
  );
}
