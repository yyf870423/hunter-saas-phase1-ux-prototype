// 交互原型：受控的虚构稿件，不联网，不把输入要求当履历或直接拼到正文里。
const cases = {
  "candidate-linhao": {
    reason: "建议安排技术面谈。该岗位需要有人把算法训练和真机验证连起来，候选人负责过多任务操作策略和真机数据闭环，对这两端都有实际经验。",
    technical: "在机器人操作项目中负责从策略训练、离线评测到真机部署的衔接。可重点了解他如何根据真机失败样本调整下一轮训练。",
    team: "目前管理 12 人算法团队，曾与硬件、数据及产品团队共同交付。除技术路线外，具备协调不同团队推进部署的经验。",
    question: "建议选取一次真机部署，请候选人说明上线前如何确定验收指标，以及哪些技术决策由本人负责。",
    hr: "候选人既做过机器人算法落地，也有带领 12 人团队的经验，建议安排业务面谈。",
  },
  "candidate-zhaoxingyu": {
    reason: "建议安排技术面谈。候选人现任 VLA 算法负责人，工作涉及机器人操作策略的训练与真机验证，与岗位需要解决的模型落地问题直接相关。",
    technical: "负责操作策略的真机验证，组织团队复现抓取失败场景，并把失败样本用于后续训练。相较于只做离线模型评测，这段经验更贴近现场调试。",
    team: "担任算法负责人期间，与硬件团队共同排查真机执行偏差。可以进一步了解候选人在技术路线选择与团队分工上的决策范围。",
    question: "建议请候选人复盘一次抓取失败，说明如何区分模型问题与硬件执行偏差，以及如何验证调整有效。",
    hr: "候选人目前负责 VLA 算法工作，有真机验证和跨团队协作经历，建议进一步面谈。",
  },
};

export function reportKey(positionId, candidateId) {
  return JSON.stringify(["prototype-d2", positionId, candidateId]);
}

const timing = "建议邀约前确认候选人对工作地点的意向、交接周期与最早到岗时间。";

export function sampleReport(position, candidate, instruction = "", previous) {
  const source = [candidate.company, candidate.title].filter(Boolean).join(" · ");
  const profile = [source, candidate.education, candidate.experience && candidate.experience + "工作经验"].filter(Boolean).join("　");
  const example = position.id === "position-vla" && cases[candidate.id];
  const facts = example || {
    reason: "建议围绕候选人最近一段任职经历安排初步沟通，重点了解本人负责的工作和可迁移的经验。",
    technical: candidate.skills?.length
      ? "相关经历涉及" + candidate.skills.join("、") + "。建议以实际交付项目为例，了解候选人如何选择方案及验证结果。"
      : "可以从最近一次项目交付入手，了解候选人承担的职责与具体成果。",
    team: "可进一步核实候选人在团队中的分工，区分本人承担的工作与团队共同完成的成果。",
    question: "请候选人选取与岗位最相关的一次经历，说明遇到的困难、本人采取的行动以及最终结果。",
    hr: "建议先了解候选人对本岗位的兴趣与下一阶段的职业方向，再安排业务沟通。",
  };
  const { focus: oldFocus, brief: oldBrief, scheduling } = previous || {};
  const focus = /团队|管理/.test(instruction) ? "team"
    : /技术|真机|业务|项目/.test(instruction) ? "technical"
    : /hr|人力|招聘/i.test(instruction) ? "hr" : oldFocus;
  const brief = /两句|一段|精简|简短|简版|缩短|压缩/.test(instruction)
    || (!/详细|展开|分点|完整|业务/.test(instruction) && oldBrief);
  const includeTiming = /不提到岗|去掉到岗|不要写到岗/.test(instruction) ? false
    : /到岗|交接/.test(instruction) || scheduling || focus === "hr";
  const keepIntro = previous && /保留.{0,4}(首段|开头|第一段)/.test(instruction);
  const intro = keepIntro ? previous.intro : focus === "hr" ? facts.hr : facts.reason;
  const priority = focus === "team" ? facts.team : facts.technical;
  const heading = focus === "team" ? "团队与交付经验"
    : focus === "technical" ? "技术与项目经历" : "相关经历";
  const followUp = includeTiming ? timing : facts.question;
  const concise = keepIntro ? intro : focus === "hr" ? facts.hr : priority.split("。")[0] + "。";
  const blocks = [
    { kind: "title", text: candidate.name + " · 候选人推荐报告" },
    { kind: "position", text: "推荐岗位：" + position.name },
    ...(profile ? [{ kind: "profile", text: profile }] : []),
    { kind: "heading", text: "推荐意见" },
    { kind: "text", text: brief ? concise + followUp : intro },
  ];
  if (!brief) {
    blocks.push(
      { kind: "heading", text: heading },
      { kind: "bullet", text: priority },
      ...(focus === "technical" ? [] : [{ kind: "bullet", text: focus === "team" ? facts.technical : facts.team }]),
      { kind: "heading", text: "建议进一步了解" },
      { kind: "text", text: focus === "hr" ? timing : facts.question },
    );
    if (includeTiming && focus !== "hr") blocks.push({ kind: "text", text: timing });
  }
  return { blocks, focus, brief, scheduling: includeTiming, intro };
}

export function existingReports(position, candidate) {
  const stored = sessionStorage.getItem(reportKey(position.id, candidate.id));
  if (stored) return JSON.parse(stored);
  if (position.id !== "position-vla" || candidate.id !== "candidate-linhao") return [];
  return [
    { ...sampleReport(position, candidate, "HR 简版"), date: "10:16" },
    { ...sampleReport(position, candidate), date: "10:28" },
  ];
}
