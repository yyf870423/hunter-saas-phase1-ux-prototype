// Local prototype only. The public sources and employment snippets are fictional.
export const samples = {
  single: { name: "澄川机器人", focus: "关注近一个月在招的机器人研发岗位、用人团队和招聘负责人。" },
  group: { name: "星澜科技集团", focus: "区分集团总部和旗下业务单元，了解近期扩招方向和对接人。" },
};

const teams = [
  [
    "机器人学习",
    ["VLA 算法工程师", "机器人学习研究员", "强化学习工程师", "仿真平台工程师"],
    "搭建多模态训练和评测流程，推动操作策略从仿真迁移到实机。",
    "熟悉 PyTorch，有机器人学习或多模态模型落地经验。",
  ],
  [
    "运动控制",
    ["全身控制工程师", "运动规划工程师", "伺服控制工程师", "嵌入式软件工程师"],
    "开发运动规划与控制模块，负责控制周期优化和整机联调。",
    "熟悉 C++、实时系统和控制算法，有实机调试经验。",
  ],
  [
    "感知与定位",
    ["三维视觉算法工程师", "SLAM 算法工程师", "传感器融合工程师", "视觉定位工程师"],
    "解决仓储环境中的定位、目标识别和复杂场景感知问题。",
    "有点云、多传感器标定或视觉定位工程经验。",
  ],
  [
    "数据平台",
    ["数据平台架构师", "数据采集工程师", "机器学习平台工程师", "数据质量工程师"],
    "搭建机器人训练数据闭环，支持回放、质检与实验追踪。",
    "有分布式存储、计算或数据治理经验。",
  ],
  [
    "产品交付",
    ["机器人产品经理", "行业解决方案经理", "测试开发工程师", "现场交付工程师"],
    "参与柔性产线应用从需求梳理到客户现场验收的全过程。",
    "熟悉自动化产线，能跨团队推动项目交付。",
  ],
];
const contacts = [
  ["安语桐", "技术招聘负责人", "招聘负责人", "talent"],
  ["方予川", "机器人学习负责人", "用人经理", "lab"],
  ["夏知遥", "交付团队 HRBP", "客户 HR", "people"],
];
const employers = ["星澜机器人", "灵跃科技", "星澜智造"];
export const normalize = (name = "") =>
  name.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
export const companyByName = (records, name) =>
  records.find((c) =>
    [c.name, ...(c.aliases || []), c.website].some(
      (label) => label && normalize(label) === normalize(name),
    ),
  );
export const liveCompanies = (state) =>
  state.companies.filter((c) => !state.deletedCompanies.includes(c.id));

