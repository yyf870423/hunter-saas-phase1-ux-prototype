import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { SearchField } from "../stage1/ui";
import {
  Button,
  DefinitionGrid,
  DeleteAssetModal,
  DetailHeader,
  EntityLink,
  EntitySelect,
  FieldGroup,
  FloatingPanel,
  FormField,
  Modal,
  NotFoundState,
  RowActionMenu,
  SourceList,
  StatusBadge,
  TagList,
  TextArea,
  TextInput,
  useToast,
} from "./asset-ui";
import { AssetRelatedTasks } from "./AssetRelatedTasks";
import { candidates } from "./data";
import { openFilePreview } from "./file-preview";
import { decideLink, findWork, removeImported, updatePrivateWork, usePublications, workLinks } from "./publication-store";
import { candidateName } from "./publication-ui";
import "./publications.css";

const identityComparisonProfiles = {
  "Yifan Jiang": {
    contactStatus: ["信息不足", "warning"],
    workStatus: ["时间存在冲突", "warning"],
    educationStatus: ["高度一致", "success"],
    projectStatus: ["方向一致", "success"],
    source: {
      contacts: [
        { title: "手机", value: "未从公开成果中获取" },
        { title: "邮箱", value: "yi***@pjlab.org.cn", meta: "论文通讯信息" },
      ],
      work: [
        {
          title: "上海人工智能实验室",
          meta: "2023.07 至今",
          detail: "论文署名单位；具身智能与机器人学习方向。",
          relation: "可对应",
          relationTone: "success",
        },
        {
          title: "上海交通大学机器人研究所",
          meta: "2020.09 - 2023.06",
          detail: "从共同作者与公开项目页面获得，具体职位待核实。",
          relation: "待核实",
          relationTone: "warning",
        },
      ],
      education: [
        {
          title: "上海交通大学 · 计算机科学与技术",
          meta: "2016.09 - 2021.06 · 博士",
          detail: "研究方向为机器人学习与多模态控制。",
        },
      ],
      projects: [
        {
          title: "VLA 机器人综述与评测",
          meta: "2025.03 - 2026.03",
          detail: "负责真实机器人部署、数据闭环和评测协议相关研究。",
        },
        {
          title: "多任务机器人操作数据集",
          meta: "2024.01 - 2025.02",
          detail: "参与数据采集规范和跨任务泛化实验。",
        },
      ],
    },
    candidate: {
      contacts: [
        { title: "手机", value: "186 **** 3271", meta: "候选人资料" },
        {
          title: "邮箱",
          value: "yif***@baai.ac.cn",
          meta: "最近核实于 2026.07",
        },
      ],
      work: [
        {
          title: "智源研究院 · 多模态算法研究员",
          meta: "2024.08 至今",
          detail: "负责多模态基础模型和具身智能预训练。",
          relation: "来源未发现",
          relationTone: "warning",
        },
        {
          title: "上海人工智能实验室 · 研究科学家",
          meta: "2021.07 - 2024.07",
          detail: "从事机器人学习、VLA 模型和真机部署。",
          relation: "时间冲突",
          relationTone: "warning",
        },
        {
          title: "上海交通大学机器人研究所 · 研究助理",
          meta: "2019.09 - 2021.06",
          detail: "参与机器人学习和视觉控制研究。",
          relation: "候选人补充",
          relationTone: "info",
        },
      ],
      education: [
        {
          title: "上海交通大学 · 计算机科学与技术",
          meta: "2016.09 - 2021.06 · 博士",
          detail: "导师与公开论文作者网络能够对应。",
          relation: "一致",
          relationTone: "success",
        },
        {
          title: "华中科技大学 · 自动化",
          meta: "2012.09 - 2016.06 · 本科",
          detail: "候选人简历中记录的本科教育经历。",
          relation: "来源未披露",
          relationTone: "neutral",
        },
      ],
      projects: [
        {
          title: "具身 VLA 预训练项目",
          meta: "2024.08 至今",
          detail: "负责多模态对齐、数据闭环与机器人策略评测。",
        },
        {
          title: "真实机器人多任务泛化",
          meta: "2022.02 - 2024.06",
          detail: "完成真机部署和失败样本回流方案。",
        },
        {
          title: "多模态具身数据清洗工具链",
          meta: "2021.08 - 2022.01",
          detail: "负责数据质量评估、轨迹筛选和训练样本版本管理。",
          relation: "候选人补充",
          relationTone: "info",
        },
      ],
    },
  },
  王奕: {
    contactStatus: ["仅候选人有记录", "warning"],
    workStatus: ["当前机构一致", "success"],
    educationStatus: ["来源未披露", "neutral"],
    projectStatus: ["成果方向一致", "success"],
    source: {
      contacts: [
        { title: "手机", value: "专利公开信息未披露" },
        { title: "邮箱", value: "专利公开信息未披露" },
      ],
      work: [
        {
          title: "星澜机器人（北京）有限公司",
          meta: "专利申请时在职",
          detail: "公开专利未披露具体部门与职位。",
        },
      ],
      education: [],
      projects: [
        {
          title: "多任务机器人操作策略训练方法",
          meta: "发明人 · 申请于 2025.11",
          detail: "涉及多模态策略学习、失败样本回流和真实机器人操作。",
        },
      ],
    },
    candidate: {
      contacts: [
        { title: "手机", value: "139 **** 5816", meta: "候选人资料" },
        {
          title: "邮箱",
          value: "wang***@xinglan.ai",
          meta: "最近核实于 2026.06",
        },
      ],
      work: [
        {
          title: "星澜机器人 · 机器人学习研究员",
          meta: "2023.04 至今",
          detail: "负责机器人操作策略、模仿学习和真机评测。",
        },
        {
          title: "腾讯 Robotics X · 算法工程师",
          meta: "2021.07 - 2023.03",
          detail: "参与运动控制和强化学习项目。",
        },
      ],
      education: [
        {
          title: "浙江大学 · 控制科学与工程",
          meta: "2018.09 - 2021.06 · 硕士",
          detail: "研究方向为机器人控制与强化学习。",
        },
      ],
      projects: [
        {
          title: "机器人多任务操作平台",
          meta: "2023.08 至今",
          detail: "负责策略训练、失败样本回流和真实场景成功率优化。",
        },
      ],
    },
  },
};

