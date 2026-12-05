const sources = { manual: "人工维护", resume: "简历原文", resume_rules: "简历解析（规则）", resume_llm: "简历提取" };
const degrees = { associate: "专科", bachelor: "本科", master: "硕士", doctor: "博士", doctorate: "博士", phd: "博士", mba: "MBA", other: "其他" };
export const resumeReviewDegree = value => degrees[value?.trim().toLowerCase()] || value;
const nameSources = { user: "用户维护", resume_original: "简历原文", generated_pinyin: "根据中文名生成拼音", legacy_unknown: "来源未确认" };
export const resumeReviewFields = ["full_name", "name_en", "phone", "email", "current_company_text", "current_title", "seniority", "birth_year", "gender", "location", "experience_years", "skills", "soft_skills", "links", "summary"];
export const resumeReviewFamilies = ["experiences", "education", "projects", "publications"];
const labels = { full_name: "姓名", name_en: "英文名", phone: "手机", email: "邮箱", current_company_text: "公司", current_title: "职位", seniority: "职级", birth_year: "出生年份", gender: "性别", location: "地点", experience_years: "工作年限", skills: "关键技能", soft_skills: "软性能力", links: "公开资料", summary: "职业概览", experiences: "工作经历", education: "教育经历", projects: "项目经历", publications: "论文声明" };
export const resumeReviewFieldLabel = field => labels[field] || "未识别资料";
const object = value => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const empty = value => value === null || value === undefined || value === "" || (Array.isArray(value) && !value.length);
const present = value => !empty(value) && !(object(value) && !Object.keys(value).length);
const lines = values => values.filter(value => value !== null && value !== undefined && value !== false && value !== "").join("\n");
const listText = values => values.map((value, index) => `${index + 1}）${value}`).join("\n");
const metadata = ["id", "candidate_id", "company_id", "parent_work_experience_id", "parent_work_item_key", "item_key", "claim_ids", "source_file_sha256", "created_at", "updated_at", "publication_id"];
const dates = ["start_date", "end_date", "start_date_raw", "end_date_raw", "date_precision"];
// F/E/M registry: only these known facts and evidence are expanded; metadata never becomes prose.
const schemas = {
  experiences: { text: ["company_name", "title", "department_text", "team_size", "description", "source", "source_quote", "record_kind", "evidence_status", ...dates], bool: ["is_current"], arrays: [], required: [] },
  education: { text: ["school_name", "degree", "major", "source", "source_quote", "evidence_status", ...dates], bool: [], arrays: [], required: [] },
  projects: { text: ["name", "role", "description", "team_size", "source", "source_quote", ...dates], bool: ["parent_link_missing", "manually_maintained"], arrays: ["responsibilities", "achievements"], required: [] },
  publications: { text: ["raw_citation", "title", "url", "kind", "source", "verification_status", "review_status"], bool: [], arrays: ["authors"], numbers: ["year", "source_index"], required: [] },
  location: { text: ["country", "state", "city"], bool: [], arrays: [], required: [] },
  links: { text: ["kind", "type", "label", "url", "status"], bool: [], arrays: [], required: ["url"] },
};

export function resumeReviewRecordHasFacts(field, item) {
  if (!object(item)) return false;
  const fields = {
    experiences: ["company_name", "title", "department_text", "team_size", "description", "start_date", "end_date", "start_date_raw", "end_date_raw"],
    education: ["school_name", "degree", "major", "start_date", "end_date", "start_date_raw", "end_date_raw"],
    projects: ["name", "role", "description", "team_size", "responsibilities", "achievements", "start_date", "end_date", "start_date_raw", "end_date_raw"],
    publications: ["raw_citation", "title", "authors", "year", "url"],
  };
  return (fields[field] || []).some(key => typeof item[key] === "string" ? item[key].trim().length > 0 : Array.isArray(item[key]) ? item[key].some(value => typeof value === "string" && value.trim()) : typeof item[key] === "number" && Number.isFinite(item[key]));
}

