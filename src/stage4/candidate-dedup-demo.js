// Fictional, session-local prototype state. Never call a product API from this module.
export const dedupStorageKey = "hunter-global-dedup-prototype-v2-list-36";
const scanStepMs = 100;
export const dedupScenarios = [
  "正常处理",
  "无新增疑似",
  "扫描中断",
  "核对额度用完",
  "保存冲突",
  "回执待确认",
  "无查看权限",
];

function person(
  id,
  name,
  company,
  title,
  phone,
  email,
  work,
  education,
  source,
  files = 1,
  notes = 0,
) {
  return {
    id,
    name,
    company,
    title,
    phone,
    email,
    work,
    education,
    source,
    files,
    notes,
    originals: [id],
  };
}

export const dedupRecords = [
  person(
    "a1",
    "林昊",
    "拓界机器人",
    "机器人学习负责人",
    "138 **** 2016",
    "lin.hao@example.com",
    ["2023至今 · 拓界机器人 · 机器人学习负责人"],
    "2015—2020 · 清华大学 · 博士",
    "林昊_2026.pdf",
    2,
    3,
  ),
  person(
    "a2",
    "Hao Lin",
    "拓界机器人",
    "机器人学习负责人",
    "—",
    "lin.hao@example.com",
    ["2020—2023 · 明川科技 · 算法工程师"],
    "2015—2020 · 清华大学 · 博士",
    "Hao_Lin.docx",
    1,
    2,
  ),
  person(
    "a3",
    "林昊",
    "明川科技",
    "算法工程师",
    "138 **** 2016",
    "—",
    ["2020—2023 · 明川科技 · 算法工程师"],
    "2015—2020 · 清华大学 · 博士",
    "历史录入 · 2022年",
    1,
    1,
  ),
  person(
    "b1",
    "陈晨",
    "星澜科技",
    "算法工程师",
    "139 **** 3031",
    "team.ai@example.com",
    ["2022至今 · 星澜科技 · 算法工程师"],
    "2018—2021 · 浙江大学 · 硕士",
    "陈晨_算法.pdf",
    1,
    2,
  ),
  person(
    "b2",
    "Chen Chen",
    "星澜科技",
    "算法工程师",
    "139 **** 3031",
    "chen.chen@example.com",
    ["2021—2022 · 云帆研究院 · 研究员"],
    "2018—2021 · 浙江大学 · 硕士",
    "Chen_Chen.docx",
    2,
    0,
  ),
  person(
    "b3",
    "陈晨",
    "星澜科技",
    "产品经理",
    "137 **** 7192",
    "team.ai@example.com",
    ["2020至今 · 星澜科技 · 产品经理"],
    "2014—2018 · 武汉大学 · 本科",
    "陈晨_产品.pdf",
    1,
    4,
  ),
  person(
    "b4",
    "陈晨",
    "星澜科技",
    "产品经理",
    "137 **** 7192",
    "chen.pm@example.com",
    ["2018—2020 · 城光科技 · 产品助理"],
    "2014—2018 · 武汉大学 · 本科",
    "招聘会录入 · 2024年",
    1,
    1,
  ),
  person(
    "b5",
    "陈晨",
    "星澜科技",
    "研发实习生",
    "136 **** 4165",
    "team.ai@example.com",
    ["2025至今 · 星澜科技 · 研发实习生"],
    "2023至今 · 东南大学 · 本科在读",
    "陈晨_实习.pdf",
    1,
    0,
  ),
  person(
    "c1",
    "许宁",
    "北辰科技",
    "嵌入式工程师",
    "135 **** 9518",
    "xu.ning@example.com",
    ["2021至今 · 北辰科技 · 嵌入式工程师"],
    "2017—2021 · 电子科技大学 · 本科",
    "许宁_2026.pdf",
    1,
    2,
  ),
  person(
    "c2",
    "Xuning Xu",
    "北辰科技",
    "嵌入式工程师",
    "—",
    "xu.ning@example.com",
    ["2021至今 · 北辰科技 · 嵌入式工程师"],
    "2017—2021 · 电子科技大学 · 本科",
    "Xuning_Xu.docx",
    1,
    0,
  ),
  ...Array.from({ length: 36 }, (_, index) => {
    const identity = index % 12;
    const edition = Math.floor(index / 12);
    const roles = [
      "视觉算法",
      "推荐算法",
      "产品",
      "数据平台",
      "嵌入式",
      "前端",
      "测试",
      "设计",
      "运维",
      "安全",
      "机械",
      "硬件",
    ];
    const schools = [
      "浙江大学",
      "武汉大学",
      "南京大学",
      "同济大学",
      "电子科技大学",
      "东南大学",
      "四川大学",
      "厦门大学",
      "北京理工大学",
      "西安电子科技大学",
      "华中科技大学",
      "哈尔滨工业大学",
    ];
    const companies = [
      "星澜科技",
      "云帆智能",
      "明川科技",
      "北辰科技",
      "拓界机器人",
      "城光科技",
      "知远科技",
      "海岚设计",
      "新程科技",
      "启明科技",
      "昆仑智造",
      "蓝杉科技",
    ];
    return person(
      `d${index + 1}`,
      edition === 1 ? "Wei Zhang" : "张伟",
      companies[identity],
      `${roles[identity]}工程师`,
      `139 **** ${String(8101 + identity)}`,
      edition === 1
        ? `zhang.wei.${identity + 1}@example.com`
        : "recruiting@example.com",
      [
        `${2020 + edition}—${edition === 2 ? "至今" : 2021 + edition} · ${companies[identity]} · ${roles[identity]}`,
      ],
      `2014—2018 · ${schools[identity]} · 本科`,
      `张伟_${roles[identity]}_${["2024.pdf", "2025.docx", "2026.pdf"][edition]}`,
      1,
      edition,
    );
  }),
];

