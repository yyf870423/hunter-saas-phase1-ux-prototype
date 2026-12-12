// 【原型说明，正式实现不展示】原型里模拟“AI 补写岗位 JD”：正式实现由 Agent 判断和写作，代码核对。
// 规则（12-12 用户确认）：
// - 由 AI 判断输入属于哪一类：清楚完整的只整理；零散的改写；啰嗦的精写；缺职责或要求的扩写。
// - 用户写明的要求一条不少；AI 推断的能力只写成“优先”，放在加分项。
// - 没写明的学历、年限、薪资不写进 JD，只给建议值，用户点了采用才写入表单和 JD。
// 示例给出接近真实的内容；自己输入的内容套用通用模板。

import { locationCities } from "./data";
import { draftFromJd, tidyJd } from "./position-jd-parse";

/** 新建岗位时保存的用户原文，岗位详情的“版本历史”里可以查看。 */
export const JD_SOURCE_LABEL = "用户写的原文";

const REQUIREMENTS = "任职要求";
const OVERVIEW = "岗位概述";
const DUTIES = "岗位职责";
const PLUS = "加分项";

/* ---------- JD 文字与分段互转 ---------- */

export function jdSections(text) {
  const sections = [];
  for (const line of String(text || "").split("\n").map((item) => item.trim()).filter(Boolean)) {
    const heading = line.match(/^(岗位概述|岗位职责|任职要求|加分项)[:：]?$/)?.[1];
    if (heading) sections.push({ title: heading, lines: [] });
    else {
      if (!sections.length) sections.push({ title: "", lines: [] });
      sections.at(-1).lines.push(line.replace(/^\d{1,2}[.、．]\s*/, ""));
    }
  }
  return sections;
}

export function jdText(sections) {
  return sections.filter((section) => section.lines.length).map(({ title, lines }) =>
    [title && `${title}：`, ...lines.map((line, index) => (title && title !== OVERVIEW ? `${index + 1}. ${line}` : line))].filter(Boolean).join("\n")).join("\n\n");
}

function editSection(text, title, change) {
  const sections = jdSections(text);
  const section = sections.find((item) => item.title === title);
  if (section) section.lines = change(section.lines);
  else if (title === OVERVIEW) sections.unshift({ title, lines: change([]) });
  else sections.push({ title, lines: change([]) });
  return jdText(sections);
}

export const addJdLine = (text, title, line) => editSection(text, title, (lines) => (lines.includes(line) ? lines : [...lines, line]));
export const removeJdLine = (text, title, line) => editSection(text, title, (lines) => lines.filter((item) => item !== line));

/* ---------- 示例 ---------- */

const suggestYears = (years, role) => ({ id: "experience", text: `没写工作年限，同类岗位一般要求 ${years} 年以上。`,
  suggest: { field: "experience", value: `${years} 年以上`, title: REQUIREMENTS, line: `${years} 年以上${role}相关工作经验。` } });
const suggestDegree = (level) => ({ id: "education", text: `没写学历要求，同类岗位多数要求${level}。`,
  suggest: { field: "education", value: level, title: REQUIREMENTS, line: `${level}及以上学历。` } });
const chooseFocus = (text, options) => ({ id: "focus", text, options: options.map((label) => ({ label, title: OVERVIEW, line: `重点方向：${label}。` })) });

