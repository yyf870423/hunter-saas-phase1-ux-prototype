import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Icon } from "../components/Icon";
import { EmptyState, SearchField } from "../stage1/ui";
import { Button, CustomRadio, FieldGroup, FormField, Modal, ProgressBar, SelectMenu, StateBanner, StatusBadge, Tabs, useToast } from "./asset-ui";
import { batchProgress, candidateMatchState, canMatch, clearMatchReturn, CREATED_MATCH_MS, createdPositionMatches, exclusionKey, hasPositionPage, importedPeople, matchingPositions, openBatchView, openPositionLabel, openPositions, positionCatalog, positionImportProgress, positionsByLabel, readBatchView, rememberedCandidate, resumeBatchPeople, startCandidateMatch } from "./auto-matching-demo";
import { candidates } from "./data";
import { useImportTasks } from "./import-task-store";
import { matchingCatalog } from "./matching-catalog";
import { failureStageIds } from "./pipeline-relations";
import { batchPeople, batchPosition, importedMatches, RESULT_LIMIT, SAMPLE_POSITION, sampleProgress, screenPerson } from "./prescreen-demo";
import { readResumeBatch } from "./resume-batch-demo";
import "./auto-matching.css";

const percent = (done, total) => (total ? Math.round((done / total) * 100) : 0);
const NO_PAGE = "【原型说明，正式实现不展示】这个虚构岗位没有详情页，正式产品会打开该岗位的匹配结果。";

/** 匹配进行中定时刷新；结束后停止。 */
export function useMatchClock(running) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [running]);
  return now;
}

/** 从导入详情或候选人页进入岗位匹配结果时，带进来的新候选人。 */
export function usePositionIncoming(positionId, params) {
  const [tasks] = useImportTasks();
  const batchId = params.get("batch");
  const candidateId = params.get("candidate");
  const position = openPositions.find((item) => item.id === positionId) || batchPosition(positionId);
  const source = useMemo(() => {
    if (!position) return null;
    if (batchId) {
      const view = readBatchView(positionId, batchId);
      if (view) return view;
      const task = tasks.find((item) => item.id === batchId && item.type === "候选人");
      if (task?.matching?.enabled) return { people: importedPeople(task), matching: task.matching };
      const batch = readResumeBatch();
      if (batch?.id === batchId && batch.matching?.enabled) return { people: resumeBatchPeople(batch), matching: batch.matching };
    }
    const created = candidateId && rememberedCandidate(candidateId);
    const person = created || candidates.find((item) => item.id === candidateId);
    return person ? { people: [person], single: true,
      isNew: Boolean(created && !screenPerson(candidateId) && !candidateId.startsWith("match-")) } : null;
  }, [batchId, candidateId, tasks, position, positionId]);
  const key = "hunter-prototype-matching-start:" + positionId;
  const [run, setRun] = useState(() => {
    const previous = sessionStorage.getItem(key);
    if (previous) return JSON.parse(previous);
    return params.get("state") === "running" ? { startedAt: Date.now(), afterCreate: true } : null;
  });
  const [ticking, setTicking] = useState(true);
  const now = useMatchClock(ticking);
  const replay = run ? sampleProgress(run, now, positionId === SAMPLE_POSITION) : null;
  useEffect(() => {
    if (run) sessionStorage.setItem(key, JSON.stringify(run));
  }, [key, run]);
  const start = () => {
    setRun({ startedAt: Date.now(), hasPrevious: Boolean(replay?.results.length) });
    setTicking(true);
  };
  const progress = source && !source.single ? batchProgress(source.people, matchingPositions(source.matching), source.matching, now) : null;
  const row = progress?.rows.find((item) => item.position.id === positionId);
  const total = row ? source.people.length : 0;
  const done = row ? row.results.length : 0;
  const running = Boolean(row) && progress.running && done < total;
  const batchReplay = row && total > 0 ? {
    running, total, target: total, processed: done, percent: percent(done, total),
    label: running ? `正在详细评估，已处理 ${done} / ${total} 位`
      : `本批 ${done} 位候选人完成详细评估`,
  } : null;
  useEffect(() => setTicking(running || Boolean(replay?.running)), [running, replay?.running]);
  const catalog = useMemo(() => {
    if (position?.batchIndex != null) {
      return positionCatalog(position, row ? source.people : batchPeople, progress, Boolean(row));
    }
    const base = source && (row || source.single)
      ? positionCatalog(position, source.people, progress, !source.single || source.isNew)
      : matchingCatalog;
    if (positionId !== SAMPLE_POSITION) return base;
    // 以本次导入的状态为准，同一人不能占两个推荐位。
    const all = new Map([...importedMatches, ...(replay?.results || []), ...base].map(item => [item.id, item]));
    return [...all.values()];
  }, [source, position, positionId, done, replay?.results.length]);
  return { catalog, total, done, running, batch: Boolean(row), batchReplay, replay, start };
}

