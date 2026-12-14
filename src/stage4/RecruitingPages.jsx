import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { RelationshipCanvas } from "../stage3/RelationshipCanvas";
import { RecommendationReportWorkspace } from "../stage2/SideTasks";
import { Composer } from "../stage2/automation-ui";
import {
  buildRecommendationReportVersions,
  buildRevisedRecommendationReport,
  RecommendationReportFile,
} from "../components/RecommendationReportFile";
import {
  ActivityTimeline,
  AssetPageHeader,
  Button,
  CustomCheckbox,
  DefinitionGrid,
  DeleteAssetModal,
  DetailHeader,
  DetailTabs,
  Drawer,
  EntityLink,
  FieldGroup,
  FormField,
  HierarchyTable,
  Modal,
  NotFoundState,
  Pagination,
  PostWriteMatchingOptions,
  ProgressBar,
  RelationshipAiDialog,
  RelationshipAiProcessingState,
  SelectMenu,
  StateBanner,
  StatusBadge,
  StatusFromText,
  Tabs,
  TagList,
  TextArea,
  TextInput,
  TooltipText,
  useToast,
  useStartAtTop,
} from "./asset-ui";
import {
  AssetAiProcessBanner,
  AssetAiProcessDrawer,
  AssetAiProcessHistory,
} from "./AssetAiProcessing";
import {
  buildInterviewGuideRecord,
  PositionInterviewMaterials,
} from "./PositionInterviewMaterials";
import { candidates as assetCandidates, positionDetail, positions } from "./data";
import { matchingCatalog } from "./matching-catalog";
import { batchPosition, RESULT_LIMIT } from "./prescreen-demo";
import { useCreatedPositionMatching, useOnFinish, usePositionIncoming } from "./AutoMatching";
import { useOpportunityAction } from "./OpportunityComponents";
import { excludedIds, exclusionKey as matchExclusionKey, matchReturnKey } from "./auto-matching-demo";
import { AssetRelatedTasks } from "./AssetRelatedTasks";
import { isAssetDetailTabVisible } from "./asset-detail-visibility";
import { runOpportunityCommand, useOpportunityState, getOpportunityPermission } from "./opportunity-store";
import { PositionTalentMap } from "./PositionTalentMap";
import { CreatedPositionWorkspace } from "./CreatedPositionWorkspace";
import { educationLabel, EDUCATION_MODES } from "./education-policy";
import { hasSeededPipeline, lastMove, seedRelation, stageNameById } from "./pipeline-relations";
export { PositionCreatePage } from "./PositionCreatePage";

const tabs = [
  { value: "profile", label: "岗位资料" },
  { value: "pipeline", label: "候选人流程", count: 11 },
  { value: "matching", label: "匹配结果" },
  { value: "interview", label: "面试资料" },
  { value: "work", label: "关联任务" },
  { value: "history", label: "处理与记录" },
].filter(entry => isAssetDetailTabVisible(entry.value));

const positionAiSupplement =
  "客户强调这是能直接参与技术路线决策的负责人岗位，需要同时判断候选人的技术深度、真机落地经验和团队管理跨度。";
const positionMatchingTooltip =
  "使用 Hunter 中已有候选人计算与当前岗位的适配程度，不会从外部平台或公开网络寻找新候选人。";
const positionSourcingTooltip =
  "创建岗位招聘任务，从 Hunter 已有候选人、知识图谱、公开网络、论文专利和用户上传简历中持续寻找新候选人。";

function buildPositionAiRecord(state = "complete") {
  const planByState = {
    running: ["complete", "running", "pending", "pending", "pending"],
    review: ["complete", "complete", "complete", "complete", "complete"],
    failed: ["complete", "failed", "pending", "pending", "pending"],
    complete: ["complete", "complete", "complete", "complete", "complete"],
  };
  const planStates = planByState[state] || planByState.complete;
  const plan = [
    ["读取岗位资料", "已读取 JD v3、三项确认要求和现有岗位解析。"],
    [
      "分析岗位定位",
      state === "failed"
        ? "模型响应中断，已保留读取结果和原始输入。"
        : "分析岗位层级、职责边界、上下游关系与可能风险。",
    ],
    ["判断招聘难度", "结合人才供给、角色复合度、地域和验证成本判断招聘难度。"],
    [
      "生成找人建议",
      "生成软性与隐性要求、建议挖猎公司、寻访关键词和有顺序的找人步骤。",
    ],
    ["形成审核结果", "把建议转换为字段级差异，等待用户确认后写入。"],
  ].map(([title, detail], index) => {
    const itemState = planStates[index];
    return {
      title,
      detail,
      state: itemState,
      label:
        itemState === "complete"
          ? "已完成"
          : itemState === "running"
            ? "运行中"
            : itemState === "failed"
              ? "失败"
              : "等待",
    };
  });
  const currentRun = {
    id: "run-4",
    label: "运行 #4",
    time:
      state === "running"
        ? "今天 10:26 · 已运行 1 分 18 秒"
        : "今天 10:26 · 2 分 41 秒",
    detail:
      state === "failed"
        ? "读取岗位资料后，模型连接中断。原始输入和已完成步骤均已保留。"
        : state === "running"
          ? "正在分析岗位定位和角色边界。"
          : "已生成 6 项字段建议，正式岗位资料尚未改变。",
    status:
      state === "failed"
        ? "失败"
        : state === "running"
          ? "运行中"
          : state === "review"
            ? "待审核"
            : "完成",
    tone:
      state === "failed"
        ? "danger"
        : state === "running"
          ? "info"
          : state === "review"
            ? "warning"
            : "success",
  };
  return {
    id: state === "complete" ? "position-analysis-v3" : "position-analysis-v4",
    type: "岗位 AI 解析",
    title:
      state === "complete"
        ? "岗位深度解析 · 资料版本 v3"
        : "重新解析具身智能 VLA 算法负责人",
    target: "具身智能 VLA 算法负责人",
    source: "岗位详情 · 当前岗位 JD",
    state,
    startedAt: state === "complete" ? "8 月 19 日 16:42" : "今天 10:26",
    updatedAt:
      state === "running"
        ? "刚刚"
        : state === "review"
          ? "今天 10:29"
          : state === "failed"
            ? "今天 10:27"
            : "8 月 19 日 16:45",
    summary:
      state === "running"
        ? "正在分析岗位定位、角色边界与寻访关键词。"
        : state === "review"
          ? "已生成 6 项建议，等待确认后更新当前岗位。"
          : state === "failed"
            ? "模型连接中断，已保留原输入和完成步骤，可直接重试。"
            : "已确认岗位定位、招聘难度、建议挖猎公司、找人步骤及 5 组寻访关键词。",
    plan,
    runs:
      state === "complete"
        ? [
            {
              id: "run-3",
              label: "运行 #3",
              time: "8 月 19 日 16:42 · 2 分 08 秒",
              detail: "一次完成并通过结构检查，用户确认后写入岗位资料 v3。",
              status: "完成",
              tone: "success",
            },
          ]
        : [
            currentRun,
            {
              id: "run-3",
              label: "运行 #3",
              time: "8 月 19 日 16:42 · 2 分 08 秒",
              detail: "完成上一版岗位解析，并形成岗位资料 v3。",
              status: "完成",
              tone: "success",
            },
          ],
  };
}

function buildPositionMatchingRecord() {
  return {
    id: "position-matching-v12",
    type: "人岗匹配",
    title: "128 位候选人人岗匹配",
    target: "具身智能 VLA 算法负责人",
    source: "岗位详情 · 人岗匹配",
    state: "complete",
    startedAt: "今天 09:34",
    updatedAt: "今天 09:40",
    summary: "已完成硬门槛、角色适配和综合得分计算，结果等待业务处理。",
    plan: [
      {
        title: "读取岗位与候选人资料",
        detail: "读取岗位资料 v3 和 128 位候选人的当前资料版本。",
        state: "complete",
        label: "已完成",
      },
      {
        title: "计算门槛与适配结果",
        detail: "完成硬门槛、角色适配和综合得分计算。",
        state: "complete",
        label: "已完成",
      },
      {
        title: "保存可审核结果",
        detail: "匹配结果已保存到当前岗位，不会自动推进候选人流程。",
        state: "complete",
        label: "已完成",
      },
    ],
    runs: [
      {
        id: "matching-run-12",
        label: "运行 #12",
        time: "今天 09:34 · 6 分 18 秒",
        detail: "完成 128 位候选人处理并保存当前结果。",
        status: "完成",
        tone: "success",
      },
    ],
  };
}

function buildRecommendationReportRecord() {
  return {
    id: "recommendation-report-linhao",
    type: "推荐报告",
    title: "林昊 · 客户推荐报告",
    target: "具身智能 VLA 算法负责人 × 林昊",
    source: "人岗匹配详情",
    state: "complete",
    startedAt: "今天 10:08",
    updatedAt: "今天 10:20",
    summary: "已生成并保留两版报告，可从匹配详情继续通过对话调整。",
    plan: [
      {
        title: "读取匹配证据",
        detail: "读取岗位、候选人和当前匹配结论。",
        state: "complete",
        label: "已完成",
      },
      {
        title: "生成报告文件",
        detail: "报告文件已经保存到当前候选人的匹配结果。",
        state: "complete",
        label: "已完成",
      },
    ],
    runs: [
      {
        id: "report-run-2",
        label: "运行 #2",
        time: "今天 10:20 · 42 秒",
        detail: "根据用户反馈生成第二版推荐报告。",
        status: "完成",
        tone: "success",
      },
      {
        id: "report-run-1",
        label: "运行 #1",
        time: "今天 10:08 · 1 分 16 秒",
        detail: "生成推荐报告初稿。",
        status: "完成",
        tone: "success",
      },
    ],
  };
}

function RecruitmentStrategySummary({ strategy, onAnalyze }) {
  return (
    <FieldGroup
      title="招聘难度与找人建议"
      description="由岗位 AI 解析生成；用于确定先从哪些渠道开始，不会自动启动任务。"
      action={
        <Button size="sm" icon="sparkles" onClick={onAnalyze}>
          重新分析
        </Button>
      }
    >
      <div className="s4-recruitment-strategy-summary">
        <section>
          <span>
            <small>综合招聘难度</small>
            <b>{strategy.difficulty}</b>
            <em>{strategy.score}</em>
          </span>
          <div aria-label={`招聘难度 ${strategy.score}`}>
            {Array.from({ length: 10 }, (_, index) => (
              <i key={index} className={index < 8 ? "is-active" : ""} />
            ))}
          </div>
        </section>
        <article>
          <b>判断依据</b>
          <p>{strategy.summary}</p>
          <TagList items={strategy.signals} tone="warning" />
        </article>
      </div>
      <ol className="s4-recruitment-strategy-steps">
        {strategy.steps.map((step, index) => (
          <li key={step.title}>
            <em>{index + 1}</em>
            <span>
              <small>
                {step.channel} · {step.timing}
              </small>
              <b>{step.title}</b>
              <p>{step.description}</p>
            </span>
          </li>
        ))}
      </ol>
    </FieldGroup>
  );
}

function TargetCompanySuggestions({ items, onAnalyze, onSelect }) {
  return (
    <FieldGroup
      title="建议挖猎的公司"
      description="结合岗位对标关系、组织变化、股权窗口和人才流动信号生成；建议仅用于确定优先研究范围。"
      action={
        <Button size="sm" icon="sparkles" onClick={onAnalyze}>
          重新分析
        </Button>
      }
    >
      <div className="s4-target-company-list">
        {items.map((item) => (
          <button type="button" key={item.id} onClick={() => onSelect(item)}>
            <span className="s4-target-company-name">
              <b>{item.name}</b>
              <small>{item.targetTeams}</small>
            </span>
            <span className="s4-target-company-signal">
              <StatusBadge
                tone={
                  item.signalType === "股权解禁"
                    ? "warning"
                    : item.signalType === "组织调整" ||
                        item.signalType === "业务收缩"
                      ? "danger"
                      : "info"
                }
              >
                {item.signalType}
              </StatusBadge>
              <p>{item.signal}</p>
            </span>
            <span className="s4-target-company-priority">
              <StatusBadge
                tone={item.priority === "优先" ? "success" : "neutral"}
              >
                {item.priority}
              </StatusBadge>
              <small>{item.evidence.length} 项依据</small>
            </span>
            <Icon name="chevronRight" />
          </button>
        ))}
      </div>
    </FieldGroup>
  );
}