export const JD_EXAMPLES = [
  {
    label: "一句话需求",
    source: "视觉算法负责人，上海，做机器人的，最好带过团队",
    fields: { name: "视觉算法负责人", location: "上海" },
    mode: "expand",
    jd: [
      { title: OVERVIEW, lines: ["负责机器人视觉算法方向的技术方案和团队，把视觉感知能力做进机器人产品。"] },
      { title: DUTIES, lines: ["制定机器人视觉算法的技术路线和研发计划。", "带领算法团队按计划交付，做好任务拆解和技术把关。",
        "负责目标检测、识别、定位、跟踪等感知算法的设计、开发和优化。", "推动算法在机器人上落地，解决实时性、稳定性和算力占用问题。",
        "与硬件、控制、产品团队协作，完成系统集成和联调。", "建立数据和评测体系，持续提升算法效果。"] },
      { title: REQUIREMENTS, lines: ["有视觉算法研发经验，做过机器人相关项目。", "带过团队的优先。"] },
      { title: PLUS, lines: ["熟悉 3D 视觉、位姿估计、SLAM 或多传感器融合的优先。", "熟悉 C++、Python 和主流深度学习框架的优先。",
        "有嵌入式或边缘端部署、模型加速经验的优先。", "有具身智能、机械臂或移动机器人项目经验的优先。"] },
    ],
    questions: [chooseFocus("做的是哪类机器人？", ["人形机器人", "机械臂", "移动机器人"]), suggestYears(5, "视觉算法"), suggestDegree("硕士")],
  },
  {
    label: "口述需求",
    source: "客户想找个搞灵巧手的，要懂触觉，硕士以上，35岁以下，钱好说，急",
    fields: { name: "灵巧手研发工程师", education: "硕士", note: "客户口述：急招；薪资可谈。" },
    mode: "expand",
    jd: [
      { title: OVERVIEW, lines: ["负责灵巧手方向的研发，围绕触觉感知提升机器人的抓取和精细操作能力。"] },
      { title: DUTIES, lines: ["参与灵巧手方案设计和样机研发，推动机构、驱动、传感和控制协同。", "负责触觉传感的方案选型、标定和信号处理。",
        "把触觉信息用于抓取、滑移检测和力控，提升操作成功率。", "搭建测试平台，完成性能评估和迭代优化。", "与硬件、算法、软件团队协作，推动方案落地。"] },
      { title: REQUIREMENTS, lines: ["硕士及以上学历。", "有灵巧手相关研发经验。", "懂触觉传感。"] },
      { title: PLUS, lines: ["熟悉视触觉、压阻、电容等至少一类触觉传感技术的优先。", "有抓取规划、力控或强化学习项目经验的优先。", "有从 0 到 1 做出灵巧手样机或产品经验的优先。"] },
    ],
    questions: [chooseFocus("更偏哪个方向？", ["机械结构", "触觉传感", "控制算法", "系统集成"]), suggestYears(3, "灵巧手")],
    note: "“急”和“钱好说”已放到用户备注，年龄要求没有写入。",
  },
  {
    label: "只有岗位名称",
    source: "具身智能数据平台产品经理",
    fields: { name: "具身智能数据平台产品经理" },
    mode: "expand",
    jd: [
      { title: OVERVIEW, lines: ["负责具身智能数据平台的产品规划和落地，为算法团队稳定提供高质量、可追溯的训练数据。"] },
      { title: DUTIES, lines: ["负责数据平台的产品规划、需求分析和版本计划。", "梳理真机采集、遥操作、仿真合成等场景的业务流程，统一数据规范。",
        "设计数据接入、清洗、标注、质检、检索和版本管理功能。", "与算法团队协作，支撑训练数据的交付和迭代。", "制定数据质量标准，跟踪平台使用效果并持续优化。"] },
      { title: REQUIREMENTS, lines: ["有产品经理工作经验，能独立推进数据平台类产品。"] },
      { title: PLUS, lines: ["做过机器人或自动驾驶数据平台、标注平台的优先。", "了解模仿学习、强化学习等算法对训练数据需求的优先。", "有从 0 到 1 搭建平台经验的优先。"] },
    ],
    questions: [chooseFocus("平台更侧重哪一段？", ["数据采集", "标注质检", "训练评测"]), suggestYears(3, "产品"), suggestDegree("本科")],
  },
  {
    label: "零散的 JD",
    source: "招个强化学习工程师，北京，主要做机器人抓取那块，仿真训练和真机部署都要会，平时要和硬件那边一起调，每周出实验结论。硕士以上，3年以上经验，要真的在真机上跑过，只做过仿真的不要。Isaac 或者 MuJoCo 至少熟一个，Python 必须好，C++ 会一点最好。50-80万。哦对了，还要能带一两个实习生。",
    fields: { name: "强化学习工程师", location: "北京", salary: "50-80万", experience: "3", education: "硕士" },
    mode: "rewrite",
    jd: [
      { title: OVERVIEW, lines: ["负责机器人抓取方向的强化学习算法，从仿真训练做到真机部署。"] },
      { title: DUTIES, lines: ["负责机器人抓取的仿真训练和真机部署。", "与硬件团队一起联调。", "每周输出实验结论。", "带 1–2 名实习生。"] },
      { title: REQUIREMENTS, lines: ["硕士及以上学历，3 年以上经验。", "必须有真机经验，只做过仿真的不考虑。", "Isaac 或 MuJoCo 至少熟悉一个。", "Python 能力必须扎实，会一些 C++ 更好。"] },
    ],
    questions: [],
  },
  {
    label: "啰嗦的 JD",
    source: `岗位名称：触觉传感算法工程师
工作地点：深圳
薪资范围：45-70万

我们是一家充满激情与梦想的机器人公司，致力于用科技改变世界，让每一个人都能享受到智能时代的美好生活。公司成立以来发展迅速，团队氛围扁平开放，在这里你将与一群优秀的伙伴并肩作战，共同见证行业的变革！

岗位职责：
1. 负责触觉传感器的信号处理算法开发，负责触觉信号相关算法的研发工作；
2. 负责触觉数据在抓取任务中的应用，把触觉数据用到机器人抓取中去；
3. 负责算法在嵌入式平台上的部署和优化，保证算法在嵌入式平台上稳定运行；
4. 积极主动，完成上级交办的其他工作。

任职要求：
1. 硕士及以上学历，3年以上工作经验；
2. 熟悉信号处理或机器学习，有触觉或力觉传感项目经验；
3. 熟练使用 Python 和 C++；
4. 接受每月不超过 5 天的出差。

福利待遇：
五险一金、带薪年假、节日礼品、下午茶、年度体检、团建旅游、弹性工作、免费健身房，更有丰厚的年终奖等你来拿！加入我们，一起创造未来！`,
    mode: "condense",
    jd: [
      { title: DUTIES, lines: ["负责触觉传感器的信号处理算法开发。", "把触觉数据用到机器人抓取任务中。", "负责算法在嵌入式平台上的部署和优化，保证稳定运行。"] },
      { title: REQUIREMENTS, lines: ["硕士及以上学历，3 年以上工作经验。", "熟悉信号处理或机器学习，有触觉或力觉传感项目经验。", "熟练使用 Python 和 C++。", "接受每月不超过 5 天的出差。"] },
    ],
    questions: [],
  },
  {
    label: "清楚的 JD",
    source: `岗位名称：机器人控制算法工程师
工作地点：上海
薪资范围：40-60万
岗位职责：1、负则机械臂运动控制算法开发；2、负责控制算法的仿真验证和真机调试；3、与硬件团队协作，定位并解决控制问题。
任职要求：1、硕士及以上学历，3年以上工作经念；2、熟悉 C++ 和 ROS；3、有机械臂真机调试经验。`,
    mode: "tidy",
  },
  { label: "看不出岗位", source: "你好，帮我看看这个", mode: "unrecognized" },
  {
    label: "补写失败",
    source: "触觉传感工程师，深圳",
    fields: { name: "触觉传感工程师", location: "深圳" },
    mode: "expand",
    failOnce: true,
    jd: [
      { title: OVERVIEW, lines: ["负责触觉传感方向的研发，为机器人提供稳定可靠的触觉感知能力。"] },
      { title: DUTIES, lines: ["负责触觉传感器的方案选型、标定和测试。", "负责触觉信号的采集和处理。", "与算法、硬件团队协作，推动触觉传感在机器人上的应用。"] },
      { title: REQUIREMENTS, lines: ["有触觉传感相关研发经验。"] },
      { title: PLUS, lines: ["熟悉压阻、电容或视触觉传感技术的优先。", "有灵巧手或机械臂项目经验的优先。"] },
    ],
    questions: [suggestYears(3, "触觉传感"), suggestDegree("硕士")],
  },
];

