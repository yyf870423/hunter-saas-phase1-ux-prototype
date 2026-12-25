import { candidateNames, libraryWorks, unitAliases } from "./publication-library-data.js";
import { professionalDirections, publicationIndustries } from "./publication-vocabulary.js";

// 【原型说明】正式产品由模型把一句话换成条件，再由代码按固定词典校验；这里用本地规则模拟同样的结果。
const currentYear = 2026;

// “顶会”按固定名单算，不含期刊和预印本。
const topVenues = ["AAAI", "ACL", "ASPLOS", "CoRL", "CVPR", "ECCV", "EMNLP", "ICCV", "ICLR", "ICML", "ICRA", "IJCAI", "IROS", "KDD", "MLSys", "NeurIPS", "OSDI", "RSS", "SIGIR", "SOSP"];
// 从公开号判断：U 是实用新型，B 是已授权的发明，A 是还在申请的发明。
const patentTypeOptions = ["发明专利", "已授权的发明", "实用新型"];
const venueOptions = ["顶会", ...topVenues, "arXiv", "Nature Energy", "Science Robotics"];

// [说法, 对应的专业方向, 比专业方向更细的词]
const topics = [
  [/抓取|抓握|grasp/i, ["机器人操作"], ["抓取", "grasp"]],
  [/灵巧手|dexterous/i, ["机器人操作", "机械结构与传动"], ["灵巧", "dexterous"]],
  [/具身智能|具身|VLA|机器人学习/i, ["机器人学习", "机器人操作"], []],
  [/人形|双足|足式/, ["机器人动力学与控制"], []],
  [/推理加速|推理优化|模型推理|推理性能|量化/, ["模型推理系统", "模型压缩与高效学习"], []],
  [/后训练|强化微调|RLHF/i, ["大模型后训练"], []],
  [/智能体|agent/i, ["智能体架构与协同"], []],
  [/感知/, ["机器人感知", "三维视觉与空间感知"], []],
  [/触觉/, ["触觉感知与交互"], []],
  [/仿真|sim2real/i, ["机器人仿真与迁移"], []],
  [/世界模型/, ["世界模型"], []],
  [/电池|电解液|储能/, ["电化学与储能"], []],
  [/散热|热管理/, ["传热与热管理"], []],
];

const unsupportedTerms = [
  [/(北京|上海|深圳|杭州|广州|苏州|国内|海外|美国)的?(团队|公司|实验室|高校)?/, "团队所在地"],
  [/被引|引用/, "被引次数"],
  [/授权有效|有效期|法律状态|是否有效|已失效/, "法律状态"],
  [/通讯作者|通讯/, "通讯作者"],
];

const filler = /我想看|我想找|想看|想找|帮我找|帮我看|给我|找一下|看看|有没有|相关的?|方面的?|方向的?|领域的?|做|的?(论文|专利|文章|文献)|(和|与|以及)(论文|专利)|最好|只要|只看|作者是|上面?(?=的|\s|$)|的|高|是/g;
const yearText = /今年|(近|最近)\s*([一二两三四五六七八九十\d]+)\s*年|(20\d{2})\s*年?\s*(以后|之后|以来|至今|起)|(20\d{2})\s*[-—到至]\s*(20\d{2})\s*年?|(20\d{2})\s*年/;
const chineseNumbers = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
const unique = (items) => [...new Set(items)];

export const emptyConditions = () => ({
  directions: [], industries: [], from: null, to: null, venues: [], patentTypes: [], units: [], people: [], firstAuthor: false,
  keywords: [], mustInclude: false, also: [], excludes: [],
});

export const hasConditions = (conditions) =>
  ["directions", "industries", "venues", "patentTypes", "units", "people", "keywords"].some((key) => conditions[key].length) ||
  Boolean(conditions.from);