/** 用户新建的岗位：匹配进行中先显示算好的合适人选，重新匹配时原有结果保留。 */
export function useCreatedPositionMatching(position) {
  const runs = position?.processing.filter((item) => item.type === "matching") || [];
  const active = runs.find((item) => item.status === "running");
  const now = useMatchClock(Boolean(active));
  const fits = useMemo(() => (position ? createdPositionMatches(position) : []), [position]);
  const total = candidates.length;
  const done = active ? Math.min(total - 1, Math.max(0, Math.floor(((now - (active.startedAt || now)) / CREATED_MATCH_MS) * total))) : total;
  const catalog = useMemo(() => {
    const ready = new Set([...(position?.matches || []), ...(active ? candidates.slice(0, done).map((person) => person.id) : [])]);
    return fits.filter((person) => ready.has(person.id));
  }, [fits, position, active, done]);
  return { catalog, total, done, running: Boolean(active), batch: false, started: runs.length > 0, failed: !active && runs[0]?.status === "failed" ? runs[0].error || "请稍后重试。" : "" };
}

/** 本轮从“进行中”变为“完成”时回调一次；打开一个早已完成的页面不提醒。 */
export function useOnFinish(running, finished, onFinish) {
  const wasRunning = useRef(false);
  useEffect(() => {
    if (running) wasRunning.current = true;
    else if (finished && wasRunning.current) { wasRunning.current = false; onFinish(); }
  }, [running, finished]);
}

function PrototypeControls({ items }) {
  return <div className="s4-prototype-examples"><p>【原型说明，正式实现不展示】人选、分数和进度均为虚构，点下面的按钮查看不同情况。</p>
    <span>{items.map(([label, onClick]) => <Button size="sm" key={label} onClick={onClick}>{label}</Button>)}</span></div>;
}

function BatchMatchRows({ rows, open, forPositions }) {
  const [query, setQuery] = useState("");
  const list = useRef(null);
  const many = !forPositions && rows.length > 3;
  const term = many ? query.trim().toLowerCase() : "";
  const filtered = term ? rows.filter(({ position }) =>
    [position.name, position.company].some(value => value?.toLowerCase().includes(term))) : rows;
  return <>
    {many && <div className="s4-match-directory-search">
      <SearchField value={query} onChange={value => {
        setQuery(value);
        if (list.current) list.current.scrollTop = 0;
      }} placeholder="搜索岗位名称或公司名称" />
      <small role="status">{term ? "找到" : "共"} {filtered.length} 个岗位</small>
    </div>}
    {filtered.length ? <ul ref={list} className={many ? "s4-match-scroll-list" : undefined}
      aria-label="有匹配结果的岗位" tabIndex={many ? 0 : undefined}>
      {filtered.map((row, index) => {
        const { position, passed, conditional } = row;
        return <li key={forPositions ? index : position.id}
          className={many || passed + conditional > RESULT_LIMIT ? "is-stacked-mobile" : undefined}>
          <span>
            <b>{position.name}</b>
            {position.company ? <small>{position.company}</small> : null}
            {passed + conditional > RESULT_LIMIT ?
              <small>共 {passed + conditional} 位符合要求，展示前 {RESULT_LIMIT} 位</small> : null}
          </span>
          <span className="s4-batch-matching-counts">
            {passed ? <StatusBadge tone="success">匹配 {passed}</StatusBadge> : null}
            {conditional ? <StatusBadge tone="warning">可考虑 {conditional}</StatusBadge> : null}
          </span>
          <Button size="sm" title={forPositions ? undefined : "在新窗口查看本次导入的匹配结果"}
            aria-label={`查看${position.name}的匹配结果`} onClick={() => open(row)}>查看</Button>
        </li>;
      })}
    </ul> : <EmptyState compact icon="search" title="没有找到相关岗位" />}
  </>;
}

