// 【原型说明，正式实现不展示】原型里模拟“AI 解析 JD”：正式实现由模型抽取。
// 抽取结果一律经过代码校验（validateParsedPosition）：合法的字段填进表单；
// 不合法的不填，字段保持“待确认”，并在字段下方说明 JD 原文和原因。

import { normalizeEducation } from "./education-policy";
import { locationCities } from "./data";
import { joinLocations, salaryRange, splitLocations, yearsValue } from "./field-validation";

const LABELED = (labels) => new RegExp(`(?:^|\\n)\\s*(?:${labels})\\s*[:：]\\s*([^\\n]+)`);

function pick(text, labels) {
  return text.match(LABELED(labels))?.[1]?.trim() || "";
}

/** 模拟模型输出：按 JD 原文抽取的字段，未经校验。 */
function extractFromJd(source) {
  const firstLine = source.split("\n").map((line) => line.trim()).find(Boolean) || "";
  return {
    name: pick(source, "岗位名称|职位名称|岗位|职位") || (firstLine.length <= 40 ? firstLine : ""),
    company: pick(source, "招聘公司|公司名称|公司"),
    location: pick(source, "工作地点|地点|城市|Base|base"),
    salary: pick(source, "薪资范围|薪资|薪酬|年薪|月薪"),
    experience: source.match(/(\d+(?:\.\d+)?)\s*年(?:以上|及以上)?(?:工作|相关)?经验/)?.[1] || pick(source, "工作年限|经验要求|年限"),
    // 只认写明的学历要求（“博士优先”不是门槛）。
    education: pick(source, "学历要求|学历") || source.match(/(博士|硕士|本科|大专|专科)(?:及以上)?学历/)?.[1] || "",
  };
}

/**
 * 校验模型抽取的字段，返回可填入表单的草稿和字段说明（hints）。
 * 规则与表单即时校验相同（field-validation.js）；地点必须能对上城市目录，学历必须能对上表单选项。
 */
export function validateParsedPosition(raw, source, companies = []) {
  const draft = { jd: source };
  const hints = {};
  if (raw.name) draft.name = raw.name;
  const company = companies.find((item) => raw.company && (raw.company.includes(item.name) || item.name.includes(raw.company)));
  if (company) Object.assign(draft, { companyId: company.id, company: company.name });
  else if (raw.company) Object.assign(draft, { companyId: "", company: raw.company });

  const places = splitLocations(raw.location);
  const known = places.filter((city) => locationCities.includes(city));
  const unknown = places.filter((city) => !locationCities.includes(city));
  if (known.length) draft.location = joinLocations(known);
  if (unknown.length) hints.location = `JD 写的是“${unknown.join("、")}”，不在城市目录中，请从列表选择`;

  const salaryProblem = raw.salary ? salaryRange(raw.salary) : "";
  if (raw.salary && !salaryProblem) draft.salary = raw.salary;
  else if (salaryProblem) hints.salary = `JD 写的是“${raw.salary}”：${salaryProblem}`;

  const yearsProblem = raw.experience ? yearsValue(raw.experience) : "";
  if (raw.experience && !yearsProblem) draft.experience = raw.experience;
  else if (yearsProblem) hints.experience = `JD 写的是“${raw.experience}”：${yearsProblem}`;

  if (raw.education) {
    const level = normalizeEducation(raw.education);
    if (level !== "不限") draft.education = level;
    else hints.education = `JD 要求“${raw.education}”，不在可选学历中，请确认`;
  }
  return { draft, hints };
}

// 【原型说明，正式实现不展示】模拟“整理 JD”：正式实现由模型排版、只改有把握的错别字，
// 代码逐字核对，改数字、否定、比较词或改写的地方一律还原成原文。原型只演示几个固定的错别字。
const SURE_TYPOS = [["负则", "负责"], ["经念", "经验"], ["Pyhton", "Python"], ["团队写作", "团队协作"]];

/** 整理 JD：一项一行、分段，返回整理后的文字和改过的错别字（带前后文）。 */
export function tidyJd(source) {
  let text = String(source || "")
    .replace(/[ \t\u3000]+/g, " ")
    .replace(/\s*(岗位职责|职责|任职要求|要求)\s*[:：]\s*/g, "\n\n$1：\n")
    .replace(/[；;]?\s*(\d{1,2})[、.．]\s*/g, "\n$1. ")
    .replace(/\n{3,}/g, "\n\n")
    .split("\n").map((line) => line.trim()).join("\n").trim();
  const corrections = [];
  for (const [wrong, right] of SURE_TYPOS) {
    const at = text.indexOf(wrong);
    if (at < 0) continue;
    const next = text.slice(at + wrong.length, at + wrong.length + 1);
    const after = /[\p{L}\p{N}]/u.test(next) ? next : "";
    corrections.push({ original: wrong + after, corrected: right + after });
    text = text.split(wrong).join(right);
  }
  return { text, corrections };
}

/** 从粘贴的 JD 整理出岗位表单草稿：抽取 → 校验（字段按原文核对），JD 填整理后的文字。 */
export function draftFromJd(text, companies = []) {
  const source = String(text || "").trim();
  const parsed = validateParsedPosition(extractFromJd(source), source, companies);
  const tidied = tidyJd(source);
  parsed.draft.jd = tidied.text;
  parsed.hints.jd = tidied.corrections.length
    ? `已整理格式，并更正 ${tidied.corrections.length} 处疑似错别字：${tidied.corrections.map((item) => `${item.original}→${item.corrected}`).join("、")}。请核对`
    : "已整理格式，原文内容未改动";
  return parsed;
}