function PositionProfile({
  detail,
  view,
  onViewChange,
  aiState,
  aiRecord,
  onOpenAiSetup,
  onOpenAiDetails,
  onOpenAiReview,
  onCloseAiPanel,
  onStartAi,
  onStopAi,
  onRetryAi,
}) {
  const navigate = useNavigate();
  const notify = useToast();
  const [versionOpen, setVersionOpen] = useState(false);
  const [selectedVersion, setSelectedVersion] = useState("v3");
  const [editSection, setEditSection] = useState(null);
  const [activeTargetCompany, setActiveTargetCompany] = useState(null);
  const jdVersions = useMemo(
    () => [
      {
        id: "v3",
        label: "v3 · 当前版本",
        meta: "2026-08-19 · 岗位解析后用户确认",
        content: detail.jd,
        current: true,
      },
      {
        id: "v2",
        label: "v2",
        meta: "2026-08-12 · 客户补充团队规模与地点",
        content: `岗位职责\n1. 负责具身智能 VLA 算法方向的技术规划与工程落地，带领团队完成多模态感知、策略学习和真机部署。\n2. 建设机器人数据采集、训练、评测和迭代闭环，推动算法在仓储与柔性制造场景稳定交付。\n3. 与硬件、数据和产品团队协作，拆解季度目标并识别关键技术风险。\n\n任职要求\n1. 计算机、自动化或机器人相关专业硕士及以上学历。\n2. 8 年以上算法研发经验，具备机器人学习、强化学习或多模态模型经验。\n3. 有 8 人以上团队管理经验，能够负责跨团队项目交付。\n4. 工作地点以北京为主。`,
      },
      {
        id: "v1",
        label: "v1 · 原始 JD",
        meta: "2026-08-08 · 用户输入",
        content: `岗位职责\n负责公司具身智能 VLA 算法方向，推进模型训练和机器人真机落地，带领算法团队完成客户项目。\n\n任职要求\n熟悉机器人学习、强化学习和多模态大模型，有团队管理经验，能够在北京工作。`,
      },
    ],
    [detail.jd],
  );
  const activeVersion =
    jdVersions.find((item) => item.id === selectedVersion) || jdVersions[0];
  return (
    <div className="s4-detail-stack">
      <AssetAiProcessBanner
        state={aiState}
        title="岗位 AI 解析"
        description={aiRecord.summary}
        target={aiRecord.target}
        onDetails={onOpenAiDetails}
        onPrimary={aiState === "review" ? onOpenAiReview : onRetryAi}
        primaryLabel={
          aiState === "review"
            ? "审核解析结果"
            : aiState === "failed"
              ? "重新运行"
              : undefined
        }
        onSecondary={onStopAi}
        secondaryLabel={aiState === "running" ? "停止" : undefined}
      />
      <Tabs
        label="岗位资料视图"
        items={[
          { value: "information", label: "岗位信息" },
          { value: "analysis", label: "招聘分析" },
        ]}
        value={view}
        onChange={onViewChange}
      />
      {view === "information" ? (
        <>
          <FieldGroup
            title="岗位基本资料"
            action={
              <Button
                size="sm"
                icon="edit"
                onClick={() => setEditSection("base")}
              >
                编辑资料
              </Button>
            }
          >
            <DefinitionGrid
              items={[
                [
                  "招聘公司",
                  <button
                    className="s4-inline-link"
                    type="button"
                    onClick={() => navigate("/companies/" + detail.companyId)}
                  >
                    {detail.company}
                  </button>,
                ],
                ["招聘状态", <StatusFromText value={detail.status} />],
                ["工作地点", detail.location],
                ["年薪范围", detail.salary],
                ["最低工作年限", detail.experience],
                ["学历要求", educationLabel(detail) || detail.education],
                [
                  "来源机会",
                  <button
                    type="button"
                    className="s4-position-source-inline"
                    onClick={() =>
                      navigate("/opportunities/" + detail.origin?.opportunityId)
                    }
                  >
                    <span>
                      <b>{detail.sourceOpportunity}</b>
                      <small>岗位创建来源</small>
                    </span>
                    <Icon name="chevronRight" />
                  </button>,
                ],
              ]}
            />
            <div className="s4-labeled-row">
              <b>关键技能</b>
              <TagList items={detail.skills} tone="info" />
            </div>
          </FieldGroup>
          <FieldGroup
            title="当前岗位 JD"
            description={`${detail.jdVersion} · 当前有效版本`}
            action={
              <div className="s4-group-actions">
                <Button
                  size="sm"
                  icon="edit"
                  onClick={() => setEditSection("jd")}
                >
                  编辑 JD
                </Button>
                <Button size="sm" onClick={() => setVersionOpen(true)}>
                  版本历史
                </Button>
                <Button size="sm" icon="sparkles" onClick={onOpenAiSetup}>
                  AI 解析
                </Button>
              </div>
            }
          >
            <div className="s4-jd-content">
              {detail.jd
                .split("\n")
                .map((line, index) =>
                  line ? (
                    /^(岗位职责|任职要求)$/.test(line) ? (
                      <h3 key={index}>{line}</h3>
                    ) : (
                      <p key={index}>{line}</p>
                    )
                  ) : (
                    <br key={index} />
                  ),
                )}
            </div>
          </FieldGroup>
          <FieldGroup
            title="已确认招聘要求"
            description="只有这一层可以成为明确硬约束。"
            action={
              <Button
                size="sm"
                icon="edit"
                onClick={() => setEditSection("requirements")}
              >
                编辑要求
              </Button>
            }
          >
            <ol className="s4-confirmed-requirements">
              {detail.confirmedRequirements.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ol>
          </FieldGroup>
        </>
      ) : (
        <>
          <FieldGroup
            title="岗位解析"
            description="用于理解岗位和辅助寻访，不自动成为硬要求。"
            action={
              <Button
                size="sm"
                icon="edit"
                onClick={() => setEditSection("analysis")}
              >
                编辑解析
              </Button>
            }
          >
            <div className="s4-analysis-list">
              {detail.analysis.map(([label, value]) => (
                <article key={label}>
                  <b>{label}</b>
                  <p>{value}</p>
                </article>
              ))}
            </div>
          </FieldGroup>
          <RecruitmentStrategySummary
            strategy={detail.recruitmentStrategy}
            onAnalyze={onOpenAiSetup}
          />
          <TargetCompanySuggestions
            items={detail.targetCompanySuggestions}
            onAnalyze={onOpenAiSetup}
            onSelect={setActiveTargetCompany}
          />
          <FieldGroup
            title="寻访关键词"
            description="最多 5 组，每组最多 2 个词。"
            action={
              <Button
                size="sm"
                icon="edit"
                onClick={() => setEditSection("keywords")}
              >
                编辑
              </Button>
            }
          >
            <div className="s4-keyword-groups">
              {detail.keywordGroups.map((group, index) => (
                <span key={group.join("-")}>
                  <em>组合 {index + 1}</em>
                  {group.map((item) => (
                    <b key={item}>{item}</b>
                  ))}
                </span>
              ))}
            </div>
          </FieldGroup>
        </>
      )}
      <Drawer
        open={Boolean(activeTargetCompany)}
        close={() => setActiveTargetCompany(null)}
        title="建议挖猎依据"
        className="s4-target-company-drawer"
      >
        {activeTargetCompany ? (
          <div className="s4-target-company-detail">
            <header>
              <span>
                <small>建议挖猎公司</small>
                <h3>{activeTargetCompany.name}</h3>
              </span>
              <StatusBadge tone="success">
                {activeTargetCompany.priority}
              </StatusBadge>
            </header>
            <dl>
              <div>
                <dt>重点团队</dt>
                <dd>{activeTargetCompany.targetTeams}</dd>
              </div>
              <div>
                <dt>机会信号</dt>
                <dd>
                  <StatusBadge tone="warning">
                    {activeTargetCompany.signalType}
                  </StatusBadge>
                </dd>
              </div>
            </dl>
            <section>
              <h4>信号摘要</h4>
              <p>{activeTargetCompany.signal}</p>
            </section>
            <section>
              <h4>与当前岗位的关系</h4>
              <p>{activeTargetCompany.reason}</p>
            </section>
            <section>
              <h4>分析依据</h4>
              <div className="s4-target-company-evidence">
                {activeTargetCompany.evidence.map((item) => (
                  <button
                    type="button"
                    key={item}
                    onClick={() => notify(`正在打开：${item}`, "info")}
                  >
                    <Icon name="file" />
                    <span>{item}</span>
                    <Icon name="external" />
                  </button>
                ))}
              </div>
            </section>
            <footer>
              <Button
                onClick={() =>
                  activeTargetCompany.companyId
                    ? navigate(`/companies/${activeTargetCompany.companyId}`)
                    : notify("该公司尚未建立正式公司资产", "info")
                }
              >
                查看公司资料
              </Button>
            </footer>
          </div>
        ) : null}
      </Drawer>
      <Modal
        open={versionOpen}
        close={() => setVersionOpen(false)}
        size="xl"
        title="岗位 JD 版本"
        description="先查看当时的完整内容，再决定是否恢复；恢复后会形成新版本"
        footer={
          <>
            <Button onClick={() => setVersionOpen(false)}>关闭</Button>
            <Button
              tone="primary"
              disabled={activeVersion.current}
              onClick={() => {
                setVersionOpen(false);
                notify(`${activeVersion.id} 已恢复为新版本 v4`);
              }}
            >
              {activeVersion.current ? "当前版本" : `恢复 ${activeVersion.id}`}
            </Button>
          </>
        }
      >
        <div className="s4-version-review">
          <nav aria-label="岗位 JD 历史版本">
            {jdVersions.map((item) => (
              <button
                type="button"
                className={item.id === activeVersion.id ? "is-active" : ""}
                key={item.id}
                onClick={() => setSelectedVersion(item.id)}
              >
                <span>
                  <b>{item.label}</b>
                  <small>{item.meta}</small>
                </span>
                {item.current ? (
                  <StatusBadge tone="success">当前</StatusBadge>
                ) : (
                  <Icon name="chevronRight" />
                )}
              </button>
            ))}
          </nav>
          <section>
            <header>
              <span>
                <small>正在查看</small>
                <h3>{activeVersion.label}</h3>
              </span>
              <small>{activeVersion.meta}</small>
            </header>
            <div className="s4-jd-content is-version-preview">
              {activeVersion.content
                .split("\n")
                .map((line, index) =>
                  line ? (
                    /^(岗位职责|任职要求)$/.test(line) ? (
                      <h3 key={index}>{line}</h3>
                    ) : (
                      <p key={index}>{line}</p>
                    )
                  ) : (
                    <br key={index} />
                  ),
                )}
            </div>
          </section>
        </div>
      </Modal>
      <PositionSectionEditor
        section={editSection}
        close={() => setEditSection(null)}
        onSave={(label) => {
          setEditSection(null);
          notify(`${label}已保存`);
        }}
      />
      <PositionAiStartModal
        open={aiState === "setup"}
        close={onCloseAiPanel}
        onStart={onStartAi}
      />
    </div>
  );
}

function PositionAiStartModal({ open, close, onStart }) {
  const [supplement, setSupplement] = useState(positionAiSupplement);
  const [includeJd, setIncludeJd] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const valid = Boolean(supplement.trim());
  return (
    <Modal
      open={open}
      close={close}
      size="lg"
      title="AI 解析当前岗位"
      description="处理结果保存在当前岗位，确认前不会修改正式资料，也不会新增任务"
      footer={
        <>
          <Button onClick={close}>取消</Button>
          <Button
            tone="primary"
            icon="sparkles"
            onClick={() => {
              setSubmitted(true);
              if (valid) onStart({ supplement, includeJd });
            }}
          >
            开始解析
          </Button>
        </>
      }
    >
      <div className="s4-ai-start-form">
        <section className="s4-ai-target-summary">
          <i>
            <Icon name="briefcase" />
          </i>
          <span>
            <small>处理对象</small>
            <b>具身智能 VLA 算法负责人</b>
            <p>星澜机器人 · 岗位资料 v3 · 当前岗位 JD</p>
          </span>
        </section>
        <FormField
          label="补充说明"
          required
          help="补充客户口径、岗位重点或公开 JD 中没有写清楚的信息。"
          error={submitted && !valid ? "请输入本次解析需要关注的补充信息" : ""}
        >
          <TextArea
            rows={5}
            value={supplement}
            onChange={setSupplement}
            placeholder="例如：客户更看重真机落地和团队管理经验……"
          />
        </FormField>
        <div className="s4-ai-scope-options">
          <span>
            <b>本次处理范围</b>
            <small>
              岗位解析、软性与隐性要求、招聘难度、找人步骤、建议挖猎公司、寻访关键词
            </small>
          </span>
          <CustomCheckbox
            checked={includeJd}
            onChange={setIncludeJd}
            label="同时生成岗位 JD 更新建议"
          />
        </div>
        <section className="s4-ai-write-policy">
          <Icon name="lock" />
          <span>
            <b>审核后更新</b>
            <p>Hunter 先生成字段级建议；只有你确认的内容才会写入当前岗位。</p>
          </span>
        </section>
      </div>
    </Modal>
  );
}

function PositionAiReviewWorkspace({ onBack, onApply }) {
  const [selected, setSelected] = useState([
    "岗位定位",
    "软性与隐性要求",
    "招聘难度与找人建议",
    "建议挖猎的公司",
    "寻访关键词",
  ]);
  const [activeField, setActiveField] = useState("岗位定位");
  const [mobileView, setMobileView] = useState("suggestion");
  const suggestions = [
    {
      label: "岗位定位",
      current: "负责具身智能 VLA 算法方向，兼顾团队管理与真机项目交付。",
      suggestion:
        "面向量产交付的 VLA 算法负责人。核心不是单点模型研究，而是统筹数据、训练、评测和真机部署闭环，并承担 8—12 人团队的技术路线与交付责任。",
      reason:
        "JD 多次强调量产、真机闭环和团队管理；用户补充说明要求候选人能统筹数据、训练和部署，因此将岗位从单一算法研究收紧为交付型技术负责人。",
    },
    {
      label: "软性与隐性要求",
      current: "需要较强的跨团队协作能力和客户项目意识。",
      suggestion:
        "需要能在模型效果、硬件约束和客户交付时间之间做取舍；候选人若长期只负责研究原型、缺少真机失败复盘或团队管理跨度不足，匹配分应适当降低。",
      reason:
        "岗位需要同时协调算法、硬件和客户项目，单纯写“跨团队协作”不足以支持后续匹配判断，因此补充可验证的取舍能力和风险信号。",
    },
    {
      label: "寻访关键词",
      current: "VLA + 机器人学习；强化学习 + 真机部署；多模态 + 算法负责人",
      suggestion:
        "VLA + 真机部署；机器人学习 + 技术负责人；多模态策略 + 数据闭环；强化学习 + 量产交付；具身智能 + 团队管理",
      reason:
        "现有关键词偏技术主题，缺少交付和管理信号。新增组合用于覆盖技术负责人、量产交付和数据闭环等候选人表达。",
    },
    {
      label: "招聘难度与找人建议",
      current:
        "尚未形成系统化难度判断。当前主要依赖猎头根据岗位经验自行选择找人渠道。",
      suggestion:
        "高难度（8.4 / 10）。先匹配 Hunter 已有候选人，并由猎头在招聘网站定向筛选；同步从公开网络、论文和专利补充人物线索，再重点摸排对标公司的组织结构、关键人才和联系路径。",
      reason:
        "岗位同时要求 VLA 技术深度、真机数据闭环、8 人以上团队管理和量产交付，符合条件的人才少且公开资料分散，单一渠道很难覆盖。",
    },
    {
      label: "建议挖猎的公司",
      current:
        "当前仅记录了常规对标企业，没有结合组织调整、股权窗口和人才流动判断优先顺序。",
      suggestion:
        "优先关注灵跃科技的机器人算法中台、矩阵动力的具身模型团队和拓界机器人的机器人学习团队；补充关注从自动驾驶策略向机器人迁移的云驰智能。每家公司均保留机会信号、目标团队和分析依据。",
      reason:
        "组织调整、员工持股解禁、业务收缩和方向转型会改变候选人愿意沟通的可能性；结合岗位能力要求后，可以缩小需要重点摸排的公司和团队范围。",
    },
    {
      label: "岗位 JD",
      current: "岗位资料 v3，不在默认处理范围内。",
      suggestion:
        "补充数据闭环、评测体系和跨硬件协同职责；将“熟悉强化学习”收紧为具备真机策略学习或机器人数据闭环经验。",
      reason:
        "本次解析没有获得更新岗位 JD 的授权，因此只保留建议，不会默认写入岗位资料。",
    },
  ];
  const activeIndex = suggestions.findIndex(
    (item) => item.label === activeField,
  );
  const activeSuggestion = suggestions[Math.max(activeIndex, 0)];
  const toggle = (label, checked) =>
    setSelected((current) =>
      checked
        ? [...new Set([...current, label])]
        : current.filter((item) => item !== label),
    );
  const moveTo = (index) => {
    const item = suggestions[index];
    if (!item) return;
    setActiveField(item.label);
    setMobileView("suggestion");
  };
  return (
    <section className="s4-ai-review-workspace" aria-label="审核岗位解析结果">
      <header className="s4-ai-review-heading">
        <div>
          <button type="button" onClick={onBack}>
            <Icon name="chevronLeft" />
            返回岗位资料
          </button>
          <h2>审核岗位解析结果</h2>
          <p>逐项查看建议及原内容；未选择的内容继续保留在本次处理记录中。</p>
        </div>
        <span>
          <StatusBadge tone="warning">
            {suggestions.length} 项建议待审核
          </StatusBadge>
          <small>当前岗位资料 v3</small>
        </span>
      </header>
      <div className="s4-ai-review-body">
        <div className="s4-ai-review-summary">
          <Icon name="info" />
          <span>
            已选择 {selected.length} 项；应用后形成岗位资料
            v4，未选择的建议仍可从 AI 处理记录中查看。
          </span>
        </div>
        <div className="s4-ai-review-layout">
          <nav className="s4-ai-review-fields" aria-label="待审核字段">
            <header>
              <b>字段目录</b>
              <small>{suggestions.length} 项建议</small>
            </header>
            <div>
              {suggestions.map((item) => {
                const isActive = item.label === activeSuggestion.label;
                const isSelected = selected.includes(item.label);
                return (
                  <article
                    className={isActive ? "is-active" : ""}
                    key={item.label}
                  >
                    <button
                      type="button"
                      aria-current={isActive ? "true" : undefined}
                      onClick={() => {
                        setActiveField(item.label);
                        setMobileView("suggestion");
                      }}
                    >
                      <span>
                        <b>{item.label}</b>
                        <small>
                          {item.label === "岗位 JD"
                            ? "本次范围外建议"
                            : "岗位解析建议"}
                        </small>
                      </span>
                      <Icon name="chevronRight" />
                    </button>
                    <CustomCheckbox
                      checked={isSelected}
                      onChange={(checked) => toggle(item.label, checked)}
                      ariaLabel={`${isSelected ? "取消应用" : "应用"}${item.label}建议`}
                    />
                  </article>
                );
              })}
            </div>
          </nav>

          <section className="s4-ai-review-detail">
            <header>
              <span>
                <small>正在审核</small>
                <h3>{activeSuggestion.label}</h3>
              </span>
              <StatusBadge
                tone={
                  selected.includes(activeSuggestion.label)
                    ? "success"
                    : "neutral"
                }
              >
                {selected.includes(activeSuggestion.label)
                  ? "将应用"
                  : "保留当前内容"}
              </StatusBadge>
            </header>

            <div
              className="s4-ai-review-mobile-switch"
              role="tablist"
              aria-label="审核内容"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mobileView === "suggestion"}
                className={mobileView === "suggestion" ? "is-active" : ""}
                onClick={() => setMobileView("suggestion")}
              >
                AI 建议
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mobileView === "current"}
                className={mobileView === "current" ? "is-active" : ""}
                onClick={() => setMobileView("current")}
              >
                当前内容
              </button>
            </div>

            <div className="s4-ai-review-panels">
              <article
                className={`s4-ai-review-suggestion ${
                  mobileView === "suggestion" ? "is-mobile-active" : ""
                }`}
              >
                <header>
                  <span>
                    <Icon name="sparkles" />
                    AI 建议
                  </span>
                  <small>建议写入岗位资料 v4</small>
                </header>
                <p>{activeSuggestion.suggestion}</p>
              </article>

              <aside
                className={`s4-ai-review-inspector ${
                  mobileView === "current" ? "is-mobile-active" : ""
                }`}
              >
                <section>
                  <small>当前内容</small>
                  <p>{activeSuggestion.current}</p>
                </section>
                <section>
                  <small>修改依据</small>
                  <p>{activeSuggestion.reason}</p>
                </section>
                <footer>
                  <Icon name="file" />
                  <span>
                    <small>参考来源</small>
                    <b>岗位 JD v3 · 用户补充说明</b>
                  </span>
                </footer>
              </aside>
            </div>

            <footer className="s4-ai-review-field-nav">
              <Button
                size="sm"
                icon="chevronLeft"
                disabled={activeIndex <= 0}
                onClick={() => moveTo(activeIndex - 1)}
              >
                上一项
              </Button>
              <span>
                {activeIndex + 1} / {suggestions.length}
              </span>
              <Button
                size="sm"
                disabled={activeIndex >= suggestions.length - 1}
                onClick={() => moveTo(activeIndex + 1)}
              >
                下一项
              </Button>
            </footer>
          </section>
          <footer className="s4-ai-review-actions">
            <span>
              {selected.length
                ? `将更新 ${selected.length} 个字段`
                : "尚未选择任何建议"}
            </span>
            <div>
              <Button onClick={onBack}>稍后处理</Button>
              <Button
                tone="primary"
                disabled={!selected.length}
                onClick={() => onApply(selected)}
              >
                应用所选 {selected.length} 项
              </Button>
            </div>
          </footer>
        </div>
      </div>
    </section>
  );
}