const today = (days) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toLocaleDateString("sv-SE");
};
export function sampleReport(name, focus, company, records, scenario) {
  const group = name === samples.group.name;
  const known =
    group || name === samples.single.name || employers.includes(name) || name === "拓界机器人";
  const domain = group
    ? "xinglan.example"
    : name === samples.single.name
      ? "chengchuan.example"
      : company?.website?.replace(/^https?:\/\//, "").split("/")[0];
  const update = (company?.researchHistory?.length ?? 0) > 0;
  const relations = group
    ? employers.map((unit, i) => ({
        id: records.find((c) => c.name === unit)?.id,
        name: unit,
        kind: i ? "子公司" : "业务单元",
        evidence: name + "官网 · 业务布局",
        excerpt:
          i === 2
            ? "星澜智造负责柔性产线部署和产品交付，使用集团官网发布招聘信息。"
            : i
              ? "灵跃科技作为集团旗下子公司，负责智能硬件与灵巧操作产品。"
              : "集团机器人事业部以星澜机器人品牌独立运营，覆盖具身模型训练和整机研发。",
      }))
    : [];
  const owner = (i) => (!group ? name : i === 4 ? employers[2] : i < 3 ? employers[i % 2] : name);
  const city = group ? "北京" : company?.location?.split("、")[0] || "上海";
  const hq = group ? "北京、深圳" : city + "、苏州";
  const source = name + " · 企业官网";
  const fields = [
    ["name", "公司名称", name],
    ["website", "官网", company?.website || domain || ""],
    ...(group ? [["aliases", "同主体别名", ["星澜集团", "Xinglan Group"]]] : []),
    ["location", "总部与主要地点", hq],
    ["industries", "行业", ["具身智能与机器人", "工业自动化"]],
    [
      "intro",
      "公司简介",
      group
        ? "以具身智能和精密制造为核心，业务覆盖机器人研发、终端硬件和面向制造业的数据平台。"
        : name + "专注工业场景下的具身智能，面向汽车零部件及电子制造企业提供双臂机器人和柔性装配方案。",
    ],
    [
      "valueChain",
      "产业链定位",
      group
        ? "定位：机器人整机、智能硬件及工业数据平台。\n上游：自研控制系统，外采传感器与计算芯片。\n下游：为制造企业提供产线设备和数据服务。"
        : "定位：工业机器人整机制造与产线集成。\n上游：自研运动控制软件，外采伺服电机、减速器和工业相机。\n下游：为汽车零部件和电子制造企业提供装配、检测设备。",
    ],
    [
      "financing",
      "融资、上市与市值",
      group
        ? "集团未上市，最新融资金额未披露。"
        : update
          ? "近期完成 B 轮融资，新资金用于苏州交付中心扩建。"
          : "已完成 A 轮融资，资金主要用于样机量产和算法团队建设。",
    ],
    [
      "advantages",
      "公司优势与人才吸引点",
      "算法、控制与硬件团队在同一研发周期内联合验证，研究成果能直接进入真实产线。",
    ],
    ["benefits", "一般薪资与福利", "校招公告提及补充医疗保险和工作餐，未公开统一薪资区间。"],
    ["interview", "一般面试流程", "研发岗位校招：在线测评、技术面试、综合面试。社招流程未披露。"],
    [
      "bases",
      "Base 地点与业务",
      group
        ? "北京：集团总部与数据平台；深圳：智能硬件与产品交付。"
        : city + "：算法研发与产品设计；苏州：试制及交付。",
    ],
  ].map(([key, label, value]) => ({
    key,
    label,
    value,
    source: key === "financing" ? name + " · 融资公告"
      : ["benefits","interview"].includes(key) ? name + " · 校园招聘问答" : source,
    date: today(3),
    evidence: key === "valueChain" ? [
      { source: name + " · 公司介绍", date: today(3), excerpt: group
        ? "集团业务覆盖机器人整机、智能硬件及工业数据平台。"
        : "我们研发制造工业机器人整机，并为工厂提供产线集成服务。" },
      { source: "控制系统技术白皮书", date: today(21), excerpt: group
        ? "控制系统由集团研发团队自主开发。"
        : "从运动规划到多轴协同控制，核心软件由自有研发团队完成。" },
      { source: "年度采购公告 · 核心部件", date: today(47), excerpt: group
        ? "本次公开采购包含传感器和计算芯片。"
        : "采购品类包括伺服电机、精密减速器及工业相机，分别用于整机传动和视觉检测。" },
      { source: "智能制造应用案例", date: today(56), excerpt: group
        ? "通过产线设备和数据平台为制造企业提供服务。"
        : "汽车零部件装配线采用双臂机器人完成装配与质量检测。" },
      { source: "工业自动化展 · 参展企业专访", summary:true, excerpt: group
        ? "集团为制造企业提供工业数据服务。"
        : "面向电子制造工厂的自动检测设备在本次展会上亮相。" },
    ] : undefined,
  }));
  const jobs = teams.flatMap(([team, roles, work, skills], i) =>
    roles.map((title, j) => {
      const unit = owner(i),
        location = group
          ? unit === employers[1]
            ? "深圳"
            : i === 4
              ? "深圳"
              : "北京"
          : i === 4
            ? "苏州"
            : city;
      const role = update && i === 0 && j === 3 ? "多模态评测负责人" : title;
      const summary =
        "负责" + role.replace(/(工程师|经理|负责人|架构师|研究员)$/, "") + "方向的工作。" + work;
      return {
        id: "job-" + i + "-" + j,
        team: team + "团队招聘",
        owner: unit,
        title: role,
        location,
        summary,
        source: unit + (j === 3 ? " · 团队招聘动态" : " · 官方招聘页"),
        date: today(i * 4 + j + 1),
        jd:
          j === 3
            ? ""
            : "岗位职责\n" + summary + "\n\n任职要求\n" + skills + "\n\n工作地点：" + location,
      };
    }),
  );
  if (group) {
    const leads = [
      ["电机工程师", "深圳", "参与伺服电机选型、性能测试与驱动系统联调。"],
      ["PLC 工程师", "北京", "负责自动化产线的 PLC 编程、调试和验收。"],
    ];
    jobs.unshift(...leads.map(([title, location, summary], i) => ({
      id: "lead-" + i, team: "电机与自动化招聘", title, location, summary,
      source: name + " · 统一招聘页", date: today(i + 2), jd: "",
      owner: "", needsOwner: true,
    })));
  }
  const area = ["北京", "上海", "苏州", "深圳"].filter((c) => focus.includes(c));
  const featured = teams.filter(([team]) => focus.includes(team)).map(([team]) => team);
  const filtered = jobs.filter(
    (job) =>
      (!area.length || area.includes(job.location)) &&
      (!featured.length || featured.some((team) => job.team.startsWith(team))),
  );
  const people = contacts.map(([person, role, category, slug], i) => ({
    id: "contact-" + i,
    name: person,
    role,
    category,
    owner: owner([3, 0, 1][i]),
    source: i === 1 ? "技术团队访谈" : "招聘团队介绍",
    date: today(i + 2),
    email: i === 1 || !domain ? "" : slug + "@" + domain,
  }));
  const empty = scenario === "empty" || !known;
  return {
    id: crypto.randomUUID(),
    at: new Date().toISOString(),
    name,
    focus,
    fields: empty ? fields.slice(0, 1) : fields,
    relations: empty ? [] : relations,
    jobs: empty ? [] : filtered,
    contacts: empty ? [] : people,
    channel: empty || !domain ? "" : "jobs@" + domain,
    partial: scenario === "partial",
    empty,
    receipts: {},
  };
}

// Explicit review links work in a new browser without writing example runs into the user's local list.
export function previewResearch(state) {
  const records = liveCompanies(state);
  return [
    ["preview-jobs", samples.single.name, "关注近期研发和交付团队的招聘需求"],
    ["preview-update", "星澜机器人", "核对官网和已保存的公司资料，关注融资、福利与社招流程"],
    ["preview-group", samples.group.name, samples.group.focus],
    ["preview-motion", samples.single.name, "运动控制团队招聘"],
    ["preview-roles", "星澜机器人", "重点关注机器人学习团队招聘和研发基地"],
  ].map(([id,name,focus],i) => {
    const company=name==="星澜机器人"?records.find(c=>c.name===name):null;
    const report=sampleReport(name,focus,company,records);
    if(id==="preview-jobs"){
      for (const job of report.jobs) {
        if (["机器人学习团队招聘", "感知与定位团队招聘", "数据平台团队招聘"].includes(job.team)) {
          job.team = "算法与数据研发";
        } else if (job.title === "现场交付工程师") {
          job.team = "客户交付";
        } else if (job.team === "产品交付团队招聘") {
          job.team = "产品与测试";
        }
      }
    }
    if(id==="preview-update") report.fields=report.fields.filter(f=>!["benefits","financing"].includes(f.key));
    return {id,companyId:company?.id,preview:true,opened:true,status:"done",filed:i>0,reviewed:!!company,
      report:{...report,id,at:new Date(Date.now()-i*3600000).toISOString()}};
  });
}

// Extra local snippets reference only the prototype companies, never user records.
const demoPeople = [
  ["样例人才 A", "算法负责人", "上海", [[samples.single.name, "2024.06", null]]],
  ["样例人才 B", "仿真平台专家", "苏州", [[samples.single.name, "2021.03", "2024.08"]]],
  ["样例人才 C", "研发平台总监", "北京", [[samples.group.name, "2023.11", null]]],
  ["样例人才 F", "运营总监", "北京", [["星澜集团", "2023.01", null]]],
  [
    "样例人才 D",
    "产品经理",
    "深圳",
    [
      [samples.group.name, "2021.09", "2023.06"],
      ["灵跃科技", "2023.07", null],
    ],
  ],
  ["样例人才 E", "机器人研究员", "北京", [["星澜机器人", "2020.04", "2024.09"]]],
];
export function employees(candidates, names) {
  const rows = candidates
    .filter((c) => names.includes(c.company))
    .map((c) => ({ ...c, periods: [[c.company, "", null]] }));
  for (const [name, title, location, jobs] of demoPeople) {
    const periods = jobs.filter(([unit]) => names.includes(unit));
    if (periods.length) rows.push({ name, title, location, periods });
  }
  return rows;
}