function IdentityRecordList({ items, emptyLabel }) {
  if (!items.length)
    return (
      <div className="s4-person-record-empty">
        <Icon name="alert" />
        <span>{emptyLabel}</span>
      </div>
    );
  return (
    <div className="s4-person-record-list">
      {items.map((item) => (
        <article key={`${item.title}-${item.meta || item.value}`}>
          <header>
            <b>{item.title}</b>
            {item.relation ? (
              <StatusBadge tone={item.relationTone || "neutral"}>
                {item.relation}
              </StatusBadge>
            ) : null}
          </header>
          {item.value ? <p>{item.value}</p> : null}
          {item.meta ? <small>{item.meta}</small> : null}
          {item.detail ? <p>{item.detail}</p> : null}
        </article>
      ))}
    </div>
  );
}

function IdentityCompareGroup({
  title,
  status,
  source,
  candidate,
  emptyLabel,
}) {
  return (
    <section className="s4-person-compare-group">
      <header>
        <h3>{title}</h3>
        <StatusBadge tone={status[1]}>{status[0]}</StatusBadge>
      </header>
      <div>
        <section>
          <header className="s4-person-compare-side-title">
            <small>来源人物资料</small>
            <span>{source.length} 条</span>
          </header>
          <IdentityRecordList items={source} emptyLabel={emptyLabel} />
        </section>
        <section>
          <header className="s4-person-compare-side-title">
            <small>疑似候选人资料</small>
            <span>{candidate.length} 条</span>
          </header>
          <IdentityRecordList
            items={candidate}
            emptyLabel="候选人资料中没有对应记录"
          />
        </section>
      </div>
    </section>
  );
}