/* ---------- 第一步：填字段 ---------- */

const normalize = (value) => String(value || "").replace(/\s+/g, "");
const exampleOf = (source) => JD_EXAMPLES.find((item) => normalize(item.source) === normalize(source));
const isComplete = (source) => /职责|工作内容/.test(source) && /要求|资格/.test(source);

/** 几句要求里能直接认出来的字段；正式实现由模型抽取，再按原文核对。 */
function fieldsFromNotes(source) {
  const name = source.split(/[，,。；;\n]/)[0].replace(/^(?:客户)?(?:想|要|需要)?(?:招|找)(?:一个|个|一位|位)?/, "").trim();
  const draft = { name: name.slice(0, 40) };
  const city = locationCities.find((item) => source.includes(item));
  if (city) draft.location = city;
  const years = source.match(/(\d{1,2})\s*年/)?.[1];
  if (years) draft.experience = years;
  const level = source.match(/(博士|硕士|本科)(?!优先)/)?.[1];
  if (level) draft.education = level;
  return draft;
}

/**
 * 读输入：返回可填入表单的字段，以及 JD 是否需要 AI 继续写。
 * recognized 为 false 表示看不出是什么岗位，不填表单，留在输入页说明。
 */
export function readJdInput(source, companies) {
  const text = String(source || "").trim();
  const example = exampleOf(text);
  if (example?.mode === "unrecognized") return { recognized: false };
  if (example?.mode === "tidy" || (!example && isComplete(text)))
    return { recognized: true, mode: "tidy", ...draftFromJd(text, companies) };
  if (example && !example.fields) return { recognized: true, mode: example.mode, ...draftFromJd(text, companies) };
  return { recognized: true, mode: example?.mode || "expand", draft: { ...(example?.fields || fieldsFromNotes(text)), jd: text }, hints: {} };
}