const groupSeeds = [
  {
    id: "lin",
    title: "林昊 / Hao Lin",
    ids: ["a1", "a2", "a3"],
    hint: "个人邮箱、手机相同，任职经历可衔接",
    edges: [
      {
        ids: ["a1", "a2"],
        match: "个人邮箱相同；教育经历一致",
        conflict: "两份资料覆盖不同任职区间",
      },
      {
        ids: ["a1", "a3"],
        match: "手机相同；同一段教育经历",
        conflict: "当前公司不同，历史资料较旧",
      },
    ],
  },
  {
    id: "chen",
    title: "陈晨 / Chen Chen",
    ids: ["b1", "b2", "b3", "b4", "b5"],
    hint: "存在共用邮箱，手机及教育经历有明显差异",
    edges: [
      {
        ids: ["b1", "b2"],
        match: "手机相同；教育经历一致",
        conflict: "联系方式不完整",
      },
      {
        ids: ["b1", "b3"],
        match: "姓名与部门邮箱相同",
        conflict: "手机、学历、岗位不同；可能是公共邮箱",
      },
      {
        ids: ["b3", "b4"],
        match: "手机相同；教育经历一致",
        conflict: "资料覆盖不同任职区间",
      },
      {
        ids: ["b3", "b5"],
        match: "姓名与部门邮箱相同",
        conflict: "手机与教育区间不同；不能仅凭邮箱合并",
      },
    ],
  },
  {
    id: "xu",
    title: "许宁 / Xuning Xu",
    ids: ["c1", "c2"],
    hint: "个人邮箱相同，工作及教育经历一致",
    edges: [
      {
        ids: ["c1", "c2"],
        match: "个人邮箱、工作和教育经历一致",
        conflict: "英文姓名写法不同，仍需人工确认",
      },
    ],
  },
  {
    id: "large",
    title: "张伟 / Wei Zhang · 36份档案",
    ids: Array.from({ length: 36 }, (_, index) => `d${index + 1}`),
    hint: "36份同名档案：部分共用招聘邮箱，手机与教育经历分属不同人",
    edges: [
      ...Array.from({ length: 12 }, (_, index) => ({
        ids: [`d${index + 1}`, `d${index + 13}`],
        match: "手机、教育经历一致",
        conflict: "原件时间不同，需要判断是否同人更新",
      })),
      ...Array.from({ length: 12 }, (_, index) => ({
        ids: [`d${index + 1}`, `d${index + 25}`],
        match: "手机、教育经历一致",
        conflict: "简历版本不同，保留各来源事实",
      })),
      ...Array.from({ length: 11 }, (_, index) => ({
        ids: [`d${index + 1}`, `d${index + 2}`],
        match: "姓名与招聘邮箱相同",
        conflict: "手机、学校与岗位不同，招聘邮箱不能证明是同一人",
      })),
    ],
  },
];

