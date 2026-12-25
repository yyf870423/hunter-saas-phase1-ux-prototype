import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { EmptyState } from "../stage1/ui";
import {
  AssetListState,
  AssetPageHeader,
  Button,
  CustomCheckbox,
  DatePicker,
  FilterBar,
  Modal,
  Pagination,
  StatusBadge,
  TagList,
  TooltipText,
  usePagedUrlState,
  useToast,
} from "./asset-ui";
import { PublicationAsk } from "./PublicationAsk";
import { libraryWorks } from "./publication-library-data";
import { workPeople, workUnits } from "./publication-scope";
import { listedWorks, removeWorks, resetPublications, usePublications, workLinks } from "./publication-store";
import { publicationText, relationBadge } from "./publication-ui";
import "./publications.css";

const sourceOptions = ["从库里找的", "我导入的"];
const relationOptions = ["已关联候选人", "可能是候选人", "没有关联"];
const relationOf = (links) =>
  links.some((item) => item.status === "linked") ? relationOptions[0] : links.length ? relationOptions[1] : relationOptions[2];

function RemoveModal({ kind, works, close, onDone }) {
  const { label, unit } = publicationText[kind];
  const own = works.filter((work) => work.private).length;
  const mapped = works.length - own;
  return (
    <Modal open close={close} title={`把 ${works.length} ${unit}${label}移出列表`}
      footer={<><Button onClick={close}>取消</Button><Button tone="danger" onClick={onDone}>移出</Button></>}>
      <ul className="s4-remove-effects">
        {mapped ? <li>库里的 {mapped} {unit}不再显示在列表里，以后可以再找回来。</li> : null}
        {own ? <li>单独保存的 {own} {unit}进回收站，保留 30 天，可以恢复。</li> : null}
        <li>已经关联到候选人的不受影响。</li>
      </ul>
    </Modal>
  );
}

export function PublicationListPage({ kind }) {
  const text = publicationText[kind];
  const navigate = useNavigate();
  const location = useLocation();
  const notify = useToast();
  const state = usePublications();
  const [params, setParams] = useSearchParams();
  const paging = usePagedUrlState([5, 10, 20], 10);
  const [removing, setRemoving] = useState(null);
  const [selected, setSelected] = useState(new Set());

  // 原型入口：?state=filled 直接看列表里已经有内容的样子。
  const view = params.get("state") || "";
  const unavailable = ["loading", "error", "limited"].includes(view);
  useEffect(() => { if (view === "filled" && state.demo !== "filled") resetPublications("filled"); }, [view, state.demo]);

  const setQuery = (changes) => setParams((current) => {
    const next = new URLSearchParams(current);
    for (const [key, value] of Object.entries(changes)) {
      if (!value || value.length === 0) next.delete(key);
      else next.set(key, Array.isArray(value) ? value.join(",") : value);
    }
    next.delete("page");
    return next;
  }, { replace: true });
  const listParam = (key) => (params.get(key) || "").split(",").filter(Boolean);
  const query = params.get("q") || "";
  const years = listParam("years");
  const relations = listParam("relation");
  const types = listParam("type");
  const directions = listParam("direction");
  const sources = listParam("source");

  const works = listedWorks(state, kind);
  const imported = new Set(state.imports.map((item) => item.workId));
  const found = new Set(state.found.map((item) => item.workId));
  const directionOptions = useMemo(() => {
    const counts = new Map();
    for (const name of works.flatMap((work) => work.directions)) counts.set(name, (counts.get(name) || 0) + 1);
    return [...counts].sort((a, b) => b[1] - a[1]).map(([name]) => name);
  }, [works.length, kind]);
  const filtered = works.filter((work) => {
    const needle = query.trim().toLowerCase();
    if (needle && ![work.title, work.titleZh, ...workPeople(work), ...workUnits(work), ...work.directions, work.publicationNo, work.doi]
      .some((value) => String(value || "").toLowerCase().includes(needle))) return false;
    if (years.length && !years.includes(String(work.year))) return false;
    if (types.length && !types.includes(work.type)) return false;
    if (directions.length && !work.directions.some((name) => directions.includes(name))) return false;
    if (sources.length && !(sources.includes(sourceOptions[0]) && found.has(work.id)) && !(sources.includes(sourceOptions[1]) && imported.has(work.id))) return false;
    return !relations.length || relations.includes(relationOf(workLinks(state, work.id)));
  });
  const pages = Math.max(1, Math.ceil(filtered.length / paging.pageSize));
  const page = Math.min(paging.page, pages);
  const rows = filtered.slice((page - 1) * paging.pageSize, page * paging.pageSize);
  const chosen = filtered.filter((work) => selected.has(work.id));
  const newest = works[0]?.id;
  // 新找到的在最前面，回到第一页才看得到。
  useEffect(() => { if (paging.page > 1) paging.setPage(1); }, [newest]);

  const openImport = () => navigate(`/data/imports?type=${kind}&from=${kind}`);
  const open = (work) => navigate(`/${kind}/${work.id}`, { state: { from: `${location.pathname}${location.search}` } });
  const clearFilters = () => setQuery({ q: "", years: "", relation: "", type: "", direction: "", source: "" });

  return (
    <div className="s4-page">
      <AssetPageHeader
        title={text.label}
        description={`说想看哪方面的，Hunter 从${text.label}库里找出来，自动和候选人关联。`}
        count={works.length && !unavailable ? filtered.length : undefined}
        actions={<Button icon="download" onClick={openImport}>导入{text.label}</Button>}
      />
      <AssetListState creatable={false} state={unavailable ? view : "ready"} label={text.label} onRetry={() => setQuery({ state: "" })}>
        <PublicationAsk key={kind} kind={kind} compact={works.length > 0} />
        {works.length ? (
          <>
            <FilterBar
              query={query} setQuery={(value) => setQuery({ q: value })}
              placeholder={`搜索标题、${text.people}、${text.units}或编号`}
              filters={[
                { label: "专业方向", value: directions, options: directionOptions, multiple: true, searchable: directionOptions.length > 10, onChange: (value) => setQuery({ direction: value }) },
                { key: `${kind}-years`, label: "年份", render: <DatePicker label="年份" mode="years" value={years} yearOptions={["2026", "2025", "2024", "2023", "2022"]} onChange={(value) => setQuery({ years: value })} /> },
                ...(kind === "patents" ? [{ label: "专利类型", value: types, options: ["发明专利", "实用新型"], multiple: true, onChange: (value) => setQuery({ type: value }) }] : []),
                { label: "候选人", value: relations, options: relationOptions, multiple: true, onChange: (value) => setQuery({ relation: value }) },
                { label: "来源", value: sources, options: sourceOptions, multiple: true, onChange: (value) => setQuery({ source: value }) },
              ]}
            />
            {rows.length ? (
              <div className="s4-academic-list">
                {rows.map((work) => <PublicationCard key={work.id} kind={kind} work={work} badge={relationBadge(workLinks(state, work.id))} open={() => open(work)}
                  highlight={directions} selected={selected.has(work.id)} onSelect={(checked) => setSelected((current) => {
                    const next = new Set(current);
                    if (checked) next.add(work.id); else next.delete(work.id);
                    return next;
                  })} />)}
              </div>
            ) : (
              <EmptyState icon="search" title={`没有符合筛选的${text.label}`} description="调整搜索词或筛选条件后再试。" action={<Button onClick={clearFilters}>清除筛选</Button>} />
            )}
            {chosen.length ? (
              <div className="s4-floating-bulk">
                <span>已选 {chosen.length} {text.unit}</span>
                {chosen.length < filtered.length ? <Button size="sm" onClick={() => setSelected(new Set(filtered.map((work) => work.id)))}>全选 {filtered.length} {text.unit}</Button> : null}
                <Button size="sm" tone="danger-outline" onClick={() => setRemoving(chosen)}>移出列表</Button>
                <button type="button" onClick={() => setSelected(new Set())}>取消</button>
              </div>
            ) : null}
            {filtered.length ? <Pagination page={page} pages={pages} pageSize={paging.pageSize} pageSizeOptions={paging.sizeOptions}
              onPageSizeChange={paging.setPageSize} total={filtered.length} onChange={paging.setPage} /> : null}
          </>
        ) : null}
      </AssetListState>
      <p className="s4-import-prototype-note s4-publication-note">
        【原型说明，正式实现不展示】示例库只有 {libraryWorks.papers.length} 篇论文、{libraryWorks.patents.length} 件专利，只认得一部分说法。输入“模拟断网”可以看失败提示。{works.length
          ? <button type="button" className="s4-inline-link is-control is-compact" onClick={() => { resetPublications(); setParams({}); }}>回到第一次打开的样子</button>
          : <button type="button" className="s4-inline-link is-control is-compact" onClick={() => resetPublications("filled")}>直接看列表里已经有内容的样子</button>}
      </p>
      {removing ? <RemoveModal kind={kind} works={removing} close={() => setRemoving(null)} onDone={() => {
        removeWorks(removing.map((work) => work.id));
        notify(`已移出 ${removing.length} ${text.unit}${text.label}`);
        setRemoving(null);
        setSelected(new Set());
      }} /> : null}
    </div>
  );
}

