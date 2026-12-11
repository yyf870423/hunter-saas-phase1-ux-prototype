import {
  canonicalTarget,
  patchCanonicalFields,
  patchCanonicalRecord,
} from "./candidate-canonical-demo.js";

export const enrichmentScopes = [
  "基本资料",
  "工作与教育",
  "技能与行业",
  "公开资料链接",
  "论文与专利",
];
export const enrichmentSources = [
  {
    name: "百度搜索",
    status: "已读取",
    detail: "公开职业资料与机构网页",
    tone: "success",
  },
  {
    name: "Serper",
    status: "已读取",
    detail: "跨语言公开网页发现",
    tone: "success",
  },
  {
    name: "百度百科",
    status: "无匹配",
    detail: "未找到可确认的本人人物条目",
    tone: "neutral",
  },
  {
    name: "Exa",
    status: "未配置",
    detail: "本次未使用，不阻断其他来源",
    tone: "warning",
  },
  {
    name: "OpenAlex",
    status: "已读取",
    detail: "作者及论文机构信息",
    tone: "success",
  },
  {
    name: "Semantic Scholar",
    status: "已读取",
    detail: "论文作者与公开作品交叉核对",
    tone: "success",
  },
  {
    name: "GitHub",
    status: "已读取",
    detail: "已知账号及公开仓库",
    tone: "success",
  },
  {
    name: "Hugging Face",
    status: "不适用",
    detail: "仅找到组织namespace，未归到个人",
    tone: "neutral",
  },
];