const emptyComparison = {
  contactStatus: ["信息不足", "warning"],
  workStatus: ["需要核实", "warning"],
  educationStatus: ["来源未披露", "neutral"],
  projectStatus: ["方向疑似相关", "warning"],
};

const candidateRecords = (candidate) => candidate ? {
  contacts: [
    { title: "手机", value: "已录入，进入候选人详情查看" },
    { title: "邮箱", value: "已录入，进入候选人详情查看" },
  ],
  work: [{ title: `${candidate.company} · ${candidate.title}`, meta: `${candidate.experience}工作经验`, detail: `当前地点为${candidate.location}。` }],
  education: [{ title: candidate.education, meta: "院校与专业信息待进入候选人详情查看" }],
  projects: [{ title: candidate.skills.join("、"), meta: "候选人技能和项目方向摘要" }],
} : { contacts: [], work: [], education: [], projects: [] };

/** 作者、发明人身份核对。推荐来自系统比对；没有推荐时可以自己选候选人。 */
function PersonIdentityReview({ kind, work, person, institution, sourceMeta, close }) {
  const notify = useToast();
  const navigate = useNavigate();
  const state = usePublications();
  const noun = kind === "papers" ? "作者" : "发明人";
  const link = workLinks(state, work.id).find((item) => item.person === person);
  const [picked, setPicked] = useState("");
  const suggested = candidates.find((candidate) => candidate.id === link?.candidateId);
  const candidate = suggested || candidates.find((item) => item.id === picked);
  const profile = suggested ? identityComparisonProfiles[person] : null;
  const comparison = profile || {
    ...emptyComparison,
    source: {
      contacts: [
        { title: "手机", value: "未从公开成果中获取" },
        { title: "邮箱", value: "未从公开成果中获取" },
      ],
      work: [{ title: institution, meta: sourceMeta, detail: "来自当前成果的署名机构，具体职位和任职时间待核实。" }],
      education: [],
      projects: [{ title: work.titleZh || work.title, meta: sourceMeta, detail: `以${noun}身份出现在当前成果中。` }],
    },
    candidate: candidateRecords(candidate),
  };
  const decide = (status) => {
    decideLink(work.id, person, candidate.id, status);
    close();
    notify(status === "linked" ? `已关联至候选人 ${candidate.name}` : `已记下：${person} 不是 ${candidate.name}`);
  };
  return (
    <Modal
      open
      close={close}
      size="lg"
      title={`${person} · ${noun}身份审核`}
      description={suggested ? link.reason : "你的候选人里没有对得上的人"}
      footer={
        <>
          {suggested ? <Button tone="ghost" onClick={() => decide("rejected")}>不是本人</Button> : null}
          {/* No separate “person lead” entry (decision 4): verifying an unknown person happens in a task. */}
          <Button
            onClick={() => {
              close();
              navigate(
                `/new?prompt=${encodeURIComponent(`核实${kind === "papers" ? "论文作者" : "专利发明人"}“${person}”（${institution}）是谁，能确认就建为候选人或关联已有候选人`)}`,
              );
            }}
          >
            让 Hunter 核实
          </Button>
          <Button tone="primary" disabled={!candidate} onClick={() => decide("linked")}>
            {suggested ? "确认是同一人并关联" : "关联到所选候选人"}
          </Button>
        </>
      }
    >
      <div className="s4-person-identity-review">
        <section className="s4-person-identity-comparison">
          <header>
            <span>
              <h3>身份信息对比</h3>
            </span>
            <StatusBadge tone={suggested ? "warning" : "neutral"}>
              {suggested ? "需要人工确认" : "没有推荐"}
            </StatusBadge>
          </header>

          <div className="s4-person-compare-profiles">
            <article>
              <small>{kind === "papers" ? "论文署名信息" : "专利署名信息"}</small>
              <h4>{person}</h4>
              <p>{institution}</p>
              <StatusBadge tone="neutral">原始来源</StatusBadge>
            </article>
            {suggested ? (
              <article className="is-candidate">
                <small>系统疑似候选人</small>
                <h4>{suggested.name}</h4>
                <p>
                  {suggested.company} · {suggested.title}
                </p>
                <button type="button" onClick={() => { close(); navigate(`/candidates/${suggested.id}`); }}>
                  查看完整候选人详情
                  <Icon name="chevronRight" />
                </button>
              </article>
            ) : null}
          </div>
          {suggested ? null : (
            <FormField label="知道是谁，可以自己选">
              <EntitySelect label="选择候选人" ariaLabel="选择候选人" searchable value={picked} onChange={setPicked}
                options={candidates.map((item) => ({ value: item.id, label: `${item.name} · ${item.company}` }))} />
            </FormField>
          )}
        </section>

        {candidate ? <div className="s4-person-compare-groups">
          <IdentityCompareGroup
            title="联系方式"
            status={comparison.contactStatus}
            source={comparison.source.contacts}
            candidate={comparison.candidate.contacts}
            emptyLabel="公开成果中没有联系方式"
          />
          <IdentityCompareGroup
            title="工作经历"
            status={comparison.workStatus}
            source={comparison.source.work}
            candidate={comparison.candidate.work}
            emptyLabel="公开成果中没有工作经历"
          />
          <IdentityCompareGroup
            title="教育经历"
            status={comparison.educationStatus}
            source={comparison.source.education}
            candidate={comparison.candidate.education}
            emptyLabel="公开成果中没有教育经历"
          />
          <IdentityCompareGroup
            title="项目与研究经历"
            status={comparison.projectStatus}
            source={comparison.source.projects}
            candidate={comparison.candidate.projects}
            emptyLabel="公开成果中没有项目或研究经历"
          />
        </div> : null}
      </div>
    </Modal>
  );
}