function parseYears(text) {
  const match = text.match(yearText);
  if (!match) return { from: null, to: null };
  if (match[0] === "今年") return { from: currentYear, to: currentYear };
  if (match[2]) return { from: currentYear - (chineseNumbers[match[2]] || Number(match[2])) + 1, to: currentYear };
  if (match[3]) return { from: Number(match[3]) + (/以后|之后/.test(match[4]) ? 1 : 0), to: currentYear };
  if (match[5]) return { from: Number(match[5]), to: Number(match[6]) };
  return { from: Number(match[7]), to: Number(match[7]) };
}

export function parseScopeSentence(sentence, kind) {
  const conditions = { ...emptyConditions(), ...parseYears(sentence) };
  let rest = sentence.replace(yearText, " ");
  const avoided = rest.match(/(?:不要|别要|不看|排除|去掉)\s*([^，。,；;]+)/);
  if (avoided) {
    rest = rest.replace(avoided[0], " ");
    conditions.excludes = avoided[1].split(/[、和与]/).map((word) => word.replace(/(类|方面)?的?(论文|专利|文章)?了?$/, "").trim()).filter(Boolean)
      .flatMap((word) => (word === "综述" ? ["综述", "survey", "review"] : [word]));
  }
  conditions.venues = venueOptions.filter((name) => (name === "顶会" ? /顶会|顶级会议/.test(rest) : new RegExp(`(^|[^a-z])${name}([^a-z]|$)`, "i").test(rest)));
  conditions.firstAuthor = /一作|第一作者|第一发明人/.test(rest);
  conditions.patentTypes = [/实用新型/.test(rest) && "实用新型", /(已经?|获得?)授权|授权的/.test(rest) ? "已授权的发明" : /发明专利/.test(rest) && "发明专利"].filter(Boolean);
  rest = rest.replace(/实用新型|(已经?|获得?)授权的?|授权的|发明专利/g, " ");
  rest = rest.replace(/顶会|顶级会议|共同一作|一作|第一作者|第一发明人/g, " ");
  for (const name of conditions.venues) rest = rest.replace(new RegExp(name, "i"), " ");
  const said = [/论文|文章|文献/.test(sentence) && "papers", /专利/.test(sentence) && "patents"].filter(Boolean);
  // “相关专利也一起加上”是两样都要；只说到另一类，就找另一类。
  const kinds = said.length === 1 && said[0] !== kind && /也|一起|顺便|还要/.test(sentence) ? ["papers", "patents"] : said.length ? said : [kind];

  for (const names of unitAliases) {
    const found = names.find((name) => rest.toLowerCase().includes(name.toLowerCase()));
    if (!found) continue;
    conditions.units.push(names[0]);
    rest = rest.replace(found, " ");
  }
  for (const names of Object.values(candidateNames)) {
    const found = names.find((name) => rest.includes(name));
    if (!found) continue;
    conditions.people.push(names[0]);
    rest = rest.replace(found, " ");
  }
  const unsupported = [];
  for (const [pattern, label] of unsupportedTerms) {
    if (!pattern.test(rest)) continue;
    unsupported.push(label);
    rest = rest.replace(pattern, " ");
  }
  const topicText = rest;
  for (const { level2 } of publicationIndustries)
    if (level2.length > 2 && topicText.includes(level2)) conditions.industries.push(level2);
  if (/自动驾驶/.test(topicText)) conditions.industries.push("自动驾驶");
  for (const name of professionalDirections) if (topicText.includes(name)) conditions.directions.push(name);
  for (const [pattern, directions, keywords] of topics) {
    if (!pattern.test(topicText)) continue;
    conditions.directions.push(...directions);
    conditions.keywords.push(...keywords);
  }
  for (const key of ["directions", "industries", "keywords"]) conditions[key] = unique(conditions[key]);

  const phrase = rest.replace(filler, " ").replace(/[，。、,.!！?？；;\s]+/g, " ").trim();
  const unmatched = /[\p{L}\p{N}]{2}/u.test(phrase) && !conditions.directions.length && !conditions.industries.length;
  if (unmatched) conditions.keywords = phrase.split(" ").slice(0, 4);
  conditions.mustInclude = Boolean(conditions.keywords.length);
  const name = (phrase.split(" ").find((word) => word.length > 1) || conditions.units[0] || conditions.people[0] || conditions.venues[0] || conditions.directions[0] || "").slice(0, 14);
  return { name, conditions, unsupported, unmatched, kinds };
}