function recordIssues(field, item, path) {
  if (!object(item)) return [path];
  const schema = schemas[field];
  if (!schema) return [path];
  const known = new Set([...schema.text, ...schema.bool, ...schema.arrays, ...(schema.numbers || []), ...metadata, "evidence"]);
  const issues = Object.keys(item).filter(key => !known.has(key) && present(item[key])).map(key => `${path}.${key}`);
  for (const key of metadata.filter(key => key !== "claim_ids")) if (!empty(item[key]) && typeof item[key] !== "string") issues.push(`${path}.${key}`);
  if (item.claim_ids !== undefined && (!Array.isArray(item.claim_ids) || item.claim_ids.some(value => typeof value !== "string"))) issues.push(`${path}.claim_ids`);
  for (const key of schema.text) if (!empty(item[key]) && typeof item[key] !== "string") issues.push(`${path}.${key}`);
  for (const key of schema.bool) if (!empty(item[key]) && typeof item[key] !== "boolean") issues.push(`${path}.${key}`);
  for (const key of schema.numbers || []) if (!empty(item[key]) && (typeof item[key] !== "number" || !Number.isFinite(item[key]))) issues.push(`${path}.${key}`);
  for (const key of schema.arrays) if (item[key] !== undefined && item[key] !== null && (!Array.isArray(item[key]) || item[key].some(value => typeof value !== "string"))) issues.push(`${path}.${key}`);
  for (const key of schema.required) if (typeof item[key] !== "string" || !item[key].trim()) issues.push(`${path}.${key}`);
  if (resumeReviewFamilies.includes(field) && !item.id && !resumeReviewRecordHasFacts(field, item)) issues.push(`${path}.facts`);
  if (item.evidence !== undefined && (!Array.isArray(item.evidence) || item.evidence.some(value => !object(value)))) issues.push(`${path}.evidence`);
  for (const key of ["start_date", "end_date"]) if (typeof item[key] === "string" && item[key] && (!/^\d{4}-\d{2}-\d{2}$/.test(item[key]) || !Number.isFinite(Date.parse(`${item[key]}T00:00:00Z`)) || new Date(`${item[key]}T00:00:00Z`).toISOString().slice(0, 10) !== item[key])) issues.push(`${path}.${key}`);
  if (field === "experiences" && present(item.record_kind) && !["employment", "internship"].includes(item.record_kind)) issues.push(`${path}.record_kind`);
  if (typeof item.url === "string" && item.url) {
    try { if (!["http:", "https:"].includes(new URL(item.url).protocol)) issues.push(`${path}.url`); } catch { issues.push(`${path}.url`); }
  }
  return issues;
}