export function newDedupDemo() {
  return {
    version: 2,
    demoSeed: "36-12",
    scenario: "正常处理",
    total: 54,
    scan: { status: "complete", checked: 54, total: 54 },
    records: structuredClone(dedupRecords),
    groups: groupSeeds.map((seed) => ({
      ...structuredClone(seed),
      status: "pending",
      history: [],
    })),
    drafts: {},
    operation: null,
  };
}

export function readDedupDemo(storage) {
  try {
    const value = JSON.parse(storage.getItem(dedupStorageKey));
    if (
      value?.version === 2 &&
      value.demoSeed === "36-12" &&
      Array.isArray(value.records) &&
      Array.isArray(value.groups) &&
      value.scan &&
      value.drafts
    )
      return value;
  } catch {
    /* Missing or unavailable session storage starts a new fictional demo. */
  }
  return newDedupDemo();
}

// single：从候选人详情发起的单人检查，与全部扫描的进度分开保存。
const scanKey = (single) => (single ? "single" : "scan");
export const inSingleScan = (group, name) => group.title.includes(name);

export function startDedupScan(state, now = Date.now(), single = null) {
  return {
    ...state,
    [scanKey(single)]: {
      ...(single || {}),
      status: "running",
      checked: 0,
      total: state.total,
      startedAt: now,
      empty: state.scenario === "无新增疑似",
      interrupt: ["扫描中断", "核对额度用完"].includes(state.scenario),
      budget: state.scenario === "核对额度用完",
    },
  };
}

export function advanceDedupScan(state, now = Date.now(), single = null) {
  const scan = state[scanKey(single)];
  if (scan?.status !== "running") return state;
  const total = scan.total;
  const checked = Math.min(
    total,
    Math.floor((now - scan.startedAt) / scanStepMs),
  );
  const interrupted = scan.interrupt && checked >= 8;
  const actual = interrupted ? 8 : checked;
  const available = scan.empty
    ? []
    : groupSeeds.slice(
        0,
        actual >= total
          ? groupSeeds.length
          : actual >= 12
            ? 2
            : actual >= 5
              ? 1
              : 0,
      ).filter((seed) => !single || inSingleScan(seed, single.name));
  const groups = [...state.groups];
  available.forEach((seed) => {
    if (!groups.some((group) => group.id === seed.id))
      groups.push({ ...structuredClone(seed), status: "pending", history: [] });
  });
  return {
    ...state,
    groups,
    [scanKey(single)]: {
      ...scan,
      checked: actual,
      status: interrupted
        ? "interrupted"
        : actual === total
          ? "complete"
          : "running",
    },
  };
}

export function resumeDedupScan(state, now = Date.now(), single = null) {
  const scan = state[scanKey(single)];
  return {
    ...state,
    [scanKey(single)]: {
      ...scan,
      status: "running",
      interrupt: false,
      budget: false,
      startedAt: now - scan.checked * scanStepMs,
    },
  };
}

export function groupRecords(state, group) {
  return group.ids
    .map((id) => state.records.find((record) => record.id === id))
    .filter(Boolean);
}

export function defaultDedupDraft() {
  return { selected: [], clusters: [], independent: [], nextGroup: 1 };
}

export function pendingDedupIds(group, draft) {
  const assigned = new Set([
    ...draft.independent,
    ...draft.clusters.flatMap((cluster) => cluster.ids),
  ]);
  return group.ids.filter((id) => !assigned.has(id));
}

export function stageDedupSelection(group, draft, action, targetId) {
  const pending = pendingDedupIds(group, draft);
  const ids = draft.selected.filter((id) => pending.includes(id));
  if (action === "independent")
    return {
      ...draft,
      independent: [...draft.independent, ...ids],
      selected: [],
    };
  if (action === "append") {
    if (
      !ids.length ||
      !draft.clusters.some((cluster) => cluster.id === targetId)
    )
      return draft;
    return {
      ...draft,
      clusters: draft.clusters.map((cluster) =>
        cluster.id === targetId
          ? { ...cluster, ids: [...cluster.ids, ...ids] }
          : cluster,
      ),
      selected: [],
    };
  }
  if (ids.length < 2) return draft;
  return {
    ...draft,
    clusters: [
      ...draft.clusters,
      { id: `person-${draft.nextGroup}`, ids, primary: ids[0] },
    ],
    nextGroup: draft.nextGroup + 1,
    selected: [],
  };
}

