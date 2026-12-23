import { ResearchInbox } from "./company-research/ResearchProgress";
import { DraftRecords } from "./position-analysis/runs";
import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { TableDeleteButton } from "../stage1/ui";
import { employees } from "./company-research/samples";
import {
  AssetListState,
  AssetPageHeader,
  BulkBar,
  Button,
  ColumnMenu,
  CustomCheckbox,
  DataTable,
  DetailTabs,
  DeleteAssetModal,
  FilterBar,
  Pagination,
  SelectMenu,
  StatusFromText,
  TagList,
  TooltipText,
  useListController,
  usePagedUrlState,
  useToast,
} from "./asset-ui";
import {
  CandidateFilterBar,
  FavoriteManagerDrawer,
  FavoritePickerModal,
  IndustryCascade,
  candidateFilterDefaults,
} from "./CandidateFilters";
import {
  candidates,
  companies,
  opportunities,
  positions,
} from "./data";
import { useCompanyContacts, recycleCompany } from "./company-contact-store";
import { runOpportunityCommand, summarizePosition, useOpportunityState } from "./opportunity-store";
import { summarizeOpportunity } from "./opportunity-domain";
import { companyDeleteImpact } from "./company-assessment";
import { displayDateTime } from "./OpportunityComponents";
import { pendingAssetIds, pendingUpdatesEvent } from "./pending-updates";
import { candidatePipelineLabel } from "./pipeline-relations";
import { setCandidateFolders, setFavoriteTree, useCandidateFavorites } from "./candidate-favorites-store";

function EmployerCell({ row }) {
  if (!row.companyId || row.companyUnavailable) return <span>{row.company}</span>;
  return <span className="s4-inline-link">{row.company}</span>;
}

const educationTones = {
  博士: "violet",
  硕士: "info",
  本科: "success",
  专科: "warning",
};

