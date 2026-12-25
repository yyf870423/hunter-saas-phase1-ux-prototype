import { useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { EmptyState } from "../stage1/ui";
import {
  AssetListState,
  AssetPageHeader,
  Button,
  CustomCheckbox,
  DatePicker,
  EntitySelect,
  FilterBar,
  Modal,
  Pagination,
  StateBanner,
  StatusBadge,
  Tabs,
  TagList,
  TextArea,
  TooltipText,
  usePagedUrlState,
  useToast,
} from "./asset-ui";
import { describeConditions, sortWorks, workPeople, workUnits } from "./publication-scope";
import { removeImported, removeScope, resetPublications, usePublications, visibleWorks, workLinks } from "./publication-store";
import { publicationText, relationBadge } from "./publication-ui";
import { PublicationScopeDialog, scopeExamples } from "./PublicationScopeDialog";
import "./publications.css";

const maxTabs = 5;
const relationOptions = ["已关联候选人", "可能是候选人", "没有关联"];
const relationOf = (links) =>
  links.some((item) => item.status === "linked") ? relationOptions[0] : links.length ? relationOptions[1] : relationOptions[2];

function ScopeStart({ kind, onSearch, onImport }) {
  const [sentence, setSentence] = useState("");
  const { label } = publicationText[kind];
  return (
    <section className="s4-scope-start">
      <i><Icon name={publicationText[kind].icon} /></i>
      <h2>想看哪方面的{label}？</h2>
      <p>说一句话，Hunter 从{label}库里找出来，并标出和候选人有关的。</p>
      <div className="s4-scope-start-input">
        <TextArea ariaLabel={`想看哪方面的${label}`} value={sentence} onChange={setSentence} rows={2} placeholder={`例如：${scopeExamples[kind][0]}`} />
        <Button tone="primary" icon="search" disabled={!sentence.trim()} onClick={() => onSearch(sentence.trim())}>查找</Button>
      </div>
      <div className="s4-scope-examples">
        {scopeExamples[kind].map((example) => <Button key={example} size="sm" onClick={() => onSearch(example)}>{example}</Button>)}
      </div>
      <button type="button" className="s4-inline-link is-control" onClick={onImport}>已经有{label}文件？直接导入</button>
    </section>
  );
}

function RemoveModal({ kind, works, close, onDone }) {
  const { label, unit } = publicationText[kind];
  const own = works.filter((work) => work.private).length;
  const mapped = works.length - own;
  return (
    <Modal open close={close} title={`移除 ${works.length} ${unit}${label}`}
      footer={<><Button onClick={close}>取消</Button><Button tone="danger" onClick={onDone}>移除</Button></>}>
      <ul className="s4-remove-effects">
        {own ? <li>单独保存的 {own} {unit}进回收站，保留 30 天，可以恢复。</li> : null}
        {mapped ? <li>库里已有的 {mapped} {unit}不再列在“我导入的”，以后可以重新导入。</li> : null}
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
  const [dialog, setDialog] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [droppingScope, setDroppingScope] = useState(null);
  const [selected, setSelected] = useState(new Set());

  // 原型入口：?state=filled 直接看已经选好方向的样子。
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

  const scopes = state.scopes.filter((scope) => scope.kind === kind);
  const importedCount = state.imports.filter((item) => item.kind === kind).length;
  const started = scopes.length > 0 || importedCount > 0;
  const requested = params.get("scope") || "all";
  const tab = requested === "imported" ? (importedCount ? requested : "all") : scopes.some((scope) => scope.id === requested) ? requested : "all";
  const scope = scopes.find((item) => item.id === tab);
  // 方向多了，前几个留在标签上，其余收进下拉；正在看的始终在标签上。
  const onTabs = scopes.length <= maxTabs + 1 ? scopes : [...scopes.slice(0, maxTabs), ...(scope && scopes.indexOf(scope) >= maxTabs ? [scope] : [])];
  const inMenu = scopes.filter((item) => !onTabs.includes(item));
  const query = params.get("q") || "";
  const years = listParam("years");
  const relations = listParam("relation");
  const types = listParam("type");

  const base = visibleWorks(state, kind, tab);
  const filtered = sortWorks(base, scope?.conditions, state.links).filter((work) => {
    const needle = query.trim().toLowerCase();
    if (needle && ![work.title, work.titleZh, ...workPeople(work), ...workUnits(work), ...work.directions, work.publicationNo, work.doi]
      .some((value) => String(value || "").toLowerCase().includes(needle))) return false;
    if (years.length && !years.includes(String(work.year))) return false;
    if (types.length && !types.includes(work.type)) return false;
    return !relations.length || relations.includes(relationOf(workLinks(state, work.id)));
  });
  const pages = Math.max(1, Math.ceil(filtered.length / paging.pageSize));
  const page = Math.min(paging.page, pages);
  const rows = filtered.slice((page - 1) * paging.pageSize, page * paging.pageSize);
  const selecting = tab === "imported";
  const chosen = base.filter((work) => selected.has(work.id));
  useEffect(() => setSelected(new Set()), [tab, kind]);

  const openImport = () => navigate(`/data/imports?type=${kind}&from=${kind}`);
  const open = (work) => navigate(`/${kind}/${work.id}`, { state: { from: `${location.pathname}${location.search}` } });
  const relationFilter = { label: "候选人", value: relations, options: relationOptions, multiple: true, onChange: (value) => setQuery({ relation: value }) };

  return (
    <div className="s4-page">
      <AssetPageHeader
        title={text.label}
        description={`按方向从 Hunter 的${text.label}库里选，自动和候选人关联。`}
        count={started && !unavailable ? filtered.length : undefined}
        actions={<Button icon="download" onClick={openImport}>导入{text.label}</Button>}
        primaryLabel={started ? "添加方向" : undefined}
        onPrimary={() => setDialog({})}
      />
      <AssetListState creatable={false} state={unavailable ? view : "ready"} label={text.label} onRetry={() => setQuery({ state: "" })}>
        {!started ? <ScopeStart key={kind} kind={kind} onSearch={(sentence) => setDialog({ sentence })} onImport={openImport} /> : (
          <>
            <div className="s4-scope-tabs">
              <Tabs label={`${text.label}方向`} value={tab} onChange={(value) => setQuery({ scope: value === "all" ? "" : value })}
                items={[
                  { value: "all", label: "全部", count: visibleWorks(state, kind).length },
                  ...onTabs.map((item) => ({ value: item.id, label: item.name, count: visibleWorks(state, kind, item.id).length })),
                  ...(importedCount ? [{ value: "imported", label: "我导入的", count: importedCount }] : []),
                ]} />
              {inMenu.length ? <EntitySelect label={`其他 ${inMenu.length} 个方向`} ariaLabel="其他方向" searchable value="" onChange={(value) => setQuery({ scope: value })}
                options={inMenu.map((item) => ({ value: item.id, label: item.name }))} /> : null}
            </div>
            {scope ? (
              <div className="s4-scope-line">
                <span>{describeConditions(scope.conditions)}</span>
                <Button size="sm" icon="edit" onClick={() => setDialog({ scope })}>修改</Button>
                <Button size="sm" onClick={() => setDroppingScope(scope)}>去掉</Button>
              </div>
            ) : null}
            <FilterBar
              query={query} setQuery={(value) => setQuery({ q: value })}
              placeholder={`搜索标题、${text.people}、${text.units}或编号`}
              filters={[
                { key: `${kind}-years`, label: "年份", render: <DatePicker label="年份" mode="years" value={years} yearOptions={["2026", "2025", "2024", "2023", "2022"]} onChange={(value) => setQuery({ years: value })} /> },
                ...(kind === "patents" ? [{ label: "专利类型", value: types, options: ["发明专利", "实用新型"], multiple: true, onChange: (value) => setQuery({ type: value }) }] : []),
                relationFilter,
              ]}
            />
            {rows.length ? (
              <div className={`s4-academic-list ${selecting ? "" : "is-plain"}`}>
                {rows.map((work) => <PublicationCard key={work.id} kind={kind} work={work} badge={relationBadge(workLinks(state, work.id))} open={() => open(work)}
                  highlight={scope?.conditions.directions}
                  selected={selected.has(work.id)} onSelect={selecting ? (checked) => setSelected((current) => {
                    const next = new Set(current);
                    if (checked) next.add(work.id); else next.delete(work.id);
                    return next;
                  }) : null} />)}
              </div>
            ) : base.length ? (
              <EmptyState icon="search" title={`没有符合筛选的${text.label}`} description="调整搜索词或筛选条件后再试。"
                action={<Button onClick={() => setQuery({ q: "", years: "", relation: "", type: "" })}>清除筛选</Button>} />
            ) : (
              <EmptyState icon={text.icon} title={`库里暂时没有符合的${text.label}`} description="条件已经保存，以后有了会自动出现在这里。"
                action={scope ? <Button onClick={() => setDialog({ scope })}>修改条件</Button> : <Button onClick={() => setDialog({})}>添加方向</Button>} />
            )}
            {selecting && chosen.length ? (
              <div className="s4-floating-bulk">
                <span>已选 {chosen.length} {text.unit}{text.label}</span>
                <Button size="sm" tone="danger-outline" onClick={() => setRemoving(chosen)}>移除</Button>
                <button type="button" onClick={() => setSelected(new Set())}>取消</button>
              </div>
            ) : null}
            {filtered.length ? <Pagination page={page} pages={pages} pageSize={paging.pageSize} pageSizeOptions={paging.sizeOptions}
              onPageSizeChange={paging.setPageSize} total={filtered.length} onChange={paging.setPage} /> : null}
          </>
        )}
      </AssetListState>
      <p className="s4-import-prototype-note s4-publication-note">
        【原型说明，正式实现不展示】{state.demo === "filled" || started
          ? <button type="button" className="s4-inline-link is-control is-compact" onClick={() => { resetPublications(); setParams({}); }}>回到第一次打开的样子</button>
          : <button type="button" className="s4-inline-link is-control is-compact" onClick={() => resetPublications("filled")}>直接看已经选好方向的样子</button>}
      </p>
      {dialog ? <PublicationScopeDialog key={dialog.scope?.id || dialog.sentence || "new"} kind={kind} scope={dialog.scope} sentence={dialog.sentence} close={() => setDialog(null)}
        onAdded={(added) => setQuery({ scope: added.find((item) => item.kind === kind)?.id })} /> : null}
      {removing ? <RemoveModal kind={kind} works={removing} close={() => setRemoving(null)} onDone={() => {
        removeImported(removing.map((work) => work.id));
        notify(`已移除 ${removing.length} ${text.unit}${text.label}`);
        setRemoving(null);
        setSelected(new Set());
      }} /> : null}
      <Modal open={Boolean(droppingScope)} close={() => setDroppingScope(null)} title={`去掉“${droppingScope?.name}”`}
        footer={<><Button onClick={() => setDroppingScope(null)}>取消</Button><Button tone="primary" onClick={() => {
          removeScope(droppingScope.id);
          setQuery({ scope: "" });
          notify(`已去掉“${droppingScope.name}”`);
          setDroppingScope(null);
        }}>去掉</Button></>}>
        <p className="s1-modal-copy">只有这个方向才有的{text.label}不再显示。已经关联到候选人的不受影响。</p>
      </Modal>
    </div>
  );
}

function PublicationCard({ kind, work, badge, open, selected, onSelect, highlight = [] }) {
  const people = workPeople(work);
  const { people: noun } = publicationText[kind];
  const tags = [...work.directions].sort((a, b) => Number(highlight.includes(b)) - Number(highlight.includes(a)));
  return (
    <article className={selected ? "is-selected" : ""}>
      {onSelect ? <CustomCheckbox checked={selected} ariaLabel={`选择${work.title}`} onChange={onSelect} /> : null}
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
