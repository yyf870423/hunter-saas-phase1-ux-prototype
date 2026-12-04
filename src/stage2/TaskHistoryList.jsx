import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Icon } from "../components/Icon";
import { Button, EmptyState, IconButton, Modal, useToast } from "../stage1/ui";
import { FloatingPanel, FormField, TextInput, TooltipText } from "../stage4/asset-ui";
import { saveTaskPin } from "./task-pin-store";
import { saveTaskPresentation } from "./task-presentation-store";
import { TaskInputBadge } from "./TaskInputBadge";

export function TaskPinButton({ item }) {
  const notify = useToast();
  const action = item.pinned ? "取消置顶" : "置顶任务";
  return (
    <TooltipText
      className={`s2-task-pin ${item.pinned ? "is-pinned" : ""}`}
      tip={action}
      trigger="always"
    >
      <IconButton
        icon="pin"
        label={`${action}：${item.title}`}
        aria-pressed={item.pinned}
        onClick={() => {
          if (saveTaskPin(item.id, !item.pinned))
            notify(item.pinned ? "已取消置顶" : "任务已置顶", "success");
          else notify("无法保存置顶设置，请重试", "error");
        }}
      />
    </TooltipText>
  );
}

export function TaskHistoryList({
  items,
  currentId,
  onSelect,
  query,
  archived,
  loadState,
  onRetry,
}) {
  if (loadState === "error") return <EmptyState compact icon="warning" title="任务列表读取失败" description="未能读取任务，已有输入仍保留。" action={<Button size="sm" icon="refresh" onClick={onRetry}>重新加载任务</Button>} />;
  if (loadState === "empty") return <EmptyState compact icon="task" title="暂无任务" description="新建任务后会显示在这里。" />;
  if (!items.length)
    return (
      <EmptyState
        compact
        icon="task"
        title={
          query.trim()
            ? "没有匹配的任务"
            : archived
              ? "暂无已归档任务"
              : "暂无任务"
        }
      />
    );
  const groups = archived
    ? [{ id: "archived", title: "已归档", items }]
    : [
        { id: "pinned", title: "置顶", items: items.filter(item => item.pinned) },
        { id: "recent", title: "最近", items: items.filter(item => !item.pinned) },
      ];
  return (
    <div className="s2-history-list">
      {groups.filter(group => group.items.length > 0).map(group => (
        <section className="s2-history-group" key={group.id} aria-label={group.title}>
          <h3 className="s2-history-group-title">{group.title}</h3>
          {group.items.map(item => <TaskHistoryRow key={item.id} item={item} currentId={currentId} onSelect={onSelect} />)}
        </section>
      ))}
    </div>
  );
}

function TaskHistoryRow({ item, currentId, onSelect }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [dialog, setDialog] = useState(null);
  const [name, setName] = useState(item.title);
  const [error, setError] = useState("");
  const anchorRef = useRef(null), panelRef = useRef(null);
  const rowRef = useRef(null), endRef = useRef(null);
  const unreadResult = !item.needsInput && item.resultKey && item.viewedResultKey !== item.resultKey;
  useLayoutEffect(() => {
    const update = () => {
      if (!rowRef.current || !endRef.current) return;
      const covered = Math.max(0, Math.ceil(endRef.current.getBoundingClientRect().width) - 24);
      rowRef.current.style.setProperty("--s2-history-cover", `${covered}px`);
      rowRef.current.dataset.covered = String(covered > 0);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(endRef.current);
    return () => observer.disconnect();
  }, []);
  const notify = useToast(), navigate = useNavigate();
  useEffect(() => {
    if (!menuOpen) return undefined;
    const dismiss = event => { if (!anchorRef.current?.contains(event.target) && !panelRef.current?.contains(event.target)) setMenuOpen(false); };
    const escape = event => { if (event.key === "Escape") { setMenuOpen(false); anchorRef.current?.querySelector("button")?.focus(); } };
    document.addEventListener("pointerdown", dismiss); document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", dismiss); document.removeEventListener("keydown", escape); };
  }, [menuOpen]);
  const save = patch => {
    if (!saveTaskPresentation(item.id, patch)) { setError("未能保存，请保留当前内容后重试。"); return false; }
    setError(""); setMenuOpen(false); setDialog(null); return true;
  };
  return <>
        <div ref={rowRef} className={`s2-history-entry${menuOpen ? " is-menu-open" : ""}${item.id === currentId ? " is-current" : ""}${item.needsInput || unreadResult ? " has-reminder" : ""}`} data-task-id={item.id}>
          <button
            type="button"
            className={`s2-history-item ${item.id === currentId ? "is-active" : ""}`}
            onClick={() => onSelect(item)}
          >
            <TooltipText className="s2-history-title" tip={item.title}>{item.title}</TooltipText>
          </button>
          <div ref={endRef} className="s2-history-row-end">
            <TaskInputBadge needsInput={item.needsInput} compact />
            <div className="s2-history-actions">
              <TaskPinButton item={item} />
              <span ref={anchorRef}><IconButton icon="more" label={`更多操作：${item.title}`} aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(open => !open)} /></span>
            </div>
            {unreadResult ? <TooltipText className="s2-history-result-hint" tip="有新结果待查看" trigger="always"><span className="s2-history-result-dot" role="img" aria-label="有新结果待查看" /></TooltipText> : null}
          </div>
        </div>
        <FloatingPanel open={menuOpen} anchorRef={anchorRef} panelRef={panelRef} className="s2-more-menu s2-history-action-menu" width={184} matchAnchorWidth={false} align="end" role="menu" ariaLabel="任务操作">
          <button type="button" role="menuitem" onClick={() => { setName(item.title); setError(""); setDialog("rename"); setMenuOpen(false); }}><Icon name="edit" />重命名</button>
          <button type="button" role="menuitem" onClick={() => {
            if (!item.archived && item.archiveBlockedReason) { setMenuOpen(false); notify(item.archiveBlockedReason, "error"); return; }
            if (save({ archived: !item.archived })) { notify(item.archived ? "已恢复到最近任务" : "任务已归档"); if (item.id === currentId) navigate("/tasks"); }
            else notify("未能保存归档设置，请重试", "error");
          }}><Icon name="folder" />{item.archived ? "取消归档" : "归档任务"}</button>
        </FloatingPanel>
        <Modal open={dialog === "rename"} close={() => setDialog(null)} title="重命名任务" footer={<><Button onClick={() => setDialog(null)}>取消</Button><Button tone="primary" disabled={!name.trim() || Array.from(name.trim()).length > 300} onClick={() => save({ title: name })}>保存</Button></>}>
          <FormField label="任务标题" required><TextInput value={name} onChange={setName} /></FormField>
          {error ? <p role="alert">{error}</p> : null}
        </Modal>
      </>;
}
