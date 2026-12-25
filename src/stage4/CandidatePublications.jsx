import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { EmptyState } from "../stage1/ui";
import { AssetLongText } from "./AssetLongText";
import { Button, CustomCheckbox, EntitySelect, FieldGroup, Modal, Pagination, StateBanner, StatusBadge, TooltipText } from "./asset-ui";
import { groupPossible, signedUnits } from "./publication-groups";
import { workPeople } from "./publication-scope";
import { candidateLinks, decideLinks, usePublications } from "./publication-store";
import { publicationText } from "./publication-ui";
import "./publications.css";

/** 只用已经关联的作品汇总方向；“可能是本人”的不算。 */
export function directionSummary(links) {
  const groups = new Map();
  for (const { work } of links) {
    for (const name of work.directions) {
      const group = groups.get(name) || { name, papers: 0, patents: 0, latest: 0 };
      group[work.kind] += 1;
      group.latest = Math.max(group.latest, work.year || 0);
      groups.set(name, group);
    }
  }
  return [...groups.values()].sort((a, b) => b.papers + b.patents - a.papers - a.patents || b.latest - a.latest);
}

const countText = (group) =>
  ["papers", "patents"].filter((kind) => group[kind]).map((kind) => `${group[kind]} ${publicationText[kind].unit}${publicationText[kind].label}`).join("、");

function DirectionList({ groups, onSelect }) {
  return (
    <div className="s4-direction-summary">
      {groups.map((group) => (
        <button type="button" key={group.name} onClick={() => onSelect(group.name)}>
          <b>{group.name}</b>
          <small>{countText(group)}，最近 {group.latest} 年</small>
        </button>
      ))}
    </div>
  );
}

/** 候选人资料页：论文和专利体现的方向。没有对得上的就不出现。 */
export function CandidateDirectionSummary({ candidateId, onOpen }) {
  const state = usePublications();
  const linked = candidateLinks(state, candidateId, "linked");
  const possible = candidateLinks(state, candidateId, "possible");
  if (!linked.length && !possible.length) return null;
  return (
    <FieldGroup title="论文和专利体现的方向" action={
      <Button size="sm" onClick={() => onOpen()}>
        {linked.length ? `查看 ${linked.length} 项成果` : "查看"}{possible.length ? `，${possible.length} 项待确认` : ""}
      </Button>
    }>
      {linked.length ? <DirectionList groups={directionSummary(linked).slice(0, 6)} onSelect={onOpen} />
        : <p className="s4-long-copy">有 {possible.length} 项可能是本人的，确认后才计入方向。</p>}
    </FieldGroup>
  );
}

const authorOrder = (work, person) => {
  const index = workPeople(work).indexOf(person);
  const noun = work.kind === "papers" ? "作者" : "发明人";
  return index === 0 ? `第一${noun}` : `第 ${index + 1} ${noun}`;
};
const signedUnit = (work, person) => signedUnits(work, person).join("、") || "论文没有写单位";
const workTitle = (work) => work.titleZh || work.title;
const itemsText = (items) => countText(items.reduce((sum, { work }) => ({ ...sum, [work.kind]: (sum[work.kind] || 0) + 1 }), {}));
const yearText = (work) => (work.year ? `${work.year} 年` : "没有写年份");
const yearsText = ({ from, to }) => (!from ? "" : from === to ? `${from} 年` : `${from}—${to} 年`);
const partnersText = (people) => `${people.slice(0, 3).join("、")}${people.length > 3 ? `等 ${people.length} 人` : ""}`;
const matchesText = ({ work, person }, needle) =>
  `${work.title} ${work.titleZh || ""} ${signedUnit(work, person)} ${work.directions.join(" ")} ${workPeople(work).join(" ")}`.toLowerCase().includes(needle);