function dateText(value, precision) {
  if (!value) return "未记录";
  if (precision === "year") return value.slice(0, 4);
  if (precision === "month") return value.slice(0, 7).replaceAll("-", ".");
  if (precision === "day") return value.slice(0, 10).replaceAll("-", ".");
  return `${value}（精度未确认）`;
}
export function resumeReviewPeriod(item) {
  return `${item.start_date_raw || dateText(item.start_date, item.date_precision)} — ${item.is_current === true ? "至今" : item.end_date_raw || dateText(item.end_date, item.date_precision)}`;
}
export function resumeProjectPeriod(item, context) {
  const hasDates = row => [row.start_date, row.end_date, row.start_date_raw, row.end_date_raw].some(value => typeof value === "string" && value.trim());
  if (hasDates(item)) return resumeReviewPeriod(item);
  const id = item.parent_work_experience_id || item.parent_work_item_key;
  const work = !item.parent_link_missing && id && (context?.acceptedWorks || context?.works || []).find(row => row.id === id || row.item_key === id);
  return work && hasDates(work) ? `任职期间\n${resumeReviewPeriod(work)}` : "时间未记录";
}
function parentText(item, context) {
  if (item.parent_link_missing) return "关联工作：原关联工作缺失";
  const id = item.parent_work_experience_id || item.parent_work_item_key;
  if (!id) return "关联工作：未关联";
  const work = (context?.works || []).find(row => row.id === id || row.item_key === id);
  const label = work ? `${work.company_name || "公司未记录"} · ${work.title || "职务未记录"}` : "";
  if (work && context?.acceptedWorks && !context.acceptedWorks.some(row => row.id === id || row.item_key === id)) return `关联工作：本次简历的${label}（采用该工作后才关联）`;
  return work ? `关联工作：${label}` : "关联工作：未确认（快照中未包含原关联）";
}
function evidenceState(item) {
  if (item.evidence_status === "conflicting") return "原文依据：引用存在冲突，请核对原件";
  if (typeof item.source_quote === "string" && item.source_quote.trim()) return "原文依据：已提供逐项原文引用";
  if (item.evidence_status || Object.hasOwn(item, "source_quote")) return "原文依据：未提供逐项原文引用";
  return null;
}
function projectDetailText(item, options) {
  const bullets = values => values.map(value => `- ${value.replace(/\n/g, "\n  ")}`).join("\n");
  const metadata = lines([parentText(item, options.context), item.manually_maintained === true && "已有人工维护内容", item.source && `来源：${sources[item.source] || "来源未确认"}`]);
  return [
    item.description && `**项目背景**\n\n${item.description}`,
    item.team_size && `团队规模：${item.team_size}`,
    item.responsibilities?.length ? `**主要职责**\n\n${bullets(item.responsibilities)}` : null,
    item.achievements?.length ? `**核心成果**\n\n${bullets(item.achievements)}` : null,
    metadata,
  ].filter(Boolean).join("\n\n");
}
function recordText(field, item, options) {
  if (field === "experiences") return lines([
    item.company_name || "公司未记录", item.title || "职务未记录", resumeReviewPeriod(item),
    item.record_kind && `经历类型：${({ employment: "工作经历", internship: "实习经历" })[item.record_kind] || "未确认"}`,
    item.is_current === false && "当前任职：否", item.department_text && `部门：${item.department_text}`, item.team_size && `团队规模：${item.team_size}`,
    item.description, item.source && `来源：${sources[item.source] || "来源未确认"}`, evidenceState(item),
  ]);
  if (field === "education") return lines([
    item.school_name || "学校未记录", [resumeReviewDegree(item.degree), item.major].filter(Boolean).join(" · "), resumeReviewPeriod(item),
    item.source && `来源：${sources[item.source] || "来源未确认"}`, evidenceState(item),
  ]);
  if (field === "projects" && options.presentation === "project-detail") return projectDetailText(item, options);
  if (field === "projects") return lines([
    item.name || "项目名称未记录", item.role && `本人角色：${item.role}`, (item.start_date || item.end_date || item.start_date_raw || item.end_date_raw) && resumeReviewPeriod(item),
    item.team_size && `团队规模：${item.team_size}`, item.description,
    item.responsibilities?.length ? `承担职责：\n${listText(item.responsibilities)}` : null,
    item.achievements?.length ? `成果：\n${listText(item.achievements)}` : null, parentText(item, options.context),
    item.manually_maintained === true && "已有人工维护内容", item.source && `来源：${sources[item.source] || "来源未确认"}`,
  ]);
  if (field === "publications") return lines([
    "简历声明（未外部核实）", item.raw_citation,
    item.title && `原文题名：${item.title}`, item.authors?.length ? `原文列名（未核实身份）：${item.authors.join("；")}` : null,
    item.year !== undefined && item.year !== null ? `原文年份：${item.year}` : null,
    item.url && `原文网址：${item.url}`, item.source_index !== undefined && item.source_index !== null ? `原文编号：${item.source_index}` : null,
  ]);
  if (field === "location") return [item.country, item.state, item.city].filter(Boolean).join(" / ") || "未记录";
  if (field === "links") return lines([item.label || ({ github: "GitHub", linkedin: "LinkedIn", website: "个人主页" })[item.kind] || "公开资料", item.url, `核实状态：${({ verified: "已核实", accessible: "可访问（身份未核实）", user: "用户提供（未核实）", unverified: "未核实" })[item.status] || "未确认"}`]);
  return "该内容暂无法展开，请查看原件。";
}

