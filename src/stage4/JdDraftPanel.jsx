import { useEffect, useRef, useState } from "react";
import { Button, StateBanner, TextInput } from "./asset-ui";
import { addJdLine, removeJdLine, reviseJd, writeJd } from "./position-jd-draft";
import { tidyJd } from "./position-jd-parse";

const DONE_TEXT = {
  expand: ["AI 已补写成完整 JD", "你写明的要求都保留了；其余按同类岗位补写，能力部分只写成优先项，匹配时不作为硬要求。"],
  rewrite: ["AI 已重新组织岗位 JD", "内容按职责和要求分开写，你写明的要求都保留了。"],
  condense: ["AI 已精简岗位 JD", "删掉了公司宣传、福利、套话和重复内容，具体的职责和要求都保留了。"],
  revised: ["已按你的要求修改岗位 JD", "不合适可以撤销修改，或恢复原文。"],
};

const IDLE = { status: "idle", mode: "", source: "", sourceJd: "", aiJd: "", showingSource: false, questions: [], settled: {}, note: "", previous: null, reviseError: "" };

/** 要显示的问题：用原文时不问；用户自己填了该字段，也不用再问。 */
function openQuestions({ showingSource, questions, settled }, draft) {
  return showingSource ? [] : questions.filter(({ id, suggest }) =>
    !suggest || (settled[id] ? draft[suggest.field] === suggest.value : !draft[suggest.field] || draft[suggest.field] === "不限"));
}

/**
 * 补写岗位 JD 的状态：补写中 → 完成 / 失败 / 停止，之后可以采用建议值、按一句话修改、恢复原文。
 * 只改 JD 和用户点了采用（或在一句话里写明）的字段，不覆盖用户正在填的其它内容。
 */
export function useJdDraft(updateDraft, initial) {
  const [state, setState] = useState(() => ({ ...IDLE, ...initial }));
  const timer = useRef(0);
  const patch = (next) => setState((current) => ({ ...current, ...(typeof next === "function" ? next(current) : next) }));
  const later = (work, delay) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(work, delay);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const setJd = (change) => updateDraft((draft) => ({ ...draft, jd: typeof change === "function" ? change(draft.jd) : change }));

  const write = (source) => {
    setState({ ...IDLE, status: "writing", source, sourceJd: source });
    setJd(source);
    later(() => {
      try {
        const result = writeJd(source);
        patch({ status: "done", mode: result.mode, aiJd: result.jd, questions: result.questions || [], note: result.note || "" });
        setJd(result.jd);
      } catch {
        patch({ status: "failed" });
        setJd(tidyJd(source));
      }
    }, 2600);
  };
  return {
    ...state,
    snapshot: state,
    busy: state.status === "writing" || state.status === "revising",
    /** 还没回答的问题数。 */
    waiting: (draft) => openQuestions(state, draft).filter(({ id }) => !state.settled[id]).length,
    /** 新解析了一份输入：清掉上一份的状态；需要补写时开始写。 */
    begin: (source, mode) => {
      window.clearTimeout(timer.current);
      if (mode === "tidy") setState({ ...IDLE, status: "done", mode, source, sourceJd: source, aiJd: tidyJd(source) });
      else write(source);
    },
    retry: () => write(state.source),
    stop: () => { window.clearTimeout(timer.current); patch({ status: "stopped" }); setJd(tidyJd(state.source)); },
    // 切换原文和 AI 版本时，两边各自保留用户改过的内容。
    toggleSource: (currentJd) => {
      patch({ showingSource: !state.showingSource, reviseError: "", ...(state.showingSource ? { sourceJd: currentJd } : { aiJd: currentJd }) });
      setJd(state.showingSource ? state.aiJd : state.sourceJd);
    },
    settle: (question, choice) => {
      patch((current) => ({ settled: { ...current.settled, [question.id]: choice } }));
      updateDraft((draft) => ({ ...draft, ...(choice.field ? { [choice.field]: choice.value } : {}), jd: addJdLine(draft.jd, choice.title, choice.line) }));
    },
    unsettle: (question) => {
      const choice = state.settled[question.id];
      patch((current) => ({ settled: Object.fromEntries(Object.entries(current.settled).filter(([id]) => id !== question.id)) }));
      updateDraft((draft) => ({ ...draft, ...(choice.field && draft[choice.field] === choice.value ? { [choice.field]: "" } : {}), jd: removeJdLine(draft.jd, choice.title, choice.line) }));
    },
    revise: (draft, instruction, onDone) => {
      patch({ status: "revising", reviseError: "" });
      later(() => {
        const result = reviseJd(draft.jd, instruction);
        if (!result) return patch({ status: "done", reviseError: "没能按这句话修改，JD 保持不变。请换个说法再试。" });
        patch({ status: "done", showingSource: false, mode: "revised", previous: { jd: draft.jd, mode: state.mode, showingSource: state.showingSource, fields: Object.fromEntries(Object.keys(result.fields).map((key) => [key, draft[key]])) } });
        updateDraft((current) => ({ ...current, ...result.fields, jd: result.jd }));
        onDone();
      }, 1400);
    },
    undoRevise: () => {
      updateDraft((draft) => ({ ...draft, ...state.previous.fields, jd: state.previous.jd }));
      patch({ mode: state.previous.mode, showingSource: state.previous.showingSource, previous: null, reviseError: "" });
    },
  };
}