/**
 * 一次新增多人或多个岗位后的匹配汇总，按岗位列出合适人数。
 * people：已写入的候选人；positionItems：已创建的岗位，两者传其一。
 * writing：还有文件在写入；pending：等待身份确认的份数。
 */
export function BatchMatchingSummary({ batchId, matching, people, positionItems, writing = false, pending = 0, onChange }) {
  const navigate = useNavigate();
  const notify = useToast();
  const forPositions = Boolean(positionItems);
  const positions = matchingPositions(matching);
  // 新窗口标记或恢复“不合适”时，原窗口只刷新人数，保留搜索和列表位置。
  const [, refreshCounts] = useState(0);
  useEffect(() => {
    if (forPositions) return;
    const sync = event => {
      if (positions.some(position => event.key === exclusionKey(position.id))) {
        refreshCounts(value => value + 1);
      }
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [forPositions, positions]);
  const count = forPositions ? positionItems.length : people.length;
  const compute = (now) => forPositions ? positionImportProgress(positionItems, matching, now) : batchProgress(people, positions, matching, now);
  const [ticking, setTicking] = useState(true);
  const now = useMatchClock(ticking);
  const state = compute(now);
  const active = state.running || writing;
  useEffect(() => setTicking(active), [active, matching, count]);
  const rows = state.rows.map((row) => forPositions ? row : {
    ...row,
    passed: row.results.filter((item) => item.tier === "匹配").length,
    conditional: row.results.filter((item) => item.tier === "可考虑").length,
  });
  const suitable = rows.filter((row) => row.passed + row.conditional).sort((a, b) => b.passed - a.passed || b.conditional - a.conditional);
  const named = !forPositions && matching.scope === "selected";
  const restart = (fault = "") => onChange({ ...matching, fault, startedAt: Date.now() });
  useOnFinish(active, state.complete && count > 0, () => state.failed ? notify(`人岗匹配已结束，有 ${state.failed} 组没有成功，可以重试`, "info") : notify(suitable.length
    ? `人岗匹配完成：${suitable.slice(0, 2).map((row) => `${row.position.name} ${row.passed + row.conditional} 位`).join("，")}${suitable.length > 2 ? `等 ${suitable.length} 个岗位` : ""}有合适人选`
    : "人岗匹配完成，这批没有合适人选"));
  const open = (row) => {
    if (!hasPositionPage(row.position)) { notify(NO_PAGE, "info"); return; }
    if (forPositions) {
      clearMatchReturn(row.position.id);
      navigate(`/positions/${row.position.id}?tab=matching`);
    } else if (!openBatchView(row.position.id, batchId, people, matching)) {
      notify("未能打开岗位，请允许此站点打开新窗口后再试。", "warning");
    }
  };
  const status = state.stopped ? ["没有完成", "warning"] : !count ? ["等待写入", "neutral"] : state.running ? ["匹配中", "info"] : writing ? ["等待写入", "info"] : state.failed ? ["部分没有完成", "warning"] : ["已完成", "success"];
  const range = named ? `指定的 ${positions.length} 个岗位` : `全部 ${positions.length} 个招聘中岗位`;
  const scopeText = forPositions
    ? (count ? `${count} 个新岗位，匹配系统内可用候选人` : "岗位写入后自动匹配系统内可用候选人")
    : count ? `${count} 位候选人，匹配${range}` : `候选人写入后自动匹配${range}${named ? `：${positions.map((position) => position.name).join("、")}` : ""}`;
  return <section className="s4-batch-matching" aria-label="岗位匹配">
    <header><span><b>岗位匹配</b><small>{scopeText}</small></span><StatusBadge tone={status[1]}>{status[0]}</StatusBadge></header>
    {state.stopped ? <StateBanner tone="warning" icon="warning" title="匹配没有完成" description={forPositions ? "岗位已经创建，不用重新导入。" : "候选人已经写入，不用重新上传。"} action={<Button size="sm" icon="refresh" onClick={() => restart()}>重新匹配</Button>} /> : null}
    {state.running ? <><ProgressBar value={percent(state.done, state.total)} label={`匹配进度 ${state.done} / ${state.total} 组`} />
      <p>算好的岗位会先显示。可以离开此页，全部完成后会通知你。</p></> : null}
    {state.failed ? <StateBanner tone="warning" icon="warning" title={`有 ${state.failed} 组人岗没有匹配成功`} description="其余结果不受影响。" action={<Button size="sm" icon="refresh" onClick={() => restart()}>重试</Button>} /> : null}
    {suitable.length ? <BatchMatchRows rows={suitable} open={open} forPositions={forPositions} /> : null}
    {state.complete && count && !suitable.length ? <p>这批{forPositions ? "岗位" : "候选人"}暂时没有合适的{forPositions ? "人选" : "岗位"}。</p> : null}
    {!state.running && writing && count ? <p>其余文件写入后继续匹配。</p> : null}
    {pending ? <p>{pending} 份等待确认身份，确认并写入后自动补充匹配。</p> : null}
    {count ? <PrototypeControls items={[["重放匹配过程", () => restart()], ["看部分没有成功", () => restart("partial")], ["看没有完成", () => restart("stopped")]]} /> : null}
  </section>;
}

const TABS = ["匹配", "可考虑"];

function MatchScopeModal({ open, close, onStart }) {
  const [scope, setScope] = useState("all");
  const [selected, setSelected] = useState([]);
  const [error, setError] = useState("");
  useEffect(() => { if (open) { setScope("all"); setSelected([]); setError(""); } }, [open]);
  const start = () => {
    if (scope === "selected" && !selected.length) { setError("请至少选择一个岗位"); return; }
    onStart(matchingPositions({ scope, positions: selected }).map((position) => position.id));
  };
  return <Modal open={open} close={close} size="lg" title="匹配岗位" description="选择匹配范围，开始后在后台运行"
    footer={<><Button onClick={close}>取消</Button><Button tone="primary" onClick={start}>开始匹配</Button></>}>
    <div className="s4-match-scope">
      <CustomRadio checked={scope === "all"} onChange={() => { setScope("all"); setError(""); }} label="全部招聘中岗位" description={`当前工作空间 ${openPositions.length} 个岗位，不含已关闭和已暂停的岗位`} />
      <CustomRadio checked={scope === "selected"} onChange={() => setScope("selected")} label="指定岗位" description="只匹配本次选择的岗位" />
      {scope === "selected" ? <FormField label="选择岗位" error={error}>
        <SelectMenu label="选择岗位" value={selected} options={openPositions.map(openPositionLabel)} multiple searchable onChange={(next) => { setSelected(next); setError(""); }} />
      </FormField> : null}
    </div>
  </Modal>;
}

function PositionProgress({ relation }) {
  const navigate = useNavigate();
  const { stage, stageId, summary, note, actor, taskRoute, positionId } = relation;
  const tone = stageId === "joined" ? "success" : failureStageIds.includes(stageId)
    ? "danger" : relation.active ? "warning" : "neutral";
  const detail = summary === stage || summary === `${stage} · ${note}` ? note : summary;
  return (
    <footer className="s4-match-progress-row">
      <StatusBadge tone={tone}>{stage}</StatusBadge>
      {detail || actor ? <p>{[detail, actor].filter(Boolean).join(" · ")}</p> : null}
      <div className="s4-match-progress-actions">
        {taskRoute ? <button className="s4-inline-link" type="button" onClick={() => navigate(taskRoute)}>查看对话</button> : null}
        <button className="s4-inline-link" type="button" onClick={() => navigate(`/positions/${positionId}?tab=pipeline`)}>查看推进</button>
      </div>
    </footer>
  );
}

/** 候选人“岗位匹配”：与岗位“匹配结果”同一份结果，从候选人方向看。 */
export function CandidatePositionMatches({ candidate, relations, onEditProfile, onMatched }) {
  const navigate = useNavigate();
  const notify = useToast();
  const [scopeOpen, setScopeOpen] = useState(false);
  const [noPositions, setNoPositions] = useState(false);
  const [thin, setThin] = useState(false);
  const [picked, setPicked] = useState("");
  const [ticking, setTicking] = useState(true);
  const now = useMatchClock(ticking);
  const state = candidateMatchState(candidate, now);
  useEffect(() => setTicking(state.running), [state.running, state.run?.startedAt]);
  const ready = canMatch(candidate) && !thin;
  const start = (ids, fault = "") => {
    startCandidateMatch(candidate.id, ids, fault);
    setScopeOpen(false); setNoPositions(false); setThin(false); setPicked(""); setTicking(true);
  };
  const items = ready && !noPositions ? state.items : [];
  const progress = new Map(relations.map(relation => [relation.positionId, relation]));
  // 按两档的全部结果排除，不能把另一标签里的岗位再次列作单独推进。
  const scored = new Set(items.map(item => item.position.id));
  const otherPositions = relations.filter(relation => !scored.has(relation.positionId));
  const stale = state.running || state.stopped ? [] : items.filter((item) => item.stale);
  const rowsOf = (tier) => items.filter((item) => item.tier === tier);
  // 用户没有选过标签时，打开有结果的那一个，优先“匹配”。
  const tab = picked || TABS.find((tier) => rowsOf(tier).length) || TABS[0];
  const rows = rowsOf(tab);
  useOnFinish(state.running, !state.running && !state.stopped, () => {
    onMatched?.();
    if (state.failed.length) notify(`人岗匹配已结束，${state.failed.length} 个岗位没有成功，可以重试`, "info");
    else notify(items.length ? `人岗匹配完成：${items.length} 个岗位合适` : "人岗匹配完成，暂时没有合适的岗位");
  });
  // 打开岗位的匹配结果并定位到这个人。
  const open = (item) => {
    if (!hasPositionPage(item.position)) { notify(NO_PAGE, "info"); return; }
    clearMatchReturn(item.position.id);
    navigate(`/positions/${item.position.id}?tab=matching&candidate=${encodeURIComponent(candidate.id)}`);
  };
  const all = openPositions.map((position) => position.id);
  return <>
    {stale.length ? <StateBanner tone="warning" icon="warning" title={`${stale.length} 个岗位的结果需要更新`} description={`${stale.map((item) => item.position.name).join("、")}：候选人资料有变化，原结果先保留，重新匹配后更新。`}
      action={<Button size="sm" icon="refresh" onClick={() => setScopeOpen(true)}>重新匹配</Button>} /> : null}
    <FieldGroup title="岗位匹配" action={<Button size="sm" icon="sparkles" disabled={state.running || !ready || noPositions} onClick={() => setScopeOpen(true)}>匹配岗位</Button>}>
      <div className="s4-candidate-matches">
        {noPositions ? <StateBanner title="还没有招聘中的岗位" description="新建岗位后，会自动匹配包括这位候选人在内的人才库。" action={<Button size="sm" onClick={() => navigate("/positions/new")}>新建岗位</Button>} />
          : !ready ? <StateBanner tone="warning" icon="warning" title="资料不足，暂时不能匹配" description="补充当前职位或工作经历后，再点“匹配岗位”。" action={<Button size="sm" icon="edit" onClick={onEditProfile}>补充资料</Button>} />
            : <>
              {state.running ? <div className="s4-match-progress" role="status"><ProgressBar value={percent(state.done, state.total)} label={`正在匹配岗位，已完成 ${state.done} / ${state.total} 个`} />
                <small>算好的岗位会先显示，可以离开此页。</small></div> : null}
              {state.stopped ? <StateBanner tone="warning" icon="warning" title="这次匹配没有完成" description="候选人资料已保存，原有结果不受影响。" action={<Button size="sm" icon="refresh" onClick={() => start(state.run.positions)}>重新匹配</Button>} /> : null}
              {state.failed.length ? <StateBanner tone="warning" icon="warning" title={`${state.failed.length} 个岗位没有匹配成功`} description={`${positionsByLabel(state.failed).map((position) => position.name).join("、")}。其余结果不受影响。`}
                action={<Button size="sm" icon="refresh" onClick={() => start(state.failed)}>重试</Button>} /> : null}
              {items.length ? <Tabs label="岗位匹配分类" value={tab} onChange={setPicked} items={TABS.map((tier) => ({ value: tier, label: tier, count: rowsOf(tier).length }))} /> : null}
              {rows.length ? <div className="s4-match-list">{rows.map((item) => {
                const relation = progress.get(item.position.id);
                return (
                  <article key={item.position.id}>
                    <div className="s4-match-result-link" role="link" tabIndex={0}
                      aria-label={`查看${item.position.name}的匹配结果`}
                      onClick={() => open(item)} onKeyDown={(event) => { if (event.key === "Enter") open(item); }}>
                      <strong>{item.score}</strong>
                      <span><b>{item.position.name}</b><small>{item.position.company}</small></span>
                      {item.stale ? <StatusBadge tone="warning">需更新</StatusBadge> : null}
                      <Icon name="chevronRight" />
                      <p>{item.reason}</p>
                    </div>
                    {relation ? <PositionProgress relation={relation} /> : null}
                  </article>
                );
              })}</div>
                : items.length ? <StateBanner title={`没有“${tab}”的岗位`} />
                  : state.running || state.stopped ? null : state.matched ? <StateBanner title="暂时没有合适的岗位" description="以后新建岗位时，会自动匹配这位候选人。" />
                    : <StateBanner title="还没有匹配过岗位" description="点“匹配岗位”，看看有哪些招聘中的岗位适合。" />}
            </>}
        <PrototypeControls items={[["重放匹配过程", () => start(all)], ["看部分没有成功", () => start(all, "partial")], ["看没有完成", () => start(all, "stopped")],
          ["看资料不足", () => { setNoPositions(false); setThin(true); }], ["看没有招聘中的岗位", () => { setThin(false); setNoPositions(true); }]]} />
      </div>
    </FieldGroup>
    {otherPositions.length ? (
      <FieldGroup title={items.length ? "其他岗位推进" : "岗位推进"}>
        <div className="s4-pipeline-relations">
          {otherPositions.map(relation => (
            <article key={relation.positionId}>
              <div>
                <b>{relation.positionName}</b>
                <small>{relation.company}</small>
              </div>
              <PositionProgress relation={relation} />
            </article>
          ))}
        </div>
      </FieldGroup>
    ) : null}
    <MatchScopeModal open={scopeOpen} close={() => setScopeOpen(false)} onStart={(ids) => start(ids)} />
  </>;
}
