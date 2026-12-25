import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { Composer } from "../stage2/automation-ui";
import { RelationshipCanvas } from "../stage3/RelationshipCanvas";
import { mappingRelationshipViews } from "../stage3/data";
import {
  AssetPageHeader,
  Button,
  DefinitionGrid,
  DeleteAssetModal,
  DetailHeader,
  DetailTabs,
  FieldGroup,
  FileDrop,
  FilterBar,
  FormField,
  Modal,
  NotFoundState,
  Pagination,
  SelectMenu,
  StatusBadge,
  TextArea,
  TextInput,
  TooltipText,
  useListController,
  useToast,
} from "./asset-ui";
import { landscapes } from "./data";


export function MappingsListPage() {
  const navigate = useNavigate();
  const { notify } = useToast();
  const [openMenu, setOpenMenu] = useState(null);
  const controller = useListController(landscapes, ["name", "goal"], 6);
  return (
    <div className="s4-page">
      <AssetPageHeader
        title="知识图谱"
        description="围绕一个摸排目标组织公司、组织、方向、人物和关系。"
        count={controller.filtered.length}
        primaryLabel="新建知识图谱"
        onPrimary={() => navigate("/mappings/new")}
      />
      <FilterBar
        query={controller.query}
        setQuery={controller.setQuery}
        placeholder="搜索版图名称或摸排目标"
        filters={[]}
      />
      {controller.rows.length ? (
        <div className="s4-landscape-grid">
          {controller.rows.map((item) => (
            <article key={item.id}>
              <header>
                <i>
                  <Icon name="graph" />
                </i>
                <span>
                  <small>知识图谱</small>
                  <h2>{item.name}</h2>
                </span>
                <button
                  type="button"
                  aria-label="更多操作"
                  aria-expanded={openMenu === item.id}
                  onClick={() =>
                    setOpenMenu((current) =>
                      current === item.id ? null : item.id,
                    )
                  }
                >
                  <Icon name="more" />
                </button>
                {openMenu === item.id ? (
                  <div className="s4-landscape-menu" role="menu">
                    <button
                      type="button"
                      onClick={() => navigate(`/mappings/${item.id}`)}
                    >
                      <Icon name="edit" />
                      编辑版图
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        notify(`已将“${item.name}”移入回收站`);
                        setOpenMenu(null);
                      }}
                    >
                      <Icon name="trash" />
                      删除版图
                    </button>
                  </div>
                ) : null}
              </header>
              <TooltipText
                className="s4-landscape-goal"
                tip={item.goal}
                clampLines={3}
              >
                {item.goal}
              </TooltipText>
              <dl>
                <div>
                  <dt>公司</dt>
                  <dd>{item.companies}</dd>
                </div>
                <div>
                  <dt>组织</dt>
                  <dd>{item.organizations}</dd>
                </div>
                <div>
                  <dt>人物</dt>
                  <dd>{item.people}</dd>
                </div>
                <div>
                  <dt>关系</dt>
                  <dd>{item.relations}</dd>
                </div>
              </dl>
              <footer>
                <span>
                  <StatusBadge tone={item.gaps ? "warning" : "success"}>
                    {item.gaps ? `${item.gaps} 项缺口` : "目标已覆盖"}
                  </StatusBadge>
                  <small>{item.updatedAt}</small>
                </span>
                <Button
                  size="sm"
                  onClick={() => navigate(`/mappings/${item.id}`)}
                >
                  打开版图
                </Button>
              </footer>
            </article>
          ))}
        </div>
      ) : (
        <div className="s4-custom-empty">
          <Icon name="graph" />
          <b>还没有知识图谱</b>
          <p>说明一个摸排目标，或导入已有的人才地图文件。</p>
          <Button
            tone="primary"
            icon="plus"
            onClick={() => navigate("/mappings/new")}
          >
            新建知识图谱
          </Button>
        </div>
      )}
      <Pagination
        page={controller.page}
        pages={controller.pages}
        pageSize={6}
        onChange={controller.setPage}
      />
    </div>
  );
}

