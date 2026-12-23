// 仅供点击原型使用；不把示例内容当作真实调研或真实招聘信号。
export const sampleJD = `岗位名称：机器人操作算法负责人
招聘公司：澄川机器人
工作地点：上海
年薪：80-120 万
学历：硕士
岗位职责
1. 带领机器人学习团队，把仓储混料抓取从实验室演示推进到产线交付。
2. 与产品、硬件团队确定工作节拍和传感器限制，负责策略训练、评测和真机部署。
3. 联合数据团队分析抓取失败的原因，将改进后的模型交给现场工程团队验收。
任职要求
1. 具有 8 年以上相关经验，有模仿学习或强化学习的项目经历。
2. 独立负责过机器人操作策略在真实设备上的部署，具备跨团队项目管理经验。`;

export const fields = {
  goal: "岗位定位",
  question: "建议向客户确认",
  upstream: "上游输入",
  output: "本岗交付",
  downstream: "下游协作方",
  partners: "协作与反馈",
  transfer: "可迁移背景",
  peers: "对标企业",
  level: "目标职级",
  culture: "文化偏好",
  soft: "软性和隐性要求",
  difficulty: "招聘难度",
  reason: "主要难点",
  appeal: "岗位吸引力",
  path: "找人顺序",
  targets: "建议挖猎的公司",
  keywords: "寻访关键词",
  jd: "岗位 JD",
  requirements: "招聘要求建议",
};
export const groups = {
  岗位解析: [
    "goal",
    "question",
    "upstream",
    "output",
    "downstream",
    "partners",
    "transfer",
    "peers",
    "level",
    "culture",
    "soft",
  ],
  招聘难度与找人建议: ["difficulty", "reason", "appeal", "path"],
  建议挖猎的公司: ["targets"],
  寻访关键词: ["keywords"],
};
export const production = {
  name: "禾序自动化",
  team: "上海 · 汽车零部件智能装配组",
  reason: "有混料抓取产线的量产交付经验。重点核实本人是否主导策略迭代，而非只做集成。",
  proof: "示例项目复盘 · 2026-11-12",
  excerpt: "装配组负责异形零件的抓取工位导入、节拍压测和异常回放。",
};
const robotics = {
  goal: "先找带队把机器人操作策略部署到真机、并对现场交付负责的人。",
  question: "首个项目更看重抓取成功率，还是连续运行时的节拍与稳定性？",
  upstream: "产品负责人给出任务场景和节拍目标，硬件团队明确传感器与控制接口的限制。",
  output: "带队训练与评测操作策略，完成真机部署，定位失败原因并交付可复现的结果。",
  downstream: "现场工程团队在目标设备上复测，按连续运行表现和任务成功率验收。",
  partners: "数据团队回收失败样本，算法团队复现问题，现场工程师验证新版本。",
  transfer: "自动驾驶决策团队有闭环验证经验，可迁移故障分析方法。需再核实机械臂控制与真实设备部署经历。",
  peers: "优先对标具备自研操作策略的机器人厂商，其次看做过非标抓取的智能制造团队。",
  level: "能决定技术路线并带队交付的算法负责人。确认管理范围，不直接套用大厂职级。",
  culture: "适应研发与现场共同迭代。可询问如何在实验效果和交付节点冲突时取舍。",
  soft: "能协调数据、硬件与算法团队。追问一次真机故障的跨团队定责和改进过程。",
  difficulty: "较高",
  reason: "策略研发、真机部署和带队交付需要同时具备。若人选不足，先与客户确认团队规模能否放宽。",
  appeal: "可以从模型验证跟到现场交付，适合希望掌握完整产品迭代过程的技术负责人。",
  path: "先看做过同类真机任务的负责人。若缺少带队人选，再扩到主导过跨团队项目的技术骨干。",
  targets: [
    {
      name: "灵跃科技",
      team: "机器人学习平台 · 操作策略组",
      reason: "覆盖训练、真机评测与部署。优先寻找直接负责交付的算法骨干。",
      proof: "示例技术分享 · 2026-11-28",
      excerpt: "操作策略组把多品类抓取策略部署到现场机械臂，并按失败样本分批回训。",
    },
    {
      name: "矩阵动力",
      team: "具身模型组 · 模仿学习方向",
      reason: "方法接近，重点核实是否离开仿真环境、在真实设备上验证过。",
      proof: "示例团队介绍 · 2026-10-16",
      excerpt: "团队研发基于示教数据的操作策略，目前已开展实验室真机验证。",
    },
    {
      name: "拓界机器人",
      team: "工业机器人 · 应用算法团队",
      reason: "熟悉非标工况。区分自研策略与直接使用供应商方案的项目。",
      proof: "示例岗位说明 · 日期不明",
      excerpt: "应用算法团队与集成工程师共同解决非标工件定位、抓取和节拍优化问题。",
    },
  ],
  keywords: [
    ["机器人操作", "真机部署", "先找同类项目，核实本人交付了哪一版策略。"],
    ["模仿学习", "机械臂", "同类负责人较少时，扩展到做过示教和真机验证的人选。"],
    ["决策规划", "闭环验证", "再看相邻背景，补确认真实控制环境和失败归因经验。"],
  ],
};
const sensor = {
  goal: "优先找做过触觉传感器原型验证和灵巧手联调的研发工程师。",
  question: "当前最急的是验证传感机理、执行标定，还是解决量产一致性？",
  upstream: "结构团队提供安装空间和受力条件，控制团队给出反馈时延要求。",
  output: "完成传感器选型、标定及样机试验，交付可复现的触觉信号。",
  downstream: "控制团队验证抓取力和防滑效果，整机团队复测稳定性。",
  partners: "测试人员回传漂移和失效工况，与研发共同复测。",
  transfer: "可看柔性传感器或汽车力控背景，核实小型化、响应速度和动态接触经验。",
  peers: "灵巧手厂商的触觉组和做力觉传感器的小型硬件团队。",
  level: "能独立验证样机的研发工程师，尚无直接管理要求。",
  culture: "核实跨硬件与算法团队联调的节奏。",
  soft: "请候选人说明一次信号漂移如何定位。",
  difficulty: "待判断",
  reason: "从原型到量产所需的经验不同，先确认项目阶段。",
  appeal: "可直接看到传感器对抓取表现的影响。",
  path: "先查灵巧手触觉研发，再找具备动态标定经验的传感器工程师。",
  targets: [
    {
      name: "知微感知",
      team: "触觉传感研发组",
      reason: "能从信号采集做到样机标定，需确认整机联调经验。",
      proof: "示例产品手册 · 2026-10-08",
      excerpt: "该组开发用于夹爪的柔性触觉阵列并负责样机测试。",
    },
  ],
  keywords: [
    ["灵巧手", "触觉感知", "核实整机联调。"],
    ["力传感器", "标定", "扩大到相邻场景，核实动态接触。"],
  ],
};
export function analysisSample(role) {
  const name = role.name || "本岗位";
  if (/灵巧手|触觉|传感器/.test(name)) return sensor;
  if (/视觉/.test(name))
    return {
      ...robotics,
      goal: "找能负责机器人视觉方案、完成相机与整机联调的算法骨干。",
      question: "是以物体识别为主，还是要对机械臂最终的抓取精度负责？",
      upstream: "产品提供被测物体与光照工况，硬件提供相机和算力条件。",
      output: "交付识别、定位与跟踪算法，以及端侧的精度和时延数据。",
      downstream: "控制团队接收目标坐标，在真机上验证定位误差。",
      transfer: "工业视觉检测可迁移，需核实动态场景和端侧部署经验。",
      level: "技术负责人，直接管理人数需核实。",
      difficulty: "待判断",
      reason: "团队管理是否必需、设备算力和精度目标仍需确认。",
      path: "从机器人视觉团队开始，必要时扩展到工业相机和三维检测团队。",
      targets: [robotics.targets[2]],
      keywords: [
        ["机器人视觉", "位姿估计", "核实真机联调。"],
        ["工业视觉", "三维定位", "核实动态场景。"],
      ],
    };
  if (/VLA/.test(name))
    return {
      ...robotics,
      goal: "先找把 VLA 策略部署到真机、主导过失败分析和迭代的算法负责人。",
      question: "第一项验收看算法突破，还是真机长时间稳定运行？",
      level: "核实本人对技术路线和交付结果的决定权，团队规模与管理范围需再确认。",
      keywords: [
        ["VLA", "真机部署", "核实本人是否参与过策略训练、实机评测和失败归因。"],
        ...robotics.keywords.slice(1),
      ],
    };
  if (/机器人操作|具身智能|抓取/.test(name)) return robotics;
  const skill = role.skills?.[0] || name;
  return {
    goal: "围绕" + name + "的核心交付找人，优先核实本人承担的职责和可验证的成果。",
    question: "入职后第一个项目由谁验收，交付到什么程度？",
    upstream: "向需求方核对业务目标、资源和现有约束。",
    output: "确认" + skill + "相关项目的责任范围和验收标准。",
    downstream: "由实际使用成果的业务方验证，具体验收人待确认。",
    partners: "核实交付后问题由哪个团队跟进。",
    transfer: "可先看服务同类业务的相邻岗位，核实本人负责的决策和关键成果。",
    peers: "优先核对产品阶段与客户群相似的团队。",
    level: "按决策权限、项目规模和带队范围核实。",
    culture: "工作方式待与用人方确认。",
    soft: "追问一次跨部门协作中的分歧及复盘。",
    difficulty: "待判断",
    reason: "缺少可比较的团队供给和招聘条件。",
    appeal: "向客户核实可独立负责的项目范围。",
    path: "先找同岗位，再按关键交付扩大到相邻团队。",
    targets: [],
    keywords: [[skill, "", "核实同类项目中承担的职责。"]],
  };
}