function PositionSectionEditor({ section, close, onSave }) {
  const [status, setStatus] = useState("招聘中");
  const [keywordGroups, setKeywordGroups] = useState(() =>
    positionDetail.keywordGroups.map((group) => [...group]),
  );
  const statusBlocked = section === "base" && status !== "招聘中";
  const config = {
    base: {
      title: "编辑岗位基本资料",
      label: "岗位基本资料",
      content: (
        <div className="s4-form-grid">
          <FormField label="岗位名称" required>
            <TextInput value={positionDetail.name} onChange={() => {}} />
          </FormField>
          <FormField label="招聘状态">
            <SelectMenu
              label="招聘状态"
              value={status}
              options={["招聘中", "已暂停", "已关闭"]}
              onChange={setStatus}
            />
          </FormField>
          <FormField label="招聘公司原文" required>
            <TextInput value="星澜机器人" onChange={() => {}} />
          </FormField>
          <FormField label="正式公司关联">
            <SelectMenu
              label="正式公司关联"
              value="星澜机器人"
              options={["星澜机器人", "拓界机器人", "灵跃科技"]}
              onChange={() => {}}
            />
          </FormField>
          <FormField label="工作地点">
            <TextInput value="北京 / 上海" onChange={() => {}} />
          </FormField>
          <FormField label="年薪范围（万）">
            <TextInput value="80-120" onChange={() => {}} />
          </FormField>
          <FormField label="最低工作年限">
            <TextInput value="8" onChange={() => {}} />
          </FormField>
          <FormField label="学历要求">
            <SelectMenu
              label="学历要求"
              value="硕士"
              options={["不限", "本科", "硕士", "博士"]}
              onChange={() => {}}
            />
          </FormField>
          <FormField label="学历要求程度">
            <SelectMenu
              label="学历要求程度"
              value="必须满足"
              options={EDUCATION_MODES}
              onChange={() => {}}
            />
          </FormField>
        </div>
      ),
    },
    jd: {
      title: "编辑岗位 JD",
      label: "岗位 JD",
      content: (
        <FormField label="岗位 JD" required>
          <TextArea value={positionDetail.jd} onChange={() => {}} />
        </FormField>
      ),
    },
    requirements: {
      title: "编辑已确认招聘要求",
      label: "已确认招聘要求",
      content: (
        <FormField label="每行一项明确要求" required>
          <TextArea
            value={positionDetail.confirmedRequirements.join("\n")}
            onChange={() => {}}
          />
        </FormField>
      ),
    },
    analysis: {
      title: "编辑岗位解析",
      label: "岗位解析",
      content: (
        <div className="s4-position-analysis-editor">
          {positionDetail.analysis.map(([label, value]) => (
            <FormField label={label} key={label}>
              <TextArea value={value} onChange={() => {}} />
            </FormField>
          ))}
        </div>
      ),
    },
    keywords: {
      title: "编辑寻访关键词",
      label: "寻访关键词",
      content: (
        <div className="s4-position-keyword-editor">
          {keywordGroups.map((group, index) => (
            <article key={`keyword-group-${index}`}>
              <span>组合 {index + 1}</span>
              <TextInput
                value={group[0]}
                onChange={(value) =>
                  setKeywordGroups((current) =>
                    current.map((item, itemIndex) =>
                      itemIndex === index ? [value, item[1]] : item,
                    ),
                  )
                }
              />
              <TextInput
                value={group[1]}
                onChange={(value) =>
                  setKeywordGroups((current) =>
                    current.map((item, itemIndex) =>
                      itemIndex === index ? [item[0], value] : item,
                    ),
                  )
                }
              />
              <button
                type="button"
                aria-label={`删除组合 ${index + 1}`}
                onClick={() =>
                  setKeywordGroups((current) =>
                    current.filter((_, itemIndex) => itemIndex !== index),
                  )
                }
              >
                <Icon name="trash" />
              </button>
            </article>
          ))}
          <Button
            size="sm"
            icon="plus"
            disabled={keywordGroups.length >= 5}
            onClick={() =>
              setKeywordGroups((current) => [...current, ["", ""]])
            }
          >
            添加关键词组合
          </Button>
        </div>
      ),
    },
  }[section];
  return (
    <Modal
      open={Boolean(config)}
      close={close}
      size={section === "analysis" ? "xl" : "lg"}
      title={config?.title || "编辑岗位资料"}
      description="修改后形成新的资料版本，并保留变化记录"
      footer={
        <>
          <Button onClick={close}>取消</Button>
          <Button
            tone="primary"
            disabled={statusBlocked}
            onClick={() => onSave(config?.label || "资料")}
          >
            保存修改
          </Button>
        </>
      }
    >
      {config?.content}
      {statusBlocked ? (
        <StateBanner
          tone="warning"
          icon="warning"
          title="当前有 2 个运行中任务，暂时不能保存"
          description="暂停或关闭岗位前，需要先停止对应的岗位招聘任务和候选人匹配任务。"
        />
      ) : null}
    </Modal>
  );
}