function PublicationCard({ kind, work, badge, open, selected, onSelect, highlight = [] }) {
  const people = workPeople(work);
  const { people: noun } = publicationText[kind];
  const tags = [...work.directions].sort((a, b) => Number(highlight.includes(b)) - Number(highlight.includes(a)));
  return (
    <article className={selected ? "is-selected" : ""}>
      <CustomCheckbox checked={selected} ariaLabel={`选择${work.title}`} onChange={onSelect} />
      <div className="s4-academic-main">
        <small>{[kind === "papers" ? work.year : work.type, kind === "papers" ? work.venue : work.applicationDate].filter(Boolean).join(" · ")}</small>
        <button type="button" onClick={open}>
          <h2>{work.title}</h2>
          {work.titleZh ? <p className="s4-title-zh">{work.titleZh}</p> : null}
        </button>
        {people.length ? <p>{people.slice(0, 4).join("、")}{people.length > 4 ? ` 等 ${people.length} 位${noun}` : ""}</p> : null}
        {work.summary ? <TooltipText className="s4-academic-summary" tip={work.summary} clampLines={3}>{work.summary}</TooltipText> : null}
        {workUnits(work).length ? <span>{workUnits(work).join(" · ")}</span> : null}
        {tags.length ? <TagList items={tags} tone="info" maxVisible={2} /> : null}
      </div>
      <aside>
        <div className="s4-publication-badges">
          {badge ? <StatusBadge tone={badge.tone}>{badge.label}</StatusBadge> : null}
          {work.private ? <StatusBadge tone="neutral">单独保存</StatusBadge> : null}
        </div>
        {work.publicationNo ? <span><small>公开号</small><b>{work.publicationNo}</b></span> : null}
        <button type="button" onClick={open}>查看详情<Icon name="chevronRight" /></button>
      </aside>
    </article>
  );
}

export function PapersListPage() { return <PublicationListPage key="papers" kind="papers" />; }
export function PatentsListPage() { return <PublicationListPage key="patents" kind="patents" />; }