// 每组的最后一项是寻访目的，之前的项都是关键词，兼容已有的双词组合。
export const keywordText = (row) => row.slice(0, -1).filter(Boolean).join(" ");

export const exampleWish = "只补充上海做量产交付的团队，可以考虑汽车零部件背景，不改 JD。";
export function proposals(role, before, wish, includeJd) {
  const base = before ? { ...before } : analysisSample(role);
  if (!before) return { ...base, ...(wish || includeJd ? proposals(role, base, wish, includeJd) : {}) };
  const changes = {};
  if (/保持原样|无需调整|不做修改/.test(wish)) return changes;
  if (/关键词/.test(wish)) {
    changes.keywords = /量产|汽车/.test(wish)
      ? [
          ["汽车零部件", "量产导入", "核实本人负责的产线与批次稳定性。"],
          ...base.keywords.filter((row) => keywordText(row) !== "汽车零部件 量产导入"),
        ]
      : [...base.keywords].reverse();
  } else if (/标定执行|只做标定/.test(wish)) {
    changes.goal = "按验证方案执行传感器标定，跟踪误差和漂移，不负责技术路线。";
    changes.level = "独立执行标定的工程师，无直接管理要求。";
    changes.keywords = [["传感器", "标定", "核实批量标定和异常复测的具体动作。"]];
  } else if (/研究|原型|探索/.test(wish)) {
    changes.goal = "优先找独立完成过新方法探索和原型验证的人，要求能复现实验并解释失败原因。";
    changes.level = "能独立制定实验方案的研究骨干，管理范围另行核实。";
    changes.path = "优先联系做出可复现实验原型的研究团队，再看有产品预研经验的技术负责人。";
  } else if (/上海|量产|汽车/.test(wish)) {
    if (!/只改.*背景/.test(wish))
      changes.targets = [production, ...base.targets.filter((t) => t.name !== production.name)];
    if (!/只.*团队/.test(wish) || /背景/.test(wish))
      changes.transfer =
        "可看汽车零部件产线导入负责人。优先核实实际节拍、良率波动和批次稳定性整改，不把汽车行业经历当作硬要求。";
  } else {
    changes.goal = "优先考察" + role.name + "实际交付的结果，区分主导决策和协同执行。";
    changes.soft = "请候选人举例说明一次跨团队项目延期，如何取舍、争取资源并验证最后的效果。";
  }
  const bonus = "有跨团队项目交付和复盘经验优先。";
  if (includeJd && !/不改.*JD/i.test(wish) && !role.jd.includes(bonus))
    changes.jd = role.jd + "\n\n加分项\n" + bonus;
  return Object.fromEntries(
    Object.entries(changes).filter(([key, value]) => JSON.stringify(before[key]) !== JSON.stringify(value)),
  );
}