const configs = {
  candidates: {
    title: "候选人",
    description: "管理候选人资料、简历、跟进、匹配和岗位推进。",
    data: candidates,
    searchKeys: [
      "name",
      "company",
      "title",
      "location",
      "skills",
      "industries",
    ],
    placeholder: "搜索姓名、公司、职位、技能、经历或原始简历内容",
    candidateFilters: true,
    filters: [],
    defaultHidden: [],
    stickyEdges: true,
    tableMinWidth: 1600,
    columns: [
      {
        key: "name",
        label: "姓名",
        required: true,
        width: 142,
        render: (row) => (
          <span className="s4-primary-cell">
            <b>{row.name}</b>
          </span>
        ),
      },
      { key: "company", label: "公司", width: 132 },
      { key: "title", label: "职位", width: 178 },
      {
        key: "education",
        label: "学历",
        width: 90,
        render: (row) => (
          <TagList
            items={[row.education]}
            tone={educationTones[row.education] || "neutral"}
          />
        ),
      },
      {
        key: "skills",
        label: "技能",
        width: 270,
        render: (row) => <TagList items={row.skills} maxVisible={2} />,
      },
      {
        key: "industries",
        label: "行业",
        width: 220,
        render: (row) => <TagList items={row.industries} maxVisible={1} />,
      },
      { key: "experience", label: "年限", width: 80 },
      {
        key: "age",
        label: "年龄",
        width: 74,
        render: (row) => (row.age ? `${row.age} 岁` : "—"),
      },
      { key: "location", label: "地点", width: 90 },
      {
        key: "pipeline",
        label: "流程",
        width: 110,
        render: (row) => <span className={`s4-pipeline-stage-tag is-${row.pipelineTone || "reserve"}`}>{row.pipeline}</span>,
      },
    ],
  },
  positions: {
    title: "岗位",
    stickyEdges: true,
    tableMinWidth: 1000,
    description: "管理招聘岗位、岗位资料、匹配结果和候选人推进。",
    data: positions,
    searchKeys: ["name", "company", "location", "skills"],
    placeholder: "搜索岗位名称、公司、地点或关键技能",
    filters: [
      ["公司", ["星澜机器人", "拓界机器人", "灵跃科技", "穹顶智能"]],
      ["地点", ["北京", "上海", "深圳"]],
      ["招聘状态", ["招聘中", "已暂停", "已关闭"]],
      ["公司关联", ["已关联", "未关联"]],
    ],
    columns: [
      {
        key: "name",
        label: "岗位",
        width: "21%",
        required: true,
        render: (row) => (
          <span className="s4-primary-cell">
            <b>{row.name}</b>
            {!row.companyId && <small>未关联公司</small>}
          </span>
        ),
      },
      { key: "company", label: "招聘公司", required: true, width: "16%", render: row => <EmployerCell row={row} /> },
      { key: "location", label: "地点" },
      {
        key: "status",
        label: "状态",
        render: (row) => <StatusFromText value={row.status} />,
      },
      {
        key: "skills",
        label: "关键技能",
        render: (row) => <TagList items={row.skills} maxVisible={2} />,
      },
      { key: "matches", label: "匹配结果", width: 92 },
      { key: "progress", label: "推进中", width: 82 },
      { key: "updatedAt", label: "更新时间" },
    ],
  },
  companies: {
    title: "公司",
    stickyEdges: true,
    tableMinWidth: 920,
    description: "沉淀公司资料，并统一查看联系人、招聘业务和人才关系。",
    data: companies,
    searchKeys: ["name", "industries", "location"],
    placeholder: "搜索公司名称、名称变体、行业或地点",
    industryFilter: true,
    filters: [],
    columns: [
      {
        key: "name",
        label: "公司",
        width: "20%",
        required: true,
        render: (row) => (
          <span className="s4-primary-cell">
            <b>{row.name}</b>
            <small>{row.location}</small>
          </span>
        ),
      },
      {
        key: "industries",
        label: "行业",
        width: "20%",
        required: true,
        render: (row) => <TagList items={row.industries} maxVisible={1} />,
      },
      { key: "contacts", label: "联系人" },
      { key: "opportunities", label: "招聘机会", render: row => row.opportunities },
      { key: "positions", label: "岗位", render: row => row.positions },
      { key: "talents", label: "任职人才" },
      { key: "progress", label: "招聘推进" },
      { key: "updatedAt", label: "更新时间" },
    ],
  },
  opportunities: {
    title: "招聘机会",
    stickyEdges: true,
    tableMinWidth: 920,
    description: "记录潜在招聘机会，核实需求后逐步形成正式岗位。",
    data: opportunities,
    searchKeys: ["title", "company", "summary", "evidence"],
    placeholder: "搜索机会名称、公司或招聘需求",
    filters: [
      ["公司", ["星澜机器人", "拓界机器人", "灵跃科技", "穹顶智能"]],
      ["状态", ["跟进中", "已完成", "已关闭"]],
      ["跟进", ["待跟进", "已安排", "未安排"]],
    ],
    columns: [
      {
        key: "title",
        label: "招聘机会",
        width: "21%",
        required: true,
        render: (row) => (
          <span className="s4-primary-cell">
            <b>{row.title}</b>
            {row.priority && <small>{row.priority}优先级</small>}
          </span>
        ),
      },
      { key: "company", label: "公司", required: true, width: "14%", render: row => <EmployerCell row={row} /> },
      { key: "status", label: "状态", width: 94, render: row => <StatusFromText value={row.status} /> },
      { key: "followupStatus", label: "下次跟进", width: 136, render: row => row.status !== "跟进中" ? "无需跟进" :
        row.followup ? <span className="s4-primary-cell"><StatusFromText value={row.followupStatus} />
          <small>{displayDateTime(row.followup.dueAt)}</small></span> : "未安排" },
      {
        key: "summary",
        label: "需求摘要",
        render: (row) => (
          <TooltipText tip={row.summary}>{row.summary}</TooltipText>
        ),
      },
      { key: "directions", label: "招聘需求", width: 79, render: row => row.directions },
      { key: "positions", label: "关联岗位", width: 79, render: row => row.positions },
      { key: "updatedAt", label: "更新时间" },
    ],
  },
};

function RowActions({ row, type, onOpen, onDelete, onFavorite }) {
  return (
    <div className="s4-row-actions">
      {type === "candidates" ? (
        <button
          type="button"
          aria-label={`将${row.name}加入收藏夹`}
          onClick={() => onFavorite?.(row)}
        >
          <Icon name="folder" />
        </button>
      ) : null}
      <button
        type="button"
        aria-label={`打开${row.name || row.title}`}
        onClick={() => onOpen(row)}
      >
        <Icon name="chevronRight" />
      </button>
      <TableDeleteButton
        label={`删除${row.name || row.title}`}
        onClick={() => onDelete(row)}
      />
    </div>
  );
}

