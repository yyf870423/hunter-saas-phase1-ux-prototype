import { asAttachment } from "./attachment-demo";

const initialRecords = [
  {
    id: "record-1",
    title: "技术二面重点追问真机数据闭环",
    content:
      "面试官会沿着数据采集、失败样本回流、策略迭代和真机验证继续追问，不能只讲模型指标。建议候选人准备一个完整闭环案例，并明确个人负责的决策。",
    round: "二面",
    stageId: "interview-2",
    candidate: "林昊",
    candidateId: "candidate-linhao",
    date: "2026-08-29",
    source: "候选人推进记录 · 面试后回访",
    status: "仍适用",
    included: true,
    files: ["林昊-技术二面回访.md"],
  },
  {
    id: "record-2",
    title: "一面包含 20 分钟项目深挖",
    content:
      "一面总时长约 60 分钟，其中约 20 分钟围绕最近一个机器人项目展开。面试官重点区分候选人本人完成的工作、团队已有基础和最终量产结果。",
    round: "一面",
    stageId: "interview-1",
    candidate: "赵星羽",
    candidateId: "candidate-zhaoxingyu",
    date: "2026-08-25",
    source: "候选人推进记录 · 人工备注",
    status: "仍适用",
    included: true,
    files: [],
  },
  {
    id: "record-3",
    title: "团队管理问题需要准备具体数字",
    content:
      "管理岗位候选人会被追问团队规模、直接汇报人数、招聘与绩效责任，以及本人仍然参与技术决策的比例。只有“带过团队”的描述不够。",
    round: "终面",
    candidate: "陈楚宁",
    candidateId: "candidate-chenchuning",
    date: "2026-08-21",
    source: "猎头手动记录",
    status: "仍适用",
    included: true,
    files: [],
  },
  {
    id: "record-4",
    title: "系统设计题更关注取舍依据",
    content:
      "白板题不是要求唯一正确答案。面试官会连续改变算力、数据和上线周期条件，观察候选人是否能解释方案变化与取舍依据。",
    round: "二面",
    stageId: "interview-2",
    candidate: "周明远",
    candidateId: "candidate-zhoumingyuan",
    date: "2026-08-18",
    source: "候选人推进记录 · 面试后回访",
    status: "仍适用",
    included: true,
    files: ["系统设计题回忆.pdf"],
  },
  {
    id: "record-5",
    title: "原三轮技术面安排已停止使用",
    content:
      "早期流程为三轮技术面，客户在 8 月调整为两轮技术面加负责人终面。此记录仅保留历史依据，不应继续写入候选人指南。",
    round: "综合记录",
    candidate: "",
    candidateId: "",
    date: "2026-07-12",
    source: "客户沟通记录",
    status: "已失效",
    included: false,
    files: [],
  },
  {
    id: "record-6",
    title: "英文交流比例可能随面试官变化",
    content:
      "两位候选人反馈不同：一位全程中文，另一位有约 10 分钟英文项目交流。当前证据不足以判断是否为固定环节，发送指南时应标记为可能发生。",
    round: "一面",
    stageId: "interview-1",
    candidate: "",
    candidateId: "",
    date: "2026-08-27",
    source: "两条候选人回访合并",
    status: "已失效",
    included: false,
    files: [],
  },
  {
    id: "record-7",
    title: "新增机器人数据质量追问",
    content:
      "技术二面新增了数据质量追问，重点包括脏数据比例、失败样本定义和人工标注成本。候选人应准备真实项目中的数据治理方法与成本取舍。",
    round: "二面",
    stageId: "interview-2",
    candidate: "赵星羽",
    candidateId: "candidate-zhaoxingyu",
    date: "2026-08-31",
    source: "候选人推进记录 · 面试后回访",
    status: "仍适用",
    included: false,
    files: [],
  },
  {
    id: "record-8",
    title: "负责人终面关注跨团队推动",
    content:
      "负责人终面会重点考察跨团队推动能力。候选人应准备一个涉及硬件、数据和算法团队协作的交付案例，说明冲突处理和最终结果。",
    round: "终面",
    candidate: "林昊",
    candidateId: "candidate-linhao",
    date: "2026-08-30",
    source: "候选人推进记录 · 面试后回访",
    status: "仍适用",
    included: false,
    files: [],
  },
];


