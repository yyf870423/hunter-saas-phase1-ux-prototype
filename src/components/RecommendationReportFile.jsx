import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";
import { Button, Modal, useToast } from "../stage1/ui";
import { FloatingPanel, FormField, SelectMenu, StateBanner, TextArea } from "../stage4/asset-ui";
import { useGraphMenuDismiss as useMenuDismiss } from "./useGraphMenuDismiss";
import { existingReports, reportKey, sampleReport } from "../stage4/recommendation-report-demo";
import "./recommendation-report.css";

const sameText = (a, b) => JSON.stringify(a.blocks) === JSON.stringify(b.blocks);
const label = (n, total) => "第 " + n + " 版" + (n === total ? "（最新）" : "");

function useReportDraft(position, candidate, demoState) {
  const key = reportKey(position.id, candidate.id);
  const [reports, setReports] = useState(() => existingReports(position, candidate));
  const [number, setNumber] = useState(reports.length);
  const [drafts, setDrafts] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const timer = useRef();
  const failNext = useRef(demoState === "error");
  const original = reports[number - 1];
  const draft = drafts[number] || "";
  useEffect(() => () => window.clearTimeout(timer.current), []);

  function submit(onSaved) {
    if (timer.current || (original && !draft.trim())) return;
    setBusy(true);
    setError("");
    timer.current = window.setTimeout(() => {
      timer.current = null;
      setBusy(false);
      if (failNext.current) {
        failNext.current = false;
        setError(original ? "修改失败，原报告已保留。请重试。" : "生成失败，报告要求已保留。请重试。");
        return;
      }
      const report = sampleReport(position, candidate, draft.trim(), original);
      if (original && sameText(original, report)) {
        setError("【原型说明，正式实现不展示】本次示例正文没有变化。可尝试“精简为两句话”或“分点突出团队管理”。");
        return;
      }
      const date = new Date().toLocaleString("zh-CN", {
        month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit",
      });
      const next = [...reports, { ...report, date }];
      try {
        sessionStorage.setItem(key, JSON.stringify(next));
      } catch {
        setError("报告未能保存，请重试。");
        return;
      }
      setReports(next);
      setDrafts(d => ({ ...d, [number]: "" }));
      setNumber(next.length);
      onSaved();
    }, 650);
  }

  return {
    reports, number, original, draft, busy, error, submit,
    change(value) {
      setDrafts(d => ({ ...d, [number]: value }));
      setError("");
    },
    select(value) {
      setNumber(value);
      setError("");
    },
  };
}