const legacyPipelineCandidateSeed = {
  zhaoxingyu: {
    id: "zhaoxingyu",
    name: "赵星羽",
    company: "星澜机器人",
    title: "VLA 算法负责人",
    score: 94,
    note: "等待确认本周沟通时间",
    stageDays: 2,
  },
  hewenting: {
    id: "hewenting",
    name: "何文婷",
    company: "上海人工智能实验室",
    title: "机器人学习研究员",
    score: 84,
    note: "需要补充团队管理经历",
    stageDays: 9,
  },
  jiangyifan: {
    id: "jiangyifan",
    name: "蒋一帆",
    company: "银河通用",
    title: "机器人算法专家",
    score: null,
    note: "手动加入，尚未进行人岗匹配",
    stageDays: 0,
  },
  linhao: {
    id: "linhao",
    name: "林昊",
    company: "拓界机器人",
    title: "机器人学习负责人",
    score: 91,
    note: "推荐报告已发送客户",
    stageDays: 16,
  },
  chenchuning: {
    id: "chenchuning",
    name: "陈楚宁",
    company: "灵跃科技",
    title: "灵巧操作算法负责人",
    score: 89,
    note: "客户已确认进入技术面",
    stageDays: 1,
  },
  zhoumingyuan: {
    id: "zhoumingyuan",
    name: "周明远",
    company: "穹顶智能",
    title: "具身智能算法总监",
    score: 86,
    note: "等待客户反馈一面结论",
    stageDays: 33,
  },
  liangchen: {
    id: "liangchen",
    name: "梁辰",
    company: "矩阵机器人",
    title: "多模态算法 Lead",
    score: 82,
    note: "二面安排在周五 14:00",
    stageDays: 1,
  },
  gaoyuan: {
    id: "gaoyuan",
    name: "高远",
    company: "启元动力",
    title: "强化学习负责人",
    score: 78,
    note: "候选人期望总包 115 万",
    stageDays: 8,
  },
  yangfan: {
    id: "yangfan",
    name: "杨帆",
    company: "智行未来",
    title: "机器人算法经理",
    score: 88,
    note: "已确认 9 月 16 日入职",
    enteredAt: "8 月 20 日",
  },
  sunran: {
    id: "sunran",
    name: "孙然",
    company: "云枢机器人",
    title: "高级算法工程师",
    score: 69,
    note: "客户认为管理跨度不足",
    enteredAt: "8 月 18 日",
  },
  chensong: {
    id: "chensong",
    name: "陈松",
    company: "星澜机器人",
    title: "自动驾驶技术经理",
    score: 87,
    note: "推荐报告已发送客户",
    stageDays: 18,
  },
  wangyi: {
    id: "wangyi",
    name: "王奕",
    company: "星澜机器人",
    title: "机器人学习研究员",
    score: null,
    note: "候选人暂不考虑外部机会",
    enteredAt: "8 月 17 日",
  },
};

const initialPipelineStages = [
  {
    id: "reserve",
    name: "储备",
    tone: "reserve",
    fixed: true,
    people: ["zhaoxingyu", "hewenting", "jiangyifan"],
  },
  {
    id: "recommended",
    name: "已推荐",
    tone: "active",
    people: ["linhao", "chenchuning"],
  },
  { id: "interview-1", name: "一面", tone: "active", people: ["zhoumingyuan"] },
  { id: "interview-2", name: "二面", tone: "active", people: ["liangchen"] },
  { id: "salary", name: "谈薪", tone: "active", people: ["gaoyuan"] },
  {
    id: "joined",
    name: "已入职",
    tone: "success",
    fixed: true,
    people: ["yangfan"],
  },
  {
    id: "rejected",
    name: "已落选",
    tone: "danger",
    fixed: true,
    people: ["sunran"],
  },
  {
    id: "withdrawn",
    name: "候选人放弃",
    tone: "danger",
    fixed: true,
    people: ["wangyi"],
  },
  {
    id: "unsuitable",
    name: "候选人不合适",
    tone: "danger",
    fixed: true,
    people: [],
  },
];

function scoreTone(score) {
  if (score === null || score === undefined) return "unmatched";
  if (score >= 90) return "strong";
  if (score >= 80) return "good";
  if (score >= 70) return "watch";
  return "weak";
}

// 四项评估：代码按分数换算结论标签（方案 A，12-12 用户选定），悬停看具体分数。
function matchVerdict(score) {
  if (score === null || score === undefined) return { label: "资料未写明", tone: "neutral" };
  if (score >= 85) return { label: "高度符合", tone: "success" };
  if (score >= 70) return { label: "基本符合", tone: "info" };
  if (score >= 60) return { label: "部分符合", tone: "warning" };
  return { label: "不符合", tone: "danger" };
}

function matchDimensions(current) {
  if (current.dimensions) return current.dimensions;
  const role =
    current.roleGate === "有条件" ? 68 : current.roleGate === "拒绝" ? 42 : Math.min(96, current.score);
  const location = current.locationIntentUnknown ? null : Math.max(58, current.score - 8);
  const skills = Math.min(98, current.score + 2);
  const industry = Math.max(62, current.score - 3);
  return [
    {
      label: "技能与经验",
      score: skills,
      basis:
        skills >= 85
          ? `${current.title}方向经验完整，主导过真机数据闭环和模型部署。`
          : "核心算法经验与岗位要求基本重合，真机部署经历较少。",
    },
    {
      label: "岗位角色",
      score: role,
      basis:
        current.roleGate === "有条件"
          ? "当前职级和管理跨度高于目标岗位，需要先确认角色预期。"
          : current.roleGate === "拒绝"
            ? "当前以工程交付为主，与算法负责人的职业方向不一致。"
            : `现任${current.title}，带领算法团队，层级与岗位目标一致。`,
    },
    {
      label: "行业与场景",
      score: industry,
      basis:
        industry >= 85
          ? `一直在${current.company}等具身智能公司，业务场景与岗位相同。`
          : "所在领域与岗位接近，具体业务场景有差异。",
    },
    {
      label: "地点与意愿",
      score: location,
      basis:
        location === null
          ? "地点和求职意愿都没有写明，不计入综合分。"
          : location >= 85
            ? "常驻北京，简历写明正在看机会。"
            : location >= 70
              ? "在上海，岗位支持北京 / 上海，地点可以接受。"
              : "在深圳，是否接受到北京或上海工作没有写明。",
    },
  ];
}

function MatchScore({ score, compact = false }) {
  return (
    <span
      className={`s4-match-score is-${scoreTone(score)} ${compact ? "is-compact" : ""}`}
    >
      {score === null || score === undefined ? "未匹配" : `${score} 分`}
    </span>
  );
}

function pipelineStageTone(stage = "") {
  if (stage === "储备") return "reserve";
  if (stage === "已入职") return "success";
  if (["已落选", "候选人放弃", "候选人不合适"].includes(stage)) return "danger";
  return "active";
}

function PipelineStageTag({ stage, prefix = false }) {
  return (
    <span className={`s4-pipeline-stage-tag is-${pipelineStageTone(stage)}`}>
      {prefix ? "流程中 · " : ""}
      {stage}
    </span>
  );
}

function stageAgeTone(stageDays) {
  if (stageDays > 30) return "danger";
  if (stageDays > 14) return "high";
  if (stageDays > 7) return "warning";
  return "normal";
}

function StageAge({ candidate }) {
  const tone = stageAgeTone(candidate.stageDays);
  const text =
    candidate.stageDays === 0
      ? "今天进入"
      : Number.isFinite(candidate.stageDays)
        ? `进入 ${candidate.stageDays} 天`
        : candidate.enteredAt;
  return <time className={`s4-stage-age is-${tone}`}>{text}</time>;
}

