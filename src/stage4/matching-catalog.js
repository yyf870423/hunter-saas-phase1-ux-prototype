import { matchResults } from "./data.js";

// 岗位“匹配结果”的虚构人选。候选人页、导入详情与岗位页共用，分数保持一致。
const matchSurnames = [
  "林",
  "周",
  "赵",
  "陈",
  "顾",
  "许",
  "沈",
  "唐",
  "陆",
  "叶",
  "韩",
  "方",
  "罗",
  "蒋",
  "伍",
  "宋",
];
const matchGivenNames = [
  "昊",
  "明远",
  "星羽",
  "楚宁",
  "言川",
  "若航",
  "亦辰",
  "可欣",
];
const matchCompanies = [
  "拓界机器人",
  "穹顶智能",
  "星澜机器人",
  "灵跃科技",
  "智行未来",
  "银河通用",
  "启元动力",
  "矩阵机器人",
];
const matchTitles = [
  "机器人学习负责人",
  "VLA 算法负责人",
  "具身智能算法总监",
  "多模态算法 Lead",
  "机器人基础模型专家",
  "强化学习负责人",
  "机器人算法经理",
  "高级算法工程师",
];

export const matchingCatalog = Array.from({ length: 128 }, (_, index) => {
  const base = matchResults[index] || {};
  const unmatched = index >= 120;
  const score = unmatched ? null : Math.max(52, 96 - Math.floor(index / 3));
  const roleGate = unmatched
    ? "未匹配"
    : index > 0 && index % 11 === 0
      ? "拒绝"
      : index > 0 && index % 5 === 0
        ? "有条件"
        : "通过";
  const pipelineStages = ["储备", "已推荐", "一面", "二面", "谈薪"];
  return {
    ...base,
    id: base.id || `match-${index + 1}`,
    name:
      base.name ||
      `${matchSurnames[Math.floor(index / matchGivenNames.length)]}${matchGivenNames[index % matchGivenNames.length]}`,
    company: base.company || matchCompanies[index % matchCompanies.length],
    title: base.title || matchTitles[index % matchTitles.length],
    score,
    roleGate,
    // 地点与求职意愿都没写明：这一项显示“资料未写明”，不计入综合分（12-11 用户确认）。
    locationIntentUnknown: !unmatched && index % 4 === 1,
    pipelineStage:
      index < 8 && index % 2 === 0 ? pipelineStages[index % 5] : null,
    reason:
      base.reason ||
      "候选人的机器人学习、真机部署和跨团队交付经历与岗位核心目标有较高重合，公开资料中可以确认其承担过关键技术决策。",
    risk:
      base.risk ||
      (roleGate === "拒绝"
        ? "当前角色层级或职业方向与岗位硬边界冲突，不进入可推荐范围。"
        : roleGate === "有条件"
          ? "当前职级或管理跨度高于目标岗位，需要先确认角色预期。"
          : "最近两年的个人贡献、地点意愿和到岗时间仍需沟通核实。"),
  };
}).sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
