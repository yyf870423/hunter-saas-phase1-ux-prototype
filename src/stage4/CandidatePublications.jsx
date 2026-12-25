import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { EmptyState } from "../stage1/ui";
import { AssetLongText } from "./AssetLongText";
import { Button, EntitySelect, FieldGroup, Modal, Pagination, StatusBadge, TooltipText, useToast } from "./asset-ui";
import { workPeople } from "./publication-scope";
import { candidateLinks, decideLink, usePublications } from "./publication-store";
import { publicationText } from "./publication-ui";
import "./publications.css";

/** 只用已经关联的作品汇总方向；“可能是本人”的不算。 */
export function directionSummary(links) {
  const groups = new Map();
  for (const { work } of links) {
    for (const name of work.directions) {
      const group = groups.get(name) || { name, papers: 0, patents: 0, latest: 0 };
      group[work.kind] += 1;
      group.latest = Math.max(group.latest, work.year);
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

function PossibleWorks({ links, name }) {
  const navigate = useNavigate();
  const notify = useToast();
  if (!links.length) return null;
  const decide = (item, status) => {
    decideLink(item.workId, item.person, item.candidateId, status);
    notify(status === "linked" ? "已关联" : `已记下，不是${name}的${publicationText[item.work.kind].label}`);
  };
  return (
    <section className="s4-possible-works" aria-label="可能是本人的成果">
      <header>可能是本人（{links.length}）</header>
      {links.map((item) => (
        <article key={item.workId}>
          <span>
            <button type="button" className="s4-inline-link" onClick={() => navigate(`/${item.work.kind}/${item.workId}`)}>{item.work.titleZh || item.work.title}</button>
            <small>{publicationText[item.work.kind].label} · {item.work.year} 年 · {item.reason}</small>
          </span>
          <div>
            <Button size="sm" onClick={() => decide(item, "rejected")}>不是本人</Button>
            <Button size="sm" tone="primary" onClick={() => decide(item, "linked")}>是本人</Button>
          </div>
        </article>
      ))}
    </section>
  );
}

const authorOrder = (work, person) => {
  const index = workPeople(work).indexOf(person);
  const noun = work.kind === "papers" ? "作者" : "发明人";
  return index === 0 ? `第一${noun}` : `第 ${index + 1} ${noun}`;
};
const signedUnit = (work, person) =>
  work.kind === "patents" ? work.applicant : work.authorships.find(([name]) => name === person)?.[1].join("、") || "论文没有写单位";

/** 关联信息 → 学术成果。claims：简历里写到、库里没有对上的，照原文显示。 */
export function CandidateOutcomes({ candidateId, candidateName, claims }) {
  const navigate = useNavigate();
  const notify = useToast();
  const state = usePublications();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [claim, setClaim] = useState(null);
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
  const groups = directionSummary(linked);
  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const works = [...linked].sort((a, b) => b.work.year - a.work.year)
      .filter(({ work }) => !direction || work.directions.includes(direction))
      .map((item) => ({ ...item, id: item.workId, text: `${item.work.title} ${item.work.titleZh || ""} ${signedUnit(item.work, item.person)} ${item.work.directions.join(" ")}` }));
    const stated = direction ? [] : claims.map((item) => ({ ...item, claim: true, text: `${item.title} ${item.rawCitation}` }));
    return [...works, ...stated].filter((item) => !needle || item.text.toLowerCase().includes(needle));
  }, [linked, claims, query, direction]);
  const pageSize = 8;
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, pages);
  return (
    <div className="s4-large-relations">
      <PossibleWorks links={candidateLinks(state, candidateId, "possible")} name={candidateName} />
      {linked.length || claims.length ? (
        <>
          <div className="s4-large-relations-toolbar">
            <div className="s4-inline-search">
              <Icon name="search" />
              <input aria-label="搜索学术成果" value={query} placeholder="搜索论文、专利、机构或方向" onChange={(event) => { setQuery(event.target.value); setPage(1); }} />
            </div>
            {groups.length ? (
              <EntitySelect label="全部方向" ariaLabel="按方向筛选" value={direction || "all"} onChange={(name) => setDirection(name === "all" ? "" : name)}
                options={[{ value: "all", label: "全部方向" }, ...groups.map((group) => ({ value: group.name, label: `${group.name} · ${countText(group)}` }))]} />
            ) : null}
            <span className="s4-table-count">{rows.length} 项成果</span>
          </div>
          <div className="s4-large-relations-scroll">
            <table className="s4-outcome-table">
              <thead><tr><th>类型</th><th>论文或专利名称</th><th>署名单位</th><th>作者身份</th><th>年份</th><th>操作</th></tr></thead>
              <tbody>
                {rows.slice((current - 1) * pageSize, current * pageSize).map((item) => item.claim ? (
                  <tr key={item.id}>
                    <td><StatusBadge tone="neutral">论文线索</StatusBadge></td>
                    <td><AssetLongText value={item.rawCitation} /></td>
                    <td>{item.institution}</td><td>{item.relation}</td><td>{item.updatedAt}</td>
                    <td><Button size="xs" onClick={() => setClaim(item)}>查看原文与来源</Button></td>
                  </tr>
                ) : (
                  <tr key={item.id}>
                    <td><StatusBadge tone={item.work.kind === "patents" ? "info" : "neutral"}>{publicationText[item.work.kind].label}</StatusBadge></td>
                    <td><TooltipText tip={item.work.title} clampLines={2}>{item.work.titleZh || item.work.title}</TooltipText></td>
                    <td>{signedUnit(item.work, item.person)}<small className="s4-publication-cell-note">{item.reason}</small></td>
                    <td>{authorOrder(item.work, item.person)}</td>
                    <td>{item.work.year} 年</td>
                    <td className="s4-outcome-actions">
                      <Button size="xs" onClick={() => navigate(`/${item.work.kind}/${item.workId}`)}>打开详情</Button>
                      <Button size="xs" tone="ghost" onClick={() => {
                        decideLink(item.workId, item.person, candidateId, "rejected");
                        notify("已解除关联");
                      }}>不是本人</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length ? null : <EmptyState compact icon="search" title="没有符合的成果" description="调整搜索词后再试。" />}
          <Pagination page={current} pages={pages} pageSize={pageSize} total={rows.length} onChange={setPage} />
        </>
      ) : <EmptyState compact icon="paper" title="没有找到对得上的论文和专利" description="已经在整个论文库和专利库里找过。资料更新或库更新后会再找。" />}
      <Modal open={Boolean(claim)} close={() => setClaim(null)} title="简历论文声明" description={claim?.source} footer={<Button onClick={() => setClaim(null)}>关闭</Button>}>
        <StatusBadge tone="neutral">简历声明，未外部核实</StatusBadge>
        <AssetLongText value={claim?.rawCitation || ""} />
      </Modal>
    </div>
  );
}