function ReportDownloadMenu({ report, compact = false }) {
  const notify = useToast();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const downloading = useRef(false);
  const trigger = useRef(null);
  const panel = useRef(null);
  const close = () => {
    setOpen(false);
    if (panel.current?.contains(document.activeElement)) trigger.current?.focus({ preventScroll: true });
  };
  useMenuDismiss(open, close, trigger, panel);

  function menuKeys(event) {
    if (event.key === "Tab") return close();
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const items = [...panel.current.querySelectorAll('[role="menuitem"]')];
    const index = items.indexOf(document.activeElement);
    const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1
      : (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
    items[next].focus();
  }
  async function download(ext) {
    if (downloading.current) return;
    downloading.current = true;
    close();
    setPending(true);
    try {
      const { downloadSample } = await import("../stage4/recommendation-download");
      await downloadSample(report.blocks, ext);
    } catch {
      notify("下载失败，请重试。", "error");
    } finally {
      downloading.current = false;
      setPending(false);
    }
  }

  return <>
    <Button icon="download" className="d2-download" size={compact ? "sm" : "md"}
      aria-label="下载" aria-haspopup="menu" aria-expanded={open} loading={pending}
      onClick={event => {
        trigger.current = event.currentTarget;
        setOpen(value => !value);
      }}>
      下载<Icon name={open ? "chevronUp" : "chevronDown"} />
    </Button>
    <FloatingPanel open={open} anchorRef={trigger} panelRef={panel} align="end" width={132}
      role="menu" ariaLabel="下载格式" className="s4-select-panel"
      portalTarget={trigger.current?.closest(".s1-app")}>
      <div className="s4-select-options" onKeyDown={menuKeys}>
        <button type="button" role="menuitem" tabIndex={-1} autoFocus onClick={() => download("docx")}>Word</button>
        <button type="button" role="menuitem" tabIndex={-1} onClick={() => download("pdf")}>PDF</button>
      </div>
    </FloatingPanel>
  </>;
}

function ReportInput({ state }) {
  return <>
    <FormField label={state.original ? "修改要求" : "报告要求（选填）"}>
      <TextArea value={state.draft} onChange={state.change} disabled={state.busy}
        rows={state.original ? 6 : 5}
        placeholder={state.original ? "例如：保留首段，分点突出团队管理和项目交付经验" : "例如：给业务负责人看，重点写真机部署经验和面试时需要核实的问题"} />
    </FormField>
    {state.error && <div role="alert"><StateBanner tone="warning" title={state.error} /></div>}
  </>;
}

function SubmitButton({ state, onSaved }) {
  return <Button tone="primary" icon="filePen" disabled={Boolean(state.original && !state.draft.trim())}
    loading={state.busy} onClick={() => state.submit(onSaved)}>
    {state.original ? (state.busy ? "正在修改" : "按要求修改") : (state.busy ? "正在生成" : "生成报告")}
  </Button>;
}

export function RecommendationReportFile({ candidate, positionId, positionTitle, readOnly, onOpen, demoState }) {
  const state = useReportDraft({ id: positionId, name: positionTitle }, candidate, demoState);
  const [open, setOpen] = useState(false);
  const latest = state.original;
  const close = () => { if (!state.busy) setOpen(false); };
  return <>
    <div className="recommendation-report-file d2-report-entry">
      <i><Icon name={latest ? "filePen" : "file"} /></i>
      <span>
        <b>{latest ? candidate.name + " · 推荐报告" : "尚未生成推荐报告"}</b>
        {latest && <small>第 {state.number} 版 · {latest.date}</small>}
      </span>
      <div>
        {latest ? <>
          <Button size="sm" onClick={onOpen}>{readOnly ? "在线预览" : "查看与修改"}</Button>
          <ReportDownloadMenu report={latest} compact />
        </> : !readOnly && <Button icon="filePen" onClick={() => setOpen(true)}>生成推荐报告</Button>}
      </div>
    </div>
    <Modal title="生成推荐报告" open={open} close={close} closeDisabled={state.busy}
      description={candidate.name + " · " + positionTitle}
      footer={<>
        <Button onClick={close} disabled={state.busy}>取消</Button>
        <SubmitButton state={state} onSaved={onOpen} />
      </>}>
      <ReportInput state={state} />
    </Modal>
  </>;
}

function ReportPaper({ report }) {
  return <article className="d2-paper" aria-label="报告正文">
    {report.blocks.map(({ kind, text }, index) => {
      const Tag = kind === "title" ? "h2" : kind === "heading" ? "h3" : "p";
      return <Tag className={"d2-" + kind} key={index}>{text}</Tag>;
    })}
  </article>;
}

export function RecommendationReportWorkspace({ position, candidate, onClose, readOnly, demoState }) {
  const state = useReportDraft(position, candidate, demoState);
  const report = state.original;
  const total = state.reports.length;
  const versions = state.reports.map((_, index) => label(index + 1, total)).reverse();
  const notify = useToast();
  const top = useRef();
  useEffect(() => {
    top.current?.scrollIntoView({ block: "start" });
  }, [state.number]);
  async function copy() {
    const text = report.blocks.map(block => (block.kind === "bullet" ? "• " : "") + block.text).join("\n\n");
    try {
      await navigator.clipboard.writeText(text);
      notify("报告正文已复制", "success");
    } catch {
      notify("复制失败，请选中正文后复制。", "error");
    }
  }
  return (
    <div className="s4-detail-page d2-report" ref={top}>
      <Button size="sm" tone="ghost" icon="chevronLeft" disabled={state.busy} onClick={onClose}>返回匹配结果</Button>
      <header className="d2-toolbar">
        <h1>推荐报告</h1>
        {report && <>
          <SelectMenu ariaLabel="报告版本" value={label(state.number, total)}
            className="d2-versions" options={versions} disabled={state.busy}
            onChange={value => state.select(total - versions.indexOf(value))} />
          <div className="d2-actions">
            <Button icon="copy" onClick={copy}>复制正文</Button>
            <ReportDownloadMenu key={state.number} report={report} />
          </div>
        </>}
      </header>
      <div className={"d2-body" + (readOnly || !report ? " is-single" : "")}>
        {report && <ReportPaper report={report} />}
        {!readOnly && <aside className="d2-draft">
          {!report && <h2>{candidate.name} · {position.name}</h2>}
          <ReportInput state={state} />
          <SubmitButton state={state} onSaved={() => notify(report ? "已保存新版报告" : "报告已生成", "success")} />
        </aside>}
        {!report && readOnly && <StateBanner title="尚未生成推荐报告" />}
      </div>
    </div>
  );
}
