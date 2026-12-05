import assert from "node:assert/strict";
import test from "node:test";
import { initialResumeDemoCandidate } from "../../src/stage4/candidate-canonical-fixture.js";
import { resumeReviewDemoComparison } from "../../src/stage4/resume-review-demo-data.js";
import { applyCanonicalSelection, canonicalCandidateProjection, canonicalTarget, patchCanonicalFields, patchCanonicalRecord } from "../../src/stage4/candidate-canonical-demo.js";

const initial = () => initialResumeDemoCandidate({ id: "candidate-linhao", name: "林昊", company: "拓界机器人", title: "机器人学习负责人", location: "上海", skills: ["系统研发"] });

test("only the person name is mandatory and partial child records never copy reading placeholders", () => {
  const before = initial();
  assert.equal(patchCanonicalRecord(before, 1, "education", null, { school_name: "", degree: null, major: "" }), before);
  const work = patchCanonicalRecord(before, 1, "experiences", null, { company_name: "", title: null, description: null, department_text: "已知部门" });
  const edu = patchCanonicalRecord(work, 2, "education", null, { school_name: null, degree: "", major: "已知专业" });
  const project = patchCanonicalRecord(edu, 3, "projects", null, { name: "", role: "有据角色", description: null });
  assert.equal(project.experiences.at(-1).company_name, "");
  assert.equal(project.education.at(-1).school_name, null);
  assert.equal(project.projects.at(-1).name, "");
  assert.deepEqual(canonicalTarget(project).projects, project.projects);
  assert.throws(() => patchCanonicalFields(project, 4, { full_name: " " }), /请输入姓名/);
});

test("an explicit English person name fills both name fields without pinyin or a guessed Chinese name", () => {
  const base = initialResumeDemoCandidate({ id: "english-fixture", name: "Jane O'Neill", skills: [] });
  assert.equal(base.fields.full_name, "Jane O'Neill");
  assert.equal(base.fields.name_en, "Jane O'Neill");
  const edited = patchCanonicalFields(initial(), 1, { full_name: "Alex Morgan" });
  assert.equal(edited.fields.full_name, "Alex Morgan");
  assert.equal(edited.fields.name_en, "Alex Morgan");
  assert.equal(edited.fields.name_en_source, "user");
});
function scenario(record, includeWork = false) {
  const comparison = resumeReviewDemoComparison(record), t = comparison.target, s = comparison.staged;
  comparison.changes = [
    ...["experience_years", "soft_skills", "name_en"].map(field => ({ id: field, field, operation: "set", before: t.fields[field], after: s.fields[field], evidence: s.evidence })),
    { id: "education", field: "education", operation: "set", before: t.education, after: [...t.education, s.education.at(-1)], evidence: [] },
    { id: "work", field: "experiences", operation: "set", before: t.experiences, after: [...t.experiences, s.experiences.at(-1)], evidence: [] },
    { id: "project", field: "projects", operation: "append", before: null, after: s.projects.at(-1), evidence: [] },
    ...s.publications.map((row, i) => ({ id: `citation-${i}`, field: "publications", operation: "append", before: null, after: row, evidence: [] })),
  ];
  return { comparison, selected: comparison.changes.filter(change => includeWork || change.id !== "work").map(change => change.id) };
}

test("only an explicitly selected incoming summary replaces the old summary", () => {
  const before = initial(), comparison = resumeReviewDemoComparison(before);
  comparison.changes = [{ id: "summary", field: "summary", operation: "set", before: comparison.target.fields.summary, after: comparison.staged.fields.summary, evidence: [{ kind: "resume_processing", field: "summary", status: "processed" }] }];
  const unselected = applyCanonicalSelection(before, { comparison, selected: [] });
  assert.equal(unselected.fields.summary, before.fields.summary);
  const selected = applyCanonicalSelection(before, { comparison, selected: ["summary"] });
  assert.equal(selected.fields.summary, comparison.staged.fields.summary);
  assert.deepEqual(selected.experiences, before.experiences);
  assert.equal(before.fields.summary, comparison.target.fields.summary);
});