const evidence = (
  source,
  title,
  quote,
  identity = "单位、履历时间与已知账号相符",
) => ({
  source,
  title,
  quote,
  identity,
  observedAt: "2026-12-07 10:46",
  factAt: "2026-11",
  url: `https://example.org/enrichment/${encodeURIComponent(source)}`,
});
const option = (id, title, text, commands, sources, extra = {}) => ({
  id,
  title,
  text,
  commands,
  evidence: sources,
  confidence: "较高",
  risk: "待用户确认",
  reason: "原文明示相关事实，身份锚点与当前资料一致。",
  ...extra,
});
export function candidateEnrichmentGroups(candidate) {
  const record = candidate._canonical;
  const work = record?.experiences.find((row) => row.id === "fixture-work-1");
  const oldWork = record?.experiences.find(
    (row) => row.id === "fixture-work-2",
  );
  const education = record?.education.find(
    (row) => row.id === "fixture-education-1",
  );
  const profile = evidence(
    "机构官网（百度搜索发现）",
    "林昊 · 团队介绍",
    "负责机器人学习与数据平台，组织算法、数据和真机评测协作。",
  );
  const github = evidence(
    "GitHub",
    "已知账号的公开项目",
    "维护机器人策略评测与失败样本回流工具；个人主页链接回机构介绍。",
  );
  const academic = evidence(
    "OpenAlex",
    "作者及机构记录",
    "香港科技大学，计算机科学博士；研究方向为机器人学习。",
    "作者主页与已知公开主页互链",
  );
  const labProject = evidence(
    "研究院项目页（Serper发现）",
    "林昊 · 研究院项目归档",
    "林昊参与研究院仿真到真机迁移项目，并共同开发策略评测工具。",
    "项目成员与既有任职时间、已知公开主页相符",
  );
  return [
    {
      id: "position",
      label: "当前公司与职位",
      mode: "single",
      current: `${candidate.company || "未记录"} · ${candidate.title || "未记录"}`,
      alternatives: [
        option(
          "position-platform",
          "机器人学习与数据平台主管",
          "拓界机器人 · 机器人学习与数据平台主管",
          [
            {
              op: "fields",
              value: { current_title: "机器人学习与数据平台主管" },
            },
          ],
          [profile, { ...profile, quote: "林昊在拓界机器人负责机器人学习与数据平台。" }, profile, github],
          {
            risk: "与现职位表述有差异",
            reason:
              "官网与账号互链支持本人归属；职位名称与当前资料不同，需明确选择。",
          },
        ),
        option(
          "position-research",
          "机器人学习研究负责人",
          "拓界机器人 · 机器人学习研究负责人",
          [{ op: "fields", value: { current_title: "机器人学习研究负责人" } }],
          [
            evidence(
              "公开会议页面（Serper发现）",
              "2025年技术分享嘉宾",
              "机器人学习研究负责人。",
            ),
          ],
          {
            confidence: "中等",
            risk: "来源较早",
            reason:
              "同人锚点相符，但公开职位来自较早会议介绍，不自动认作最新任职。",
          },
        ),
      ],
    },
    {
      id: "summary",
      label: "职业概览",
      mode: "single",
      current: candidate.summary || "未记录",
      alternatives: [
        option(
          "summary-delivery",
          "补充平台交付与团队协作",
          "机器人学习负责人，长期建设策略训练、真机评测与数据闭环，统筹算法与数据平台协作。",
          [
            {
              op: "fields",
              value: {
                summary:
                  "机器人学习负责人，长期建设策略训练、真机评测与数据闭环，统筹算法与数据平台协作。",
              },
            },
          ],
          [profile, github],
        ),
        option(
          "summary-research",
          "保留研究导向的概览",
          "具备机器人学习和仿真到真机迁移研究经历，现负责策略评测与数据闭环平台。",
          [
            {
              op: "fields",
              value: {
                summary:
                  "具备机器人学习和仿真到真机迁移研究经历，现负责策略评测与数据闭环平台。",
              },
            },
          ],
          [academic, github],
        ),
      ],
    },
    {
      id: "work",
      label: "工作经历",
      mode: "multiple",
      current:
        candidate.experiences
          ?.map(
            (row) =>
              `${row.period} · ${row.company} · ${row.title}\n${row.detail}`,
          )
          .join("\n\n") || "未记录",
      alternatives: [
        option(
          "work-current",
          "补充拓界机器人职责",
          "补充策略评测、失败样本回流及跨团队交付职责，保留原任职时间与团队规模。",
          [
            {
              op: "row",
              family: "experiences",
              id: work?.id,
              value: {
                description: `${work?.description || ""}\n补充：统筹策略评测、失败样本回流及算法与数据平台的跨团队交付。`,
              },
            },
          ],
          [profile, github],
          { disabled: !work },
        ),
        option(
          "work-lab",
          "补充研究院项目贡献",
          "在原研究院经历中补充仿真到真机迁移与评测工具贡献，不改变职务、起止年月。",
          [
            {
              op: "row",
              family: "experiences",
              id: oldWork?.id,
              value: {
                description: `${oldWork?.description || ""}\n补充：参与仿真到真机迁移及策略评测工具研发。`,
              },
            },
          ],
          [labProject],
          { disabled: !oldWork },
        ),
      ],
    },
    {
      id: "education",
      label: "教育经历",
      mode: "multiple",
      current:
        candidate.educationHistory?.map((row) => row.join(" · ")).join("\n") ||
        "未记录",
      alternatives: [
        option(
          "education-research",
          "补充博士研究方向",
          "香港科技大学 · 计算机科学博士；补充机器人学习方向，保留2013—2018原日期。",
          [
            {
              op: "row",
              family: "education",
              id: education?.id,
              value: { major: "计算机科学（机器人学习方向）" },
            },
          ],
          [academic],
          { disabled: !education },
        ),
        option(
          "education-namesake",
          "同名硕士记录",
          "另有上海交通大学的同名作者记录，尚不能与本人的博士经历建立归属。",
          [],
          [
            evidence(
              "Semantic Scholar",
              "同名作者线索",
              "作者姓名相同，但机构及就读时间不能对齐。",
              "尚未确认同一人",
            ),
          ],
          {
            disabled: true,
            confidence: "待核实",
            risk: "身份未确认",
            reason: "不能仅凭同名把另一作者教育经历写入当前候选人。",
          },
        ),
      ],
    },
    {
      id: "tags",
      label: "技能与行业",
      mode: "multiple",
      current: `${(candidate.skills || []).join("、")}\n行业：${(candidate.industries || []).join("、") || "未记录"}`,
      alternatives: [
        option(
          "skills-platform",
          "平台与交付方向技能",
          "机器人学习、策略评测、模仿学习、真机部署、数据闭环",
          [
            {
              op: "fields",
              value: {
                skills: [
                  "机器人学习",
                  "策略评测",
                  "模仿学习",
                  "真机部署",
                  "数据闭环",
                ],
              },
            },
          ],
          [profile, github],
          { conflictGroup: "skills" },
        ),
        option(
          "skills-research",
          "研究导向技能",
          "机器人学习、强化学习、仿真迁移、策略评测",
          [
            {
              op: "fields",
              value: {
                skills: ["机器人学习", "强化学习", "仿真迁移", "策略评测"],
              },
            },
          ],
          [academic, github],
          { conflictGroup: "skills" },
        ),
        option(
          "industry-robotics",
          "补充行业归类",
          "机器人 · 人工智能",
          [{ op: "industries", value: ["机器人", "人工智能"] }],
          [profile],
        ),
      ],
    },
    {
      id: "links",
      label: "公开资料链接",
      mode: "multiple",
      current:
        candidate.links?.map((row) => `${row[0]} · ${row[1]}`).join("\n") ||
        "未记录",
      alternatives: [
        option(
          "link-homepage",
          "公开研究主页",
          "新增与已知GitHub账号互链的研究主页。",
          [
            {
              op: "link",
              value: {
                kind: "website",
                label: "个人研究主页",
                url: "https://example.org/hao-lin/research",
                status: "verified",
              },
            },
          ],
          [github],
        ),
        option(
          "link-author",
          "学术作者资料",
          "新增与机构和个人主页相符的作者资料，保留现有链接。",
          [
            {
              op: "link",
              value: {
                kind: "website",
                label: "学术作者资料",
                url: "https://example.org/hao-lin/author",
                status: "verified",
              },
            },
          ],
          [academic],
        ),
      ],
    },
    {
      id: "academic",
      label: "论文与专利",
      mode: "multiple",
      current: "现有作品声明保持不变。",
      alternatives: [
        option(
          "paper-policy",
          "机器人策略论文线索",
          "Data-Centric Robot Policy Learning：作者姓名相符，但稳定作者标识缺失。",
          [],
          [academic],
          {
            disabled: true,
            confidence: "待核实",
            risk: "作者归属未确认",
            reason: "保留待核实线索，不因主题与姓名相符自动关联作品。",
          },
        ),
        option(
          "patent-namesake",
          "同名专利线索",
          "机器人任务规划相关公开网页提到同名发明人，尚未取得可核原文。",
          [],
          [
            evidence(
              "百度搜索",
              "公开网页线索",
              "搜索摘要提到同名发明人；本次没有可信的原文读取证明。",
              "未确认同一人",
            ),
          ],
          {
            disabled: true,
            confidence: "待核实",
            risk: "仅检索线索",
            reason: "没有真实专利connector或可核正文，不把占位接口当证据。",
          },
        ),
      ],
    },
  ]
    .map((group) => ({
      ...group,
      alternatives: group.alternatives.filter((item) => !item.disabled),
    }))
    .filter((group) => group.alternatives.length);
}

