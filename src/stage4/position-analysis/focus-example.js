import { sensorReport, sourcing } from "./sensor-example";

// 同一个虚构样本的短文案。用户编辑过的内容始终按编辑值展示。
const shortFields = {
  goal: "先找主导过激光传感器量产整改的人",
  question: "必须独立定方案吗？原型研究占几成？谁定放行标准？",
  upstream: "硬件给出设计方案，现场复现漂移，质量团队提供不良数据和验收标准。",
  output: "定位漂移根因，提出标定或补偿方案，交付整改前后的验证数据。",
  downstream: "现场复测，质量团队验收放行，硬件团队按根因调整设计。",
  partners: "让候选人说清：谁提方案，谁验证，谁决定放行。",
  transfer: "光电标定和误差补偿经验可迁移，仍要核实量产整改责任。",
  peers: "优先看激光雷达量产标定团队，其次看工业传感器误差分析团队。",
  level: "JD 未写明。先确认独立决策范围、汇报线和带人要求。",
  culture: "看验收压力下能否坚持用数据说话，并保留复测记录。",
  soft: "追问与质量团队意见不一致时，怎样推进整改。",
  path: "量产整改与验收 → 标定与误差分析 → 相邻行业经验",
  reason: "难在同时需要量产整改和原型研究经验。上海本地人才供给尚未核实。",
  appeal: "从定位故障到量产验收都能参与。决策范围和团队配置待确认。",
};

export const shortGuide = {
  scope: "意向地选上海，职位分开搜。车规经验优先，不是硬门槛。",
  companies: "从公开标定岗位核实用人团队，再按现任、曾任公司反查简历。",
  decision: "必须主导就看方案取舍；可接受参与者再扩大到复现和复测。",
  followUp: "听三个细节：本人决定了什么、误差改善多少、谁验收。",
  examples: [
    {
      label: "优先联系",
      excerpt: "定位温漂，修改补偿方案，联合质量团队完成批量验证。",
    },
    {
      label: "先核实",
      excerpt: "负责标定和测试，跟进异常。",
      check: "追问是谁提出了整改方案。",
    },
  ],
};

const teams = {
  先这样搜: "激光雷达、车规传感器标定团队",
  结果太杂: "改找失效分析团队",
  人选太少: "拓展到工业光电传感器厂商",
};

const checks = {
  "车规 传感器 标定": "是否处理过产线漂移",
  "激光 标定 量产": "主导整改还是执行标定",
  "传感器 漂移 整改": "谁定方案，谁对接验收",
  "激光 误差分析 量产": "如何补偿误差、验证量产效果",
  "传感器 质量 闭环": "是否推动跨团队整改",
};

export function compactReport(report) {
  return Object.fromEntries(
    Object.entries(report).map(([key, value]) => [
      key,
      value === sensorReport[key] ? (shortFields[key] ?? value) : value,
    ]),
  );
}

export function compactRoutes(routes) {
  return routes.map((route) => {
    const original = sourcing.routes.find(
      (item) => item.condition === route.condition,
    );
    return {
      ...route,
      team: teams[route.condition] ?? route.team,
      keywords: route.keywords.map(([words, note]) => [
        words,
        original?.keywords.some(
          ([key, detail]) => key === words && detail === note,
        )
          ? (checks[words] ?? note)
          : note,
      ]),
    };
  });
}