const mappingTabs = [
  { value: "overview", label: "摸排概况" },
  { value: "ecosystem", label: "公司与生态" },
  { value: "organization", label: "组织与方向" },
  { value: "people", label: "人物与关系" },
  { value: "updates", label: "更新与审核", count: 3 },
];

const initialMappingTargets = [
  {
    id: "target-vla-lead",
    title: "确认星澜机器人 VLA 算法组负责人",
    category: "关键人物",
    priority: "高",
    status: "已完成",
    gap: "—",
    action: "已关联赵星羽",
    completion: "确认负责人身份，并关联到正式候选人。",
    evidence: "候选人档案、公司团队页面和公开履历相互印证。",
  },
  {
    id: "target-tuojie-org",
    title: "补齐拓界机器人学习团队组织关系",
    category: "组织结构",
    priority: "高",
    status: "进行中",
    gap: "缺技术负责人",
    action: "继续公开资料探索",
    completion: "明确一级组织、方向团队、负责人和至少 3 位核心成员。",
    evidence: "已确认智能操作部和策略学习团队，负责人身份仍缺稳定来源。",
  },
  {
    id: "target-wangyi-identity",
    title: "核实王奕的当前单位与身份",
    category: "身份确认",
    priority: "中",
    status: "等待用户",
    gap: "两个公开来源冲突",
    action: "查看冲突证据",
    completion: "确认论文作者和活动名单中的王奕是否为同一人。",
    evidence: "论文单位时间线与公司公开活动名单存在冲突，需要人工判断。",
  },
  {
    id: "target-contact-path",
    title: "建立 VLA 核心人才联系路径",
    category: "联系路径",
    priority: "中",
    status: "进行中",
    gap: "5 人缺可靠路径",
    action: "从共同作者和前同事继续探索",
    completion: "为核心人才建立至少一条可解释、可执行的联系路径。",
    evidence: "已关联共同作者、前同事和 2 位现有联系人。",
  },
];

function MappingTargetEditor({ open, target, close, onSave }) {
  const [title, setTitle] = useState(target?.title || "");
  const [category, setCategory] = useState(target?.category || "关键人物");
  const [priority, setPriority] = useState(target?.priority || "中");
  const [completion, setCompletion] = useState(target?.completion || "");
  const [gap, setGap] = useState(target?.gap === "—" ? "" : target?.gap || "");
  useEffect(() => {
    setTitle(target?.title || "");
    setCategory(target?.category || "关键人物");
    setPriority(target?.priority || "中");
    setCompletion(target?.completion || "");
    setGap(target?.gap === "—" ? "" : target?.gap || "");
  }, [open, target]);
  return (
    <Modal
      open={open}
      close={close}
      size="lg"
      title={target ? "编辑摸排目标" : "增加摸排目标"}
      description="目标必须说明要补齐什么，以及达到什么条件才算完成。"
      footer={
        <>
          <Button onClick={close}>取消</Button>
          <Button
            tone="primary"
            disabled={!title.trim() || !completion.trim()}
            onClick={() =>
              onSave({
                ...(target || {}),
                id: target?.id || `target-${Date.now()}`,
                title: title.trim(),
                category,
                priority,
                status: target?.status || "进行中",
                gap: gap.trim() || "暂无明确缺口",
                action: target?.action || "继续收集并核验证据",
                completion: completion.trim(),
                evidence: target?.evidence || "由本轮摸排任务持续补充。",
              })
            }
          >
            {target ? "保存修改" : "添加目标"}
          </Button>
        </>
      }
    >
      <div className="s4-form-grid">
        <FormField label="目标事项" required span={2}>
          <TextInput
            value={title}
            onChange={setTitle}
            placeholder="例如：确认拓界机器人操作策略方向技术负责人"
          />
        </FormField>
        <FormField label="目标类别" required>
          <SelectMenu
            label="选择目标类别"
            value={category}
            options={["关键人物", "组织结构", "身份确认", "联系路径"]}
            onChange={setCategory}
          />
        </FormField>
        <FormField label="优先级" required>
          <SelectMenu
            label="选择优先级"
            value={priority}
            options={["高", "中", "低"]}
            onChange={setPriority}
          />
        </FormField>
        <FormField label="完成标准" required span={2}>
          <TextArea
            value={completion}
            onChange={setCompletion}
            placeholder="说明获得哪些信息或关系后，这个目标可以结束"
            rows={4}
          />
        </FormField>
        <FormField label="当前已知缺口" span={2}>
          <TextArea
            value={gap}
            onChange={setGap}
            placeholder="例如：已知团队名称，但缺少负责人稳定身份"
            rows={3}
          />
        </FormField>
      </div>
    </Modal>
  );
}