function AcademicPeopleList({
  people,
  institutions = [],
  authorships,
  kind,
  applicant,
  links,
  onLinked,
  onUnlink,
  onReview,
}) {
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef(null);
  const panelRef = useRef(null);
  const noun = kind === "papers" ? "作者" : "发明人";
  const personRecords = authorships
    ? authorships.map(([name, affiliations]) => ({ name, affiliations }))
    : people.map((name, index) => ({
        name,
        affiliations: institutions[index] ? [institutions[index]] : [],
      }));
  // 作者可能上千位：先显示前 5 位和跟候选人有关的，其余展开后可以搜索。
  const shown = (record, index) => index < 5 || links.some((item) => item.person === record.name);
  const visiblePeople = personRecords.filter(shown);
  const hiddenPeople = personRecords.filter((record, index) => !shown(record, index));
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const matched = hiddenPeople.filter((record) => !needle || `${record.name} ${record.affiliations.join(" ")}`.toLowerCase().includes(needle));
  useEffect(() => {
    if (!moreOpen) return undefined;
    const close = (event) => {
      if (
        !moreRef.current?.contains(event.target) &&
        !panelRef.current?.contains(event.target)
      )
        setMoreOpen(false);
    };
    const escape = (event) => {
      if (event.key === "Escape") setMoreOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", escape);
    };
  }, [moreOpen]);
  const personItem = (record) => {
    const person = record.name;
    const link = links.find((item) => item.person === person);
    const linked = link?.status === "linked";
    const institution =
      kind === "papers"
        ? record.affiliations.join("、") || "论文没有写单位"
        : applicant;
    return (
      <article key={person} className={linked ? "has-menu" : ""}>
        <span>
          <button
            type="button"
            className={linked ? "is-linked" : ""}
            onClick={() => {
              if (linked) onLinked(link);
              else {
                setMoreOpen(false);
                onReview(person, institution);
              }
            }}
          >
            {person}
          </button>
          {kind === "papers" ? (
            <small>
              <Icon name="building" />
              {institution}
            </small>
          ) : null}
        </span>
        <StatusBadge tone={linked ? "success" : link ? "warning" : "neutral"}>
          {linked ? `已关联 ${candidateName(link.candidateId)}` : link ? `可能是 ${candidateName(link.candidateId)}` : "未关联"}
        </StatusBadge>
        {linked ? (
          <RowActionMenu label={`${person}的操作`} items={[
            { label: "查看候选人", icon: <Icon name="user" />, action: () => onLinked(link) },
            { label: "解除关联", icon: <Icon name="close" />, danger: true, action: () => onUnlink(link) },
          ]} />
        ) : null}
      </article>
    );
  };
  return (
    <div className="s4-academic-people">
      <div className="s4-authorship-list">{visiblePeople.map(personItem)}</div>
      {hiddenPeople.length ? (
        <div className="s4-authorship-more" ref={moreRef}>
          <button
            type="button"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen((value) => !value)}
          >
            <Icon name="plus" />
            还有 {hiddenPeople.length} 位{noun}
            <Icon name={moreOpen ? "chevronUp" : "chevronDown"} />
          </button>
          <FloatingPanel
            open={moreOpen}
            anchorRef={moreRef}
            panelRef={panelRef}
            className="s4-authorship-more-panel"
            width={600}
            role="dialog"
            ariaLabel={`其余${noun}`}
          >
            <header>
              <span>
                <b>
                  其余 {hiddenPeople.length} 位{noun}
                </b>
                <small>
                  {kind === "papers"
                    ? "机构名称来自论文署名信息"
                    : "点击姓名可以处理人物身份"}
                </small>
              </span>
              <button
                type="button"
                aria-label={`关闭其余${noun}`}
                onClick={() => setMoreOpen(false)}
              >
                <Icon name="close" />
              </button>
            </header>
            {hiddenPeople.length > 20 ? <SearchField value={query} onChange={setQuery} placeholder={`搜索${noun}${kind === "papers" ? "或单位" : ""}`} /> : null}
            <div className="s4-authorship-list">
              {matched.slice(0, 50).map(personItem)}
              {matched.length > 50 ? <p className="s4-publication-cell-note">还有 {matched.length - 50} 位没有列出，搜索姓名可以找到。</p> : null}
              {matched.length ? null : <p className="s4-publication-cell-note">没有这位{noun}。</p>}
            </div>
          </FloatingPanel>
        </div>
      ) : null}
    </div>
  );
}