function Question({ question, settled, disabled, onSettle, onUndo }) {
  if (settled) return <li><p>{question.text}</p><span><em>已采用：{settled.label || settled.value}</em>
    <Button size="sm" disabled={disabled} onClick={onUndo}>撤销</Button></span></li>;
  const { suggest, options } = question;
  return <li><p>{question.text}</p><span>{suggest ? <Button size="sm" disabled={disabled} onClick={() => onSettle(suggest)}>采用 {suggest.value}</Button> :
    options.map((option) => <Button size="sm" key={option.label} disabled={disabled} onClick={() => onSettle(option)}>{option.label}</Button>)}</span></li>;
}

/** “完整岗位 JD”下方：补写进度和结果、最多 3 个待确认问题、按一句话修改、恢复原文。 */
export function JdDraftPanel({ jdDraft, draft, disabled = false }) {
  const [wish, setWish] = useState("");
  const { status, mode, showingSource, settled } = jdDraft;
  if (status === "idle") return null;
  if (status === "writing") return <section className="s4-jd-draft" aria-label="补写岗位 JD" aria-live="polite">
    <StateBanner icon="refresh" title="AI 正在补写岗位 JD" description="写好后会自动填入上方，可以先核对其它资料。" action={<Button size="sm" onClick={jdDraft.stop}>不等了，用原文</Button>} /></section>;
  const locked = disabled || jdDraft.busy;
  const questions = openQuestions(jdDraft, draft);
  const waiting = jdDraft.waiting(draft);
  const written = status !== "failed" && status !== "stopped";
  const submit = () => wish.trim() && jdDraft.revise(draft, wish, () => setWish(""));
  return <section className="s4-jd-draft" aria-label="补写岗位 JD">
    {status === "failed" ? <StateBanner tone="warning" title="AI 没能补写岗位 JD" description="已先用你写的内容，可以重试，也可以直接在上方补充。" action={<Button size="sm" disabled={disabled} onClick={jdDraft.retry}>重试</Button>} /> :
      status === "stopped" ? <StateBanner title="已停止补写，正在使用你写的原文" description="也可以随时让 AI 继续补写。" action={<Button size="sm" disabled={disabled} onClick={jdDraft.retry}>让 AI 补写</Button>} /> :
      showingSource ? <StateBanner title="正在使用你写的原文" description="AI 写的版本还在，可以随时换回。" action={<Button size="sm" disabled={locked} onClick={() => jdDraft.toggleSource(draft.jd)}>用回 AI 版本</Button>} /> :
      <>{DONE_TEXT[mode] ? <StateBanner icon="sparkles" title={DONE_TEXT[mode][0]} description={[DONE_TEXT[mode][1], jdDraft.note].filter(Boolean).join("")}
        action={<Button size="sm" disabled={locked} onClick={() => jdDraft.toggleSource(draft.jd)}>恢复原文</Button>} /> : null}</>}
    {written && questions.length ? <div className="s4-jd-questions"><b>{waiting ? `还有 ${waiting} 处想和你确认` : "都确认好了"}</b>{waiting ? <small>不选也可以创建岗位</small> : null}
      <ul>{questions.map((item) => <Question key={item.id} question={item} settled={settled[item.id]} disabled={locked} onSettle={(choice) => jdDraft.settle(item, choice)} onUndo={() => jdDraft.unsettle(item)} />)}</ul></div> : null}
    {written ? <form className="s4-jd-revise" onSubmit={(event) => { event.preventDefault(); if (!locked) submit(); }}>
      <TextInput ariaLabel="告诉 AI 怎么改 JD" value={wish} onChange={setWish} disabled={locked} placeholder="告诉 AI 怎么改，例如：精简一点，或 去掉管理职责" />
      <Button loading={status === "revising"} disabled={locked || !wish.trim()} onClick={submit}>{status === "revising" ? "修改中" : "修改 JD"}</Button>
      {jdDraft.previous && !showingSource && status !== "revising" ? <Button disabled={locked} onClick={jdDraft.undoRevise}>撤销修改</Button> : null}
      {!DONE_TEXT[mode] && !showingSource ? <Button disabled={locked} onClick={() => jdDraft.toggleSource(draft.jd)}>恢复原文</Button> : null}
      {jdDraft.reviseError ? <b>{jdDraft.reviseError}</b> : null}
    </form> : null}
  </section>;
}