function MappingTargetDetail({ target, close, onEdit, onToggleStatus }) {
  if (!target) return null;
  return (
    <Modal
      open
      close={close}
      size="lg"
      title="摸排目标详情"
      description={target.title}
      footer={
        <>
          <Button onClick={close}>关闭</Button>
          <Button icon="edit" onClick={() => onEdit(target)}>
            编辑目标
          </Button>
          <Button tone="primary" onClick={() => onToggleStatus(target)}>
            {target.status === "已完成" ? "重新打开" : "标记完成"}
          </Button>
        </>
      }
    >
      <div className="s4-target-detail">
        <DefinitionGrid
          columns={3}
          items={[
            ["目标类别", target.category],
            ["优先级", target.priority],
            ["当前状态", target.status],
          ]}
        />
        <section>
          <small>完成标准</small>
          <p>{target.completion}</p>
        </section>
        <section>
          <small>当前缺口</small>
          <p>{target.gap}</p>
        </section>
        <section>
          <small>当前证据与判断</small>
          <p>{target.evidence}</p>
        </section>
        <section>
          <small>下一步</small>
          <p>{target.action}</p>
        </section>
      </div>
    </Modal>
  );
}

function LandscapeOverview({ profile }) {
  const notify = useToast();
  const [targets, setTargets] = useState(initialMappingTargets);
  const [targetEditor, setTargetEditor] = useState(null);
  const [targetDetail, setTargetDetail] = useState(null);
  const saveTarget = (target) => {
    setTargets((current) => {
      const exists = current.some((item) => item.id === target.id);
      return exists
        ? current.map((item) => (item.id === target.id ? target : item))
        : [...current, target];
    });
    setTargetEditor(null);
    setTargetDetail(target);
    notify(targetEditor?.id ? "摸排目标已更新" : "摸排目标已添加");
  };
  const toggleTargetStatus = (target) => {
    const status = target.status === "已完成" ? "进行中" : "已完成";
    const updated = { ...target, status };
    setTargets((current) =>
      current.map((item) => (item.id === target.id ? updated : item)),
    );
    setTargetDetail(updated);
    notify(status === "已完成" ? "目标已标记完成" : "目标已重新打开");
  };
  return (
    <div className="s4-detail-stack">
      <div className="s4-mapping-progress">
        <article>
          <span>
            <small>摸排目标</small>
            <h2>{profile.name}</h2>
            <p>{profile.goal}</p>
          </span>
          <strong>
            8<small>目标公司</small>
          </strong>
        </article>
        <dl>
          {[
            ["目标事项", `${targets.length + 8} 项`],
            [
              "已完成",
              `${targets.filter((item) => item.status === "已完成").length + 6} 项`,
            ],
            [
              "进行中",
              `${targets.filter((item) => item.status === "进行中").length + 1} 项`,
            ],
            [
              "等待用户",
              `${targets.filter((item) => item.status === "等待用户").length + 1} 项`,
            ],
          ].map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <FieldGroup
        title="目标清单"
        description="进度只基于可理解、可行动、可预期的具体目标，不使用未知市场总人数计算覆盖率。"
        action={
          <Button
            size="sm"
            icon="plus"
            onClick={() => setTargetEditor({ mode: "create" })}
          >
            添加目标
          </Button>
        }
      >
        <div className="s4-target-list">
          {targets.map((item) => (
            <article
              className="is-clickable"
              key={item.id}
              role="button"
              tabIndex="0"
              aria-label={`查看目标：${item.title}`}
              onClick={() => setTargetDetail(item)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setTargetDetail(item);
                }
              }}
            >
              <button
                type="button"
                className={item.status === "已完成" ? "is-done" : ""}
                aria-label={
                  item.status === "已完成" ? "重新打开目标" : "标记目标完成"
                }
                onClick={(event) => {
                  event.stopPropagation();
                  toggleTargetStatus(item);
                }}
              >
                <Icon name={item.status === "已完成" ? "check" : "clock"} />
              </button>
              <span>
                <b>{item.title}</b>
                <small>
                  {item.category} · 优先级{item.priority}
                </small>
                <p>{item.gap}</p>
              </span>
              <StatusBadge
                tone={
                  item.status === "已完成"
                    ? "success"
                    : item.status === "等待用户"
                      ? "warning"
                      : "info"
                }
              >
                {item.status}
              </StatusBadge>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  setTargetDetail(item);
                }}
              >
                查看详情
                <Icon name="chevronRight" />
              </button>
            </article>
          ))}
        </div>
      </FieldGroup>
      <FieldGroup title="范围与完成标准">
        <div className="s4-scope-summary">
          <article>
            <b>纳入范围</b>
            <p>{profile.includedScope}</p>
          </article>
          <article>
            <b>排除范围</b>
            <p>{profile.excludedScope}</p>
          </article>
          <article>
            <b>完成标准</b>
            <p>{profile.completion}</p>
          </article>
        </div>
      </FieldGroup>
      <MappingTargetEditor
        open={Boolean(targetEditor)}
        target={targetEditor?.mode === "create" ? null : targetEditor}
        close={() => setTargetEditor(null)}
        onSave={saveTarget}
      />
      <MappingTargetDetail
        target={targetDetail}
        close={() => setTargetDetail(null)}
        onEdit={(target) => {
          setTargetDetail(null);
          setTargetEditor(target);
        }}
        onToggleStatus={toggleTargetStatus}
      />
    </div>
  );
}