/** 逐条看一批成果，可以勾选一部分一起判断。判断完的从这里消失。 */
function JudgeModal({ title, items, decided = false, close, onDecide }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selected, setSelected] = useState(new Set());
  useEffect(() => { if (!items.length) close(); }, [items.length, close]);
  const needle = query.trim().toLowerCase();
  const rows = items.filter((item) => !needle || matchesText(item, needle));
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, pages);
  const chosen = rows.filter((item) => selected.has(item.workId));
  const decide = (list, status) => { onDecide(list, status); setSelected(new Set()); };
  return (
    <Modal open close={close} size="xl" title={title} footer={<>
      <span className="s4-judge-count">{chosen.length ? `已选 ${chosen.length} 项` : "勾选后可以一起判断"}</span>
      {decided ? null : <Button disabled={!chosen.length} onClick={() => decide(chosen, "rejected")}>不是本人</Button>}
      <Button tone="primary" disabled={!chosen.length} onClick={() => decide(chosen, "linked")}>是本人</Button>
    </>}>
      <div className="s4-judge">
        <div className="s4-judge-toolbar">
          <CustomCheckbox checked={rows.length > 0 && chosen.length === rows.length} label={`全选 ${rows.length} 项`}
            onChange={(checked) => setSelected(checked ? new Set(rows.map((item) => item.workId)) : new Set())} />
          <div className="s4-inline-search">
            <Icon name="search" />
            <input aria-label="搜索这些成果" value={query} placeholder="搜索标题、一起署名的人、单位或方向" onChange={(event) => { setQuery(event.target.value); setPage(1); }} />
          </div>
        </div>
        {rows.length ? <ul className="s4-judge-list">
          {rows.slice((current - 1) * pageSize, current * pageSize).map((item) => (
            <li key={item.workId}>
              <CustomCheckbox checked={selected.has(item.workId)} ariaLabel={`选择${workTitle(item.work)}`} onChange={(checked) => setSelected((before) => {
                const next = new Set(before);
                if (checked) next.add(item.workId); else next.delete(item.workId);
                return next;
              })} />
              <span>
                <button type="button" className="s4-inline-link is-control" onClick={() => navigate(`/${item.work.kind}/${item.workId}`)}>{workTitle(item.work)}</button>
                <small>{[publicationText[item.work.kind].label, yearText(item.work), signedUnit(item.work, item.person), item.work.directions.join("、")].filter(Boolean).join(" · ")}</small>
                <small>{workPeople(item.work).length > 1 ? `一起署名：${partnersText(workPeople(item.work).filter((name) => name !== item.person))}` : "没有其他署名人"}</small>
              </span>
              <div>
                {decided ? null : <Button size="sm" onClick={() => decide([item], "rejected")}>不是本人</Button>}
                <Button size="sm" onClick={() => decide([item], "linked")}>是本人</Button>
              </div>
            </li>
          ))}
        </ul> : <EmptyState compact icon="search" title="没有符合的成果" description="调整搜索词后再试。" />}
        <Pagination page={current} pages={pages} pageSize={pageSize} pageSizeOptions={[10, 20, 50]} onPageSizeChange={(size) => { setPageSize(size); setPage(1); }}
          total={rows.length} onChange={setPage} />
      </div>
    </Modal>
  );
}

const fewEnough = 5;
const shownGroups = 5;

/** 几条时逐条判断；多了按一起署名的人分组，一次判断一组。folded：已经有确认过的成果时先收起，不把它们挤下去。 */
function PossibleWorks({ links, folded, onDecide, onOpen }) {
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState(false);
  const [open, setOpen] = useState(!folded);
  const { groups, rest } = useMemo(() => groupPossible(links), [links]);
  if (!links.length) return null;
  if (links.length <= fewEnough) return (
    <section className="s4-possible-works" aria-label="可能是本人的成果">
      <header><b>可能是本人（{links.length}）</b></header>
      {links.map((item) => (
        <article key={item.workId}>
          <span>
            <button type="button" className="s4-inline-link is-control" onClick={() => navigate(`/${item.work.kind}/${item.workId}`)}>{workTitle(item.work)}</button>
            <small>{publicationText[item.work.kind].label} · {yearText(item.work)} · {item.reason}</small>
          </span>
          <div>
            <Button size="sm" onClick={() => onDecide([item], "rejected")}>不是本人</Button>
            <Button size="sm" tone="primary" onClick={() => onDecide([item], "linked")}>是本人</Button>
          </div>
        </article>
      ))}
    </section>
  );
  const reasons = [...new Set(links.map((item) => item.reason))];
  const visible = expanded ? groups : groups.slice(0, shownGroups);
  return (
    <section className="s4-possible-works" aria-label="可能是本人的成果">
      <header>
        <span>
          <b>可能是本人（{links.length}）</b>
          <small>{reasons.length === 1 ? `${reasons[0]}。` : ""}{groups.length ? "已按一起署名的人分组，可以一次判断一组。" : ""}</small>
        </span>
        {folded ? <Button size="sm" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "收起" : "去判断"}</Button> : null}
      </header>
      {open ? visible.map((group) => (
        <article key={group.id}>
          <span>
            <b>和{partnersText(group.people)}一起署名的 {itemsText(group.items)}</b>
            <small>{[group.unit, yearsText(group), group.directions.slice(0, 3).join("、")].filter(Boolean).join(" · ")}</small>
          </span>
          <div>
            <Button size="sm" tone="ghost" onClick={() => onOpen(`和${partnersText(group.people)}一起署名的`, group.items)}>逐条看</Button>
            <Button size="sm" onClick={() => onDecide(group.items, "rejected", group)}>都不是本人</Button>
            <Button size="sm" tone="primary" onClick={() => onDecide(group.items, "linked", group)}>都是本人</Button>
          </div>
        </article>
      )) : null}
      {open && groups.length > visible.length ? <footer><Button size="sm" tone="ghost" onClick={() => setExpanded(true)}>再看 {groups.length - visible.length} 组</Button></footer> : null}
      {open && rest.length ? (
        <article>
          <span>
            <b>没有分到组的 {itemsText(rest)}</b>
            <small>没有共同的署名人，需要逐条判断</small>
          </span>
          <div><Button size="sm" tone="ghost" onClick={() => onOpen("没有分到组的", rest)}>逐条看</Button></div>
        </article>
      ) : null}
    </section>
  );
}