function CandidatePipeline({ position }) {
  const incoming = (position?.pipeline || []).map((record) => {
    const person = record.candidate || assetCandidates.find((item) => item.id === record.candidateId);
    const legacyId = record.candidateId.replace(/^candidate-/, "");
    return { ...record, id: legacyPipelineCandidateSeed[legacyId] ? legacyId : record.candidateId, person };
  }).filter((record) => record.person);
  // Positions with seeded relations (具身智能 VLA 算法负责人) show only what the store holds, so the board,
  // the candidate list and the candidate page agree; other prototype positions keep the sample board.
  const seeded = hasSeededPipeline(position?.id);
  const cardFor = (record) => {
    const relation = seedRelation(record.candidateId, position?.id);
    const move = lastMove(record);
    if (relation || move) {
      return {
        ...(legacyPipelineCandidateSeed[record.id] || {}),
        ...record.person, id: record.id, title: record.person.title || record.person.role,
        note: move ? move.note || `从${stageNameById[move.from] || "上一阶段"}移入` : relation.note,
        stageDays: move ? 0 : relation.stageDays, enteredAt: move ? undefined : relation.enteredAt,
        history: record.history, candidateId: record.candidateId,
      };
    }
    return { ...record.person, id: record.id, title: record.person.title || record.person.role, enteredAt: "本轮审核", note: record.person.risk || "待联系核实" };
  };
  const pipelineCandidateSeed = { ...legacyPipelineCandidateSeed, ...Object.fromEntries(incoming.map((record) => [record.id, cardFor(record)])) };
  const configuredStages = position?.stages?.map((stage) => {
    const id = stage.id === "offer" ? "salary" : stage.id;
    const original = initialPipelineStages.find((item) => item.id === id);
    return { ...original, ...stage, id, people: original?.people || [] };
  }) || initialPipelineStages;
  const initialStages = configuredStages.map((stage) => ({ ...stage,
    people: [...(seeded ? [] : stage.people.filter((id) => !incoming.some((record) => record.id === id))), ...incoming.filter((record) => record.stage === (stage.id === "salary" ? "offer" : stage.id)).map((record) => record.id)] }));
  const notify = useToast();
  const boardRef = useRef(null);
  const scrollDragRef = useRef(null);
  const [view, setView] = useState("board");
  const [stageModal, setStageModal] = useState(false);
  const [stages, setStages] = useState(initialStages);
  const [dragging, setDragging] = useState(null);
  const [dragOver, setDragOver] = useState(null);
  const [pendingMove, setPendingMove] = useState(null);
  const [candidateOpen, setCandidateOpen] = useState(null);
  const [scrollMetrics, setScrollMetrics] = useState({
    left: 0,
    max: 0,
    viewportRatio: 1,
  });
  const syncScrollMetrics = () => {
    const board = boardRef.current;
    if (!board) return;
    setScrollMetrics({
      left: board.scrollLeft,
      max: Math.max(0, board.scrollWidth - board.clientWidth),
      viewportRatio: Math.min(1, board.clientWidth / board.scrollWidth),
    });
  };
  useEffect(() => {
    syncScrollMetrics();
    window.addEventListener("resize", syncScrollMetrics);
    return () => window.removeEventListener("resize", syncScrollMetrics);
  }, [stages, view]);
  const pipelineSummary = [
    [
      "储备",
      stages.find((stage) => stage.id === "reserve")?.people.length || 0,
    ],
    [
      "推进中",
      stages
        .filter((stage) => stage.tone === "active")
        .reduce((total, stage) => total + stage.people.length, 0),
    ],
    [
      "已入职",
      stages.find((stage) => stage.id === "joined")?.people.length || 0,
    ],
    [
      "失败",
      stages
        .filter((stage) => stage.tone === "danger")
        .reduce((total, stage) => total + stage.people.length, 0),
    ],
  ];
  const moveCandidate = (note) => {
    if (!pendingMove) return;
    const stored = incoming.find((record) => record.id === pendingMove.personId);
    if (stored) {
      try { runOpportunityCommand("pipeline.move", { positionId: position.id, candidateId: stored.candidateId, stage: pendingMove.to === "salary" ? "offer" : pendingMove.to, note }); }
      catch (error) { notify(error.message, "danger"); return; }
    }
    setStages((current) =>
      current.map((stage) => {
        if (stage.id === pendingMove.from) {
          return {
            ...stage,
            people: stage.people.filter((id) => id !== pendingMove.personId),
          };
        }
        if (stage.id === pendingMove.to) {
          return { ...stage, people: [...stage.people, pendingMove.personId] };
        }
        return stage;
      }),
    );
    const person = pipelineCandidateSeed[pendingMove.personId];
    notify(
      `${person.name} 已进入“${pendingMove.toName}”${note ? "并记录备注" : ""}`,
    );
    setPendingMove(null);
    setDragging(null);
    setDragOver(null);
  };
  return (
    <div className="s4-detail-stack">
      <div className="s4-pipeline-toolbar">
        <div>
          <button
            type="button"
            className={view === "board" ? "is-active" : ""}
            onClick={() => setView("board")}
          >
            <Icon name="kanban" />
            泳道
          </button>
          <button
            type="button"
            className={view === "list" ? "is-active" : ""}
            onClick={() => setView("list")}
          >
            <Icon name="menu" />
            列表
          </button>
        </div>
        <Button size="sm" icon="settings" onClick={() => setStageModal(true)}>
          配置阶段
        </Button>
        <Button
          size="sm"
          tone="primary"
          icon="plus"
          onClick={() => notify("已打开添加候选人")}
        >
          添加候选人
        </Button>
      </div>
      <div className="s4-pipeline-summary">
        {pipelineSummary.map(([label, count]) => (
          <article key={label}>
            <small>{label}</small>
            <b>{count}</b>
          </article>
        ))}
      </div>
      {view === "board" ? (
        <div className="s4-kanban-shell">
          <div
            className="s4-kanban"
            ref={boardRef}
            onScroll={syncScrollMetrics}
          >
            {stages.map((stage) => (
              <section
                className={`s4-kanban-${stage.tone} ${dragOver === stage.id ? "is-drag-over" : ""}`}
                key={stage.id}
                onDragOver={(event) => {
                  event.preventDefault();
                  if (dragging?.from !== stage.id) setDragOver(stage.id);
                }}
                onDragLeave={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget)) {
                    setDragOver(null);
                  }
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  let dragData = dragging;
                  if (!dragData) {
                    try {
                      dragData = JSON.parse(
                        event.dataTransfer.getData("text/plain"),
                      );
                    } catch {
                      dragData = null;
                    }
                  }
                  if (dragData && dragData.from !== stage.id) {
                    setPendingMove({
                      ...dragData,
                      to: stage.id,
                      toName: stage.name,
                    });
                  }
                  setDragOver(null);
                }}
              >
                <header>
                  <b>{stage.name}</b>
                  <em>{stage.people.length}</em>
                </header>
                <div>
                  {stage.people.map((personId) => {
                    const person = pipelineCandidateSeed[personId];
                    return (
                      <article
                        draggable
                        className={
                          dragging?.personId === personId ? "is-dragging" : ""
                        }
                        key={personId}
                        onDragStart={(event) => {
                          event.dataTransfer.effectAllowed = "move";
                          const dragData = {
                            personId,
                            from: stage.id,
                            fromName: stage.name,
                          };
                          event.dataTransfer.setData(
                            "text/plain",
                            JSON.stringify(dragData),
                          );
                          setDragging(dragData);
                        }}
                        onDragEnd={() => {
                          setDragging(null);
                          setDragOver(null);
                        }}
                        onClick={() => {
                          if (!dragging)
                            setCandidateOpen({ ...person, stage: stage.name });
                        }}
                      >
                        <header>
                          <b>{person.name}</b>
                          <StageAge candidate={person} />
                        </header>
                        <strong>{person.title}</strong>
                        <small>{person.company}</small>
                        <footer>
                          <MatchScore score={person.score} compact />
                          <span>查看推进记录</span>
                        </footer>
                        <p>{person.note}</p>
                      </article>
                    );
                  })}
                  {!stage.people.length ? (
                    <span className="s4-kanban-empty">拖动候选人到此阶段</span>
                  ) : null}
                </div>
              </section>
            ))}
          </div>
          <div
            className="s4-kanban-scrollbar"
            role="scrollbar"
            aria-label="候选人流程横向位置"
            aria-orientation="horizontal"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={
              scrollMetrics.max
                ? Math.round((scrollMetrics.left / scrollMetrics.max) * 100)
                : 0
            }
            tabIndex={0}
            onKeyDown={(event) => {
              if (
                !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)
              )
                return;
              event.preventDefault();
              const board = boardRef.current;
              if (!board) return;
              if (event.key === "Home") board.scrollLeft = 0;
              else if (event.key === "End")
                board.scrollLeft = scrollMetrics.max;
              else
                board.scrollBy({
                  left: event.key === "ArrowRight" ? 220 : -220,
                  behavior: "smooth",
                });
            }}
            onPointerDown={(event) => {
              if (event.target !== event.currentTarget) return;
              const board = boardRef.current;
              if (!board || !scrollMetrics.max) return;
              const rect = event.currentTarget.getBoundingClientRect();
              const ratio = Math.min(
                1,
                Math.max(0, (event.clientX - rect.left) / rect.width),
              );
              board.scrollLeft = ratio * scrollMetrics.max;
            }}
          >
            <span
              style={{
                width: `${Math.max(12, scrollMetrics.viewportRatio * 100)}%`,
                left: `${
                  scrollMetrics.max
                    ? (scrollMetrics.left / scrollMetrics.max) *
                      (100 - Math.max(12, scrollMetrics.viewportRatio * 100))
                    : 0
                }%`,
              }}
              onPointerDown={(event) => {
                const board = boardRef.current;
                if (!board) return;
                event.preventDefault();
                event.currentTarget.setPointerCapture(event.pointerId);
                scrollDragRef.current = {
                  pointerId: event.pointerId,
                  clientX: event.clientX,
                  scrollLeft: board.scrollLeft,
                  trackWidth:
                    event.currentTarget.parentElement?.clientWidth || 1,
                };
              }}
              onPointerMove={(event) => {
                const drag = scrollDragRef.current;
                const board = boardRef.current;
                if (!drag || !board || drag.pointerId !== event.pointerId)
                  return;
                const delta = event.clientX - drag.clientX;
                board.scrollLeft =
                  drag.scrollLeft +
                  delta * (board.scrollWidth / drag.trackWidth);
              }}
              onPointerUp={(event) => {
                if (scrollDragRef.current?.pointerId === event.pointerId) {
                  event.currentTarget.releasePointerCapture(event.pointerId);
                  scrollDragRef.current = null;
                }
              }}
              onPointerCancel={() => {
                scrollDragRef.current = null;
              }}
            />
          </div>
        </div>
      ) : (
        <PipelineList stages={stages} onOpen={setCandidateOpen} />
      )}
      <StageConfigModal
        open={stageModal}
        close={() => setStageModal(false)}
        initialStages={stages}
        onSave={(nextStages) => {
          try {
            runOpportunityCommand("pipeline.configure", { positionId: position.id,
              stages: nextStages.map((stage) => ({ ...stage, id: stage.id === "salary" ? "offer" : stage.id })) });
          } catch (error) { notify(error.message, "danger"); return; }
          setStages(nextStages);
          setStageModal(false);
          notify("岗位推进阶段已保存");
        }}
      />
      <StageMoveNoteModal
        candidates={pipelineCandidateSeed}
        move={pendingMove}
        close={() => setPendingMove(null)}
        onSave={moveCandidate}
      />
      <PipelineCandidateModal
        candidate={candidateOpen}
        close={() => setCandidateOpen(null)}
      />
    </div>
  );
}

function PipelineList({ stages, onOpen }) {
  return (
    <div className="s4-compact-table">
      <header>
        <span>候选人</span>
        <span>当前阶段</span>
        <span>最近推进</span>
        <span>备注</span>
        <span>操作</span>
      </header>
      {stages.flatMap((stage) =>
        stage.people.map((personId) => {
          const person = pipelineCandidateSeed[personId];
          return (
            <article key={personId}>
              <b>
                {person.name}
                <small>
                  {person.company} · {person.title}
                </small>
              </b>
              <PipelineStageTag stage={stage.name} />
              <StageAge candidate={person} />
              <p>{person.note}</p>
              <button
                type="button"
                onClick={() => onOpen({ ...person, stage: stage.name })}
              >
                查看记录
              </button>
            </article>
          );
        }),
      )}
    </div>
  );
}

function StageConfigModal({ open, close, initialStages, onSave }) {
  const [stages, setStages] = useState(initialStages);
  useEffect(() => { if (open) setStages(initialStages); }, [open, initialStages]);
  const [dragging, setDragging] = useState(null);
  const [dropTarget, setDropTarget] = useState(null);
  const reorder = (targetId) => {
    if (!dragging || dragging === targetId) return;
    const from = stages.findIndex((stage) => stage.id === dragging);
    const to = stages.findIndex((stage) => stage.id === targetId);
    if (from < 0 || to < 0 || stages[from].fixed || stages[to].fixed) return;
    const next = [...stages];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    setStages(next);
    setDropTarget(null);
  };
  return (
    <Modal
      open={open}
      close={close}
      size="lg"
      title="配置岗位推进阶段"
      description="阶段名称和顺序属于当前岗位；稳定分类用于跨岗位统计"
      footer={
        <>
          <Button onClick={close}>取消</Button>
          <Button tone="primary" onClick={() => onSave(stages)}>
            保存配置
          </Button>
        </>
      }
    >
      <div className="s4-stage-config">
        {stages.map((stage) => (
          <article
            className={`${stage.fixed ? "is-fixed" : ""} ${dragging === stage.id ? "is-dragging" : ""} ${dropTarget === stage.id ? "is-drop-target" : ""}`.trim()}
            draggable={!stage.fixed}
            key={stage.id}
            onDragStart={() => {
              setDragging(stage.id);
              setDropTarget(null);
            }}
            onDragOver={(event) => {
              if (!stage.fixed && dragging !== stage.id) {
                event.preventDefault();
                setDropTarget(stage.id);
              }
            }}
            onDrop={() => reorder(stage.id)}
            onDragEnd={() => {
              setDragging(null);
              setDropTarget(null);
            }}
          >
            <Icon name={stage.fixed ? "lock" : "menu"} />
            <TextInput
              value={stage.name}
              disabled={stage.fixed}
              onChange={(value) =>
                setStages((current) =>
                  current.map((item) =>
                    item.id === stage.id ? { ...item, name: value } : item,
                  ),
                )
              }
            />
            <SelectMenu
              label="稳定分类"
              value={
                stage.category ||
                (stage.id === "reserve"
                  ? "储备"
                  : stage.id === "joined"
                    ? "已入职"
                    : stage.tone === "danger"
                      ? "失败"
                      : "推进中")
              }
              options={["储备", "推进中", "已入职", "失败"]}
              onChange={(value) =>
                setStages((current) =>
                  current.map((item) =>
                    item.id === stage.id
                      ? {
                          ...item,
                          category: value,
                          tone:
                            value === "失败"
                              ? "danger"
                              : value === "已入职"
                                ? "success"
                                : value === "储备"
                                  ? "reserve"
                                  : "active",
                        }
                      : item,
                  ),
                )
              }
              disabled={stage.fixed}
            />
            <button
              type="button"
              disabled={stage.fixed}
              onClick={() =>
                setStages((current) =>
                  current.filter((item) => item.id !== stage.id),
                )
              }
            >
              <Icon name="trash" />
            </button>
          </article>
        ))}
        <Button
          size="sm"
          icon="plus"
          onClick={() =>
            setStages((current) => {
              const firstTerminal = current.findIndex(
                (stage) => stage.id === "joined",
              );
              const next = [...current];
              next.splice(firstTerminal, 0, {
                id: `custom-${Date.now()}`,
                name: "新阶段",
                tone: "active",
                people: [],
              });
              return next;
            })
          }
        >
          添加阶段
        </Button>
      </div>
    </Modal>
  );
}

function StageMoveNoteModal({ move, close, onSave, candidates }) {
  const [note, setNote] = useState("");
  return (
    <Modal
      open={Boolean(move)}
      close={close}
      title={`移动 ${candidates[move?.personId]?.name || "候选人"}`}
      description={`${move?.fromName || "—"} → ${move?.toName || "—"}`}
      footer={
        <>
          <Button onClick={close}>取消</Button>
          <Button tone="primary" onClick={() => onSave(note)}>
            确认移动
          </Button>
        </>
      }
    >
      <div className="s4-form-grid">
        <FormField label="本次操作备注" span={2}>
          <TextArea
            value={note}
            onChange={setNote}
            placeholder="可选，记录本次阶段变化的原因"
          />
        </FormField>
      </div>
    </Modal>
  );
}