export function AssetListPage({ type }) {
  const companyModule = type === "companies" || type === "opportunities";
  const location = useLocation();
  const baseConfig = configs[type];
  const navigate = useNavigate();
  const notify = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const state = searchParams.get("state") || "normal";
  const companyContext = useCompanyContacts();
  const { companies: companyRecords, contacts: contactRecords, deletedCompanies } = companyContext;
  const lifecycle = useOpportunityState();
  const config = useMemo(() => ({ ...baseConfig, filters: baseConfig.filters.map(([label, options]) =>
    [label, label === "公司" ? companyRecords.filter((company) => !deletedCompanies.includes(company.id)).map((company) => company.name) : options]) }), [baseConfig, companyRecords, deletedCompanies]);
  const [sort, setSort] = useState("跟进优先");
  const listData = useMemo(
    () =>
      type === "companies"
        ? companyRecords
            .filter((company) => !deletedCompanies.includes(company.id))
            .map((company) => ({
              ...company,
              contacts: contactRecords.filter(
                (contact) =>
                  contact.companyId === company.id && !contact.deletedAt,
              ).length,
              opportunities: lifecycle.opportunities.filter((item) => !item.deletedAt && item.companyId === company.id).length,
              positions: lifecycle.positions.filter((item) => !item.deletedAt && item.companyId === company.id).length,
              talents: employees(candidates,[company.name,...(company.aliases||[])]).length,
              progress: lifecycle.positions.filter((item) => !item.deletedAt && item.companyId === company.id).reduce((total, item) => total + summarizePosition(item).progress, 0),
            }))
        : type === "opportunities" ? lifecycle.opportunities.filter((item) => !item.deletedAt).map((item) => ({
            ...summarizeOpportunity(item, lifecycle, companyContext), companyUnavailable: deletedCompanies.includes(item.companyId),
          }))
        : type === "positions" ? lifecycle.positions.filter((item) => !item.deletedAt).map(item => ({
            ...summarizePosition(item), companyUnavailable: deletedCompanies.includes(item.companyId),
            affiliation: item.companyId ? "已关联" : "未关联",
          })) : config.data,
    [type, config.data, companyRecords, companyContext, lifecycle, contactRecords, deletedCompanies],
  );
  const paging = usePagedUrlState([20, 50, 100], 50);
  const controller = useListController(listData, config.searchKeys, paging.pageSize, {
    page: paging.page,
    onPageChange: paging.setPage,
  });
  const [filterValues, setFilterValues] = useState(() =>
    Object.fromEntries(config.filters.map(([label]) => [label, []])),
  );
  const [candidateFilters, setCandidateFilters] = useState(
    candidateFilterDefaults,
  );
  const [companyIndustries, setCompanyIndustries] = useState([]);
  const { folders: candidateFolders, tree: favoriteTree } = useCandidateFavorites();
  const [visibleColumns, setVisibleColumns] = useState(
    config.columns
      .filter(
        (column) =>
          column.required ||
          !(config.defaultHidden ?? ["updatedAt", "experience"]).includes(
            column.key,
          ),
      )
      .map((column) => column.key),
  );
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [favoriteTargetIds, setFavoriteTargetIds] = useState([]);
  const [favoriteManagerOpen, setFavoriteManagerOpen] = useState(false);
  const candidateRows = useMemo(
    () =>
      controller.filtered.map((row) => ({
        ...row,
        folders: candidateFolders[row.id] || [],
        // 流程 column reads the same relations as the position board (moves made there or in a conversation).
        ...candidatePipelineLabel(lifecycle, row.id, row),
      })),
    [candidateFolders, controller.filtered, lifecycle],
  );
  const filtered = useMemo(() => {
    if (type === "candidates") {
      return candidateRows.filter((row) => {
        if (
          candidateFilters.companies.length &&
          !candidateFilters.companies.includes(row.company)
        )
          return false;
        if (
          candidateFilters.industries.length &&
          !candidateFilters.industries.some((item) =>
            row.industries.includes(item),
          )
        )
          return false;
        if (
          candidateFilters.education.length &&
          !candidateFilters.education.includes(row.education)
        )
          return false;
        if (
          candidateFilters.locations.length &&
          !candidateFilters.locations.includes(row.location)
        )
          return false;
        if (candidateFilters.opportunity.length) {
          const statuses = candidateFilters.opportunity.map(
            (item) => item.split(" · ")[0],
          );
          if (!statuses.includes(row.opportunityStatus)) return false;
        }
        if (candidateFilters.pipeline === "在流程中" && !row.pipelineActive)
          return false;
        if (candidateFilters.pipeline === "不在流程中" && row.pipelineActive)
          return false;
        if (
          candidateFilters.title.trim() &&
          !row.title
            .toLowerCase()
            .includes(candidateFilters.title.trim().toLowerCase())
        )
          return false;
        if (candidateFilters.favorite.length) {
          if (
            !candidateFilters.favorite.some((path) =>
              row.folders.some(
                (folder) => folder === path || folder.startsWith(`${path}/`),
              ),
            )
          )
            return false;
        }
        if (
          candidateFilters.yearsMin &&
          Number.parseInt(row.experience, 10) <
            Number.parseInt(candidateFilters.yearsMin, 10)
        )
          return false;
        if (
          candidateFilters.ageMin &&
          row.age < Number.parseInt(candidateFilters.ageMin, 10)
        )
          return false;
        if (
          candidateFilters.ageMax &&
          row.age > Number.parseInt(candidateFilters.ageMax, 10)
        )
          return false;
        return true;
      });
    }
    return controller.filtered.filter((row) => {
      if (
        type === "companies" &&
        companyIndustries.length &&
        !companyIndustries.some((industry) => row.industries.includes(industry))
      )
        return false;
      return config.filters.every(([label]) => {
        const values = filterValues[label];
        if (!values?.length) return true;
        const key = {
          公司: "company",
          地点: "location",
          学历: "education",
          行业: "industries",
          收藏夹: "folders",
          招聘状态: "status",
          公司关联: "affiliation",
          状态: "status",
          跟进: "followupStatus",
          类别: "categories",
        }[label];
        const cell = row[key];
        if (key === "followupStatus" && row.status !== "跟进中") return false;
        return values.some((value) =>
          Array.isArray(cell)
            ? cell.includes(value)
            : String(cell || "").includes(value),
        );
      });
    });
  }, [
    candidateFilters,
    candidateRows,
    companyIndustries,
    config.filters,
    controller.filtered,
    filterValues,
    type,
  ]);
  // “有待审核更新” quick filter (design review topic 14): ?pending=1, also linked from the workbench.
  const pendingOnly = ["candidates", "companies"].includes(type) && searchParams.get("pending") === "1";
  const [pendingVersion, setPendingVersion] = useState(0);
  useEffect(() => {
    const refresh = () => setPendingVersion((value) => value + 1);
    window.addEventListener(pendingUpdatesEvent, refresh);
    return () => window.removeEventListener(pendingUpdatesEvent, refresh);
  }, []);
  const pendingIds = useMemo(
    () => (["candidates", "companies"].includes(type) ? pendingAssetIds(type) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [type, pendingVersion],
  );
  const listed = pendingOnly ? filtered.filter((row) => pendingIds.includes(row.id)) : filtered;
  const togglePending = () => {
    const next = new URLSearchParams(searchParams);
    if (pendingOnly) next.delete("pending");
    else next.set("pending", "1");
    next.delete("page");
    setSearchParams(next, { replace: true });
  };
  const pages = Math.max(1, Math.ceil(listed.length / paging.pageSize));
  const sortedRows = type === "opportunities" ? [...listed].sort((a, b) => {
    if (sort === "名称") return a.title.localeCompare(b.title, "zh-CN");
    const byDate = (a.followup?.dueAt || "9999").localeCompare(b.followup?.dueAt || "9999");
    if (sort === "下次跟进") return byDate;
    if (sort === "跟进优先") {
      const rank = row => row.status !== "跟进中" ? 3 : row.followupStatus === "待跟进" ? 0 : row.followup ? 1 : 2;
      const priority = ["高", "中", "低"];
      return rank(a) - rank(b) || byDate || priority.indexOf(a.priority) - priority.indexOf(b.priority) || b.updatedAt.localeCompare(a.updatedAt);
    }
    return b.updatedAt.localeCompare(a.updatedAt);
  }) : listed;
  const currentPage = Math.min(controller.page, pages);
  const filteredRows = sortedRows.slice((currentPage - 1) * paging.pageSize, currentPage * paging.pageSize);
  useEffect(
    () => controller.setPage(1),
    [candidateFilters, companyIndustries, filterValues],
  );
  const filterConfigs = config.filters.map(([label, options]) => ({
    label,
    value: filterValues[label],
    options,
    multiple: true,
    searchable: options.length > 4,
    onChange: (value) =>
      setFilterValues((current) => ({ ...current, [label]: value })),
  }));
  const openRow = (row, key) => {
    const origin = { state: { fromList: location.pathname + location.search } };
    if (type === "companies" && pendingOnly) {
      navigate("/companies/" + row.id + "?tab=profile", origin);
    } else if (key === "company" && ["opportunities", "positions"].includes(type) && row.companyId && !row.companyUnavailable) {
      navigate("/companies/" + row.companyId + "?tab=recruiting", origin);
    } else navigate(`/${type}/${row.id}`);
  };
  const hasCompanyReview = type === "companies" && state === "normal" &&
    (pendingOnly || listData.some(row => pendingIds.includes(row.id)));
  return (
    <div className={companyModule ? "s4-page cr-company-module" : "s4-page"}>
      <AssetPageHeader
        title={companyModule ? "公司" : config.title}
        description={companyModule ? undefined : config.description}
        count={companyModule ? undefined : listed.length}
        primaryLabel={`新建${config.title}`}
        onPrimary={() => navigate(`/${type}/new`)}
        actions={type === "candidates" ? (
          <Button icon="users" onClick={() => navigate("/candidates/duplicates")}>
            重复检查
          </Button>
        ) : undefined}
      />
      {companyModule && <div className="s4-data-management-nav">
        <DetailTabs value={type} onChange={value => { if (value !== type) navigate("/" + value); }} tabs={[
          { value: "companies", label: "公司列表", count: companyRecords.filter(c => !deletedCompanies.includes(c.id)).length },
          { value: "opportunities", label: "招聘机会", count: lifecycle.opportunities.filter(o => !o.deletedAt).length },
        ]}/>
      </div>}
      {type==="companies" && <ResearchInbox/>}
      {type==="positions" && <DraftRecords inList/>}
      {type === "candidates" ? (
        <CandidateFilterBar
          query={controller.query}
          setQuery={controller.setQuery}
          values={candidateFilters}
          setValues={setCandidateFilters}
          favoriteTree={favoriteTree}
          onManageFavorites={() => setFavoriteManagerOpen(true)}
          columnMenu={
            <ColumnMenu
              columns={config.columns}
              visible={visibleColumns}
              onChange={setVisibleColumns}
            />
          }
        />
      ) : (
        <FilterBar
          query={controller.query}
          setQuery={controller.setQuery}
          placeholder={config.placeholder}
          filters={
            config.industryFilter
              ? [
                  {
                    key: "industry",
                    render: (
                      <IndustryCascade
                        value={companyIndustries}
                        onChange={setCompanyIndustries}
                      />
                    ),
                  },
                    ...(hasCompanyReview ? [{
                      key: "pending",
                      render: <CustomCheckbox checked={pendingOnly} label="仅看资料待审" onChange={togglePending} />,
                    }] : []),
                ]
              : filterConfigs
          }
          trailing={
            <div className="s4-command-actions">
            {type === "opportunities" ? <SelectMenu label="排序" value={sort} options={["跟进优先", "最近更新", "名称", "下次跟进"]} onChange={setSort} /> : null}
            <ColumnMenu
              columns={config.columns}
              visible={visibleColumns}
              onChange={setVisibleColumns}
            />
            </div>
          }
        />
      )}
      {type === "candidates" && state === "normal" && (pendingIds.length || pendingOnly) ? (
        <div className="s4-pending-filter">
          <button
            type="button"
            className={pendingOnly ? "is-active" : ""}
            aria-pressed={pendingOnly}
            onClick={togglePending}
          >
            <Icon name="warning" />
            有待审核更新
            <em>{pendingIds.length}</em>
          </button>
          <span>
            {pendingOnly
              ? `只显示有待审核更新的${config.title}；进入详情逐条采纳或不采纳。`
              : "任务发现的资料变化会先放在各自详情里等你审核，不会自动写入。"}
          </span>
        </div>
      ) : null}
      <BulkBar
        count={controller.selected.size}
        onClear={() => controller.setSelected(new Set())}
      >
        {type === "candidates" ? (
          <Button
            size="sm"
            icon="folder"
            onClick={() => setFavoriteTargetIds([...controller.selected])}
          >
            加入收藏夹
          </Button>
        ) : null}
        <Button
          size="sm"
          tone="danger-outline"
          onClick={() =>
            setDeleteTarget({
              name: `${controller.selected.size} 条${config.title}`,
            })
          }
        >
          批量删除
        </Button>
      </BulkBar>
      <AssetListState
        state={state}
        label={config.title}
        onRetry={() => setSearchParams({})}
      >
        <DataTable
          columns={config.columns}
          rows={state === "empty" ? [] : filteredRows}
          visibleColumns={visibleColumns}
          selected={controller.selected}
          onSelect={controller.setSelected}
          onRow={openRow}
          rowActions={(row) => (
            <RowActions
              row={row}
              type={type}
              onOpen={openRow}
              onDelete={setDeleteTarget}
              onFavorite={(candidate) => setFavoriteTargetIds([candidate.id])}
            />
          )}
          stickyEdges={config.stickyEdges}
          minWidth={config.tableMinWidth}
          empty={
            <div className="s4-custom-empty">
              <Icon name="search" />
              <b>
                {controller.query
                  ? `没有找到“${controller.query}”`
                  : hasCompanyReview && pendingOnly ? "没有符合条件的待审公司" : `还没有${config.title}`}
              </b>
              <p>
                {controller.query
                  ? "搜索也包含可显示字段和已解析原始内容；当前没有符合条件的数据。"
                  : companyModule ? `暂无符合条件的${config.title}。` : `新建或导入第一条${config.title}后，会显示在这里。`}
              </p>
              <Button
                tone="primary"
                icon="plus"
                onClick={() => navigate(`/${type}/new`)}
              >
                新建{config.title}
              </Button>
            </div>
          }
        />
        <Pagination
          page={Math.min(controller.page, pages)}
          pages={pages}
          pageSize={paging.pageSize}
          pageSizeOptions={paging.sizeOptions}
          onPageSizeChange={paging.setPageSize}
          total={listed.length}
          onChange={controller.setPage}
        />
      </AssetListState>
      <DeleteAssetModal
        open={Boolean(deleteTarget)}
        close={() => setDeleteTarget(null)}
        assetLabel={config.title}
        assetName={deleteTarget?.name || deleteTarget?.title || ""}
        impact={
          type === "companies"
            ? companyDeleteImpact(deleteTarget?.id ? [deleteTarget.id] : [...controller.selected], {
                contacts: companyContext.contacts,
                opportunities: lifecycle.opportunities,
                positions: lifecycle.positions,
              })
            : "关联的其他正式资产不会删除；从反向列表进入时，也不会创建第二份关系。"
        }
        onConfirm={() => {
          try {
          if (type === "companies") {
            (deleteTarget?.id
              ? [deleteTarget.id]
              : [...controller.selected]
            ).forEach(recycleCompany);
            controller.setSelected(new Set());
          } else if (type === "opportunities") {
            runOpportunityCommand("opportunity.recycle-many", { ids: deleteTarget?.id ? [deleteTarget.id] : [...controller.selected] });
            controller.setSelected(new Set());
          } else if (type === "positions") {
            (deleteTarget?.id ? [deleteTarget.id] : [...controller.selected]).forEach((id) => runOpportunityCommand("position.recycle", { id }));
            controller.setSelected(new Set());
          }
          notify(`“${deleteTarget?.name || deleteTarget?.title}”已进入回收站`);
          setDeleteTarget(null);
          } catch (error) { notify(error.message, "error"); }
        }}
      />
      <FavoritePickerModal
        open={Boolean(favoriteTargetIds.length)}
        count={favoriteTargetIds.length}
        tree={favoriteTree}
        close={() => setFavoriteTargetIds([])}
        onConfirm={(folders) => {
          setCandidateFolders((current) => {
            const next = { ...current };
            favoriteTargetIds.forEach((candidateId) => {
              next[candidateId] = [
                ...new Set([...(next[candidateId] || []), ...folders]),
              ];
            });
            return next;
          });
          notify(
            `已将 ${favoriteTargetIds.length} 位候选人加入 ${folders.length} 个收藏夹`,
          );
          controller.setSelected(new Set());
          setFavoriteTargetIds([]);
        }}
      />
      <FavoriteManagerDrawer
        open={favoriteManagerOpen}
        close={() => setFavoriteManagerOpen(false)}
        tree={favoriteTree}
        onCreate={({ parentId, name }) => {
          const node = {
            id: `favorite-${crypto.randomUUID()}`,
            name,
            count: 0,
            children: [],
          };
          setFavoriteTree((current) => {
            if (!parentId) return [...current, node];
            const append = (items) =>
              items.map((item) =>
                item.id === parentId
                  ? { ...item, children: [...(item.children || []), node] }
                  : { ...item, children: append(item.children || []) },
              );
            return append(current);
          });
        }}
        onRename={({ id, name }) => {
          const findPath = (items, targetId, prefix = "") => {
            for (const item of items) {
              const path = prefix ? `${prefix}/${item.name}` : item.name;
              if (item.id === targetId) return path;
              const childPath = findPath(item.children || [], targetId, path);
              if (childPath) return childPath;
            }
            return "";
          };
          const previousPath = findPath(favoriteTree, id);
          const parentPath = previousPath.split("/").slice(0, -1).join("/");
          const nextPath = parentPath ? `${parentPath}/${name}` : name;
          const rename = (items) =>
            items.map((item) => ({
              ...item,
              name: item.id === id ? name : item.name,
              children: rename(item.children || []),
            }));
          setFavoriteTree((current) => rename(current));
          setCandidateFolders((current) =>
            Object.fromEntries(
              Object.entries(current).map(([candidateId, folders]) => [
                candidateId,
                folders.map((folder) =>
                  folder === previousPath ||
                  folder.startsWith(`${previousPath}/`)
                    ? `${nextPath}${folder.slice(previousPath.length)}`
                    : folder,
                ),
              ]),
            ),
          );
          setCandidateFilters((current) => ({
            ...current,
            favorite: current.favorite.map((folder) =>
              folder === previousPath || folder.startsWith(`${previousPath}/`)
                ? `${nextPath}${folder.slice(previousPath.length)}`
                : folder,
            ),
          }));
        }}
        onDelete={(id) => {
          const findPath = (items, targetId, prefix = "") => {
            for (const item of items) {
              const path = prefix ? `${prefix}/${item.name}` : item.name;
              if (item.id === targetId) return path;
              const childPath = findPath(item.children || [], targetId, path);
              if (childPath) return childPath;
            }
            return "";
          };
          const deletedPath = findPath(favoriteTree, id);
          const remove = (items) =>
            items
              .filter((item) => item.id !== id)
              .map((item) => ({
                ...item,
                children: remove(item.children || []),
              }));
          setFavoriteTree((current) => remove(current));
          setCandidateFolders((current) =>
            Object.fromEntries(
              Object.entries(current).map(([candidateId, folders]) => [
                candidateId,
                folders.filter(
                  (folder) =>
                    folder !== deletedPath &&
                    !folder.startsWith(`${deletedPath}/`),
                ),
              ]),
            ),
          );
          setCandidateFilters((current) => ({
            ...current,
            favorite: current.favorite.filter(
              (folder) =>
                folder !== deletedPath && !folder.startsWith(`${deletedPath}/`),
            ),
          }));
        }}
      />
    </div>
  );
}

export function CandidatesListPage() {
  return <AssetListPage type="candidates" />;
}
export function PositionsListPage() {
  return <AssetListPage type="positions" />;
}
export function CompaniesListPage() {
  return <AssetListPage type="companies" />;
}
export function OpportunitiesListPage() {
  return <AssetListPage type="opportunities" />;
}
