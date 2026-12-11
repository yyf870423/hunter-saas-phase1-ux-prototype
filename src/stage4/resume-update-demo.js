import { fileDatabase } from "./contact-file-storage";
import { resumeReviewDemoComparison } from "./resume-review-demo-data";
import { inspectResumeReviewSnapshot } from "./resume-review-values";
import { initialResumeDemoCandidate } from "./candidate-canonical-fixture";
import { applyCanonicalSelection, canonicalCandidateProjection, canonicalTarget, cloneCandidateFacts, patchCanonicalFields, patchCanonicalRecord } from "./candidate-canonical-demo";
import { applyEnrichmentCanonical } from "./candidate-enrichment-demo";

const jobsKey = "hunter-prototype-resume-update-jobs-v1";
function state() {
  const text = sessionStorage.getItem(jobsKey);
  if (!text) return { schema_version: 2, canonical: {}, jobs: {}, profiles: {}, files: {}, current: {} };
  let value;
  try { value = JSON.parse(text); } catch { throw new Error("演示资料读取失败，原会话未改变。"); }
  if (!value || typeof value !== "object" || !value.jobs || !value.files || !value.current) throw new Error("演示资料读取失败，原会话未改变。");
  return value;
}
function writableState() {
  const current = state();
  if (current.schema_version !== 2 || !current.canonical || typeof current.canonical !== "object" || Array.isArray(current.canonical)) throw new Error("旧演示资料缺少完整事实，已保留原会话，仅供查看。");
  return current;
}
function write(current) {
  try { sessionStorage.setItem(jobsKey, JSON.stringify(current)); }
  catch { throw new Error("演示资料未能保存，当前输入已保留。"); }
  window.dispatchEvent(new Event("hunter-demo-candidate-changed"));
}
export function initializeCandidateDemo(base) {
  const current = writableState();
  if (!current.canonical[base.id]) {
    if (sessionStorage.getItem(`candidate-experiences:${base.id}`) || localStorage.getItem(`hunter-prototype-public-links:${base.id}`)) throw new Error("旧演示资料缺少完整事实，已保留原会话，仅供查看。");
    current.canonical[base.id] = initialResumeDemoCandidate(base); write(current);
  }
}
export function candidateProfileOverrides(id) {
  try {
    const current = state();
    if (current.schema_version !== 2) return { ...(current.profiles?.[id] || {}), _canonicalError: "旧演示资料缺少完整事实，已保留原会话，仅供查看。" };
    return current.canonical[id] ? { ...canonicalCandidateProjection(current.canonical[id]), ...current.presentation?.[id] } : {};
  } catch { return { _canonicalError: "演示资料读取失败，原会话未改变。" }; }
}
export function candidateAddedResumes(id) { return state().files[id] || []; }
export function candidateCurrentResume(id) { return state().current[id]; }
export function saveCandidateFieldsDemo(id, revision, patch, presentation = {}) {
  const current = writableState(); current.canonical[id] = patchCanonicalFields(current.canonical[id], revision, patch);
  if (Object.keys(presentation).some(key => !["preference", "education", "level", "industries", "phoneStatus", "emailStatus"].includes(key))) throw new Error("未知显示状态，未保存。");
  current.presentation = { ...current.presentation, [id]: { ...current.presentation?.[id], ...presentation } };
  write(current);
}
export function saveCandidateRecordDemo(id, revision, family, rowId, patch) {
  const current = writableState(); current.canonical[id] = patchCanonicalRecord(current.canonical[id], revision, family, rowId, patch); write(current);
}
export function candidateEnrichmentDemo(id) {
  try { return state().enrichment?.[id] || null; } catch { return null; }
}
export function startCandidateEnrichmentDemo(id, revision, status = "running") {
  const current = writableState();
  if (current.canonical[id]?.revision !== revision) throw new Error("资料已更新，请重新读取。");
  // 直接打开已结束状态（如 ?ai=review）时，按一次 1分10秒 的已结束运行演示开始时间与用时。
  const now = Date.now(), running = status === "running";
  const run = { id: crypto.randomUUID(), candidateId: id, expectedRevision: revision, state: status, createdAt: running ? now : now - 70000, finishedAt: running ? undefined : now, selected: [], applied: [], declined: [] };
  current.enrichment = { ...current.enrichment, [id]: run }; write(current); return run;
}
export function updateCandidateEnrichmentDemo(id, runId, patch) {
  const current = writableState(), run = current.enrichment?.[id];
  if (run?.id !== runId) throw new Error("本次补全记录已变化，请重新读取。");
  current.enrichment[id] = { ...run, ...patch }; write(current); return current.enrichment[id];
}
export function applyCandidateEnrichmentDemo(id, runId, groups, selected) {
  const current = writableState(), run = current.enrichment?.[id];
  if (run?.id !== runId) throw new Error("补全记录已变化，未保存。");
  const result = applyEnrichmentCanonical(current.canonical[id], run.expectedRevision, groups, selected, [...run.applied, ...run.declined]);
  current.canonical[id] = result.record;
  if (result.presentation) current.presentation = { ...current.presentation, [id]: { ...current.presentation?.[id], ...result.presentation } };
  const next = { ...run, state: "review", selected: [], expectedRevision: result.record.revision, applied: [...run.applied, ...result.applied], declined: [...new Set([...run.declined, ...result.declined])] };
  current.enrichment[id] = next;
  write(current); return next;
}
export function selectCandidateCurrentResume(candidateId, fileId) {
  const current = writableState(); current.current[candidateId] = fileId;
  if (current.canonical?.[candidateId]) current.canonical[candidateId].revision += 1;
  write(current);
}
export function resumeUpdateDemo(id) { return state().jobs[id]; }
export function resumeDemoTargetIsCurrent(job) {
  if (["applied", "rejected"].includes(job.step)) return true;
  try { return JSON.stringify(canonicalTarget(writableState().canonical[job.candidateId])) === JSON.stringify(job.comparison.target); }
  catch { return false; }
}
export function saveResumeUpdateDemo(job) {
  const current = writableState(); current.jobs[job.id] = job;
  write(current);
  return job;
}
export async function createResumeUpdateDemo(candidate, file) {
  const current = writableState(), record = current.canonical[candidate.id];
  if (!record) throw new Error("请先读取完整演示资料。");
  const id = crypto.randomUUID();
  const fileId = `candidate:${candidate.id}:staged-resume:${id}`;
  await fileDatabase("put", fileId, file);
  const comparison = resumeReviewDemoComparison(record);
  comparison.revision = 1;
  comparison.staged.job_id = id;
  comparison.identity = { verdict: "uncertain", signals: [], conflicts: [], source: "system", decision: null };
  comparison.changes = buildDemoChanges(comparison);
  try { return saveResumeUpdateDemo({ id, candidateId: candidate.id, revision: 1, target: cloneCandidateFacts(comparison.target), comparison, filename: file.name, fileId, size: file.size, step: "identity", selected: [], makeCurrent: false }); }
  catch (error) { await fileDatabase("delete", fileId); throw error; }
}
function buildDemoChanges(comparison) {
  const quote = snippet => [{ kind: "resume_quote", snippet }];
  const target = comparison.target;
  const changes = [
    { id: "title", field: "current_title", before: target.fields.current_title, after: comparison.staged.fields.current_title, evidence: quote("机器人学习与数据平台负责人，负责团队及跨团队交付。") },
    { id: "summary", field: "summary", before: target.fields.summary, after: comparison.staged.fields.summary, protected: target.manual_fields?.includes("summary") || false, evidence: [{ kind: "resume_processing", field: "summary", status: "processed", complete: true }] },
    { id: "location", field: "location", before: comparison.target.fields.location, after: comparison.staged.fields.location, evidence: quote("所在地：上海市。") },
    { id: "experience", field: "experience_years", before: comparison.target.fields.experience_years, after: 13, evidence: quote("本地原型示例任职区间，仅模拟待审核变化。") },
    { id: "english-name", field: "name_en", before: comparison.target.fields.name_en, after: comparison.staged.fields.name_en, evidence: comparison.staged.evidence.filter(item => item.kind === "name_transliteration") },
    { id: "work-group", field: "experiences", before: target.experiences, after: [...target.experiences.filter(row => row.source === "manual"), ...comparison.staged.experiences.filter(row => !target.experiences.some(old => old.id && old.id === row.id && old.source === "manual"))], protected: true, evidence: [] },
    { id: "education-group", field: "education", before: target.education, after: [...target.education.filter(row => row.source === "manual"), ...comparison.staged.education.filter(row => !target.education.some(old => old.id && old.id === row.id && old.source === "manual"))], protected: true, evidence: [{ kind: "resume_coverage", input_characters: 5000, total_characters: 5000, complete: true }] },
    { id: "soft-skills-clear", field: "soft_skills", before: comparison.target.fields.soft_skills, after: comparison.staged.fields.soft_skills, protected: true, evidence: comparison.staged.evidence.filter(item => item.kind === "resume_processing") },
    { id: "project-addition", field: "projects", operation: "append", item_key: comparison.staged.projects.at(-1).item_key, before: null, after: comparison.staged.projects.at(-1), evidence: comparison.staged.projects.at(-1).evidence },
    ...comparison.staged.publications.map((item, index) => ({ id: `citation-${index + 1}`, field: "publications", operation: "append", item_key: item.item_key, before: null, after: item, evidence: quote(item.raw_citation) })),
  ].map(change => ({ operation: "set", item_key: null, protected: false, protection_reason: change.protected ? "已有人工维护内容，必须逐项核对后明确选择。" : null, ...change }));
  return changes;
}
export function applyResumeUpdateDemo(job) {
  const already = resumeUpdateDemo(job.id);
  if (already?.step === "applied") return already;
  const changes = job.comparison.changes;
  if (job.step !== "fields" || inspectResumeReviewSnapshot(job.comparison.target).length || inspectResumeReviewSnapshot(job.comparison.staged).length || job.selected.some(id => !changes.some(change => change.id === id))) throw new Error("本次审核快照不可确认。");
  const selected = changes.filter(change => job.selected.includes(change.id));
  const current = writableState();
  current.canonical[job.candidateId] = applyCanonicalSelection(current.canonical[job.candidateId], job);
  const files = [...candidateAddedResumes(job.candidateId).filter((file) => file.id !== job.fileId), { id: job.fileId, name: job.filename, time: "刚刚", size: `${Math.max(1, Math.ceil(job.size / 1024))} KB` }];
  current.files[job.candidateId] = files;
  if (job.makeCurrent) current.current[job.candidateId] = job.fileId;
  const applied = { ...job, step: "applied", applied: selected.map((change) => change.id) };
  const now = new Date().toISOString();
  applied.receipt = { job_id: job.id, candidate_id: job.candidateId, applied_change_ids: applied.applied, profile_version: canonicalTarget(current.canonical[job.candidateId]).profile_version, candidate_updated_at: now, resume_file: { id: job.fileId, candidate_id: job.candidateId, filename: job.filename, content_type: null, size_bytes: job.size, sha256: job.comparison.staged.file_sha256, uploaded_by: null, is_current: job.makeCurrent, created_at: now }, make_current_resume: job.makeCurrent, applied_at: now };
  const stage = { status: "skipped", reason: "not_needed", message: null, error_code: null, usage: null, write_outcome: "not_applied" };
  applied.followups = { revision: 1, status: "completed", receipt_binding: { job_id: job.id, candidate_id: job.candidateId, applied_at: now, profile_version: applied.receipt.profile_version, candidate_updated_at: now }, industry: { ...stage }, summary: { ...stage }, summary_job_id: null, used_cny: 0, unsettled_reserved_cny: 0, cap_cny: 0.15 };
  current.jobs[job.id] = applied;
  write(current);
  return applied;
}

export function recompareResumeUpdateDemo(job) {
  const revision = job.revision + 1;
  const target = canonicalTarget(writableState().canonical[job.candidateId]);
  const comparison = { ...cloneCandidateFacts(job.comparison), target, revision, staged: { ...cloneCandidateFacts(job.comparison.staged), job_revision: revision } };
  comparison.changes = buildDemoChanges(comparison).map(change => ({ ...change, id: crypto.randomUUID() }));
  return { ...job, revision, step: "identity", selected: [], makeCurrent: false, target, comparison };
}