const unitNames = (unit) => unitAliases.find((names) => names.includes(unit)) || [unit];
const personNames = (person) => Object.values(candidateNames).find((names) => names.includes(person)) || [person];
const contains = (text, word) => text.toLowerCase().includes(word.toLowerCase());
const workText = (work) => `${work.title} ${work.titleZh || ""} ${work.summary || ""}`;
export const workPeople = (work) => work.authors || work.inventors || [];
export const workUnits = (work) => work.institutions || (work.applicant ? [work.applicant] : []);

export function matchesConditions(work, conditions) {
  if (!hasConditions(conditions)) return false;
  const { directions, industries, from, to, venues, patentTypes, units, people, firstAuthor, keywords, mustInclude, excludes } = conditions;
  const written = keywords.some((word) => contains(workText(work), word));
  // 有些作品没有专业方向，只能靠题目和摘要。
  if (directions.length) {
    const tagged = work.directions.some((name) => directions.includes(name));
    if (!tagged && !(!work.directions.length && written)) return false;
  }
  if (keywords.length && (mustInclude || !directions.length) && !written) return false;
  if (industries.length && !work.industries.some((name) => industries.includes(name))) return false;
  if (patentTypes.length && work.kind === "patents" && !patentTypes.some((name) => (name === "已授权的发明" ? /B$/.test(work.publicationNo) : work.type === name))) return false;
  if (from && (work.year < from || work.year > (to || currentYear))) return false;
  if (venues.length && !venues.some((name) => (name === "顶会" ? topVenues.includes(work.venue) : work.venue === name))) return false;
  // 专利没有发明人单位，单位始终按申请人算。
  const signedUnits = firstAuthor && work.kind === "papers" ? work.authorships[0]?.[1] || [] : workUnits(work);
  const signedPeople = firstAuthor ? workPeople(work).slice(0, 1) : workPeople(work);
  if (units.length && !units.some((unit) => unitNames(unit).some((name) => signedUnits.some((value) => contains(value, name))))) return false;
  if (people.length && !people.some((person) => personNames(person).some((name) => signedPeople.includes(name)))) return false;
  // 不要的可以是词，也可以是单位；单位的中英文名都算。
  const described = [workText(work), ...work.directions, ...work.industries, ...workUnits(work)].join(" ");
  if (conditions.also?.some((word) => !contains(workText(work), word))) return false;
  if (excludes.some((word) => unitNames(word).some((name) => contains(described, name)))) return false;
  return true;
}

export const worksFor = (kind, conditions, works = libraryWorks) =>
  works[kind].filter((work) => matchesConditions(work, conditions));

export function sortWorks(works, conditions, links) {
  const related = new Set(links.filter((item) => item.status !== "rejected").map((item) => item.workId));
  const score = (work) => {
    if (!conditions) return 0;
    const direction = work.directions.filter((name) => conditions.directions.includes(name)).length;
    const title = conditions.keywords.some((word) => contains(`${work.title} ${work.titleZh || ""}`, word)) ? 3 : 0;
    return direction + title;
  };
  return [...works].sort((a, b) =>
    Number(related.has(b.id)) - Number(related.has(a.id)) || score(b) - score(a) || b.year - a.year);
}

export const yearLabel = ({ from, to }) => (!from ? "" : from === to ? `${from} 年` : `${from}—${to} 年`);

