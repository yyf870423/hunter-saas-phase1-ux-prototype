const storageKey = "hunter-resume-batch-prototype-v2";

export const resumeBatchExamples = [
  "许宁_简历.docx",
  "林昊_更新简历.pdf",
  "林昊_同名候选人.pdf",
  "周遥_简历.pdf",
];
export const resumeBatchStates = {
  awaiting: { label: "等待上传", tone: "neutral" },
  queued: { label: "排队中", tone: "neutral" },
  processing: { label: "解析与查重", tone: "info" },
  pending: { label: "疑似重复", tone: "warning" },
  created: { label: "已新增", tone: "success" },
  merged: { label: "已合并", tone: "success" },
  failed: { label: "处理失败", tone: "danger" },
};

const profile = (name, company, title, phone, email, experiences) => ({
  name,
  company,
  title,
  phone,
  email,
  experiences,
});
const existing = profile(
  "林昊",
  "拓界机器人",
  "机器人学习负责人",
  "13800000001",
  "linhao@example.com",
  [
    "2022.03 — 至今 · 拓界机器人 · 机器人学习负责人",
    "2018.07 — 2022.02 · 澄川智能 · 算法工程师",
  ],
);
const fixtures = [
  {
    incoming: profile(
      "许宁",
      "云序科技",
      "数据产品经理",
      "13800000002",
      "xuning@example.com",
      ["2023.04 — 至今 · 云序科技 · 数据产品经理"],
    ),
    matches: [],
    reason: "未发现疑似重复，已新增候选人。",
  },
  {
    incoming: profile(
      "林昊",
      "拓界机器人",
      "机器人学习总监",
      "13800000001",
      "linhao@example.com",
      [
        "2025.01 — 至今 · 拓界机器人 · 机器人学习总监",
        "2022.03 — 2024.12 · 拓界机器人 · 机器人学习负责人",
      ],
    ),
    matches: [
      {
        ...existing,
        id: "demo-linhao",
        evidence: "手机号、邮箱一致，任职经历衔接；新简历职位有变化。",
      },
    ],
    mergedExperiences: [
      "2025.01 — 至今 · 拓界机器人 · 机器人学习总监",
      "2022.03 — 2024.12 · 拓界机器人 · 机器人学习负责人",
      "2018.07 — 2022.02 · 澄川智能 · 算法工程师",
    ],
    reason: "发现 1 位疑似重复候选人，尚未写入。",
  },
  {
    incoming: profile(
      "林昊",
      "观澜医疗",
      "临床数据经理",
      "13800000003",
      "linhao.med@example.com",
      ["2020.06 — 至今 · 观澜医疗 · 临床数据经理"],
    ),
    matches: [
      {
        ...existing,
        id: "demo-linhao",
        evidence: "姓名相同；手机号、邮箱和任职经历不同，请判断是否为同一人。",
      },
    ],
    reason: "存在同名候选人，尚未写入。",
  },
  {
    incoming: profile("周遥", "沐风科技", "测试工程师", "", "", [
      "2024.02 — 至今 · 沐风科技 · 测试工程师",
    ]),
    matches: [],
    failOnce: true,
    reason: "读取暂时未完成，尚未写入。可单独重试此文件。",
  },
];

// interrupted：模拟上传中断，最后一份文件没有传上来。
export function createResumeBatch(files, interrupted = false) {
  const id = crypto.randomUUID();
  return {
    id,
    items: files.map((file, index) => ({
      id: `${id}-${index}`,
      filename: file.name,
      fixture_key: index % fixtures.length,
      status: interrupted && index === files.length - 1 ? "awaiting" : "queued",
      attempts: 0,
      ...structuredClone(fixtures[index % fixtures.length]),
    })),
  };
}

export function resolveResumeItem(item, items = []) {
  if (item.failOnce && item.attempts === 0)
    return { ...item, status: "failed", attempts: 1 };
  // This is a fictional fixture identity, never an actual filename dedupe rule.
  const saved = [...items]
    .reverse()
    .find(
      (row) =>
        row.id !== item.id &&
        row.fixture_key === item.fixture_key &&
        row.result,
    );
  const matches = saved
    ? [
        {
          ...saved.result,
          id: saved.result_asset_id,
          evidence: "本会话已保存过这份虚构资料，请确认是否为同一人。",
        },
      ]
    : item.matches;
  return {
    ...item,
    matches,
    status: matches.length ? "pending" : "created",
    attempts: item.attempts + 1,
    result: matches.length ? null : structuredClone(item.incoming),
    savedAt: matches.length ? undefined : Date.now(),
    result_asset_id: matches.length ? null : `${item.id}-candidate`,
    reason: matches.length
      ? saved
        ? "发现此前已保存的疑似重复资料，尚未写入。"
        : item.reason
      : "未发现疑似重复，已新增候选人。",
  };
}

export function decideResumeItem(item, choice, targetId) {
  if (item.status !== "pending") return item;
  const target = item.matches.find((row) => row.id === targetId);
  if (choice === "merge" && !target)
    throw new Error("请先选择要合并的候选人。");
  const result =
    choice === "merge"
      ? {
          ...item.incoming,
          phone: item.incoming.phone || target.phone,
          email: item.incoming.email || target.email,
          experiences: item.mergedExperiences || [
            ...new Set([...item.incoming.experiences, ...target.experiences]),
          ],
        }
      : structuredClone(item.incoming);
  return {
    ...item,
    result,
    savedAt: Date.now(),
    result_asset_id: choice === "merge" ? targetId : `${item.id}-candidate`,
    status: choice === "merge" ? "merged" : "created",
    reason:
      choice === "merge"
        ? `已合并到${target.name}，保留原候选人及已有资料。`
        : "已确认不是同一人，已新增独立候选人。",
  };
}

export function decideResumeBatch(batch, itemId, choice, targetId) {
  const original = batch.items.find((row) => row.id === itemId);
  if (!original || original.status !== "pending") return batch;
  const decided = decideResumeItem(original, choice, targetId);
  return {
    ...batch,
    items: batch.items.map((row) =>
      row.id === itemId
        ? decided
        : choice !== "merge"
          ? row
          : {
              ...row,
              matches: row.matches.map((match) =>
                match.id === targetId ? { ...match, ...decided.result } : match,
              ),
            },
    ),
  };
}

export function readResumeBatch() {
  try {
    const value = JSON.parse(sessionStorage.getItem(storageKey) || "null");
    return value?.id &&
      Array.isArray(value.items) &&
      value.items.every(
        (item) => resumeBatchStates[item.status] && Array.isArray(item.matches),
      )
      ? value
      : null;
  } catch {
    return null;
  }
}
export function clearResumeBatch() {
  sessionStorage.removeItem(storageKey);
}
export function saveResumeBatch(value) {
  sessionStorage.setItem(storageKey, JSON.stringify(value));
}