export function inspectResumeReviewValue(field, value, options = {}) {
  const missing = options.incoming && (options.operation || "set") === "set";
  if (field === "summary" && options.role === "staged" && empty(value)) return { text: "本次不更新职业概览", issues: [] };
  if (empty(value)) return { text: Array.isArray(value) ? missing ? "空列表（将清空此组）" : "未记录" : missing ? "空（将清空此项）" : "未记录", issues: [] };
  let issues = [], text = "该内容暂无法展开，请查看原件。";
  if (schemas[field]) {
    const arrayFamily = resumeReviewFamilies.includes(field) || field === "links";
    const records = Array.isArray(value) ? value : [value];
    if (arrayFamily && !Array.isArray(value) && !options.single) issues.push(field);
    if (!arrayFamily && Array.isArray(value)) issues.push(field);
    for (let index = 0; index < records.length; index++) issues.push(...recordIssues(field, records[index], `${field}[${index}]`));
    if (!issues.length) text = records.map((item, index) => `${Array.isArray(value) ? `${index + 1}）` : ""}${recordText(field, item, options)}`).join("\n\n");
  } else if (["skills", "soft_skills"].includes(field)) {
    if (!Array.isArray(value) || value.some(item => typeof item !== "string")) issues.push(field); else text = value.join("；");
  } else if (["experience_years", "birth_year"].includes(field)) {
    if (typeof value !== "number" || !Number.isFinite(value)) issues.push(field); else text = String(value);
  } else if (resumeReviewFields.includes(field) && typeof value === "string") {
    text = field === "gender" ? ({ male: "男", female: "女", unknown: "未知" })[value] || value : value;
    if (field === "name_en") text = `${text}\n来源：${nameSources[options.nameSource] || "来源未确认"}`;
  } else issues.push(field);
  return { text, issues };
}
export function resumeReviewValue(field, value, options = {}) {
  return inspectResumeReviewValue(field, value, { single: !Array.isArray(value), ...options }).text;
}

export function inspectResumeReviewSnapshot(snapshot) {
  if (!object(snapshot) || !object(snapshot.fields)) return ["snapshot"];
  const issues = [], known = new Set([...resumeReviewFields, "name_en_source", "current_company_id", "_resume_files"]);
  for (const key of Object.keys(snapshot.fields)) if (!known.has(key) && present(snapshot.fields[key])) issues.push(`fields.${key}`);
  for (const key of ["name_en_source", "current_company_id"]) if (!empty(snapshot.fields[key]) && typeof snapshot.fields[key] !== "string") issues.push(`fields.${key}`);
  if (snapshot.fields._resume_files !== undefined && !Array.isArray(snapshot.fields._resume_files)) issues.push("fields._resume_files");
  for (const field of resumeReviewFields) issues.push(...inspectResumeReviewValue(field, snapshot.fields[field]).issues);
  for (const family of resumeReviewFamilies) {
    if (!Array.isArray(snapshot[family])) issues.push(family);
    else issues.push(...inspectResumeReviewValue(family, snapshot[family]).issues);
  }
  return issues;
}
export function inspectResumeReviewChange(change) {
  if (!object(change) || typeof change.id !== "string" || !change.id.trim()) return ["change.id"];
  const field = change.field;
  if (!resumeReviewFields.includes(field) && !resumeReviewFamilies.includes(field)) return ["change.field"];
  if (!["set", "append", "update"].includes(change.operation) || (field === "summary" && change.operation !== "set")) return ["change.operation"];
  return [...inspectResumeReviewValue(field, change.before, { single: change.operation !== "set" }).issues, ...inspectResumeReviewValue(field, change.after, { single: change.operation !== "set", incoming: true, operation: change.operation }).issues];
}

export function resumeReviewCoverageNotice(coverage) {
  if (!object(coverage)) return null;
  const limitations = Array.isArray(coverage.limitations)
    ? [...new Set(coverage.limitations.filter(value => typeof value === "string" && value.trim()).map(value => value.trim()))]
    : [];
  if (coverage.complete !== false && !limitations.length) return null;
  const input = coverage.input_characters, total = coverage.total_characters;
  const count = Number.isSafeInteger(input) && Number.isSafeInteger(total) && input >= 0 && total > 0 && input <= total
    ? `本次用于解析 ${input.toLocaleString("zh-CN")} / ${total.toLocaleString("zh-CN")} 字符。`
    : "";
  return {
    title: coverage.complete === false ? "本次简历未完整解析" : "部分解析结果需要核对",
    description: [count, coverage.complete === false ? "解析结果可能有遗漏，请核对原件后再确认。" : "部分内容存在处理限制，请结合原件核对本次结果。", limitations.length ? `处理限制：${limitations.join("；")}` : ""].filter(Boolean).join(" "),
  };
}