export function describeConditions(conditions) {
  return [
    conditions.directions.join("、"),
    conditions.industries.length ? `行业：${conditions.industries.join("、")}` : "",
    yearLabel(conditions),
    conditions.venues.join("、"),
    conditions.patentTypes.join("、"),
    [...conditions.units, ...conditions.people].join("、") + (conditions.firstAuthor && conditions.units.length + conditions.people.length ? "（第一作者）" : ""),
    conditions.keywords.length
      ? `${conditions.mustInclude ? "写到" : "优先"}${conditions.keywords.map((word) => `“${word}”`).join("或")}`
      : "",
    conditions.also?.length ? `也要写到${conditions.also.map((word) => `“${word}”`).join("")}` : "",
    conditions.excludes.length ? `不要${conditions.excludes.map((word) => `“${word}”`).join("")}` : "",
  ].filter(Boolean).join(" · ");
}

const candidateUnits = {
  "candidate-linhao": ["拓界机器人", "上海人工智能实验室"], "candidate-zhaoxingyu": ["星澜机器人"], "candidate-chenchuning": ["灵跃科技"],
  "candidate-zhoumingyuan": ["穹顶智能"], "candidate-chensong": ["小鹏汽车"], "candidate-hewenting": ["上海人工智能实验室"],
  "candidate-wangyi": ["星澜机器人"], "candidate-sunran": ["达摩院"], "candidate-gaoyuan": ["腾讯"], "candidate-liangchen": ["银河通用"],
  "candidate-qianmo": ["华为"], "candidate-dengxin": ["大疆"], "candidate-guowei": ["地平线"],
};
/** 单独保存的作品也和候选人比对：姓名和任职单位都对得上才关联，只有姓名相同的不提示。 */
export function autoLinks(work) {
  return workPeople(work).flatMap((person) => {
    const [candidateId, names] = Object.entries(candidateNames).find(([, value]) => value.includes(person)) || [];
    const signed = work.kind === "patents" ? [work.applicant] : work.authorships.find(([name]) => name === person)?.[1] || [];
    const unit = (candidateUnits[candidateId] || []).find((one) => unitNames(one).some((name) => signed.some((value) => contains(value, name))));
    return names && unit ? [{
      workId: work.id, person, candidateId, status: "linked", source: "auto",
      reason: `${work.kind === "patents" ? "申请人" : "署名单位"}和任职的${unit}一致`,
    }] : [];
  });
}

// 导入比对：先认编号，再认标题。不联网。
const cleanTitle = (value) => value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
export function readIdentifiers(kind, raw) {
  if (kind === "patents") {
    const compact = raw.replace(/[\s.]/g, "").toUpperCase();
    const number = compact.match(/(CN)?\d{9,13}[ABU]?/)?.[0] || "";
    return { number, title: raw.replace(/(CN)?\s*[\d.\s]{9,16}[ABUabu]?/i, "").trim() };
  }
  const doi = raw.match(/10\.\d{4,9}\/[^\s，,；;]+/)?.[0] || "";
  const arxiv = raw.replace(doi, "").match(/\d{4}\.\d{4,5}/)?.[0] || "";
  const title = raw.replace(doi, "").replace(/https?:\/\/\S+/g, "").replace(/arxiv:?/i, "").replace(/\d{4}\.\d{4,5}(v\d+)?/, "").trim();
  return { doi, arxiv, title };
}

export function matchImport(kind, raw, works = libraryWorks) {
  const found = readIdentifiers(kind, raw);
  const byNumber = works[kind].find((work) =>
    kind === "patents"
      ? found.number && [work.publicationNo, work.applicationNo].some((value) => value?.replace(/[\s.]/g, "").includes(found.number.replace(/^CN/, "")))
      : (found.doi && work.doi?.toLowerCase() === found.doi.toLowerCase()) || (found.arxiv && work.arxivId === found.arxiv));
  if (byNumber) return { result: "library", workId: byNumber.id, ...found };
  const hasNumber = Boolean(found.number || found.doi || found.arxiv);
  const byTitle = found.title && works[kind].find((work) => [work.title, work.titleZh].some((value) => value && cleanTitle(value) === cleanTitle(found.title)));
  if (byTitle) return { result: hasNumber ? "confirm" : "library", workId: byTitle.id, ...found };
  if (!found.title) return { result: "need-title", ...found };
  return { result: "private", ...found };
}
