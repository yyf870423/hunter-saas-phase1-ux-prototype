import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Button, Drawer, useToast } from "../stage1/ui";
import { FormField, SelectMenu, TagList } from "../stage4/asset-ui";
import { workPeople, workUnits } from "../stage4/publication-scope";
import { collectWork, refuseWork, usePublications } from "../stage4/publication-store";
import { publicationText } from "../stage4/publication-ui";
import { professionalDirections, publicationIndustries } from "../stage4/publication-vocabulary";
import { publicationIntakeSamples } from "./operations-data";
import {
  OpsDefinitionList, OpsFilterBar, OpsPageHeader, OpsPagination, OpsSection, OpsState, OpsStatus, OpsTable, useOpsList,
} from "./operations-ui";

const searchFields = ["title", "number", "people"];
const industryOptions = [...new Set(publicationIndustries.map((item) => item.level2))];
const publicNumber = (work) => work.doi || work.arxivId || work.publicationNo;

const columns = [
  { key: "title", label: "标题", width: 320 },
  { key: "type", label: "类型", width: 80 },
  { key: "number", label: "公开编号", width: 200 },
  { key: "teams", label: "几个团队存过", width: 120 },
  { key: "savedAt", label: "最近保存", width: 110 },
  { key: "status", label: "状态", width: 100, render: (row) => <OpsStatus tone={row.status === "已收录" ? "success" : row.status === "待处理" ? "warning" : "neutral"}>{row.status}</OpsStatus> },
];

/** 用户单独保存、又有公开编号的论文和专利。没有公开编号的可能是内部资料，不出现在这里。 */
export function PublicationIntakePage() {
  const notify = useToast();
  const state = usePublications();
  const [params, setParams] = useSearchParams();
  const [samples, setSamples] = useState(publicationIntakeSamples);
  const [filters, setFilters] = useState({ status: "待处理" });
  const [selectedId, setSelectedId] = useState(null);
  const [directions, setDirections] = useState([]);
  const [industries, setIndustries] = useState([]);

  const rows = useMemo(() => {
    const row = (work, extra) => ({
      ...work, ...extra, name: work.title, type: publicationText[work.kind].label, number: publicNumber(work), people: workPeople(work).join("、"),
    });
    const saved = state.privateWorks.filter(publicNumber).map((work) =>
      row(work, { teams: "1 个", savedAt: "今天", status: state.refused.includes(work.id) ? "不收录" : "待处理" }));
    const collected = state.collected.map((work) => row(work, { teams: "1 个", savedAt: "今天", status: "已收录" }));
    return [...saved, ...collected, ...samples.map((item) => row(item, {}))]
      .filter((item) => (!filters.status || item.status === filters.status) && (!filters.type || item.type === filters.type));
  }, [state, samples, filters]);
  const list = useOpsList(rows, searchFields);
  const selected = rows.find((item) => item.id === selectedId);
  const open = (row) => {
    setSelectedId(row.id);
    setDirections(row.directions);
    setIndustries(row.industries);
  };
  const decide = (status) => {
    if (samples.some((item) => item.id === selected.id))
      setSamples((current) => current.map((item) => (item.id === selected.id ? { ...item, directions, industries, status } : item)));
    else if (status === "已收录") collectWork(selected.id, { directions, industries });
    else refuseWork(selected.id);
    setSelectedId(null);
    notify(status === "已收录" ? `已收录，下次更新后进入${selected.type}库` : "已标记为不收录");
  };
  return (
    <div className="ops-page">
      <OpsPageHeader eyebrow="数据" title="论文专利收录"
        description="用户导入、库里没有的论文和专利。收录后所有用户都能搜到，保存过的用户自动换成库里的那一份。" />
      <OpsState state={params.get("state") || "normal"} label="待收录内容" onRetry={() => setParams({})}>
        <OpsFilterBar query={list.query} onQuery={list.setQuery} placeholder="搜索标题、编号、作者或发明人" filters={[
          { label: "状态", value: filters.status || "", options: ["待处理", "已收录", "不收录"], onChange: (status) => setFilters((current) => ({ ...current, status })) },
          { label: "类型", value: filters.type || "", options: ["论文", "专利"], onChange: (type) => setFilters((current) => ({ ...current, type })) },
        ]} />
        <OpsSection title="收录名单" description="没有公开编号的不进名单，也不显示是谁保存的。">
          <OpsTable columns={columns} rows={list.visible} onRow={open} emptyTitle={filters.status === "待处理" ? "没有待处理的内容" : "没有符合的内容"} />
          {list.filtered.length ? <OpsPagination page={list.page} pages={list.pages} total={list.filtered.length} onChange={list.setPage} /> : null}
        </OpsSection>
      </OpsState>
      <Drawer open={Boolean(selected)} close={() => setSelectedId(null)} title={selected?.titleZh || selected?.title || ""} className="ops-detail-drawer">
        {selected ? (
          <div className="ops-detail-stack">
            <OpsDefinitionList items={[
              ["类型", selected.type], ...(selected.titleZh ? [["原标题", selected.title]] : []), ["公开编号", selected.number], ["年份", selected.year], [publicationText[selected.kind].people, selected.people],
              [publicationText[selected.kind].units, workUnits(selected).join("、")], ["几个团队存过", selected.teams], ["摘要", selected.summary],
            ].filter(([, value]) => value)} />
            {selected.status === "待处理" ? (
              <>
                <FormField label="专业方向" required>
                  <SelectMenu label="选择专业方向" ariaLabel="专业方向" multiple searchable value={directions} options={professionalDirections} onChange={setDirections} />
                  {directions.length ? <TagList items={directions} tone="info" removable onRemove={(name) => setDirections((current) => current.filter((item) => item !== name))} /> : null}
                </FormField>
                <FormField label="行业">
                  <SelectMenu label="选择行业" ariaLabel="行业" multiple searchable value={industries} options={industryOptions} onChange={setIndustries} />
                  {industries.length ? <TagList items={industries} removable onRemove={(name) => setIndustries((current) => current.filter((item) => item !== name))} /> : null}
                </FormField>
                <div className="ops-drawer-actions">
                  <Button onClick={() => decide("不收录")}>不收录</Button>
                  <Button tone="primary" disabled={!directions.length} onClick={() => decide("已收录")}>收录</Button>
                </div>
              </>
            ) : null}
          </div>
        ) : null}
      </Drawer>
    </div>
  );
}