function LandscapeGraphTab({ kind }) {
  const notify = useToast();
  const [decisions, setDecisions] = useState({
    wangyi: "pending",
    qiongding: "pending",
  });
  const viewIds =
    kind === "ecosystem"
      ? ["ecosystem"]
      : kind === "organization"
        ? ["organization", "direction-role", "talent-flow"]
        : ["people", "academic", "contact-path"];
  const views = mappingRelationshipViews.filter((view) =>
    viewIds.includes(view.id),
  );
  return (
    <div className="s4-landscape-canvas-shell">
      <header>
        <span>
          <small>
            {kind === "ecosystem"
              ? "公司、竞争、合作和人才来源"
              : kind === "organization"
                ? "组织、方向、角色和人才流动"
                : "人物关系、学术脉络和联系路径"}
          </small>
          <h2>
            {kind === "ecosystem"
              ? "公司与生态关系"
              : kind === "organization"
                ? "组织与方向"
                : "人物与关系"}
          </h2>
        </span>
        <div>
          <Button
            size="sm"
            icon="plus"
            onClick={() => notify("已打开关系对象选择")}
          >
            添加对象
          </Button>
          <Button
            size="sm"
            icon="edit"
            onClick={() => notify("选择节点或连线后即可编辑关系")}
          >
            编辑关系
          </Button>
        </div>
      </header>
      {views.length ? (
        <RelationshipCanvas
          views={views}
          decisions={decisions}
          onDecision={(key, value) =>
            setDecisions((current) => ({ ...current, [key]: value }))
          }
        />
      ) : (
        <div className="s4-graph-placeholder">
          <Icon name="graph" />
          <b>关系视图将在当前范围内生成</b>
        </div>
      )}
    </div>
  );
}