/** 关联信息 → 学术成果。claims：简历里写到、库里没有对上的，照原文显示。 */
export function CandidateOutcomes({ candidateId, candidateName, claims }) {
  const navigate = useNavigate();
  const state = usePublications();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selected, setSelected] = useState(new Set());
  const [claim, setClaim] = useState(null);
  const [judging, setJudging] = useState(null);
  const [last, setLast] = useState(null);
  const direction = params.get("direction") || "";
  const setDirection = (name) => {
    setPage(1);
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (name) next.set("direction", name); else next.delete("direction");
      return next;
    }, { replace: true });
  };
  const linked = candidateLinks(state, candidateId, "linked");
  const possible = candidateLinks(state, candidateId, "possible");
  const rejected = candidateLinks(state, candidateId, "rejected");
  // 打开页面时就有确认过的，才先收起；判断过程中不变。
  const [hadLinked] = useState(linked.length > 0);
  const groups = directionSummary(linked);
  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const works = [...linked].sort((a, b) => (b.work.year || 0) - (a.work.year || 0))
      .filter((item) => (!direction || item.work.directions.includes(direction)) && (!needle || matchesText(item, needle)))
      .map((item) => ({ ...item, id: item.workId }));
    const stated = direction ? [] : claims.filter((item) => !needle || `${item.title} ${item.rawCitation}`.toLowerCase().includes(needle)).map((item) => ({ ...item, claim: true }));
    return [...works, ...stated];
  }, [linked, claims, query, direction]);
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, pages);
  const works = rows.filter((item) => !item.claim);
  const chosen = works.filter((item) => selected.has(item.id));
  const decide = (items, status, group) => {
    const undo = decideLinks(items, status);
    setSelected(new Set());
    setLast({
      undo,
      title: status === "linked" ? `${itemsText(items)}已关联到${candidateName}` : `${itemsText(items)}已记为不是${candidateName}的`,
      note: group ? `以后库里新增的、和这组人一起署名的，也${status === "linked" ? "自动关联" : "不再提示"}。` : "",
    });
  };
  const stillThere = judging ? (judging.rejected ? rejected : possible).filter((item) => judging.ids.has(item.workId)) : [];
  const openJudge = (title, items, isRejected = false) => setJudging({ title, ids: new Set(items.map((item) => item.workId)), rejected: isRejected });
  return (
    <div className="s4-outcomes">
      {params.get("outcomes") === "matching" ? <StateBanner title="正在整个论文库和专利库里找" description="找到的会陆续出现在这里，不用等在这一页。" /> : null}
      {last ? <StateBanner tone="success" icon="check" title={last.title} description={last.note} action={<Button size="sm" onClick={() => { last.undo(); setLast(null); }}>撤销</Button>} /> : null}
      <PossibleWorks key={`${candidateId}-${hadLinked}`} links={possible} folded={hadLinked} onDecide={decide} onOpen={openJudge} />
      {linked.length || claims.length ? (
        <div className="s4-large-relations" role="region" aria-label="已关联的成果">
          <header className="s4-linked-head"><b>已关联（{linked.length}）</b>{claims.length ? <small>另有 {claims.length} 条是简历里写到、库里没有对上的，照原文列出。</small> : null}</header>
          <div className="s4-large-relations-toolbar">
            <div className="s4-inline-search">
              <Icon name="search" />
              <input aria-label="搜索学术成果" value={query} placeholder="搜索标题、一起署名的人、单位或方向" onChange={(event) => { setQuery(event.target.value); setPage(1); }} />
            </div>
            {groups.length ? (
              <EntitySelect label="全部方向" ariaLabel="按方向筛选" searchable={groups.length > 10} value={direction || "all"} onChange={(name) => setDirection(name === "all" ? "" : name)}
                options={[{ value: "all", label: "全部方向" }, ...groups.map((group) => ({ value: group.name, label: `${group.name} · ${countText(group)}` }))]} />
            ) : null}
            {query.trim() || direction ? <span className="s4-table-count">{rows.length} 项符合</span> : null}
          </div>
          <div className="s4-large-relations-scroll">
            <table className="s4-outcome-table">
              <thead><tr>
                <th><CustomCheckbox checked={works.length > 0 && chosen.length === works.length} ariaLabel={`全选 ${works.length} 项`} disabled={!works.length}
                  onChange={(checked) => setSelected(checked ? new Set(works.map((item) => item.id)) : new Set())} /></th>
                <th>类型</th><th>论文或专利名称</th><th>署名单位</th><th>作者身份</th><th>年份</th><th>操作</th>
              </tr></thead>
              <tbody>
                {rows.slice((current - 1) * pageSize, current * pageSize).map((item) => item.claim ? (
                  <tr key={item.id}>
                    <td />
                    <td><StatusBadge tone="neutral">论文线索</StatusBadge></td>
                    <td><AssetLongText value={item.rawCitation} /></td>
                    <td>{item.institution}</td><td>{item.relation}</td><td>{item.updatedAt}</td>
                    <td><Button size="sm" onClick={() => setClaim(item)}>查看原文与来源</Button></td>
                  </tr>
                ) : (
                  <tr key={item.id}>
                    <td><CustomCheckbox checked={selected.has(item.id)} ariaLabel={`选择${workTitle(item.work)}`} onChange={(checked) => setSelected((before) => {
                      const next = new Set(before);
                      if (checked) next.add(item.id); else next.delete(item.id);
                      return next;
                    })} /></td>
                    <td><StatusBadge tone={item.work.kind === "patents" ? "info" : "neutral"}>{publicationText[item.work.kind].label}</StatusBadge></td>
                    <td><TooltipText tip={item.work.title} clampLines={2}>{workTitle(item.work)}</TooltipText></td>
                    <td>{signedUnit(item.work, item.person)}<small className="s4-publication-cell-note">{item.reason}</small></td>
                    <td>{authorOrder(item.work, item.person)}</td>
                    <td>{yearText(item.work)}</td>
                    <td className="s4-outcome-actions">
                      <Button size="sm" onClick={() => navigate(`/${item.work.kind}/${item.workId}`)}>打开详情</Button>
                      <Button size="sm" tone="ghost" onClick={() => decide([item], "rejected")}>不是本人</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length ? null : <EmptyState compact icon="search" title="没有符合的成果" description="调整搜索词后再试。" />}
          {chosen.length ? (
            <div className="s4-floating-bulk">
              <span>已选 {chosen.length} 项</span>
              <Button size="sm" onClick={() => decide(chosen, "rejected")}>不是本人</Button>
              <button type="button" onClick={() => setSelected(new Set())}>取消</button>
            </div>
          ) : null}
          <Pagination page={current} pages={pages} pageSize={pageSize} pageSizeOptions={[10, 20, 50]} onPageSizeChange={(size) => { setPageSize(size); setPage(1); }}
            total={rows.length} onChange={setPage} />
        </div>
      ) : possible.length ? null : <EmptyState compact icon="paper" title="没有找到对得上的论文和专利" description="已经在整个论文库和专利库里找过。资料更新或库更新后会再找。" />}
      {rejected.length ? <p className="s4-rejected-line">你说过不是本人的有 {rejected.length} 项。<button type="button" className="s4-inline-link is-control is-compact" onClick={() => openJudge("说过不是本人的", rejected, true)}>查看或改回</button></p> : null}
      {judging ? <JudgeModal title={`${judging.title} ${itemsText(stillThere)}`} items={stillThere} decided={judging.rejected} close={() => setJudging(null)} onDecide={decide} /> : null}
      <Modal open={Boolean(claim)} close={() => setClaim(null)} title="简历论文声明" description={claim?.source} footer={<Button onClick={() => setClaim(null)}>关闭</Button>}>
        <StatusBadge tone="neutral">简历声明，未外部核实</StatusBadge>
        <AssetLongText value={claim?.rawCitation || ""} />
      </Modal>
    </div>
  );
}
