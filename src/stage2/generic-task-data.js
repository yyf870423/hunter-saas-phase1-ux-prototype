// Two unrelated contents for the same page. Neither has its own card, question or detail view:
// each only provides text, fields, options and sources, which is all a new kind of work should have to provide.
export const genericContents = {
  single: {
    title: "记录林昊的面试情况",
    related: "星澜机器人 · 具身智能 VLA 算法负责人",
    goal: "把昨天和林昊的面试情况记下来，要点在附件里。",
    intro: "面试要点已经整理好，时间、面试官和结论都能从附件里确认。只有面试轮次没有写明，这个岗位的历史记录里也没有找到，需要请你选一下。",
    operation: "保存面试记录",
    detailTitle: "面试记录",
    question: {
      mode: "single",
      field: "round",
      title: "这次面试是第几轮？",
      description: "会写进面试记录。不确定可以暂不回答，轮次先空着。",
      options: [
        { value: "first", label: "技术一面", match: /一面|第一轮|首轮/ },
        { value: "second", label: "技术二面", match: /二面|第二轮/ },
        { value: "final", label: "负责人面", match: /负责人|终面|最后一轮/ },
      ],
    },
    items: [
      {
        id: "interview-linhao",
        name: "林昊",
        summary: "2026-12-23 14:00 · 视频面试",
        fields: [
          { key: "round", label: "面试轮次", say: ["轮次"], value: "" },
          { key: "time", label: "面试时间", say: ["时间"], value: "2026-12-23 14:00" },
          { key: "interviewer", label: "面试官", value: "周工（算法团队）" },
          { key: "result", label: "面试结论", say: ["结论"], value: "通过，建议进入下一轮" },
          { key: "feedback", label: "主要反馈", say: ["反馈"], value: "真机部署经验扎实，大规模训练的个人贡献还要追问" },
          { key: "next", label: "下一步", value: "本周内约下一轮时间" },
        ],
      },
    ],
    evidence: {
      title: "面试记录的来源",
      lead: "以下内容来自你上传的附件和这个岗位已有的记录。",
      rows: [
        { source: "附件：面试要点.docx", confidence: "已核对", finding: "写明面试时间、面试官、结论和主要反馈，没有写轮次。", freshness: "2026-12-24", openable: false },
        { source: "岗位流程记录", confidence: "已核对", finding: "林昊目前在面试阶段，没有更早的面试记录。", freshness: "2026-12-24", openable: false },
      ],
    },
  },
  batch: {
    title: "补充三家公司的资料",
    related: "公司资料",
    goal: "把星澜机器人、拓界机器人、穹顶智能和矩阵机器人的资料补一下。",
    intro: "四家公司都查过了，其中三家找到了可以核实的公开资料。能补的内容有三类，请选一下这次要写进去哪些。",
    operation: "更新公司资料",
    detailTitle: "公司资料补充",
    question: {
      mode: "multiple",
      pick: true,
      title: "这次补充哪些内容？",
      description: "可以选多项。暂不回答时，先按三类内容都补来整理，仍要你确认才会写入。",
      options: [
        { value: "direction", label: "主营方向", match: /主营|方向|业务/ },
        { value: "size", label: "团队规模", match: /团队|规模|人数/ },
        { value: "place", label: "研发地点", match: /地点|城市|在哪/ },
      ],
    },
    items: [
      { id: "xinglan", name: "星澜机器人", summary: "具身智能", fields: [
        { key: "direction", label: "主营方向", say: ["方向"], value: "双臂操作与工业装配" },
        { key: "size", label: "团队规模", say: ["规模"], value: "约 180 人" },
        { key: "place", label: "研发地点", say: ["地点"], value: "北京、苏州" },
      ] },
      { id: "tuojie", name: "拓界机器人", summary: "灵巧手", fields: [
        { key: "direction", label: "主营方向", say: ["方向"], value: "灵巧手与触觉传感" },
        { key: "size", label: "团队规模", say: ["规模"], value: "约 90 人" },
        { key: "place", label: "研发地点", say: ["地点"], value: "深圳" },
      ] },
      { id: "qiongding", name: "穹顶智能", summary: "机器人学习", fields: [
        { key: "direction", label: "主营方向", say: ["方向"], value: "机器人基础模型" },
        { key: "size", label: "团队规模", say: ["规模"], value: "约 60 人" },
        { key: "place", label: "研发地点", say: ["地点"], value: "上海" },
      ] },
    ],
    excluded: [{ name: "矩阵机器人", reason: "没有找到可以核实的公开资料" }],
    evidence: {
      title: "公司资料的来源",
      lead: "以下是本次整理用到的公开资料。",
      rows: [
        { source: "公司官网", confidence: "已核对", finding: "三家公司的主营方向和研发地点。", freshness: "2026-12-24", openable: false },
        { source: "公开招聘页面", confidence: "待核实", tone: "warning", finding: "团队规模按公开描述整理，没有逐人核对。", freshness: "2026-12-24", openable: false },
      ],
    },
  },
};