function LandscapeUpdates() {
  const notify = useToast();
  const [selected, setSelected] = useState("batch-1");
  const [decision, setDecision] = useState("pending");
  const batches = [
    {
      id: "batch-1",
      title: "星澜 VLA 团队结构更新",
      meta: "今天 10:48",
      summary: "新增 2 个组织、3 位人物和 6 条关系",
      tone: "warning",
    },
    {
      id: "batch-2",
      title: "目标公司生态关系补充",
      meta: "昨天 17:20",
      summary: "新增 2 条竞争关系，1 条待确认",
      tone: "success",
    },
    {
      id: "batch-3",
      title: "王奕身份冲突",
      meta: "昨天 15:06",
      summary: "单位时间线与论文署名存在冲突",
      tone: "danger",
    },
  ];
  const current = batches.find((item) => item.id === selected);
  return (
    <div className="s4-context-review">
      <aside className="s4-update-batches">
        <header>
          <b>变更批次</b>
          <small>3 个待处理影响</small>
        </header>
        {batches.map((item) => (
          <button
            type="button"
            className={item.id === selected ? "is-active" : ""}
            key={item.id}
            onClick={() => setSelected(item.id)}
          >
            <span>
              <b>{item.title}</b>
              <p>{item.summary}</p>
              <small>{item.meta}</small>
            </span>
            <StatusBadge tone={item.tone}>
              {item.tone === "success"
                ? "可写入"
                : item.tone === "danger"
                  ? "冲突"
                  : "待确认"}
            </StatusBadge>
            <Icon name="chevronRight" />
          </button>
        ))}
      </aside>
      <section className="s4-update-impact">
        <header>
          <span>
            <small>本批次变化</small>
            <h2>{current.title}</h2>
            <p>{current.summary}。点击图中节点或关系可查看变化内容和证据。</p>
          </span>
        </header>
        <RelationshipCanvas
          views={mappingRelationshipViews.filter(
            (view) =>
              view.id ===
              (selected === "batch-2"
                ? "ecosystem"
                : selected === "batch-3"
                  ? "people"
                  : "organization"),
          )}
          decisions={{ wangyi: decision, qiongding: "pending" }}
          onDecision={(_, value) => setDecision(value)}
        />
        <footer>
          <span>
            <b>处理本批次</b>
            <small>冲突变化即使自动授权也必须等待用户</small>
          </span>
          <div>
            <Button onClick={() => notify("本批次已暂缓")}>暂缓</Button>
            <Button
              tone="primary"
              onClick={() => notify("已确认本批次变化并写入版图")}
            >
              确认变化
            </Button>
          </div>
        </footer>
      </section>
    </div>
  );
}