function useWorkDetail(kind, id) {
  const navigate = useNavigate();
  const location = useLocation();
  const notify = useToast();
  const state = usePublications();
  const work = findWork(state, kind, id);
  const [identity, setIdentity] = useState(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const back = () => navigate(location.state?.from || `/${kind}`);
  const links = work ? workLinks(state, work.id) : [];
  const label = kind === "papers" ? "论文" : "专利";
  const people = {
    links,
    onLinked: (link) => navigate(`/candidates/${link.candidateId}`),
    onUnlink: (link) => {
      decideLink(work.id, link.person, link.candidateId, "rejected");
      notify(`已解除与 ${candidateName(link.candidateId)} 的关联`);
    },
    onReview: (person, institution) => setIdentity({ person, institution }),
  };
  const overlays = work ? (
    <>
      {identity ? (
        <PersonIdentityReview kind={kind} work={work} person={identity.person} institution={identity.institution} close={() => setIdentity(null)}
          sourceMeta={kind === "papers" ? `${work.year} · ${work.venue}` : `${work.type} · ${work.applicationNo}`} />
      ) : null}
      {editing ? <EditWorkModal kind={kind} work={work} close={() => setEditing(false)} /> : null}
      <DeleteAssetModal
        open={deleteOpen} close={() => setDeleteOpen(false)} assetLabel={label} assetName={work.title}
        impact="只删除单独保存的这一份。候选人不会删除，恢复后关联也会恢复。"
        onConfirm={() => { back(); removeImported([work.id]); notify(`${label}已进入回收站`); }}
      />
    </>
  ) : null;
  return { navigate, work, back, people, overlays, onEdit: work?.private ? () => setEditing(true) : undefined, onDelete: work?.private ? () => setDeleteOpen(true) : undefined };
}

/** 单独保存的内容从文件里自动读出，读错了可以改。库里的不能改。 */
function EditWorkModal({ kind, work, close }) {
  const notify = useToast();
  const papers = kind === "papers";
  const [title, setTitle] = useState(work.title);
  const [year, setYear] = useState(String(work.year || ""));
  const [place, setPlace] = useState(papers ? work.venue : work.applicant);
  const [people, setPeople] = useState((papers ? work.authorships.map(([name, units]) => [name, ...units].join("，")) : work.inventors).join("\n"));
  const badYear = Boolean(year.trim()) && !/^(19|20)\d{2}$/.test(year.trim());
  const save = () => {
    const lines = people.split("\n").map((line) => line.split(/[，,]/).map((part) => part.trim()).filter(Boolean)).filter((parts) => parts.length);
    const names = lines.map(([name]) => name);
    updatePrivateWork(work.id, {
      title: title.trim(), year: year.trim() ? Number(year) : undefined,
      ...(papers
        ? { venue: place.trim(), authorships: lines.map(([name, ...units]) => [name, units]), authors: names, institutions: [...new Set(lines.flatMap(([, ...units]) => units))] }
        : { applicant: place.trim(), inventors: names }),
    });
    notify("已保存，并重新和候选人比对");
    close();
  };
  return (
    <Modal open close={close} title={`编辑${papers ? "论文" : "专利"}`}
      footer={<><Button onClick={close}>取消</Button><Button tone="primary" disabled={!title.trim() || badYear} onClick={save}>保存</Button></>}>
      <div className="s4-form-grid">
        <FormField label={papers ? "标题" : "专利名称"} required span={2}><TextInput ariaLabel="标题" value={title} onChange={setTitle} /></FormField>
        <FormField label={papers ? "会议或期刊" : "申请人"}><TextInput ariaLabel={papers ? "会议或期刊" : "申请人"} value={place} onChange={setPlace} /></FormField>
        <FormField label="年份" error={badYear ? "填四位数字的年份" : undefined}><TextInput ariaLabel="年份" inputMode="numeric" value={year} onChange={setYear} /></FormField>
        <FormField label={papers ? "作者，一行一位，姓名后面用逗号隔开单位" : "发明人，一行一位"} span={2}>
          <TextArea ariaLabel={papers ? "作者" : "发明人"} rows={5} value={people} onChange={setPeople} placeholder={papers ? "Hao Lin，Tuojie Robotics" : "林昊"} />
        </FormField>
      </div>
    </Modal>
  );
}

const privateBadge = (work) => (work.private ? [{ label: "单独保存", tone: "neutral" }] : []);
const uploadedFile = (work) => (work.fileName ? [{
  title: "导入的文件", description: work.fileName, meta: "", status: "可预览", icon: "file",
  onClick: () => openFilePreview({ name: work.fileName, type: "PDF", source: "导入的文件" }),
}] : []);

function WorkCategories({ work }) {
  if (!work.directions.length && !work.industries.length) return null;
  return (
    <FieldGroup title="专业方向与行业">
      {work.directions.length ? <div className="s4-labeled-row"><b>专业方向</b><TagList items={work.directions} tone="info" /></div> : null}
      {work.industries.length ? <div className="s4-labeled-row"><b>行业</b><TagList items={work.industries} /></div> : null}
    </FieldGroup>
  );
}

export function PaperDetailPage() {
  const { paperId } = useParams();
  const { navigate, work, back, people, overlays, onEdit, onDelete } = useWorkDetail("papers", paperId);
  if (!work) return <NotFoundState label="论文" onBack={() => navigate("/papers")} />;
  const sources = [
    ...(work.doi ? [{ title: "出版页面", description: work.doi, meta: "", href: `https://doi.org/${work.doi}` }] : []),
    ...(work.arxivId ? [{ title: "arXiv 原文", description: work.arxivId, meta: "", href: `https://arxiv.org/abs/${work.arxivId}` }] : []),
    ...uploadedFile(work),
  ];
  return (
    <div className="s4-detail-page s4-academic-detail">
      <DetailHeader icon="paper" title={work.title} subtitle={[work.year, work.venue].filter(Boolean).join(" · ")}
        badges={privateBadge(work)} onBack={back} onEdit={onEdit} onDelete={onDelete} />
      {work.titleZh ? (
        <section className="s4-paper-hero">
          <small>中文标题</small>
          <h2>{work.titleZh}</h2>
        </section>
      ) : null}
      <div className="s4-detail-stack">
        <FieldGroup title="论文摘要">
          {work.abstractOriginal ? <><h3>原始摘要</h3><p className="s4-long-copy">{work.abstractOriginal}</p></> : null}
          <h3>中文摘要</h3>
          <p className="s4-long-copy">{work.abstractZh || work.summary || "没有摘要"}</p>
        </FieldGroup>
        <WorkCategories work={work} />
        <FieldGroup title="作者与机构">
          {work.authorships.length ? <AcademicPeopleList people={work.authors} authorships={work.authorships} kind="papers" {...people} /> : <p className="s4-long-copy">没有作者信息</p>}
        </FieldGroup>
        {sources.length ? <FieldGroup title="来源"><SourceList items={sources} /></FieldGroup> : null}
        <AssetRelatedTasks assetType="paper" assetId={paperId} />
      </div>
      {overlays}
    </div>
  );
}

export function PatentDetailPage() {
  const { patentId } = useParams();
  const { navigate, work, back, people, overlays, onEdit, onDelete } = useWorkDetail("patents", patentId);
  if (!work) return <NotFoundState label="专利" onBack={() => navigate("/patents")} />;
  const files = uploadedFile(work);
  return (
    <div className="s4-detail-page s4-academic-detail">
      <DetailHeader icon="patent" title={work.title} subtitle={[work.type, work.applicant].filter(Boolean).join(" · ")}
        badges={privateBadge(work)} onBack={back} onEdit={onEdit} onDelete={onDelete} />
      <div className="s4-detail-stack">
        <FieldGroup title="专利摘要"><p className="s4-long-copy">{work.summary || "没有摘要"}</p></FieldGroup>
        <WorkCategories work={work} />
        <FieldGroup title="申请信息">
          <DefinitionGrid items={[
            ["申请人", work.applicant], ["申请号", work.applicationNo], ["公开号", work.publicationNo],
            ["申请日", work.applicationDate], ...(work.grantDate && work.grantDate !== "—" ? [["授权日", work.grantDate]] : []),
          ].filter(([, value]) => value)} />
        </FieldGroup>
        <FieldGroup title="发明人">
          {work.inventors.length ? <AcademicPeopleList people={work.inventors} kind="patents" applicant={work.applicant} {...people} /> : <p className="s4-long-copy">没有发明人信息</p>}
        </FieldGroup>
        {files.length ? <FieldGroup title="来源"><SourceList items={files} /></FieldGroup> : null}
        {people.links.some((link) => link.status === "linked") ? <FieldGroup
          title="关系同步"
          description="发明人身份确认后，共同发明关系会更新到候选人和引用该关系的知识图谱。"
        >
          <EntityLink
            icon="graph"
            title="VLA 核心候选人关系知识图谱"
            meta="候选人关系 · 自动同步"
            onClick={() => navigate("/mappings/mapping-candidate-relations")}
          />
        </FieldGroup> : null}
        <AssetRelatedTasks assetType="patent" assetId={patentId} />
      </div>
      {overlays}
    </div>
  );
}