/* ---------- 第二步：写 JD ---------- */

const failed = new Set();

function genericDraft(source) {
  const { name, location, education, experience } = fieldsFromNotes(source);
  const area = name.replace(/(?:高级|资深)?(?:工程师|负责人|经理|专家|总监|主管|研究员)$/, "") || name;
  const facts = source.split(/[，,。；;\n]/).map((item) => item.trim()).filter(Boolean).slice(1)
    .filter((item) => item !== location && !/\d\s*(?:年|万)|博士|硕士|本科|急|薪|钱/.test(item));
  const requirements = [...(education ? [`${education}及以上学历。`] : []), ...(experience ? [`${experience} 年以上相关工作经验。`] : []), ...facts.map((item) => `${item}。`)];
  return {
    mode: "expand",
    jd: jdText([
      { title: OVERVIEW, lines: [`负责${area}方向的工作，推动目标落地。`] },
      { title: DUTIES, lines: [`负责${area}方向的方案制定和执行。`, "推动关键问题的分析和解决，保证交付质量。", "与上下游团队协作，按计划完成目标。"] },
      { title: REQUIREMENTS, lines: requirements.length ? requirements : [`有${area}相关工作经验。`] },
      { title: PLUS, lines: ["有同行业项目经验的优先。", "有从 0 到 1 经验的优先。"] },
    ]),
    questions: [...(experience ? [] : [suggestYears(3, "")]), ...(education ? [] : [suggestDegree("本科")])],
  };
}

/** 写 JD：返回 { mode, jd, questions, note }；失败时抛错，由页面先用原文。 */
export function writeJd(source) {
  const example = exampleOf(source);
  if (!example?.jd) return genericDraft(source);
  if (example.failOnce && !failed.has(example.label)) {
    failed.add(example.label);
    throw new Error("JD_DRAFT_FAILED");
  }
  return { mode: example.mode, jd: jdText(example.jd), questions: example.questions, note: example.note };
}

/** 再次填入“补写失败”示例时重新演示失败。 */
export const resetJdDemo = () => failed.clear();

/**
 * 按用户一句话修改 JD。返回 { jd, fields }；看不懂或改不了时返回 null，JD 保持不变。
 * 用户在这句话里写明的硬条件（如“加上 5 年以上经验”）算用户确认的要求，同时写进表单。
 */
export function reviseJd(text, instruction) {
  const wish = instruction.trim();
  const years = wish.match(/(\d{1,2})\s*年/)?.[1];
  const level = wish.match(/(博士|硕士|本科)/)?.[1];
  if (years || level) {
    let jd = text;
    if (years) jd = addJdLine(jd, REQUIREMENTS, `${years} 年以上相关工作经验。`);
    if (level) jd = addJdLine(jd, REQUIREMENTS, `${level}及以上学历。`);
    return { jd, fields: { ...(years ? { experience: `${years} 年以上` } : {}), ...(level ? { education: level } : {}) } };
  }
  if (/精简|简短|短一点|太长/.test(wish)) {
    const jd = jdText(jdSections(text).map((section) => ({ ...section, lines: section.title === PLUS ? section.lines.slice(0, 2) : section.title === DUTIES ? section.lines.slice(0, 3) : section.lines })));
    return jd === text ? null : { jd, fields: {} };
  }
  const drop = wish.match(/(?:不要|去掉|删掉|删除)(?:写)?(.+)/)?.[1]?.replace(/(?:的|相关|职责|要求|内容|部分|那条|。)/g, "").trim();
  if (drop) {
    const words = drop.includes("管理") || drop.includes("团队") ? ["管理", "带领", "带过团队"] : [drop];
    const jd = jdText(jdSections(text).map((section) => ({ ...section, lines: section.lines.filter((line) => !words.some((word) => line.includes(word))) })));
    return jd === text ? null : { jd, fields: {} };
  }
  const focus = wish.match(/(?:更偏|偏向|侧重|重点是|偏)(.+)/)?.[1]?.replace(/(?:一点|一些|方向|[，,。].*)/g, "").trim();
  if (focus) return { jd: editSection(text, OVERVIEW, (lines) => [...lines.filter((line) => !line.startsWith("重点方向：")), `重点方向：${focus}。`]), fields: {} };
  return null;
}