export function validateEnrichmentSelection(groups, ids, resolved = []) {
  const options = groups.flatMap((group) =>
    group.alternatives.map((item) => ({ ...item, group })),
  );
  if (!ids.length || new Set(ids).size !== ids.length)
    throw new Error("请选择本次需要采用的建议。");
  const selected = ids.map((id) => options.find((item) => item.id === id));
  if (
    selected.some(
      (item) => !item || item.disabled || resolved.includes(item.id),
    )
  )
    throw new Error("所选建议不可采用，正式资料未改变。");
  const conflicts = new Set();
  for (const item of selected) {
    const key =
      item.group.mode === "single" ? item.group.id : item.conflictGroup;
    if (key && conflicts.has(key))
      throw new Error("同一事实的互斥建议只能选择一项。");
    if (key) conflicts.add(key);
  }
  return selected;
}

export function applyEnrichmentCanonical(
  record,
  revision,
  groups,
  ids,
  resolved = [],
) {
  if (!record || record.revision !== revision)
    throw new Error("资料已更新，所选建议已保留。请读取最新资料后重新核对。");
  const selected = validateEnrichmentSelection(groups, ids, resolved);
  let next = structuredClone(record);
  let presentation = null;
  for (const item of selected)
    for (const command of item.commands) {
      if (command.op === "fields")
        next = patchCanonicalFields(next, next.revision, command.value);
      else if (command.op === "row") {
        if (!command.id) throw new Error("原事实记录不可核对，未保存。");
        next = patchCanonicalRecord(
          next,
          next.revision,
          command.family,
          command.id,
          command.value,
        );
      } else if (command.op === "link") {
        const links = next.fields.links || [];
        if (!links.some((link) => link.url === command.value.url))
          next = patchCanonicalFields(next, next.revision, {
            links: [...links, command.value],
          });
      } else if (command.op === "industries")
        presentation = { industries: command.value };
      else throw new Error("建议操作未接通，未保存。");
    }
  next.revision = record.revision + 1;
  canonicalTarget(next);
  const declined = groups.flatMap((group) =>
    group.alternatives
      .filter(
        (item) =>
          !ids.includes(item.id) &&
          selected.some(
            (chosen) =>
              chosen.group.id === group.id &&
              (group.mode === "single" ||
                (item.conflictGroup &&
                  item.conflictGroup === chosen.conflictGroup)),
          ),
      )
      .map((item) => item.id),
  );
  return { record: next, presentation, applied: ids, declined };
}

