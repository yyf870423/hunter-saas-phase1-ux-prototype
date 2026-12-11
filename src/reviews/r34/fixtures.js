export const draftKey = "boseek-r34-enrichment-prototype-v1";

export const suggestions = [
  {
    id: "links",
    label: "个人主页",
    mode: "multiple",
    alternatives: [
      {
        id: "homepage",
        title: "新增个人主页",
        text: "https://example.org/profile",
        reason: "主页中的姓名、教育经历及联系方式与原资料对应。",
        risk: "新增链接，不替换原有资料",
        confidence: "有据",
        evidence: [
          {
            source: "个人主页（原型示例）",
            url: "https://example.org/profile",
            quote: "张同学，深圳大学硕士研究生。",
            detail: "仅为状态演示，未执行真实核验。",
          },
        ],
      },
    ],
  },
];

export const leads = [
  {
    id: "paper",
    title: "论文作者归属",
    field: "论文与学术成果",
    text: "发现一篇同名作者论文，尚不能确认是否属于当前候选人。",
    missing: "尚缺作者主页、受权联系方式或其它可对应的经历信息。",
    source: "论文页面（原型示例）",
    url: "https://example.org/paper",
    quote: "作者：Jinquan Zhang；机构：Shenzhen University。",
    coverage: "已读标题、作者及机构区；正文其余部分尚未读取。",
  },
];

export const consistentItems = [
  {
    id: "education",
    title: "教育经历",
    source: "教育区块（原型示例）",
    url: "https://example.org/profile",
    originalQuote: "深圳大学，2024.09至2027.06，硕士在读。",
    quote:
      "Shenzhen University, Master's student, September 2024 - June 2027 (expected).",
    coverage: "已读原简历教育段与主页教育区块，未据此认定已经毕业。",
    missing: "本项无待核；核对仅覆盖该教育区块。",
  },
  {
    id: "email",
    title: "联系邮箱",
    source: "联系区块（原型示例）",
    url: "https://example.org/profile",
    originalQuote: "邮箱：student@example.org",
    quote: "Contact: student@example.org",
    coverage: "已读原简历与主页联系区块中的同一邮箱。",
    missing: "本项无待核；本轮未发送邮件或验证邮箱可投递性。",
  },
];

const names = [
  "李明",
  "王宁",
  "赵晴",
  "周扬",
  "郑文",
  "林远",
  "何清",
  "吴松",
  "冯晨",
  "许言",
  "沈川",
  "梁越",
  "唐安",
  "宋泽",
  "杜宁",
  "罗欣",
  "顾航",
  "程嘉",
  "陈俊文",
  "陆青",
];

export function importTask(mode, completion, pendingName) {
  return {
    id: `prototype-r33-${mode}`,
    name: "候选人导入",
    file: "sample_20.xlsx",
    type: "候选人",
    unit: "项",
    status: mode === "missing-name" && !completion ? "需要处理" : "已完成",
    progress: 100,
    createdAt: "2026/12/10 09:00",
    updatedAt: "2026/12/10 09:01",
    items: names.map((name, index) => {
      const target = index === 18;
      const pending = target && mode === "missing-name" && !completion;
      return {
        id: `row-${index + 1}`,
        name:
          target && mode === "missing-name"
            ? completion || pendingName || "姓名未提供（第19行）"
            : name,
        source: `sample_20.xlsx · Sheet1 · 第${index + 1}行`,
        status: pending ? "pending" : "created",
        receiptUnknown: Boolean(pending && pendingName),
        retryable: false,
        reason: pending
          ? pendingName
            ? "保存结果待确认，请核对本次保存回执。"
            : "待补姓名，尚未创建候选人。"
          : target && mode === "fields"
            ? "已新建候选人；1个字段待核。"
            : "已新建候选人。",
        suggestion: pending
          ? "补充此条姓名后保存，其它条目已完成。"
          : "可在候选人资料中继续补充信息。",
        updatedAt: "2026/12/10 09:01",
        stage: "导入完成",
        fieldIssue: target && mode === "fields",
      };
    }),
  };
}