function PipelineCandidateModal({ candidate, close }) {
  const notify = useToast();
  const [note, setNote] = useState("");
  const [editing, setEditing] = useState(false);
  return (
    <Drawer
      open={Boolean(candidate)}
      close={close}
      className="s4-pipeline-record-drawer"
      title={`${candidate?.name || "候选人"} · 完整推进记录`}
    >
      <div className="s4-pipeline-candidate-detail">
        <p className="s4-pipeline-record-role">
          {candidate?.company || "—"} · {candidate?.title || "—"}
        </p>
        <header>
          <span>
            <PipelineStageTag stage={candidate?.stage || "储备"} />
            <MatchScore score={candidate?.score} />
          </span>
          {/* 产品决策 2026-11-22（HB-08）：点击在新标签页打开候选人详情，推进记录留在原页。 */}
          <Button
            size="sm"
            icon="external"
            onClick={() => {
              const candidateId = candidate?.candidateId || candidate?.id;
              if (!candidateId) return notify("找不到这位候选人的档案", "error");
              window.open(
                `${window.location.pathname}${window.location.search}#/candidates/${candidateId}`,
                "_blank",
                "noopener",
              );
            }}
          >
            查看候选人档案
          </Button>
        </header>
        <DefinitionGrid
          columns={2}
          items={[
            ["当前公司", candidate?.company],
            ["当前职位", candidate?.title],
            [
              "进入阶段",
              candidate?.stageDays === 0
                ? "今天"
                : Number.isFinite(candidate?.stageDays)
                  ? `${candidate.stageDays} 天前`
                  : candidate?.enteredAt,
            ],
            ["最近备注", candidate?.note],
          ]}
        />
        <section>
          <header>
            <h3>备注与推进时间线</h3>
            <Button size="sm" icon="plus" onClick={() => setEditing(true)}>
              添加备注
            </Button>
          </header>
          {editing ? (
            <div className="s4-pipeline-note-editor">
              <TextArea
                value={note}
                onChange={setNote}
                placeholder="记录沟通结果、阶段变化原因或下一步安排"
              />
              <div>
                <Button size="sm" onClick={() => setEditing(false)}>
                  取消
                </Button>
                <Button
                  size="sm"
                  tone="primary"
                  disabled={!note.trim()}
                  onClick={() => {
                    setEditing(false);
                    setNote("");
                    notify("推进备注已添加");
                  }}
                >
                  保存备注
                </Button>
              </div>
            </div>
          ) : null}
          <ActivityTimeline
            items={[
              // Moves recorded after the seed: drags on the board and moves Hunter made after the user
              // confirmed them in a task conversation (the actor says so).
              ...(candidate?.history || []).slice(1).reverse().map((entry, index) => ({
                id: `move-${entry.at}-${index}`,
                editable: false,
                time: new Date(entry.at).toLocaleString("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }),
                type: `${stageNameById[entry.from] || "上一阶段"} → ${stageNameById[entry.stage] || entry.stage}`,
                content: entry.taskId ? (
                  <>
                    {entry.note || "未填写备注"} · <a href={`#/tasks/${entry.taskId}`}>查看对话</a>
                  </>
                ) : entry.note || "未填写备注",
                source: entry.actor || "沈岚",
              })),
              ...((candidate?.history || []).length > 1
                ? []
                : [[
                    "今天 10:20",
                    candidate?.stage || "阶段更新",
                    candidate?.note || "等待下一步反馈",
                    "沈岚",
                  ]]),
              [
                "昨天 16:40",
                "补充沟通备注",
                "候选人确认可以在本周安排一次岗位沟通。",
                "沈岚",
              ],
              [
                "08-19 09:42",
                "加入岗位储备",
                "从人岗匹配结果加入当前岗位。",
                "人岗匹配",
              ],
            ]}
          />
        </section>
      </div>
    </Drawer>
  );
}

const matchTabs = [
  { value: "all", label: "全部结果" },
  { value: "passed", label: "匹配" },
  { value: "conditional", label: "可考虑" },
  { value: "removed", label: "不合适" },
];

// Prototype fixtures only; production must use the validated final evaluation, not recall scores.
const eligibleMatch = (item) => Number.isFinite(item.score) && item.score >= 60 &&
  ["通过", "有条件"].includes(item.roleGate) && !item.evaluationFailed;
const matchLabel = (item) => item.roleGate === "有条件" ? "可考虑" : "匹配";
// 旧样本按既有固定编号破同分，新样本按带前导零的编号排序。与批次到达顺序无关。
const fixtureOrder = new Map(matchingCatalog.map((item, index) => [item.id, index]));
const resultOrder = (a, b) => b.score - a.score ||
  (fixtureOrder.get(a.id) ?? fixtureOrder.size) - (fixtureOrder.get(b.id) ?? fixtureOrder.size) ||
  a.id.localeCompare(b.id);

/** created：用户新建的岗位；不传时是原型自带的示例岗位。 */
export function MatchingResults({ created }) {
  const { positionId } = useParams();
  const navigate = useNavigate();
  const notify = useToast();
  const [params, setParams] = useSearchParams();
  const startedAfterCreate = params.get("state") === "running";
  // 从导入详情或候选人页进来：新候选人并入列表；默认只看这一批，可切换看全部。
  const sampleIncoming = usePositionIncoming(positionId, params);
  const createdIncoming = useCreatedPositionMatching(created);
  const incoming = created ? createdIncoming : sampleIncoming;
  const action = useOpportunityAction();
  const readOnly = Boolean(created && getOpportunityPermission());
  const startCreated = () => action.run("position.match", { id: created.id, phase: "start" });
  const onlyBatch = Boolean(params.get("batch")) && params.get("view") !== "all";
  const missingBatch = onlyBatch && !incoming.batch;
  const focusId = params.get("candidate");
  const replay = incoming.replay;
  const returnViewKey = matchReturnKey(positionId);
  const [returnView] = useState(() => {
    try {
      const value = JSON.parse(sessionStorage.getItem(returnViewKey) || "null");
      return value && incoming.catalog.some((item) => item.id === value.id) ? value : {};
    } catch { return {}; }
  });
  useEffect(() => { sessionStorage.removeItem(returnViewKey); }, [returnViewKey]);
  const [selected, setSelected] = useState(
    returnView.id || params.get("candidate") || (created || params.get("batch") ? null : matchingCatalog[0]?.id),
  );
  const [scope, setScope] = useState(matchTabs.some((item) => item.value === returnView.scope) ? returnView.scope : "all");
  const [query, setQuery] = useState(typeof returnView.query === "string" ? returnView.query : "");
  const [page, setPage] = useState(Number.isInteger(returnView.page) && returnView.page > 0 ? returnView.page : 1);
  const [pageSize, setPageSize] = useState([10, 20, 50].includes(returnView.pageSize) ? returnView.pageSize : 10);
  const exclusionKey = matchExclusionKey(positionId);
  const [removed, setRemoved] = useState(() => new Set(excludedIds(positionId)));
  const [removedReasons, setRemovedReasons] = useState({
    [matchingCatalog[17].id]: "用户判断当前阶段不适合该岗位",
  });
  const [sampleStages, setPipelineStages] = useState(() =>
    Object.fromEntries(
      matchingCatalog
        .filter((item) => item.pipelineStage)
        .map((item) => [item.id, item.pipelineStage]),
    ),
  );
  const pipelineStages = created
    ? Object.fromEntries(created.pipeline.map((item) => [item.candidateId, created.stages.find((stage) => stage.id === item.stage)?.name || "储备"]))
    : sampleStages;
  const [reportFiles] = useState(() => {
    const generatedId = sessionStorage.getItem(
      "hunter-recommendation-candidate-id",
    );
    const generatedName = sessionStorage.getItem(
      "hunter-recommendation-candidate",
    );
    const buildReports = (candidateId, candidateName) => {
      const versions = buildRecommendationReportVersions(candidateName);
      return sessionStorage.getItem(
        `hunter-recommendation-report-version-${candidateId}`,
      ) === "v3"
        ? [buildRevisedRecommendationReport(candidateName), ...versions]
        : versions;
    };
    return {
      [matchingCatalog[0].id]: buildReports(
        matchingCatalog[0].id,
        matchingCatalog[0].name,
      ),
      ...(generatedId && generatedName
        ? { [generatedId]: buildReports(generatedId, generatedName) }
        : {}),
    };
  });
  const [runOpen, setRunOpen] = useState(startedAfterCreate);
  const [reportCandidate, setReportCandidate] = useState(null);
  const [reportPrompt, setReportPrompt] = useState("");
  // 先选批次再排榜。未入榜的达标结果仍可从本人详情进入，不占推荐名额。
  const { qualified, shortlist, excluded, pending } = useMemo(() => {
    const scoped = incoming.catalog.filter(item => !onlyBatch || (incoming.batch && item.isNew));
    const eligible = scoped.filter(eligibleMatch).sort(resultOrder);
    const qualified = eligible.filter(item => !removed.has(item.id));
    return {
      qualified, shortlist: qualified.slice(0, RESULT_LIMIT),
      excluded: eligible.filter(item => removed.has(item.id)),
      pending: scoped.filter(item => item.roleGate === "未匹配" && !removed.has(item.id)).length,
    };
  }, [incoming.catalog, incoming.batch, onlyBatch, removed]);
  const direct = Boolean(focusId) && !shortlist.some(item => item.id === focusId);
  const person = direct ? qualified.find(item => item.id === focusId) : null;
  const groups = useMemo(() => {
    const words = query.toLowerCase().trim().split(/\s+/);
    const matches = item => words.some(word =>
      `${item.name} ${item.company} ${item.title}`.toLowerCase().includes(word));
    const all = shortlist.filter(matches);
    return {
      all, passed: all.filter(item => item.roleGate === "通过"),
      conditional: all.filter(item => item.roleGate === "有条件"),
      removed: excluded.filter(matches),
    };
  }, [query, shortlist, excluded]);
  const rows = groups[scope];
  const active = created ? incoming.running : Boolean(replay?.running);
  useOnFinish(active, !active && !incoming.failed, () => {
    if (replay) notify(`人岗匹配完成：${replay.label}`);
    else notify(qualified.length ? `人岗匹配完成：${qualified.length} 位候选人合适` : "人岗匹配完成，暂时没有合适的候选人");
  });
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const visibleRows = rows.slice((page - 1) * pageSize, page * pageSize);
  const current = direct ? person : visibleRows.find(item => item.id === selected)
    || (focusId === selected ? rows.find(item => item.id === focusId) : null) || visibleRows[0] || null;
  useEffect(() => { if (page > pages) setPage(pages); }, [page, pages]);
  // 从候选人页进来时，翻到这个人所在的那一页。
  useEffect(() => {
    if (!focusId) return;
    const index = shortlist.findIndex(item => item.id === focusId);
    setScope("all");
    setQuery("");
    setSelected(focusId);
    setPage(index < 0 ? 1 : Math.floor(index / pageSize) + 1);
  }, [focusId, direct]);
  const setView = (view) => {
    const next = new URLSearchParams(params);
    next.delete("candidate");
    if (view) next.set("view", view);
    else next.delete("view");
    setParams(next);
    setScope("all");
    setQuery("");
    setPage(1);
    setSelected(null);
  };
  const changeScope = (value) => {
    setScope(value);
    setPage(1);
    setSelected(null);
  };
  const removeCandidate = (reason) => {
    const next = new Set([...removed, current.id]);
    try { localStorage.setItem(exclusionKey, JSON.stringify([...next])); }
    catch { notify("本地保存失败，不合适标记未改变", "error"); return; }
    setRemoved(next);
    setRemovedReasons((currentReasons) => ({
      ...currentReasons,
      [current.id]: reason,
    }));
    notify(`${current.name} 已标记为当前岗位不合适`);
  };
  const restoreCandidate = () => {
    const next = new Set(removed);
    next.delete(current.id);
    try { localStorage.setItem(exclusionKey, JSON.stringify([...next])); }
    catch { notify("本地保存失败，未恢复结果", "error"); return; }
    setRemoved(next);
    notify(`${current.name} 已恢复到匹配结果`);
    changeScope("all");
  };
  const startReportProcessing = (candidate, requirement) => {
    sessionStorage.setItem(
      "hunter-recommendation-report-prompt",
      requirement ||
        "重点说明候选人的 VLA 落地能力、团队管理范围和岗位适配证据。",
    );
    sessionStorage.setItem("hunter-recommendation-candidate", candidate.name);
    sessionStorage.setItem("hunter-recommendation-candidate-id", candidate.id);
    sessionStorage.setItem(
      "hunter-recommendation-candidate-record",
      JSON.stringify(candidate),
    );
    sessionStorage.setItem(returnViewKey, JSON.stringify({ id: candidate.id, scope, query, page, pageSize }));
    navigate(
      `/positions/position-vla?tab=matching&report=${encodeURIComponent(candidate.id)}`,
    );
  };
  return (
    <div className="s4-match-shell">
      <header className="s4-match-overview">
        <span>
          <small>{onlyBatch ? "本次导入的匹配结果" : "匹配结果"}</small>
          <b>{direct ? "当前候选人"
            : missingBatch ? "暂时无法查看本次导入"
            : created && !incoming.started ? "还没有匹配过候选人"
            : qualified.length > RESULT_LIMIT
              ? `${qualified.length} 位符合要求，前 ${RESULT_LIMIT} 位候选人可供查看`
              : `${qualified.length} 位候选人可供查看`}</b>
          <p>岗位资料 v{created ? created.version : 3} · 匹配策略 v12{!direct && " · 结果按综合分倒序"}</p>
          {!direct && pending > 0 ? <p>{replay ? "此前有 " : ""}{pending} 位评估未完成，不计入推荐结果</p> : null}
        </span>
        <div>
          {direct || missingBatch ? <Button size="sm" icon="chevronLeft" onClick={() => setView("all")}>看全部</Button> : <>
          {created ? null : <Button
            size="sm"
            icon="activity"
            onClick={() => {
              setRunOpen(true);
            }}
          >
            查看匹配过程
          </Button>}
          <Button
            size="sm"
            icon="refresh"
            disabled={active || incoming.running || (Boolean(created) && (action.busy || readOnly))}
            onClick={() => {
              if (created) { startCreated(); return; }
              incoming.start();
              setRunOpen(true);
              // 完整重新匹配后不再区分新旧。
              if (params.get("batch") || focusId) {
                const next = new URLSearchParams(params);
                next.delete("batch");
                next.delete("view");
                next.delete("candidate");
                setParams(next);
                changeScope("all");
                setQuery("");
              }
            }}
          >
            {created && !incoming.started ? "开始匹配" : "重新匹配"}
          </Button>
          </>}
        </div>
      </header>
      {created ? <div className="s4-prototype-examples"><p>【原型说明，正式实现不展示】候选人、分数和理由是按岗位内容生成的虚构示例，示例人才库以机器人方向为主。</p></div> : null}
      {created && incoming.failed ? <StateBanner tone="danger" icon="warning" title="本次匹配失败，岗位和既有结果未改变" description={incoming.failed}
        action={<Button size="sm" icon="refresh" disabled={action.busy || readOnly} onClick={startCreated}>重试</Button>} /> : null}
      {action.errorView}
      {replay?.running && !direct ? <div className="s4-match-append" role="status">
        <ProgressBar value={replay.percent} label="本轮匹配总进度" />
        <small>{replay.label}。已有结果仍可查看。</small>
      </div> : incoming.running ? <div className="s4-match-append" role="status">
        <ProgressBar value={Math.round((incoming.done / incoming.total) * 100)} label={created ? `正在匹配系统内 ${incoming.total} 位可用候选人，已完成 ${incoming.done} 位` : `正在匹配 ${incoming.total} 位新候选人，已完成 ${incoming.done} 位`} />
        <small>{created ? "合适的候选人会先显示，可以离开此页，完成后会通知你。" : "原有结果可以照常查看，合适的新候选人会按分数加入列表。"}</small>
      </div> : null}
      {created && !incoming.catalog.length && !incoming.running ? (incoming.started ? (incoming.failed ? null : <StateBanner title="系统内暂时没有合适的候选人" description="可以调整岗位要求后重新匹配，也可以点“开始找人”。" />)
        : <StateBanner title="还没有匹配结果" description="点“开始匹配”，从系统内可用候选人里找合适的人。" />) : <>
      {!direct && <div className="s4-match-tabs">
        <div
          className="s1-tabs app-tabs"
          role="tablist"
          aria-label="匹配结果分类"
        >
          {matchTabs.map((item) => (
            <button
              type="button"
              role="tab"
              aria-selected={scope === item.value}
              className={scope === item.value ? "is-active" : ""}
              key={item.value}
              onClick={() => changeScope(item.value)}
            >
              {item.label}
              <em>{groups[item.value].length}</em>
            </button>
          ))}
        </div>
      </div>}
      <div className={`s4-match-workspace${direct ? " is-direct" : ""}`}>
        {!direct && <aside>
          <div className="s4-match-filters">
            <label className="s4-match-search">
              <Icon name="search" />
              <input
                value={query}
                placeholder="搜索姓名、公司或职位"
                onChange={(event) => {
                  setQuery(event.target.value);
                  setPage(1);
                  setSelected(null);
                }}
              />
            </label>
            <span>共 {rows.length} 位</span>
          </div>
          {incoming.batch ? <div className="s4-match-batch-filter">
            <span>{onlyBatch ? "只显示本次导入的候选人" : "全部批次，本次导入的标有“新”"}</span>
            <button type="button" className="s4-inline-link" onClick={() => setView(onlyBatch ? "all" : "")}>{onlyBatch ? "看全部" : "只看本次导入"}</button>
          </div> : null}
          <div className="s4-match-result-list">
            {visibleRows.map((item) => (
              <button
                type="button"
                className={`${item.id === current?.id ? "is-active" : ""} is-${scoreTone(item.score)}`}
                key={item.id}
                onClick={() => setSelected(item.id)}
              >
                <span className="s4-match-person-copy">
                  <span className="s4-match-person-heading">
                    <b>{item.name}</b>
                    {item.isNew && !onlyBatch ? <StatusBadge tone="info" dot={false}>新</StatusBadge> : null}
                    {pipelineStages[item.id] ? (
                      <PipelineStageTag
                        stage={pipelineStages[item.id]}
                        prefix
                      />
                    ) : null}
                  </span>
                  <small>
                    {item.company} · {item.title}
                  </small>
                  <em className={`is-${item.roleGate}`}>
                    {scope === "removed" ? "用户标记不合适" : matchLabel(item)}
                  </em>
                </span>
                <MatchScore score={item.score} />
                <Icon name="chevronRight" />
              </button>
            ))}
          </div>
          <Pagination
            page={page}
            pages={pages}
            pageSize={pageSize}
            pageSizeOptions={[10, 20, 50]}
            onPageSizeChange={(value) => { setPageSize(value); setPage(1); setSelected(null); }}
            onChange={(value) => { setPage(value); setSelected(null); }}
          />
        </aside>}
        <section>
          {direct && !person ? <StateBanner title="该候选人当前不在可查看的匹配结果中" /> :
          !current ? <StateBanner title="暂无候选人结果" description={scope === "removed" ? "还没有标记为当前岗位不合适的候选人。" : incoming.running ? "正在匹配，合适的候选人会陆续显示。" : "可以调整搜索或筛选条件。"} /> : <>
          <header className="s4-match-detail-head">
            <span>
              <small>候选人匹配详情</small>
              <span className="s4-match-person-heading is-detail">
                <h2>{current.name}</h2>
                {pipelineStages[current.id] ? (
                  <PipelineStageTag stage={pipelineStages[current.id]} prefix />
                ) : null}
              </span>
              <p>
                {current.company} · {current.title}
              </p>
            </span>
            <MatchScore score={current.score} />
          </header>
          <MatchGateSummary
            item={current}
            removedReason={removed.has(current.id) ? removedReasons[current.id] || "用户判断当前阶段不适合该岗位" : ""}
          />
          {current.score === null ? (
            <div className="s4-match-pending-detail">
              <Icon name="clock" />
              <h3>尚未进行人岗匹配</h3>
              <p>该候选人由用户手动加入候选池，资料已进入下一批匹配队列。</p>
              <Button
                tone="primary"
                onClick={() => {
                  incoming.start?.();
                  setRunOpen(true);
                }}
              >
                立即匹配此人
              </Button>
            </div>
          ) : (
            <>
              <ul className="s4-score-breakdown">
                {matchDimensions(current).map(({ label, score, basis }) => {
                  const verdict = matchVerdict(score);
                  return (
                    <li key={label} title={score === null ? undefined : `${label} ${score} 分`}>
                      <b>{label}</b>
                      <StatusBadge tone={verdict.tone} dot={false}>
                        {verdict.label}
                      </StatusBadge>
                      <p className={score === null ? "is-muted" : undefined}>{basis}</p>
                    </li>
                  );
                })}
              </ul>
              <FieldGroup title="推荐理由">
                <p className="s4-long-copy">{current.reason}</p>
              </FieldGroup>
              <FieldGroup title="风险提示">
                <p className="s4-long-copy">{current.risk}</p>
              </FieldGroup>
              <FieldGroup title="建议动作">
                <ol className="s4-confirmed-requirements">
                  {(current.actions || ["核实最近两年真机部署项目中的个人贡献。", "确认北京工作安排、到岗时间和团队管理范围预期。"]).map((item) => <li key={item}>{item}</li>)}
                </ol>
              </FieldGroup>
            </>
          )}
          <FieldGroup title="推荐报告">
            {reportFiles[current.id] ? (
              <RecommendationReportFile
                candidateName={current.name}
                report={reportFiles[current.id][0]}
                onRegenerate={() => startReportProcessing(current)}
              />
            ) : (
              <div className="s4-report-empty">
                <span>
                  <Icon name="file" />
                  <b>未生成过推荐报告</b>
                  <small>
                    {pipelineStages[current.id]
                      ? "可生成并持续调整报告，最新文件会显示在这里。"
                      : "候选人加入岗位流程后，才可以生成面向客户的推荐报告。"}
                  </small>
                </span>
                {pipelineStages[current.id] ? (
                  <Button
                    size="sm"
                    icon="sparkles"
                    onClick={() => created ? notify("【原型说明，正式实现不展示】生成推荐报告请在示例岗位“具身智能 VLA 算法负责人”里查看。", "info") : setReportCandidate(current)}
                  >
                    生成推荐报告
                  </Button>
                ) : null}
              </div>
            )}
          </FieldGroup>
          <footer className="s4-match-actions">
            <Button
              onClick={() =>
                navigate(`/candidates/${current.id}`, {
                  state: { candidate: current },
                })
              }
            >
              查看候选人
            </Button>
            {removed.has(current.id) ? (
              <Button tone="primary" icon="refresh" onClick={restoreCandidate}>
                恢复到结果
              </Button>
            ) : (
              <>
                <Button
                  tone="danger-outline"
                  onClick={() =>
                    removeCandidate("用户判断当前阶段不适合该岗位")
                  }
                >
                  不合适
                </Button>
                {!pipelineStages[current.id] ? (
                  <Button
                    tone="primary"
                    disabled={
                      current.roleGate === "拒绝" || current.score === null || readOnly || action.busy
                    }
                    onClick={() => {
                      if (created) {
                        const person = current;
                        action.run("pipeline.add", { positionId: created.id, candidateIds: [person.id] }, {}, () => notify(`${person.name} 已加入岗位储备`));
                        return;
                      }
                      setPipelineStages((stages) => ({
                        ...stages,
                        [current.id]: "储备",
                      }));
                      notify(`${current.name} 已加入岗位储备`);
                    }}
                  >
                    加入岗位储备
                  </Button>
                ) : null}
              </>
            )}
          </footer>
          </>}
        </section>
      </div>
      </>}
      <MatchRunModal
        open={runOpen}
        replay={replay?.running ? replay : incoming.batchReplay ?? replay}
        pending={pending}
        total={matchingCatalog.length}
        close={() => {
          setRunOpen(false);
          if (startedAfterCreate) {
            const next = new URLSearchParams(params);
            next.delete("state");
            setParams(next);
          }
        }}
      />
      <Modal
        open={Boolean(reportCandidate)}
        close={() => setReportCandidate(null)}
        size="lg"
        title={`为 ${reportCandidate?.name || "候选人"} 生成推荐报告`}
        description="报告保存在当前岗位与候选人的匹配结果中，可以持续通过对话补充要求和修改"
        footer={
          <>
            <Button onClick={() => setReportCandidate(null)}>取消</Button>
            <Button
              tone="primary"
              onClick={() => {
                const candidate = reportCandidate;
                setReportCandidate(null);
                startReportProcessing(candidate, reportPrompt);
              }}
            >
              开始生成
            </Button>
          </>
        }
      >
        <FormField label="报告要求">
          <TextArea
            value={reportPrompt}
            onChange={setReportPrompt}
            placeholder="例如：面向客户技术负责人，重点说明真机部署、团队管理和风险核实情况"
          />
        </FormField>
      </Modal>
    </div>
  );
}

function MatchGateSummary({ item, removedReason }) {
  if (removedReason) {
    return (
      <div className="s4-match-gate is-removed">
        <i>
          <Icon name="x" />
        </i>
        <span>
          <b>用户标记：当前岗位不合适</b>
          <p>{removedReason}。本岗位后续匹配不会再次推荐，恢复后重新按准入规则判断；不会删除候选人或改变其他岗位及流程。</p>
        </span>
      </div>
    );
  }
  const config =
    item.roleGate === "拒绝"
      ? [
          "danger",
          "warning",
          "硬性角色门槛未通过",
          "角色层级或职业方向与岗位硬边界冲突，不进入推荐排序。",
        ]
      : item.roleGate === "有条件"
        ? [
            "warning",
            "warning",
            "可考虑",
            "能力经历匹配，但当前职级或管理跨度偏高，综合分已做折扣。",
          ]
        : item.roleGate === "未匹配"
          ? ["neutral", "clock", "等待匹配", "该候选人尚未完成本岗位匹配。"]
          : [
              "success",
              "check",
              "匹配",
              "当前职责与岗位目标在管理范围、交付责任和技术方向上匹配。",
            ];
  return (
    <div className={`s4-match-gate is-${config[0]}`}>
      <i>
        <Icon name={config[1]} />
      </i>
      <span>
        <b>{config[2]}</b>
        <p>{config[3]}</p>
      </span>
    </div>
  );
}

function MatchRunModal({ open, replay, total, pending, close }) {
  const running = replay?.running;
  const screening = replay?.screening;
  const count = replay?.total ?? total;
  const completed = replay?.target ?? (count - pending);
  const summary = replay?.label ?? `本轮已结束：${completed} 位完成评估${pending ? `，${pending} 位未完成` : ""}`;
  return (
    <Modal
      open={open}
      close={close}
      size="lg"
      title={running ? "人岗匹配正在运行" : "人岗匹配运行过程"}
      description="本轮使用岗位资料 v3、候选人资料版本和匹配策略 v12"
      footer={
        <Button onClick={close}>{running ? "在后台继续" : "关闭"}</Button>
      }
    >
      <div className="s4-match-run-process">
        <ProgressBar value={replay?.percent ?? 100} label={running ? "本轮匹配总进度" : summary} />
        {[
          [
            "读取岗位与候选人资料",
            "已完成",
            `已读取岗位资料 v3 和 ${count} 位候选人的资料。`,
            "success",
          ],
          [
            "执行硬门槛检查",
            "已完成",
            "已核对岗位明确要求的学历和工作年限。",
            "success",
          ],
          [
            running ? replay.label : "详细评估候选人",
            running ? "运行中" : "已完成",
            screening ? "按岗位要求筛选需要详细评估的人选，初筛不产生匹配分数。"
              : replay?.currentPerson ? `正在处理第 ${replay.currentPerson} 位候选人。`
              : running ? `本轮 ${count} 位候选人中，已有 ${replay.processed} 位处理完毕。`
              : count > completed && replay ? `${completed} 位完成详细评估，另 ${count - completed} 位未入选，不计为评估失败。`
              : `${completed} 位已完成详细评估。`,
            running ? "info" : "success",
          ],
          [
            "更新匹配结果",
            screening ? "等待" : running ? "更新中" : "已完成",
            running ? "新结果会按综合分加入列表，已有结果仍可查看。"
              : !replay && pending ? `${pending} 位评估未完成，不计入推荐结果。`
              : "符合要求的候选人已按综合分加入列表。",
            screening ? "neutral" : running ? "info" : "success",
          ],
        ].map(([title, status, detail, tone]) => (
          <article key={title}>
            <i className={`is-${tone}`}>
              <Icon
                name={
                  tone === "success"
                    ? "check"
                    : tone === "info"
                      ? "refresh"
                      : "clock"
                }
              />
            </i>
            <span>
              <b>{title}</b>
              <p>{detail}</p>
            </span>
            <StatusBadge tone={tone}>{status}</StatusBadge>
          </article>
        ))}
      </div>
    </Modal>
  );
}


function PositionHistory({ processingRecords, onOpenProcessing }) {
  return (
    <div className="s4-detail-stack">
      <FieldGroup
        title="AI 处理记录"
        description="当前岗位上的解析、匹配与内容生成记录，不创建独立任务。"
      >
        <AssetAiProcessHistory
          records={processingRecords}
          onOpen={onOpenProcessing}
        />
      </FieldGroup>
      <FieldGroup title="活动记录">
        <ActivityTimeline
          items={[
            [
              "今天 09:40",
              "匹配完成",
              "完成 128 位候选人匹配并生成可审核结果。",
              "人岗匹配",
            ],
            [
              "昨天 17:21",
              "岗位资料更新",
              "确认岗位 JD v3 和三项招聘要求。",
              "沈岚",
            ],
            [
              "08-18 12:08",
              "创建岗位",
              "从招聘机会拆分并创建正式岗位。",
              "星澜机器人客户开发",
            ],
          ]}
        />
      </FieldGroup>
    </div>
  );
}

export function PositionDetailPage() {
  const { positionId } = useParams();
  const state = useOpportunityState();
  const navigate = useNavigate();
  const position = state.positions.find((item) => item.id === positionId && !item.deletedAt) || batchPosition(positionId);
  if (!position) return <NotFoundState label="岗位" onBack={() => navigate("/positions")} />;
  return position.managed ? <CreatedPositionWorkspace key={position.id} position={position} /> : <LegacyPositionDetailPage />;
}

function LegacyPositionDetailPage() {
  const { positionId } = useParams();
  useStartAtTop(positionId);
  const navigate = useNavigate();
  const notify = useToast();
  const [params, setParams] = useSearchParams();
  const requestedTab = params.get("tab");
  const tab = isAssetDetailTabVisible(requestedTab) ? requestedTab || "profile" : "profile";
  const profileView = params.get("profile") || "information";
  const aiState = params.get("ai") || "idle";
  const aiPanel = params.get("panel") || "";
  const aiTimerRef = useRef(null);
  const lifecycle = useOpportunityState();
  const item = lifecycle.positions.find((position) => position.id === positionId && !position.deletedAt) || batchPosition(positionId);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const updateQuery = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([key, value]) => {
      if (value === undefined || value === null || value === "")
        next.delete(key);
      else next.set(key, value);
    });
    setParams(next);
  };
  const setAiState = (state) =>
    updateQuery({
      tab: "profile",
      ai: state === "idle" ? null : state,
      panel: null,
      process: null,
    });
  const startAiProcessing = () => {
    if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current);
    setAiState("running");
    aiTimerRef.current = window.setTimeout(() => {
      updateQuery({ tab: "profile", ai: "review", panel: null, process: null });
      notify("岗位 AI 解析完成，6 项建议等待审核", "info");
    }, 4200);
  };
  useEffect(
    () => () => {
      if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current);
    },
    [],
  );
  useEffect(() => {
    const active = ["running", "review", "failed"].includes(aiState);
    const payload = active
      ? {
          state: aiState,
          title: "岗位 AI 解析",
          target: "具身智能 VLA 算法负责人",
          route: `/positions/position-vla?tab=profile&ai=${aiState}&panel=details&process=position-analysis-v4`,
        }
      : null;
    if (payload)
      sessionStorage.setItem(
        "hunter-active-ai-process",
        JSON.stringify(payload),
      );
    else sessionStorage.removeItem("hunter-active-ai-process");
    window.dispatchEvent(
      new CustomEvent("hunter:ai-processing", { detail: payload }),
    );
  }, [aiState]);
  if (!item)
    return <NotFoundState label="岗位" onBack={() => navigate("/positions")} />;
  const detail = { ...positionDetail, ...item, ...item.legacyCounts, sourceOpportunity: item.origin?.label || "用户创建" };
  const aiRecord = buildPositionAiRecord(
    ["running", "review", "failed"].includes(aiState) ? aiState : "complete",
  );
  const processingRecords = [
    ...(["running", "review", "failed"].includes(aiState)
      ? [aiRecord, buildPositionAiRecord("complete")]
      : [buildPositionAiRecord("complete")]),
    buildPositionMatchingRecord(),
    buildRecommendationReportRecord(),
    buildInterviewGuideRecord(),
  ];
  const selectedProcessId = params.get("process");
  const selectedProcessingRecord =
    processingRecords.find((record) => record.id === selectedProcessId) ||
    processingRecords[0];
  if (params.get("report")) {
    return (
      <RecommendationReportWorkspace
        onClose={() =>
          updateQuery({ tab: "matching", report: null, panel: null })
        }
      />
    );
  }
  return (
    <div className="s4-detail-page">
      <DetailHeader
        icon="briefcase"
        title={detail.name}
        subtitle={`${detail.company} · ${detail.location}`}
        badges={[
          {
            label: detail.status,
            tone: detail.status === "招聘中" ? "success" : "warning",
          },
          { label: "岗位资料 v3", tone: "info" },
        ]}
        onBack={() => navigate("/positions")}
        onDelete={() => setDeleteOpen(true)}
      >
        <TooltipText
          className="s4-action-tooltip"
          tip={positionMatchingTooltip}
          trigger="always"
        >
          <Button
            icon="users"
            aria-label={`人岗匹配：${positionMatchingTooltip}`}
            onClick={() =>
              updateQuery({ tab: "matching", panel: null, process: null })
            }
          >
            人岗匹配
          </Button>
        </TooltipText>
        <TooltipText
          className="s4-action-tooltip"
          tip={positionSourcingTooltip}
          trigger="always"
        >
          <Button
            icon="sparkles"
            aria-label={`开始找人：${positionSourcingTooltip}`}
            onClick={() => navigate(`/new?kind=recruiting&positionId=${detail.id}&prompt=${encodeURIComponent("为" + detail.name + "寻找候选人")}`)}
          >
            开始找人
          </Button>
        </TooltipText>
      </DetailHeader>
      <DetailTabs
        tabs={tabs.map((entry) => entry.value === "talent-map" ? { ...entry, count: item.talentMap?.rows.length || 0 } : entry.value === "pipeline" ? { ...entry, count: new Set([...(hasSeededPipeline(item.id) ? [] : initialPipelineStages.flatMap((stage) => stage.people)), ...item.pipeline.map((record) => record.candidateId.replace(/^candidate-/, ""))]).size } : entry)}
        value={tab}
        onChange={(value) =>
          updateQuery({
            tab: value,
            profile: null,
            section: null,
            panel: null,
            process: null,
          })
        }
      />
      {tab === "profile" && aiState === "review" && aiPanel === "review" ? (
        <PositionAiReviewWorkspace
          onBack={() => updateQuery({ panel: null, process: null })}
          onApply={(selected) => {
            updateQuery({ tab: "profile", ai: "complete", panel: null });
            notify(`已应用 ${selected.length} 项建议，岗位资料更新为 v4`);
          }}
        />
      ) : null}
      {tab === "profile" && !(aiState === "review" && aiPanel === "review") ? (
        <PositionProfile
          detail={detail}
          view={profileView}
          onViewChange={(value) =>
            updateQuery({
              profile: value === "information" ? null : value,
              panel: null,
              process: null,
            })
          }
          aiState={aiState}
          aiRecord={aiRecord}
          onOpenAiSetup={() => setAiState("setup")}
          onOpenAiDetails={() =>
            updateQuery({ panel: "details", process: aiRecord.id })
          }
          onOpenAiReview={() => updateQuery({ panel: "review" })}
          onCloseAiPanel={() => {
            if (aiState === "setup") setAiState("idle");
            else updateQuery({ panel: null, process: null });
          }}
          onStartAi={startAiProcessing}
          onStopAi={() => {
            if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current);
            setAiState("idle");
            notify("岗位 AI 解析已停止，正式岗位资料没有变化", "info");
          }}
          onRetryAi={startAiProcessing}
        />
      ) : null}
      {tab === "pipeline" ? <CandidatePipeline position={item} /> : null}
      {tab === "matching" ? <MatchingResults key={positionId} /> : null}
      {tab === "talent-map" ? <PositionTalentMap position={item} /> : null}
      {tab === "interview" ? <PositionInterviewMaterials key={positionId} position={item} /> : null}
      {tab === "work" ? (
        <AssetRelatedTasks assetType="position" assetId={positionId} />
      ) : null}
      {tab === "history" ? (
        <PositionHistory
          processingRecords={processingRecords}
          onOpenProcessing={(record) =>
            updateQuery({ panel: "details", process: record.id })
          }
        />
      ) : null}
      <AssetAiProcessDrawer
        open={aiPanel === "details"}
        close={() => updateQuery({ panel: null, process: null })}
        record={selectedProcessingRecord}
        primaryLabel={
          selectedProcessingRecord.state === "review"
            ? "审核解析结果"
            : selectedProcessingRecord.state === "failed"
              ? "重新运行"
              : undefined
        }
        onPrimary={() => {
          if (selectedProcessingRecord.state === "review")
            updateQuery({ tab: "profile", panel: "review" });
          else startAiProcessing();
        }}
      />
      <DeleteAssetModal
        open={deleteOpen}
        close={() => setDeleteOpen(false)}
        assetLabel="岗位"
        assetName={detail.name}
        impact="候选人档案和公司不会删除；岗位推进、匹配与关联任务保留已删除引用，30 天内可恢复。"
        onConfirm={() => {
          setDeleteOpen(false);
          notify("岗位已进入回收站");
          navigate("/positions");
        }}
      />
    </div>
  );
}