export function undoDedupCluster(draft, clusterId) {
  return {
    ...draft,
    clusters: draft.clusters.filter((cluster) => cluster.id !== clusterId),
    selected: [],
  };
}

export function dedupDecision(group, draft) {
  const parts = [
    ...draft.clusters.map((cluster) => ({
      ids: cluster.ids,
      primary: cluster.primary,
    })),
    ...draft.independent.map((id) => ({ ids: [id], primary: id })),
  ];
  const ids = parts.flatMap((part) => part.ids);
  if (
    !parts.length ||
    pendingDedupIds(group, draft).length ||
    ids.length !== new Set(ids).size ||
    ids.some((id) => !group.ids.includes(id)) ||
    parts.some((part) => !part.ids.includes(part.primary))
  )
    return null;
  return {
    groupId: group.id,
    kind: draft.clusters.length
      ? parts.length === 1
        ? "merge"
        : "split"
      : "different",
    complete: true,
    parts,
  };
}

export function applyDedupDecision(state, plan) {
  const group = state.groups.find((item) => item.id === plan.groupId);
  if (!group || group.status !== "pending")
    throw new Error("这组资料已变更，请重新核对。");
  const allIds = plan.parts.flatMap((part) => part.ids);
  if (
    new Set(allIds).size !== allIds.length ||
    allIds.some((id) => !group.ids.includes(id)) ||
    plan.parts.some((part) => !part.ids.includes(part.primary))
  )
    throw new Error("分组决定无效，请重新核对。");
  const records = structuredClone(state.records);
  const results = plan.parts.map((part) => {
    const primary = records.find((record) => record.id === part.primary);
    const sources = part.ids.map((id) =>
      records.find((record) => record.id === id),
    );
    const originRecords = sources.flatMap(
      (record) => record.originRecords || [structuredClone(record)],
    );
    primary.work = [...new Set(sources.flatMap((record) => record.work))];
    primary.originals = sources.flatMap((record) => record.originals);
    primary.files = sources.reduce((sum, record) => sum + record.files, 0);
    primary.notes = sources.reduce((sum, record) => sum + record.notes, 0);
    if (primary.phone === "—")
      primary.phone =
        sources.find((record) => record.phone !== "—")?.phone || "—";
    if (primary.email === "—")
      primary.email =
        sources.find((record) => record.email !== "—")?.email || "—";
    primary.originRecords = originRecords;
    primary.conflicts = [
      ...new Set(
        originRecords.flatMap((record) =>
          [
            ["company", "公司"],
            ["title", "职位"],
            ["education", "教育经历"],
            ["phone", "手机"],
            ["email", "邮箱"],
          ]
            .filter(
              ([key]) => record[key] !== "—" && record[key] !== primary[key],
            )
            .map(
              ([key, label]) =>
                `${label}：${record[key]}（档案${recordNumber(record.id)}）`,
            ),
        ),
      ),
    ];
    return {
      id: primary.id,
      name: primary.name,
      sources: sources.map((record) => ({
        id: record.id,
        name: record.name,
        source: record.source,
      })),
      files: primary.files,
      notes: primary.notes,
    };
  });
  const removed = plan.parts.flatMap((part) =>
    part.ids.filter((id) => id !== part.primary),
  );
  const remaining = group.ids.filter((id) => !removed.includes(id));
  const updated = {
    ...group,
    ids: remaining,
    status: plan.complete || remaining.length < 2 ? "resolved" : "pending",
    history: [
      ...group.history,
      {
        kind: plan.kind,
        results,
        partial: !plan.complete,
        time: new Date().toISOString(),
      },
    ],
  };
  return {
    ...state,
    total: state.total - removed.length,
    records: records.filter((record) => !removed.includes(record.id)),
    groups: state.groups.map((item) => (item.id === group.id ? updated : item)),
    drafts: { ...state.drafts, [group.id]: defaultDedupDraft() },
    operation: null,
  };
}

export function recordNumber(id) {
  return dedupRecords.findIndex((record) => record.id === id) + 1;
}