test("one complete adoption retains canonical fields/four families across projection and the next comparison", () => {
  const before = initial(), job = scenario(before), after = applyCanonicalSelection(before, job), view = canonicalCandidateProjection(after);
  assert.equal(after.fields.experience_years, 13); assert.deepEqual(after.fields.soft_skills, []);
  assert.equal(after.fields.name_en_source, "generated_pinyin"); assert.deepEqual(after.experiences, before.experiences);
  assert.equal(after.education.at(-1).degree, "进修"); assert.equal(after.education.at(-1).start_date_raw, "2020年");
  assert.equal(after.publications.length, 31); assert.equal(after.projects.at(-1).parent_link_missing, true);
  assert.equal(after.fields.summary, before.fields.summary); assert.equal(after.fields.current_title, before.fields.current_title);
  assert.equal(view.experience, "13 年"); assert.deepEqual(view.softSkills, []); assert.match(view.educationHistory.at(-1)[1], /进修/);
  const next = resumeReviewDemoComparison(after);
  assert.deepEqual(next.target, canonicalTarget(after));
  assert.equal(next.target.publications.length, 31);
  assert.equal(next.staged.education.at(-1).degree, "进修");
  assert.equal(before.fields.experience_years, 12.3);
});

test("role-only manual edit retains all other project facts and source evidence including null description", () => {
  const adopted = applyCanonicalSelection(initial(), scenario(initial())), old = structuredClone(adopted.projects.at(-1));
  assert.equal(old.description, null); assert.equal(old.responsibilities.length, 2); assert.equal(old.achievements.length, 2);
  const edited = patchCanonicalRecord(adopted, adopted.revision, "projects", old.id, { role: "人工核定角色" });
  assert.deepEqual(edited.projects.at(-1), { ...old, role: "人工核定角色", manually_maintained: true });
  assert.deepEqual(resumeReviewDemoComparison(edited).target.projects, edited.projects);
  assert.deepEqual(edited.provenance.items[`projects:${old.id}`].manual_fields, ["role"]);
  assert.equal(adopted.projects.at(-1).role, "实施负责人");
});

test("parent work is not implicitly adopted; choosing it links only the accepted real record ID", () => {
  const before = initial(), after = applyCanonicalSelection(before, scenario(before, true));
  const project = after.projects.at(-1), work = after.experiences.find(row => row.item_key === "demo-work-addition");
  assert.equal(project.parent_work_experience_id, work.id); assert.equal(project.parent_link_missing, false);
});

test("duplicates are idempotent by source/item; differing same-key payload fails without mutation", () => {
  const first = initial(), after = applyCanonicalSelection(first, scenario(first));
  const again = scenario(after); again.selected = again.selected.filter(id => id === "project" || id.startsWith("citation-"));
  const repeated = applyCanonicalSelection(after, again);
  assert.equal(repeated.publications.length, 31); assert.equal(repeated.projects.length, 3);
  const bad = scenario(after); bad.selected = ["project"]; bad.comparison.changes.find(row => row.id === "project").after.role = "同键冲突";
  assert.throws(() => applyCanonicalSelection(after, bad), /冲突/); assert.equal(after.projects.at(-1).role, "实施负责人");
});

test("zero, explicit empty, name source and old revisions never fall back to initialization", () => {
  const before = initial(), edited = patchCanonicalFields(before, 1, { experience_years: 0, soft_skills: [], name_en: "", location: { country: null, state: null, city: null } });
  assert.equal(canonicalCandidateProjection(edited).experience, "0 年");
  assert.equal(edited.fields.name_en_source, "user"); assert.deepEqual(edited.fields.soft_skills, []);
  assert.deepEqual(resumeReviewDemoComparison(edited).target, canonicalTarget(edited));
  assert.throws(() => patchCanonicalFields(edited, 1, { summary: "旧草稿" }), /资料已更新/);
  assert.throws(() => applyCanonicalSelection(edited, scenario(before)), /资料已更新/);
});

test("manual education/work edits change only submitted fields, not dates, degree or source", () => {
  const before = initial(), edu = before.education[0], work = before.experiences[0];
  const a = patchCanonicalRecord(before, 1, "education", edu.id, { major: "人工专业" });
  const b = patchCanonicalRecord(a, 2, "experiences", work.id, { department_text: "人工部门" });
  assert.deepEqual(b.education[0], { ...edu, major: "人工专业" }); assert.deepEqual(b.experiences[0], { ...work, department_text: "人工部门" });
});