function MappingEditModal({ open, profile, close, onSave }) {
  const [name, setName] = useState(profile.name);
  const [goal, setGoal] = useState(profile.goal);
  const [includedScope, setIncludedScope] = useState(profile.includedScope);
  const [excludedScope, setExcludedScope] = useState(profile.excludedScope);
  const [completion, setCompletion] = useState(profile.completion);
  useEffect(() => {
    setName(profile.name);
    setGoal(profile.goal);
    setIncludedScope(profile.includedScope);
    setExcludedScope(profile.excludedScope);
    setCompletion(profile.completion);
  }, [open, profile]);
  return (
    <Modal
      open={open}
      close={close}
      size="lg"
      title="编辑知识图谱"
      description="调整版图名称、摸排范围和完成标准；已有关系和审核记录不会被删除。"
      footer={
        <>
          <Button onClick={close}>取消</Button>
          <Button
            tone="primary"
            disabled={!name.trim() || !goal.trim() || !completion.trim()}
            onClick={() =>
              onSave({
                name: name.trim(),
                goal: goal.trim(),
                includedScope: includedScope.trim(),
                excludedScope: excludedScope.trim(),
                completion: completion.trim(),
              })
            }
          >
            保存修改
          </Button>
        </>
      }
    >
      <div className="s4-form-grid">
        <FormField label="版图名称" required span={2}>
          <TextInput value={name} onChange={setName} />
        </FormField>
        <FormField label="摸排目标" required span={2}>
          <TextArea value={goal} onChange={setGoal} rows={4} />
        </FormField>
        <FormField label="纳入范围" required span={2}>
          <TextArea
            value={includedScope}
            onChange={setIncludedScope}
            rows={3}
          />
        </FormField>
        <FormField label="排除范围" span={2}>
          <TextArea
            value={excludedScope}
            onChange={setExcludedScope}
            rows={3}
          />
        </FormField>
        <FormField label="完成标准" required span={2}>
          <TextArea value={completion} onChange={setCompletion} rows={4} />
        </FormField>
      </div>
    </Modal>
  );
}

export function MappingDetailPage() {
  const { mappingId } = useParams();
  const navigate = useNavigate();
  const notify = useToast();
  const [params, setParams] = useSearchParams();
  const tab = mappingTabs.some((item) => item.value === params.get("tab"))
    ? params.get("tab")
    : "overview";
  const item = landscapes.find((mapping) => mapping.id === mappingId);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [profile, setProfile] = useState(() => ({
    name: item?.name || "",
    goal: item?.goal || "",
    includedScope:
      "中国具身智能创业公司与重点研究机构；VLA、机器人学习、操作策略和数据闭环方向；技术负责人和核心骨干。",
    excludedScope:
      "仅做人形硬件机械设计、纯视觉感知、没有机器人任务落地的多模态研究。",
    completion:
      "完成 8 家目标公司、核心团队结构、关键角色与人才、主要人物关系和可行联系路径的核验。",
  }));
  if (!item)
    return (
      <NotFoundState label="知识图谱" onBack={() => navigate("/mappings")} />
    );
  return (
    <div className="s4-detail-page s4-mapping-detail">
      <DetailHeader
        icon="graph"
        title={profile.name}
        subtitle={profile.goal}
        badges={[
          { label: `${item.gaps} 项缺口`, tone: "warning" },
          { label: `${item.people} 位人物`, tone: "info" },
        ]}
        onBack={() => navigate("/mappings")}
        onEdit={() => setEditOpen(true)}
        onDelete={() => setDeleteOpen(true)}
      >
        <Button
          icon="sparkles"
          onClick={() => navigate("/tasks/mapping-embodied")}
        >
          继续摸排
        </Button>
      </DetailHeader>
      <DetailTabs
        tabs={mappingTabs}
        value={tab}
        onChange={(value) => setParams({ tab: value })}
      />
      {tab === "overview" ? <LandscapeOverview profile={profile} /> : null}
      {tab === "ecosystem" ? <LandscapeGraphTab kind="ecosystem" /> : null}
      {tab === "organization" ? (
        <LandscapeGraphTab kind="organization" />
      ) : null}
      {tab === "people" ? <LandscapeGraphTab kind="people" /> : null}
      {tab === "updates" ? <LandscapeUpdates /> : null}
      <MappingEditModal
        open={editOpen}
        profile={profile}
        close={() => setEditOpen(false)}
        onSave={(next) => {
          setProfile(next);
          setEditOpen(false);
          notify("知识图谱资料已更新");
        }}
      />
      <DeleteAssetModal
        open={deleteOpen}
        close={() => setDeleteOpen(false)}
        assetLabel="知识图谱"
        assetName={item.name}
        impact="版图中引用的公司、候选人、联系人、论文和专利不会删除；共享资产保留。"
        onConfirm={() => {
          setDeleteOpen(false);
          notify("知识图谱已进入回收站");
          navigate("/mappings");
        }}
      />
    </div>
  );
}