export function sampleRecords(position, scenario) {
  if (scenario === "jd" || position.id !== "position-vla") return [];
  const records = initialRecords.map(item => ({ ...item, files: item.files.map(asAttachment) }));
  if (scenario === "partial") {
    records[0].files.push({ key: "missing", name: "面试安排扫描件.pdf", type: "扫描件", unreadable: true });
  }
  return records;
}

export function guideSources(records) {
  const active = records.filter(r => r.status === "仍适用");
  const missing = active.flatMap(r => r.files.filter(f => f.unreadable).map(f => f.name));
  const usable = active.filter(r => r.content.trim() || r.files.some(f => !f.unreadable));
  return {
    missing,
    // Only the exact fictional notice can add this detail to the demo.
    notice: usable.some(r => r.content.trim() === "技术二面为线上 45 分钟"),
    ids: usable.filter(r => initialRecords.some(seed => seed.id === r.id && seed.content === r.content)).map(r => r.id),
    attachments: usable.reduce((n, r) => n + r.files.filter(f => !f.unreadable).length, 0),
    records: usable.length,
  };
}

// Controlled fictitious examples. No model, uploaded text or internal note is exported.
function exampleSections(position, { ids, notice }) {
  const vla = position.id === "position-vla";
  const topics = position.skills?.join("、") || position.name;
  const first = ids.includes("record-2");
  const second = ids.includes("record-1");
  const manager = ids.includes("record-8");
  const agenda = [
    notice && "技术二面为线上面试，预计 45 分钟。请提前确认会议链接，检查网络和麦克风。",
    first && "过往一面约 60 分钟，其中约 20 分钟会围绕一个近期项目展开。请以本次邀约为准。",
    second && "以往二面常从真机数据闭环切入，建议带着一个失败样本的完整处理过程来谈。",
    manager && "负责人终面可重点准备跨团队交付的例子，说明遇到分歧时如何协调资源。",
  ].filter(Boolean);
  return [
    { title: "岗位的核心挑战", lines: [vla
      ? "把视觉、语言和动作模型用到真实机器人的操作任务中。除了展示算法效果，还要讲清从数据采集、训练、评测到真机部署的完整路径。"
      : "围绕" + topics + "，准备一个从方案设计、验证到工程交付的真实项目。"] },
    ...(agenda.length ? [{ title: "面试流程参考", lines: agenda }] : []),
    { title: "建议重点准备", lines: vla ? [
      "真机部署：挑一个仿真表现不错、上机却失效的案例。怎样排除硬件差异？改动前后，在同一工况下成功率和延迟有什么变化？",
      "团队带领：准备一次技术路线分歧。交代备选方案、你的判断依据，以及你如何让算法与硬件团队共同验证结论。",
      ...(ids.includes("record-3") ? ["团队培养：回顾一次你带领同事独立交付关键模块的经历，说明如何设定质量标准并检查结果。"] : []),
      ...(ids.includes("record-7") ? ["数据质量：怎样定义失败样本？举例说明筛选标准如何影响标注成本和下一版策略的表现。"] : []),
    ] : ["项目交付：哪些环节由你直接负责？遇到的关键约束是什么？用一组可比较的数据解释方案取舍。"] },
    { title: "表达时请注意", lines: [
      "区分团队原有成果与你的个人贡献。数字要说明场景和统计口径，涉及保密信息可用相对变化说明。",
      ...(ids.includes("record-4") ? ["如果算力预算减半，原方案哪些环节要调整？用一次真实决策说明你保留了什么、舍弃了什么。"] : []),
    ] },
    { title: "建议反问", lines: [vla
      ? "团队目前最希望改善的是数据闭环效率，还是实际部署的稳定性？入职前三个月，怎样判断这项工作有进展？"
      : "目前最影响这类项目交付的环节是什么？入职三个月后，团队会如何衡量成果？"] },
    { title: "面试前后", lines: ["提前准备一份可公开的项目复盘，核对最新邀约。面试后把仍有疑问的职责范围和下一步安排与猎头沟通。"] },
  ];
}