export function resumeReviewEvidence(change) {
  const entries = Array.isArray(change?.evidence) ? [...change.evidence] : [];
  const before = Array.isArray(change?.before) ? change.before : object(change?.before) ? [change.before] : [];
  const priorQuotes = [...new Set(before.flatMap(item => typeof item?.source_quote === "string" && item.source_quote.trim() ? [item.source_quote] : []))];
  const after = Array.isArray(change?.after) ? change.after : object(change?.after) ? [change.after] : [];
  for (const row of after) if (object(row)) {
    if (typeof row.source_quote === "string") entries.push({ quote: row.source_quote });
    if (Array.isArray(row.evidence)) entries.push(...row.evidence.filter(object));
  }
  const quotes = [...new Set(entries.flatMap(item => [item.quote, item.snippet, item.source_quote].filter(value => typeof value === "string" && value.trim())))];
  const notes = entries.flatMap(item => {
    if (item.kind === "name_transliteration") return [`根据中文名生成拼音：${typeof item.generated_from === "string" ? item.generated_from : "未记录"}。此项不是简历原文明示。`];
    if (item.kind === "resume_coverage") return [lines([`输入覆盖记录：${typeof item.input_characters === "number" ? item.input_characters : "未记录"} / ${typeof item.total_characters === "number" ? item.total_characters : "未记录"} 字符；${item.complete === false || item.truncated === true ? "存在覆盖限制" : item.complete === true ? "完整输入" : "完整性未确认"}。覆盖记录不是逐项原文引用。`, Array.isArray(item.limitations) ? item.limitations.filter(value => typeof value === "string" && value.trim()).map(value => `处理限制：${value}`).join("\n") : null])];
    if (item.kind === "resume_processing") return [`${resumeReviewFieldLabel(item.field)}：${item.status === "processed" ? "已处理" : "处理未完成"}。处理状态不是原文引用。`];
    return [];
  });
  return lines([priorQuotes.map(quote => `当前资料原文引用：${quote}`).join("\n\n"), quotes.length ? quotes.map(quote => `原文引用：${quote}`).join("\n\n") : "本次内容未提供逐项原文引用，请查看原件核对。", ...notes]);
}

export function resumeReviewFollowupDescription(progress, receipt) {
  const binding = ["job_id", "candidate_id", "applied_at", "profile_version", "candidate_updated_at"];
  const valid = object(progress) && Number.isSafeInteger(progress.revision) && progress.revision >= 1 && object(progress.receipt_binding) && receipt && binding.every(key => progress.receipt_binding[key] === receipt[key]);
  const stage = value => {
    if (!object(value)) return "未记录更新状态";
    const labels = { pending: "待处理", calling: "处理中", completed: "已完成", partial: "部分完成需核对", failed: "处理失败，写入状态待核", result_unknown: "结果未知", blocked: "更新状态待核" };
    if (value.status === "skipped") return value.reason === "protected" ? "受人工保护未更新" : value.reason === "not_needed" ? "无需后续处理" : "更新状态待核";
    if (value.reason !== null || !labels[value.status]) return "更新状态待核";
    if (value.write_outcome === "applied") return value.status === "completed" ? "已更新" : ["blocked", "failed"].includes(value.status) ? "更新状态待核（本次已写入）" : `${labels[value.status]}（本次已写入）`;
    if (value.write_outcome === "not_applied" && ["blocked", "failed"].includes(value.status)) return value.status === "blocked" ? "未更新，保留原资料" : "失败，保留原资料";
    return labels[value.status];
  };
  return `行业：${stage(valid ? progress.industry : null)}；职业概览：${stage(valid ? progress.summary : null)}`;
}