export function MappingCreatePage() {
  const navigate = useNavigate();
  const notify = useToast();
  const [mode, setMode] = useState("natural");
  const [goal, setGoal] = useState("");
  const [files, setFiles] = useState([]);
  const [authMode, setAuthMode] = useState("confirm");
  const [attachments, setAttachments] = useState([]);
  return (
    <div className="s4-create-page">
      <AssetPageHeader
        eyebrow="知识图谱"
        title="新建知识图谱"
        description="说明摸排目标和已知范围，或导入现有人才地图文件。"
        actions={<Button onClick={() => navigate("/mappings")}>取消</Button>}
      />
      <div className="s4-create-layout">
        <aside className="s4-create-modes">
          {[
            ["natural", "message", "自然语言", "描述摸排目标"],
            ["file", "download", "导入文件", "Excel、FreeMind"],
            ["manual", "edit", "手工创建", "建立空版图"],
          ].map(([id, icon, label, meta]) => (
            <button
              type="button"
              className={mode === id ? "is-active" : ""}
              key={id}
              onClick={() => setMode(id)}
            >
              <Icon name={icon} />
              <span>
                <b>{label}</b>
                <small>{meta}</small>
              </span>
            </button>
          ))}
        </aside>
        <section className="s4-create-workspace">
          {mode === "natural" ? (
            <div className="s4-agent-create-entry">
              <i>
                <Icon name="graph" />
              </i>
              <h2>说明要摸排的市场或方向</h2>
              <p>
                可以补充文字、链接和文件。Hunter
                会先形成范围与目标清单，再开始探索。
              </p>
              <div className="s4-agent-composer-shell">
                <Composer
                  value={goal}
                  onChange={setGoal}
                  onSend={(text, attachedFiles) => {
                    const fileNames = attachedFiles
                      .map((file) => file.name)
                      .join("、");
                    const prompt = text || `根据附件 ${fileNames} 新建知识图谱`;
                    navigate(`/new?prompt=${encodeURIComponent(prompt)}`);
                  }}
                  authMode={authMode}
                  onAuthChange={setAuthMode}
                  attachments={attachments}
                  onAttachmentsChange={setAttachments}
                  placeholder="例如：摸排国内具身智能 VLA 方向，重点关注有真机部署经验的算法负责人和核心骨干，优先北京、上海和深圳。"
                />
              </div>
              <small className="s4-agent-create-hint">
                可直接粘贴链接，或添加文件与截图；Hunter
                会先形成可调整的摸排计划和目标清单。
              </small>
            </div>
          ) : mode === "file" ? (
            <>
              <header>
                <h2>导入知识图谱</h2>
                <p>文件先做格式校验和重名判断，不会创建新的地图容器。</p>
              </header>
              <FileDrop
                files={files}
                onFiles={setFiles}
                accept="XLSX、MM、FreeMind"
                multiple={false}
              />
              <footer>
                <Button
                  tone="primary"
                  disabled={!files.length}
                  onClick={() =>
                    notify("文件格式已通过校验，正在检查根节点重名", "info")
                  }
                >
                  解析文件
                </Button>
              </footer>
            </>
          ) : (
            <>
              <header>
                <h2>建立空版图</h2>
                <p>只创建范围和目标，后续可以手工或通过任务补充关系。</p>
              </header>
              <div className="s4-form-grid">
                <FormField label="版图名称" required span={2}>
                  <TextInput value={goal} onChange={setGoal} />
                </FormField>
                <FormField label="摸排目标" required span={2}>
                  <TextArea value="" onChange={() => {}} rows={6} />
                </FormField>
              </div>
              <footer>
                <Button
                  tone="primary"
                  onClick={() => {
                    notify("知识图谱已创建");
                    navigate("/mappings/mapping-embodied");
                  }}
                >
                  创建版图
                </Button>
              </footer>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