export function enrichmentProcessRecord(base, candidate, state, run) {
  const size =
    state === "running"
      ? 412
      : state === "failed" || state === "unknown"
        ? 386
        : 1248;
  const events = Array.from({ length: size }, (_, index) => {
    const source = enrichmentSources[index % enrichmentSources.length];
    const skipped = ["未配置", "不适用", "无匹配"].includes(source.status);
    const failed = !skipped && index % 61 === 0;
    const phase =
      index < 24
        ? "读取资料"
        : index < 440
          ? "跨源检索"
          : index < 1120
            ? "证据核验"
            : "形成建议";
    return {
      id: `event-${index + 1}`,
      number: index + 1,
      phase,
      source: source.name,
      status: skipped ? "skipped" : failed ? "warning" : "complete",
      time: `10:${String(42 + Math.floor(index / 240)).padStart(2, "0")}:${String(index % 60).padStart(2, "0")}`,
      title: skipped
        ? `跳过${source.name}：${source.status}`
        : failed
          ? "读取受限，保留其他成功结果"
          : `${phase} · ${source.name}`,
      detail: skipped
        ? source.detail
        : `核对${candidate.name}的单位、履历时间与已知公开账号；保留本步骤的来源和读取结果。`,
      result: skipped
        ? "没有发起此来源请求"
        : failed
          ? "本条未形成可采用建议，未自动重试"
          : "记录已保存，后续建议仍须独立证据准入",
    };
  });
  const summary =
    state === "running"
      ? "Agent正在核验公开资料，尚未修改正式资料。"
      : state === "unknown"
        ? "一个外部请求结果未确认，已停止后续外调；正式资料未改变。"
        : state === "cancelled"
          ? "本次已停止；保留成功读取记录，正式资料未自动改变。"
          : state === "complete"
            ? "审核已完成，仅明确采用的建议写入本地演示资料。"
            : "已整理多项备选建议，等待逐项核对；正式资料不会自动更新。";
  return {
    ...base,
    id: run?.id || "candidate-enrichment-preview",
    target: candidate.name,
    title: `补全${candidate.name}的候选人资料`,
    state: ["idle", "setup"].includes(state) ? "complete" : state,
    summary,
    events,
    sources: enrichmentSources,
    scope: enrichmentScopes.join("、"),
    selectedCount: run?.applied?.length || 0,
    pendingFields: [
      "基本资料",
      "工作与教育",
      "技能与行业",
      "公开资料链接",
      "论文与专利",
    ],
    elapsed: state === "running" ? "2分16秒" : "8分06秒",
  };
}
