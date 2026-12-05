import { inspectResumeReviewChange, inspectResumeReviewSnapshot, resumeReviewDegree, resumeReviewFields, resumeReviewPeriod, resumeProjectPeriod, resumeReviewRecordHasFacts, resumeReviewValue } from "./resume-review-values.js";

export const cloneCandidateFacts = value => structuredClone(value);
export const isEnglishCandidateName = value => typeof value === "string" && /\p{Script=Latin}/u.test(value) && /^[\p{Script=Latin}\p{M}\s.'’·()-]+$/u.test(value);
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const families = ["experiences", "education", "projects", "publications"];
const check = record => {
  if (record?.schema_version !== 2 || typeof record.candidate_id !== "string" || !Number.isSafeInteger(record.revision) || record.revision < 1 || !Array.isArray(record.manual_fields) || !record.provenance?.fields || !record.provenance?.items || inspectResumeReviewSnapshot(record).length) throw new Error("演示事实不完整，未改变原资料。");
  if (typeof record.fields?.full_name !== "string" || !record.fields.full_name.trim()) throw new Error("请输入姓名。");
  return record;
};
export function canonicalTarget(record) {
  check(record);
  const { candidate_id, fields, experiences, education, projects, publications, manual_fields } = cloneCandidateFacts(record);
  return { candidate_id, updated_at: null, profile_version: `demo-v2-${record.revision}`, fields, experiences, education, projects, publications, manual_fields };
}
export function canonicalCandidateProjection(record) {
  check(record);
  const f = record.fields, text = value => value ?? "", context = { works: record.experiences, acceptedWorks: record.experiences };
  const degrees = record.education.map(row => row.degree).filter(Boolean);
  const rank = ["doctor", "phd", "master", "bachelor", "associate"];
  const degree = rank.find(value => degrees.includes(value)) || degrees[0];
  return {
    _canonical: cloneCandidateFacts(record), name: text(f.full_name), englishName: text(f.name_en), nameEnSource: f.name_en_source,
    birthYear: f.birth_year === null ? "" : String(f.birth_year), gender: ({ male: "男", female: "女", unknown: "未知" })[f.gender] || f.gender || "未知",
    company: text(f.current_company_text), title: text(f.current_title), phone: text(f.phone), email: text(f.email), location: f.location?.city ?? "",
    experience: f.experience_years === null ? "未记录" : `${Math.floor(f.experience_years)} 年`, education: resumeReviewDegree(degree) || "未记录",
    skills: cloneCandidateFacts(f.skills ?? []), softSkills: cloneCandidateFacts(f.soft_skills ?? []), summary: text(f.summary),
    links: (f.links ?? []).map(link => [link.label || link.kind || "公开资料", link.url, ({ verified: "已验证", accessible: "可访问", user: "用户提供", unverified: "未核实" })[link.status] || "未核实"]),
    experiences: record.experiences.map(row => ({ id: row.id, company: row.company_name, companyId: row.company_id, title: row.title, department: text(row.department_text), teamSize: text(row.team_size), period: resumeReviewPeriod(row), detail: text(row.description) })),
    educationHistory: record.education.map(row => [row.school_name, [row.major, resumeReviewDegree(row.degree)].filter(Boolean).join(" · "), resumeReviewPeriod(row)]),
    projects: record.projects.map(row => [row.name, text(row.role), resumeProjectPeriod(row, context), resumeReviewValue("projects", row, { context, presentation: "project-detail" })]),
    resumeDeclarations: cloneCandidateFacts(record.publications),
  };
}

function normalizeAdoptedRow(row, family, hash, candidateId) {
  if (row.id) return cloneCandidateFacts(row);
  return { ...cloneCandidateFacts(row), id: row.id || crypto.randomUUID(), candidate_id: candidateId,
    source: row.source || (family === "projects" || family === "publications" ? "resume" : "resume_llm"),
    source_file_sha256: row.source_file_sha256 || hash,
    ...(family === "publications" ? { review_status: "accepted", verification_status: "unverified" } : {}),
  };
}
export function applyCanonicalSelection(record, job) {
  check(record);
  if (!equal(canonicalTarget(record), job.comparison.target)) throw new Error("资料已更新，请重新比较后再确认。");
  const changes = job.comparison.changes;
  if (new Set(job.selected).size !== job.selected.length || job.selected.some(id => !changes.some(change => change.id === id))) throw new Error("选择不属于本次审核。");
  const selected = changes.filter(change => job.selected.includes(change.id));
  if (selected.some(change => inspectResumeReviewChange(change).length)) throw new Error("本次资料无法完整确认，未改变原资料。");
  const next = cloneCandidateFacts(record), hash = job.comparison.staged.file_sha256, addedProjects = new Set();
  for (const change of selected) {
    const { field, after } = change;
    if (field === "experiences" || field === "education") {
      next[field] = after.map(row => normalizeAdoptedRow(row, field, hash, next.candidate_id));
    } else if (field === "projects" || field === "publications") {
      const existing = next[field].find(row => row.item_key === after.item_key && row.source_file_sha256 === hash);
      if (existing) {
        const oldPayload = record.provenance.items[`${field}:${existing.id}`]?.payload;
        if (oldPayload && !equal(oldPayload, after)) throw new Error("同一原件条目的内容冲突，未改变原资料。");
        continue;
      }
      const row = normalizeAdoptedRow(after, field, hash, next.candidate_id);
      next[field].push(row);
      if (field === "projects") addedProjects.add(row.id);
      next.provenance.items[`${field}:${row.id}`] = { payload: cloneCandidateFacts(after), evidence: cloneCandidateFacts(change.evidence || []) };
    } else {
      next.fields[field] = cloneCandidateFacts(after);
      next.provenance.fields[field] = cloneCandidateFacts(change.evidence || []);
      if (field === "name_en") next.fields.name_en_source = job.comparison.staged.fields.name_en_source;
    }
  }
  for (const project of next.projects) {
    const parent = project.parent_work_experience_id || project.parent_work_item_key;
    const work = parent && next.experiences.find(row => row.id === parent || row.item_key === parent);
    if (parent && (addedProjects.has(project.id) || (project.parent_work_experience_id && !work))) {
      project.parent_work_experience_id = work?.id || null;
      project.parent_link_missing = !work;
    }
  }
  next.revision += 1;
  return check(next);
}

export function patchCanonicalFields(record, expected, patch) {
  check(record);
  if (record.revision !== expected) throw new Error("资料已更新，请重新打开编辑窗口，当前输入仍保留。");
  if (Object.keys(patch).some(key => !resumeReviewFields.includes(key))) throw new Error("包含未接通的资料字段，未保存。");
  const next = cloneCandidateFacts(record);
  for (const [key, value] of Object.entries(patch)) {
    if (equal(record.fields[key], value)) continue;
    next.fields[key] = cloneCandidateFacts(value);
    next.provenance.fields[key] = [{ kind: "manual" }];
    if (!next.manual_fields.includes(key)) next.manual_fields.push(key);
    if (key === "name_en") next.fields.name_en_source = "user";
  }
  if ((Object.hasOwn(patch, "full_name") || Object.hasOwn(patch, "name_en")) && isEnglishCandidateName(next.fields.full_name)) {
    next.fields.name_en = next.fields.full_name;
    next.fields.name_en_source = "user";
    next.provenance.fields.name_en = [{ kind: "manual" }];
    if (!next.manual_fields.includes("name_en")) next.manual_fields.push("name_en");
  }
  if (equal(record, next)) return record;
  next.revision += 1;
  return check(next);
}

const editable = {
  experiences: ["company_name", "company_id", "title", "department_text", "team_size", "description", "start_date", "end_date", "start_date_raw", "end_date_raw", "date_precision", "is_current"],
  education: ["school_name", "degree", "major", "start_date", "end_date", "start_date_raw", "end_date_raw", "date_precision"],
  projects: ["name", "role", "description", "start_date", "end_date", "start_date_raw", "end_date_raw", "date_precision"],
};
export function patchCanonicalRecord(record, expected, family, id, patch) {
  check(record);
  if (record.revision !== expected) throw new Error("资料已更新，请重新打开编辑窗口，当前输入仍保留。");
  if (!editable[family] || Object.keys(patch).some(key => !editable[family].includes(key))) throw new Error("记录字段尚未接通，未保存。");
  if (!id && !resumeReviewRecordHasFacts(family, patch)) return record;
  const next = cloneCandidateFacts(record);
  let row = next[family].find(item => item.id === id);
  if (id && !row) throw new Error("原记录已变化，当前输入仍保留。");
  if (!row) {
    row = { id: crypto.randomUUID(), candidate_id: record.candidate_id, source: "manual", start_date: null, end_date: null, start_date_raw: null, end_date_raw: null, date_precision: "unknown", ...(family === "projects" ? { responsibilities: [], achievements: [], parent_work_experience_id: null, parent_link_missing: false } : {}) };
    next[family].push(row);
  }
  const changed = Object.keys(patch).filter(key => !equal(row[key], patch[key]));
  if (!changed.length) return record;
  Object.assign(row, cloneCandidateFacts(patch));
  if (row.start_date && row.end_date && row.start_date > row.end_date) throw new Error("结束时间不能早于开始时间。");
  if (family === "projects") row.manually_maintained = true;
  const key = `${family}:${row.id}`;
  next.provenance.items[key] = { ...next.provenance.items[key], manual_fields: [...new Set([...(next.provenance.items[key]?.manual_fields || []), ...changed])] };
  if (!next.manual_fields.includes(family)) next.manual_fields.push(family);
  next.revision += 1;
  return check(next);
}

// Only parse the month-range control's explicit output; unchanged raw dates never round-trip here.
export function changedDemoMonthRange(value) {
  if (!value) return { start_date: null, end_date: null, start_date_raw: null, end_date_raw: null, date_precision: "unknown" };
  const match = /^(\d{4})\.(\d{2}) - (?:(\d{4})\.(\d{2})|(至今))$/.exec(value);
  if (!match || Number(match[2]) < 1 || Number(match[2]) > 12 || (!match[5] && (Number(match[4]) < 1 || Number(match[4]) > 12))) throw new Error("请使用日期控件选择起止时间。");
  return { start_date: `${match[1]}-${match[2]}-01`, end_date: match[5] ? null : `${match[3]}-${match[4]}-01`, start_date_raw: `${match[1]}.${match[2]}`, end_date_raw: match[5] || `${match[3]}.${match[4]}`, date_precision: "month" };
}

export const canonicalFamilies = families;
