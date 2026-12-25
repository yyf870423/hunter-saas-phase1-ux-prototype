import { useEffect, useId, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { rehypeReplyStream } from "./task-streaming";
import { useTaskReplyStream } from "./useTaskReplyStream";
import { Icon } from "../components/Icon";
import { readEmailReply } from "./email-dialogue";
import { howToResume, nods } from "./typed-reply";
import { TaskActivity, TaskQuestion, TaskTurnSummary, useTaskConversation, useTaskPresentationGate } from "./TaskConversation";
import {
  Button,
  Drawer,
  IconButton,
  SearchField,
  StatusBadge,
} from "../stage1/ui";
import {
  mergeLifecycleTasks,
  useOpportunityState,
} from "../stage4/opportunity-store";
import { applyTaskPins, useTaskPins } from "./task-pin-store";
import { TaskHistoryList } from "./TaskHistoryList";
import { applyTaskPresentation, saveTaskPresentation, useTaskPresentation } from "./task-presentation-store";
import { TaskHeaderControlPortal } from "./TaskWorkspaceControls";
import "./task-history.css";

export const authorizationModes = [
  {
    id: "analysis",
    label: "仅分析",
    description:
      "可以读取、搜索、分析和生成草稿，不写入正式数据或执行外部动作。",
    icon: "search",
  },
  {
    id: "confirm",
    label: "执行前确认",
    description: "分析可以自动完成，写入数据或产生外部影响前暂停等待确认。",
    icon: "check",
  },
  {
    id: "auto",
    label: "自动执行",
    description: "在本次任务边界内自动分析和写入；邮件发送仍需逐次确认。",
    icon: "play",
  },
];

export function AuthorizationSelector({ value, onChange, disabled = false }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const current =
    authorizationModes.find((mode) => mode.id === value) ||
    authorizationModes[1];
  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => {
      if (!ref.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);
  return (
    <div className="s2-auth-select" ref={ref}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen((currentOpen) => !currentOpen)}
      >
        <Icon name={current.icon} />
        <span>{current.label}</span>
        <Icon name="chevronDown" />
      </button>
      {open ? (
        <div
          className="s2-auth-menu"
          role="listbox"
          aria-label="Agent 授权模式"
        >
          {authorizationModes.map((mode) => (
            <button
              type="button"
              role="option"
              aria-selected={mode.id === value}
              className={mode.id === value ? "is-selected" : ""}
              key={mode.id}
              onClick={() => {
                onChange(mode.id);
                setOpen(false);
              }}
            >
              <i>
                <Icon name={mode.icon} />
              </i>
              <span>
                <b>{mode.label}</b>
                <small>{mode.description}</small>
              </span>
              {mode.id === value ? <Icon name="check" /> : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function Composer({
  value,
  onChange,
  onSend,
  authMode,
  onAuthChange,
  attachments = [],
  onAttachmentsChange,
  placeholder = "输入补充信息、决定或新的要求",
  streaming = false,
  onStop,
  disabled = false,
  processingDelayMs,
  // 资产页“说一句话就找”也用它：不传 onAttachmentsChange、onAuthChange 就没有附件和授权模式；compact 是列表上方的单行样子。
  ariaLabel = "任务对话输入",
  compact = false,
}) {
  const conversation = useTaskConversation();
  disabled = disabled || Boolean(conversation?.turn) || Boolean(conversation?.outputBusy);
  const fileRef = useRef(null);
  const textareaRef = useRef(null);
  const [attachmentError, setAttachmentError] = useState("");
  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = "0px";
    const nextHeight = Math.min(Math.max(textarea.scrollHeight, compact ? 35 : 54), 150);
    textarea.style.height = `${nextHeight}px`;
    textarea.style.overflowY = textarea.scrollHeight > 150 ? "auto" : "hidden";
  }, [value, compact]);
  const addFiles = (incoming) => {
    if (disabled || !onAttachmentsChange) return;
    const allowed = incoming.filter((file) => {
      const extension = file.name.split(".").pop()?.toLowerCase();
      return (
        file.size <= 20 * 1024 * 1024 &&
        [
          "pdf",
          "doc",
          "docx",
          "xls",
          "xlsx",
          "csv",
          "txt",
          "md",
          "png",
          "jpg",
          "jpeg",
          "webp",
        ].includes(extension)
      );
    });
    if (allowed.length !== incoming.length) {
      setAttachmentError("仅支持文档、表格和图片，单个文件不能超过 20 MB。");
    } else {
      setAttachmentError("");
    }
    if (allowed.length) onAttachmentsChange([...attachments, ...allowed]);
  };
  const submit = () => {
    if (disabled || streaming || conversation?.turn || !value.trim() && !attachments.length) return;
    const text = value.trim(), files = [...attachments];
    if (conversation) {
      if (!files.length && conversation.answerQuestion(text)) {
        onChange("");
        return;
      }
      if (conversation.run(text, files, () => onSend(text, files), { delayMs: processingDelayMs })) {
        onChange("");
        onAttachmentsChange?.([]);
      }
    } else onSend(text, files);
  };
  return (
    <div className={`s2-composer ${compact ? "is-compact" : ""} ${disabled && !conversation?.turn ? "is-disabled" : ""}`}>
      {attachments.length ? (
        <div className="s2-attachments">
          {attachments.map((file, index) => (
            <span key={`${file.name}-${index}`}>
              <Icon name={file.type?.startsWith("image/") ? "image" : "file"} />
              <b>{file.name}</b>
              <button
                type="button"
                aria-label={`移除 ${file.name}`}
                onClick={() =>
                  onAttachmentsChange(
                    attachments.filter((_, itemIndex) => itemIndex !== index),
                  )
                }
              >
                <Icon name="close" />
              </button>
            </span>
          ))}
        </div>
      ) : null}
      {attachmentError ? (
        <div className="s2-attachment-error" role="alert">
          <Icon name="warning" />
          <span>{attachmentError}</span>
          <button
            type="button"
            aria-label="关闭文件错误"
            onClick={() => setAttachmentError("")}
          >
            <Icon name="close" />
          </button>
        </div>
      ) : null}
      <textarea
        ref={textareaRef}
        value={value}
        disabled={disabled}
        aria-label={ariaLabel}
        rows={compact ? 1 : 2}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            submit();
          }
        }}
        onPaste={(event) => {
          const files = Array.from(event.clipboardData?.files || []);
          if (files.length) addFiles(files);
        }}
      />
      <div className="s2-composer-toolbar">
        <div>
          {onAttachmentsChange ? <><IconButton
            icon="file"
            label="添加文件或截图"
            disabled={disabled}
            onClick={() => fileRef.current?.click()}
          />
          <input
            ref={fileRef}
            type="file"
            multiple
            accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.md,.png,.jpg,.jpeg,.webp"
            hidden
            onChange={(event) => {
              const files = Array.from(event.target.files || []);
              addFiles(files);
              event.target.value = "";
            }}
          /></> : null}
          {onAuthChange ? <AuthorizationSelector
            value={authMode}
            onChange={onAuthChange}
            disabled={disabled}
          /> : null}
        </div>
        {streaming || conversation?.turn || conversation?.outputBusy ? (
          <Button tone="secondary" icon="pause" disabled={conversation?.turn?.executing} onClick={conversation?.turn ? conversation.stop : conversation?.outputBusy ? () => { conversation.stopOutput(); onStop?.(); } : onStop}>
            停止
          </Button>
        ) : (
          <IconButton
            icon="send"
            label="发送"
            disabled={disabled || (!value.trim() && !attachments.length)}
            onClick={submit}
          />
        )}
      </div>
    </div>
  );
}

export function EmailDraftReview({
  sender,
  initialRecipients,
  initialSubject,
  initialBody,
  people,
  authMode,
  onSend,
  // After “暂不发送” the draft stays readable but can no longer be sent from here, until the user asks for it again.
  declined = false,
  // Another confirmation is open below, so only a reply about the email belongs to this card.
  otherPending = false,
  onCancel,
  onReopen,
  onReply,
}) {
  const conversation = useTaskConversation();
  const id = useId();
  const readOnly = authMode === "analysis";
  const outputBusy = Boolean(conversation?.outputBusy || conversation?.outputStopped);
  const [recipients, setRecipients] = useState(initialRecipients);
  const [subject, setSubject] = useState(initialSubject);
  const [body, setBody] = useState(initialBody);
  const [sending, setSending] = useState(false);
  const valid = !readOnly && !outputBusy && recipients.trim() && subject.trim() && body.trim();

  const send = () => {
    if (!valid || sending) return;
    setSending(true);
    window.setTimeout(() => {
      onSend({ recipients, subject, body });
      setSending(false);
    }, 650);
  };

  // Typing in the input box does the same as the buttons and fields here.
  const answerTyped = useRef(null);
  const justDeclined = useRef(false);
  const decline = (said) => {
    justDeclined.current = true;
    onReply?.(said, `好的，这次不发送，邮件草稿已保留。${howToResume("email", true)}`);
    onCancel();
  };
  answerTyped.current = (said) => {
    if (!onReply || sending) return false;
    const answersDecline = declined && justDeclined.current;
    justDeclined.current = false;
    if (answersDecline && !otherPending && nods(said)) return Boolean(conversation.run(said, [], () => onReply(said, "好的，邮件没有发出，草稿保留着。")));
    if ((declined || otherPending) && !/邮件|主题|标题|正文|开头|结尾|落款|收件人|发(?:送|出|吧|了|给)/.test(said)) return false;
    const reading = readEmailReply(said, { subject, body, recipients, people });
    if (!reading) return false;
    return Boolean(conversation.run(said, [], () => {
      if (declined && reading.action === "decline") return onReply(said, "邮件没有发出，草稿保留着。");
      if (declined && reading.action === "confirm") {
        onReply(said, "已重新打开这封邮件，还没有发出。核对后回复“确认发送”，或说明要改哪里。");
        return onReopen();
      }
      if (reading.action === "confirm") {
        if (readOnly) return onReply(said, "当前仅分析，邮件没有发出。切换为“执行前确认”后可以继续确认。");
        onReply(said, "已按上面的内容发送。");
        return onSend({ recipients, subject, body });
      }
      if (reading.action === "decline") return decline(said);
      if (declined && reading.action === "edit") onReopen();
      if (reading.patch?.subject) setSubject(reading.patch.subject);
      if (reading.patch?.body) setBody(reading.patch.body);
      if (reading.patch?.recipients) setRecipients(reading.patch.recipients);
      return onReply(said, reading.message);
    }));
  };
  useEffect(() => {
    if (!declined) return conversation?.registerWait(id, "等待你的确认，也可以直接回复");
  }, [conversation?.registerWait, id, declined]);
  useEffect(() => conversation?.registerQuestion(id, (said) => answerTyped.current(said)), [conversation?.registerQuestion, id]);

  return (
    <section className="s2-email-review" aria-label={declined ? "邮件草稿" : "邮件发送确认"}>
      <header>
        <i>
          <Icon name="mail" />
        </i>
        <span>
          <b>{declined ? "邮件草稿已保留" : "确认邮件内容"}</b>
          <small>{declined ? "这次没有发送。" : "Hunter 已起草邮件，但不会自动发送。"}</small>
        </span>
      </header>
      <div className="s2-email-fields">
        <label>
          <span>发件人</span>
          <input value={sender} readOnly />
        </label>
        <label>
          <span>收件人</span>
          <input
            value={recipients}
            readOnly={declined}
            onChange={(event) => setRecipients(event.target.value)}
          />
        </label>
        <label>
          <span>主题</span>
          <input
            value={subject}
            readOnly={declined}
            onChange={(event) => setSubject(event.target.value)}
          />
        </label>
        <label>
          <span>正文</span>
          <textarea
            rows={7}
            value={body}
            readOnly={declined}
            onChange={(event) => setBody(event.target.value)}
          />
        </label>
      </div>
      {declined ? null : <footer>
        <small>{readOnly ? "当前仅分析，不会发送邮件。" : "如需附件，请先添加文件并逐项确认。本次邮件没有附件。"}</small>
        <div>
          <Button tone="secondary" disabled={sending || outputBusy} onClick={() => decline("已点击：暂不发送")}>
            暂不发送
          </Button>
          <Button
            tone="primary"
            icon="send"
            loading={sending}
            disabled={!valid}
            onClick={send}
          >
            确认发送
          </Button>
        </div>
      </footer>}
    </section>
  );
}

export function UserMessage({ children, time = "今天 09:06" }) {
  return (
    <div className="s2-user-message" tabIndex={0}>
      <div>{children}</div>
      <time>{time}</time>
    </div>
  );
}

function safeMarkdownHref(href) {
  if (!href) return undefined;
  if ((href.startsWith("/") && !href.startsWith("//")) || href.startsWith("#"))
    return href;
  try {
    const url = new URL(href);
    return ["http:", "https:"].includes(url.protocol) ? href : undefined;
  } catch {
    return undefined;
  }
}

export function createMarkdownTable(headers, rows) {
  const escapeCell = (value) =>
    String(value ?? "—")
      .replaceAll("|", "\\|")
      .replace(/\s*\n\s*/g, " ");
  return [
    `| ${headers.map(escapeCell).join(" | ")} |`,
    `| ${headers.map(() => "---").join(" | ")} |`,
    ...rows.map((row) => `| ${row.map(escapeCell).join(" | ")} |`),
  ].join("\n");
}

export function HunterMarkdown({ content, budget = Infinity }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      rehypePlugins={Number.isFinite(budget) ? [[rehypeReplyStream, { budget }]] : []}
      skipHtml
      components={{
        table: ({ node: _node, ...props }) => (
          <div className="s2-markdown-table-scroll"><table className="s2-markdown-table" {...props} /></div>
        ),
        blockquote: ({ node: _node, ...props }) => (
          <blockquote className="s2-markdown-note" {...props} />
        ),
        a: ({ node: _node, href, ...props }) => {
          if (Number.isFinite(budget)) return <span {...props} />;
          const safeHref = safeMarkdownHref(href);
          if (!safeHref) return <span {...props} />;
          const external = /^https?:/i.test(safeHref);
          return (
            <a
              {...props}
              href={safeHref}
              rel={external ? "noreferrer" : undefined}
              target={external ? "_blank" : undefined}
            />
          );
        },
      }}
    >
      {content}
    </ReactMarkdown>
  );
}

export function HunterReply({ children, markdown, streaming = false, elapsedMs, historical = false }) {
  const conversation = useTaskConversation();
  const id = useId();
  const generation = useRef(conversation?.turn?.id || conversation?.result.generation || 0);
  const resuming = conversation?.resumeHistory && !conversation.work && generation.current === 0;
  const live = Boolean(!historical && !resuming && conversation && !conversation.outputStopped && (streaming || generation.current || conversation.work?.status === "running" || conversation.outputBusy));
  const output = useTaskReplyStream(id, markdown || "", conversation, live);
  const presentationReady = useTaskPresentationGate(`${id}:${output.key || "initial"}`);
  const completed = useRef(null);
  useEffect(() => {
    if (!streaming) return conversation?.registerReply(id, generation.current);
  }, [conversation?.registerReply, id, streaming]);
  if (generation.current && conversation?.result.generation === generation.current && conversation.result.elapsed) completed.current = conversation.result;
  const isLastReply = conversation?.replies.filter(reply => reply.generation === generation.current).at(-1)?.id === id;
  const isTimingReply = generation.current ? conversation?.replies.find(reply => reply.generation === generation.current)?.id === id : isLastReply;
  const outputElapsed = output.queuedAt ? (output.finishedAt || performance.now()) - output.queuedAt : 0;
  const elapsed = Number.isFinite(elapsedMs) ? elapsedMs + outputElapsed : completed.current?.elapsed ?? (generation.current === 0 ? conversation?.initialElapsed : null);
  if (generation.current && conversation?.turn?.id === generation.current) return null;
  if (output.pending && conversation?.outputs[0]?.key !== output.key) return null;
  if (!markdown && !presentationReady) return null;
  return (
    <article
      className={`s2-hunter-reply ${streaming ? "is-streaming" : ""}`}
      data-renderer={markdown ? "markdown" : "controlled"}
      data-output-state={output.stopped ? "stopped" : output.complete ? "complete" : "streaming"}
      data-reply-generation={generation.current}
      aria-busy={output.pending}
    >
      {conversation && !streaming && isTimingReply && Number.isFinite(elapsed) ? <TaskTurnSummary elapsed={elapsed} /> : null}
      {markdown ? <HunterMarkdown content={output.source} budget={output.complete ? Infinity : output.budget} /> : null}
      {output.complete && presentationReady ? children : null}
    </article>
  );
}


// Existing scenario state still determines work status; no plan is rendered.
export { TaskActivity };

export function WorkHistory({
  items,
  collapsed,
  onToggle,
  currentId,
  onSelect,
  onCreate,
  drawerBreakpoint = 1180,
  loadState,
  onRetry,
}) {
  const lifecycle = useOpportunityState();
  const pins = useTaskPins();
  const presentation = useTaskPresentation();
  const orderedItems = useMemo(
    () => applyTaskPins(applyTaskPresentation(mergeLifecycleTasks(items, lifecycle), presentation), pins),
    [items, lifecycle, pins, presentation],
  );
  useEffect(() => {
    const current = orderedItems.find(item => item.id === currentId);
    if (current?.resultKey && current.viewedResultKey !== current.resultKey)
      saveTaskPresentation(current.id, { viewedResultKey: current.resultKey });
  }, [currentId, orderedItems]);
  const [query, setQuery] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [useDrawer, setUseDrawer] = useState(() => window.matchMedia(`(max-width: ${drawerBreakpoint}px)`).matches);
  useEffect(() => {
    const media = window.matchMedia(`(max-width: ${drawerBreakpoint}px)`);
    const update = () => setUseDrawer(media.matches);
    update(); media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [drawerBreakpoint]);
  const visible = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    const scoped = orderedItems.filter(
      (item) => Boolean(item.archived) === showArchived,
    );
    return keyword
      ? scoped.filter((item) =>
          `${item.title} ${item.type} ${item.scenario || ""} ${(item.scenarios || []).join(" ")} ${item.object}`
            .toLowerCase()
            .includes(keyword),
        )
      : scoped;
  }, [orderedItems, query, showArchived]);
  return (
    <>
      <aside className={`s2-history ${collapsed ? "is-collapsed" : ""}`}>
        <header>
          {collapsed ? null : <b>任务</b>}
          <div>
            {!collapsed ? (
              <IconButton
                icon="folder"
                label={showArchived ? "查看最近任务" : "查看已归档任务"}
                className={showArchived ? "is-active" : ""}
                onClick={() => setShowArchived((current) => !current)}
              />
            ) : null}
            <IconButton icon="plus" label="新建任务" onClick={onCreate} />
            <IconButton
              icon={collapsed ? "panelRight" : "panelLeft"}
              label={useDrawer || collapsed ? "展开任务历史" : "收起任务历史"}
              onClick={() => {
                if (window.matchMedia(`(max-width: ${drawerBreakpoint}px)`).matches) {
                  setMobileOpen(true);
                } else {
                  onToggle();
                }
              }}
            />
          </div>
        </header>
        {collapsed ? (
          <div className="s2-history-collapsed-items">
            {visible.slice(0, 4).map((item) => (
              <button
                type="button"
                aria-label={item.title}
                className={item.id === currentId ? "is-active" : ""}
                key={item.id}
                onClick={() => onSelect(item)}
              >
                <Icon name="task" />
                <i className={`tone-${item.tone}`} />
              </button>
            ))}
          </div>
        ) : (
          <>
            <SearchField
              value={query}
              onChange={setQuery}
              placeholder="搜索任务"
            />
            <TaskHistoryList
              items={visible}
              currentId={currentId}
              onSelect={onSelect}
              query={query}
              archived={showArchived}
              loadState={loadState}
              onRetry={onRetry}
            />
          </>
        )}
      </aside>
      <TaskHeaderControlPortal><IconButton
        className={`s2-history-mobile-trigger${useDrawer ? " is-visible" : ""}`}
        icon="panelLeft"
        label="打开任务列表"
        onClick={() => setMobileOpen(true)}
      /></TaskHeaderControlPortal>
      <Drawer
        open={mobileOpen}
        close={() => setMobileOpen(false)}
        title="任务列表"
        side="left"
        className="s2-history-drawer"
      >
        <div className="s2-history-drawer-tools">
          <SearchField
            value={query}
            onChange={setQuery}
            placeholder="搜索任务"
          />
          <IconButton
            icon="folder"
            label={showArchived ? "查看最近任务" : "查看已归档任务"}
            className={showArchived ? "is-active" : ""}
            onClick={() => setShowArchived((current) => !current)}
          />
          <IconButton
            icon="plus"
            label="新建任务"
            onClick={() => {
              setMobileOpen(false);
              onCreate();
            }}
          />
        </div>
        <TaskHistoryList
          items={visible}
          currentId={currentId}
          onSelect={(item) => {
            setMobileOpen(false);
            onSelect(item);
          }}
          query={query}
          archived={showArchived}
          loadState={loadState}
          onRetry={onRetry}
        />
      </Drawer>
    </>
  );
}

export function DecisionRequest({ title, description, options, onSelect }) {
  return <TaskQuestion questionKey={title} title={title} description={description} options={options}
    onAnswer={({ values, text, said }) => onSelect({ ...(options.find(option => option.value === values[0]) || { value: "custom", label: text }), text, said })} />;
}

export function IdentityConflictReview({
  title,
  description,
  records,
  differences,
  note,
}) {
  return (
    <section className="s2-identity-compare">
      <header>
        <Icon name="warning" />
        <span>
          <b>{title}</b>
          <small>{description}</small>
        </span>
      </header>
      <div className="s2-identity-records">
        {records.map((record) => (
          <article key={record.label}>
            <small>{record.label}</small>
            <b>{record.name}</b>
            <p>{record.organization}</p>
            <span>{record.role}</span>
            <span>
              {record.source} · {record.updatedAt}
            </span>
          </article>
        ))}
      </div>
      <div className="s2-identity-differences">
        <table>
          <thead>
            <tr>
              <th>对比字段</th>
              <th>{records[0].label}</th>
              <th>{records[1].label}</th>
              <th>系统判断</th>
            </tr>
          </thead>
          <tbody>
            {differences.map((difference) => (
              <tr key={difference.field}>
                <th>{difference.field}</th>
                <td data-label={records[0].label}>{difference.current}</td>
                <td data-label={records[1].label}>{difference.incoming}</td>
                <td data-label="系统判断">
                  <span className={`tone-${difference.tone}`}>
                    {difference.assessment}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>{note}</p>
    </section>
  );
}