function revise(position, previous, current, text) {
  const sections = structuredClone(previous?.sections ?? current);
  if (previous) {
    // Keep earlier edits, but remove sample facts that no longer have an active source.
    const original = exampleSections(position, previous.sources);
    for (const section of sections) {
      const oldLines = original.find(item => item.title === section.title)?.lines ?? [];
      const applicable = current.find(item => item.title === section.title)?.lines ?? [];
      section.lines = section.lines.filter(line => !oldLines.includes(line) || applicable.includes(line));
    }
    const oldAgenda = sections.findIndex(s => s.title === "面试流程参考");
    const agenda = current.find(s => s.title === "面试流程参考");
    if (oldAgenda !== -1) sections.splice(oldAgenda, 1);
    if (agenda) sections.splice(1, 0, agenda);
  }
  const focus = sections.find(s => s.title === "建议重点准备");
  const ask = sections.find(s => s.title === "建议反问");
  if (/精简|简短|简洁|缩短|压缩/.test(text)) {
    for (const item of sections.slice(1)) item.lines = item.lines.slice(0, 1);
  }
  if (/故障|定位|排查/.test(text)) {
    focus.lines = ["故障定位：选一次现场异常，交代发生时的负载和节拍。你如何排查机械、传感和控制环节？修复后又怎样验证没有引入新问题？", ...focus.lines.filter(l => !l.startsWith("故障定位"))];
  }
  if (/个人|贡献|负责部分/.test(text)) {
    focus.lines = ["个人贡献：哪一个决定是你亲自拍板的？如果没有这项改变，结果会怎样？用前后对照说明它对交付的影响。", ...focus.lines.filter(l => !l.startsWith("个人贡献"))];
  }
  if (/反问|提问/.test(text)) {
    ask.lines = ["团队用什么标准判断一次交付真正解决了现场问题？谁负责最终验收？", "当研发目标和项目周期发生冲突时，这个岗位有哪些决策权？"];
  }
  return sections;
}

export function exampleGuide(position, sources, version, previous, request, createdAt) {
  const current = exampleSections(position, sources);
  const sections = previous || request?.trim() ? revise(position, previous, current, request) : current;
  const title = position.name + " · 面试准备指南";
  return {
    version, title, createdAt: createdAt || new Date().toLocaleString("zh-CN", { hour12: false }),
    base: previous?.version,
    fileName: position.name.replace(/\s/g, "") + "-面试指南-" + version + ".md",
    sources, sections,
    markdown: ["# " + title, ...sections.map(s => "## " + s.title + "\n\n" + s.lines.map(l => "- " + l).join("\n"))].join("\n\n"),
  };
}

export function sampleGuides(position, scenario) {
  if (scenario === "jd" || position.id !== "position-vla") return [];
  const records = sampleRecords(position, "regular");
  if (scenario === "long") {
    const sources = guideSources(records);
    return Array.from({ length: 24 }, (_, index) =>
      exampleGuide(position, sources, "v" + (24 - index), null, "",
        "2026-09-01 " + (20 - Math.floor(index / 6)) + ":" + (50 - (index % 6) * 10).toString().padStart(2, "0")));
  }
  return [4, 3, 2].map((count, i) => exampleGuide(position,
    guideSources(records.slice(0, count)),
    "v" + (3 - i), null, "", ["2026-08-29 17:40", "2026-08-22 11:16", "2026-08-15 16:08"][i]));
}
