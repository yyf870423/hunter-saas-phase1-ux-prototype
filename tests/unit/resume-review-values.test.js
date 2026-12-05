import assert from "node:assert/strict";
import test from "node:test";
import { inspectResumeReviewChange, inspectResumeReviewSnapshot, inspectResumeReviewValue, resumeReviewCoverageNotice, resumeReviewEvidence, resumeReviewFollowupDescription, resumeProjectPeriod, resumeReviewValue } from "../../src/stage4/resume-review-values.js";
import { resumeReviewDemoComparison } from "../../src/stage4/resume-review-demo-data.js";
import { initialResumeDemoCandidate } from "../../src/stage4/candidate-canonical-fixture.js";

test("optional business fields accept meaningful partial facts without weakening shape checks", () => {
  const rows = {
    experiences: { company_name: null, title: "", department_text: "已知部门" },
    education: { school_name: "", degree: null, major: "已知专业" },
    projects: { name: null, description: null, responsibilities: ["已知职责"] },
    publications: { raw_citation: null, title: "原文明示题名", authors: [] },
  };
  for (const [family, row] of Object.entries(rows)) {
    assert.deepEqual(inspectResumeReviewValue(family, [row]).issues, []);
    assert.ok(inspectResumeReviewValue(family, [{ item_key: "empty", source: "resume" }]).issues.length);
  }
  assert.ok(inspectResumeReviewValue("experiences", [{ department_text: "已知部门", company_name: 12 }]).issues.length);
  assert.ok(inspectResumeReviewValue("education", [{ major: "专业", unknown_data: { nested: true } }]).issues.length);
  const parent = resumeReviewValue("projects", { role: "有据角色", parent_work_item_key: "partial" }, { context: { works: [{ item_key: "partial", company_name: null, title: "" }], acceptedWorks: [] } });
  assert.match(parent, /公司未记录 · 职务未记录/);
  assert.doesNotMatch(parent, /undefined|null/);
});

test("coverage notice distinguishes incomplete input, honest unknown counts and complete input", () => {
  assert.equal(resumeReviewCoverageNotice({ complete: true, input_characters: 100, total_characters: 100, limitations: [] }), null);
  assert.equal(resumeReviewCoverageNotice(null), null);
  const partial = resumeReviewCoverageNotice({ complete: false, input_characters: 800, total_characters: 1200, limitations: ["第2页文字未能完整读取", "第2页文字未能完整读取"] });
  assert.equal(partial.title, "本次简历未完整解析");
  assert.match(partial.description, /800 \/ 1,200 字符/);
  assert.equal(partial.description.split("第2页文字未能完整读取").length, 2);
  assert.match(partial.description, /请核对原件后再确认/);
  assert.doesNotMatch(resumeReviewCoverageNotice({ complete: false, input_characters: null, total_characters: null }).description, /字符|null|undefined/);
  assert.doesNotMatch(resumeReviewCoverageNotice({ complete: false, input_characters: 200, total_characters: 100 }).description, /字符/);
  assert.equal(resumeReviewCoverageNotice({ complete: true, limitations: ["部分超链接未能读取"] }).title, "部分解析结果需要核对");
});

test("structured employment preserves all records and date precision without inventing current employment", () => {
  const value = resumeReviewValue("experiences", [
    { company_name: "示例单位甲", title: "工程师", start_date: "2020-05-01", end_date: null, date_precision: "month", is_current: null, description: "职责第一行\n职责第二行", source: "manual" },
    { company_name: "示例单位乙", title: "研究员", start_date: "2023-01-01", end_date: null, date_precision: "unknown", is_current: true },
  ]);
  assert.match(value, /2020\.05 — 未记录/);
  assert.match(value, /2023-01-01（精度未确认） — 至今/);
  assert.match(value, /职责第一行\n职责第二行/);
  assert.match(value, /示例单位甲[\s\S]*示例单位乙/);
  assert.match(value, /来源：人工维护/);
  assert.doesNotMatch(value, /\[object Object\]|company_name|date_precision/);
});

test("empty incoming set explicitly distinguishes clearing from missing before and append", () => {
  assert.equal(resumeReviewValue("soft_skills", [], { incoming: true }), "空列表（将清空此组）");
  assert.equal(resumeReviewValue("soft_skills", []), "未记录");
  assert.equal(resumeReviewValue("projects", null, { incoming: true, operation: "append" }), "未记录");
  assert.equal(resumeReviewValue("experience_years", 0), "0");
});

test("projects and unverified citations preserve full source text without inventing author or title", () => {
  assert.match(resumeReviewValue("projects", { name: "示例项目", description: "跨页第一行\n第二行" }), /跨页第一行\n第二行/);
  const raw = "[31] 原始引用未拆解。\n保留全部文本。";
  assert.equal(resumeReviewValue("publications", { raw_citation: raw }), `简历声明（未外部核实）\n${raw}`);
  assert.doesNotMatch(resumeReviewValue("publications", { raw_citation: raw }), /作者：|题名：/);
});

test("unknown objects fail visibly rather than leaking technical keys or stringifying objects", () => {
  assert.equal(resumeReviewValue("unknown", { secret: "must not appear" }), "该内容暂无法展开，请查看原件。");
  assert.equal(resumeReviewValue("location", { country: "中国", state: null, city: "上海" }), "中国 / 上海");
});

test("S1 project responsibilities, achievements, team and parent survive an empty description", () => {
  const project = { name: "样例项目", role: "实施负责人", description: null, responsibilities: ["职责甲", "职责乙"], achievements: ["成果甲", "成果乙"], team_size: " 20+ / 约12人 ", parent_work_item_key: "work-one", date_precision: "year", start_date_raw: "2023年", start_date: "2023-01-01", end_date: null };
  const value = inspectResumeReviewValue("projects", [project], { context: { works: [{ item_key: "work-one", company_name: "样例单位", title: "工程师" }] } });
  assert.deepEqual(value.issues, []);
  for (const fact of ["实施负责人", "职责甲", "职责乙", "成果甲", "成果乙", " 20+ / 约12人 ", "样例单位 · 工程师", "2023年 — 未记录"]) assert.ok(value.text.includes(fact), fact);
  assert.doesNotMatch(value.text, /work-one|parent_work|\[object Object\]/);
  assert.match(value.text, /承担职责：\n1）职责甲\n2）职责乙\n成果：\n1）成果甲\n2）成果乙/);
  assert.match(resumeReviewValue("projects", project, { context: { works: [{ item_key: "work-one", company_name: "样例单位", title: "工程师" }], acceptedWorks: [] } }), /采用该工作后才关联/);
});

test("project detail uses spaced bullet groups without duplicating the existing header", () => {
  const row = { name: "项目标题", role: "本人角色", description: "第一段原文。\n第二行保留。", responsibilities: ["职责甲", "职责乙\n继续说明"], achievements: ["成果甲"], team_size: "20+", start_date_raw: "2023年", source: "resume" };
  const before = structuredClone(row);
  const value = resumeReviewValue("projects", row, { presentation: "project-detail" });
  assert.match(value, /\*\*项目背景\*\*\n\n第一段原文。\n第二行保留。/);
  assert.match(value, /\*\*主要职责\*\*\n\n- 职责甲\n- 职责乙\n  继续说明\n\n\*\*核心成果\*\*\n\n- 成果甲/);
  assert.match(value, /团队规模：20\+/);
  assert.match(value, /关联工作：未关联\n来源：简历原文/);
  assert.doesNotMatch(value, /项目标题|本人角色|2023年|1）/);
  assert.match(resumeReviewValue("projects", row), /项目标题\n本人角色：本人角色/);
  assert.doesNotMatch(resumeReviewValue("projects", { description: "仅有背景" }, { presentation: "project-detail" }), /主要职责|核心成果/);
  assert.deepEqual(row, before);
});

test("project time references only an explicitly linked accepted employment without changing dates", () => {
  const work = { id: "work", start_date_raw: "2022.03", end_date_raw: "至今", is_current: true };
  const context = { works: [work], acceptedWorks: [work] };
  const row = { parent_work_experience_id: "work", start_date: null, end_date: null };
  const before = structuredClone(row);
  assert.equal(resumeProjectPeriod(row, context), "任职期间\n2022.03 — 至今");
  assert.equal(resumeProjectPeriod({ ...row, start_date_raw: "2023年" }, context), "2023年 — 未记录");
  assert.equal(resumeProjectPeriod({ ...row, parent_work_experience_id: null }, context), "时间未记录");
  assert.equal(resumeProjectPeriod({ ...row, parent_link_missing: true }, context), "时间未记录");
  assert.equal(resumeProjectPeriod(row, { ...context, acceptedWorks: [] }), "时间未记录");
  assert.equal(resumeProjectPeriod(row, { works: [{ id: "work" }] }), "时间未记录");
  assert.equal(resumeProjectPeriod({ parent_work_item_key: "work" }, context), "任职期间\n2022.03 — 至今");
  assert.deepEqual(row, before);
});

test("S2 known degree aliases use Chinese, unknown qualifications and exact dates remain honest", () => {
  const rows = [{ school_name: "学校甲", degree: "master", start_date: "2023-09-01", end_date: null, date_precision: "month", is_current: undefined }, { school_name: "学校乙", degree: "博士后研究", start_date: null, end_date: null }];
  delete rows[0].is_current;
  const value = resumeReviewValue("education", rows);
  assert.match(value, /硕士/); assert.match(value, /博士后研究/); assert.match(value, /2023\.09 — 未记录/);
  assert.doesNotMatch(value, /已获|至今|master|本科毕业/);
});

test("S3 empty legal set, append and 0/false stay distinct from absence", () => {
  assert.equal(resumeReviewValue("soft_skills", [], { incoming: true, operation: "set" }), "空列表（将清空此组）");
  assert.equal(resumeReviewValue("soft_skills", [], { incoming: true, operation: "append" }), "未记录");
  assert.equal(resumeReviewValue("experience_years", 0), "0");
  assert.match(resumeReviewValue("experiences", [{ company_name: "甲", title: "乙", is_current: false }]), /当前任职：否/);
});

test("S4 all 31 citations remain full raw declarations without fabricated metadata", () => {
  const rows = Array.from({ length: 31 }, (_, index) => ({ raw_citation: `[${index + 1}] 保留原始引用\n第二行`, source_index: index + 1, title: null, authors: [], year: null, url: null }));
  const value = resumeReviewValue("publications", rows);
  assert.match(value, /\[30\] 保留原始引用/); assert.match(value, /\[31\] 保留原始引用\n第二行/);
  assert.equal((value.match(/未外部核实/g) || []).length, 31);
  assert.doesNotMatch(value, /题名：|原文年份：|Publication|AUTHORED/);
});

test("S5 quote, coverage, processing and transliteration never substitute for each other", () => {
  const exact = "  原文第一行\n第二行  ";
  const text = resumeReviewEvidence({ evidence: [{ kind: "resume_coverage", complete: true, input_characters: 100, total_characters: 100 }, { kind: "name_transliteration", generated_from: "林昊" }], after: { name: "项目", evidence: [{ snippet: exact }] } });
  assert.ok(text.includes(exact)); assert.match(text, /覆盖记录不是逐项原文引用/); assert.match(text, /不是简历原文明示/);
  assert.doesNotMatch(text, /原文引用：100|resume_coverage/);
  assert.match(resumeReviewEvidence({ evidence: [{ kind: "resume_processing", field: "soft_skills", status: "processed" }] }), /未提供逐项原文引用/);
  assert.match(resumeReviewEvidence({ before: { source_quote: exact }, evidence: [{ kind: "resume_coverage", limitations: ["原页日期缺失"] }] }), /当前资料原文引用：[\s\S]*处理限制：原页日期缺失/);
  assert.match(resumeReviewValue("education", [{ school_name: "学校", evidence_status: "conflicting", source_quote: null }]), /引用存在冲突/);
});

test("S6 unknown nonempty facts and invalid shapes are blocking rather than JSON fallbacks", () => {
  const base = { fields: { full_name: "虚构样例", experience_years: 0 }, experiences: [], education: [], projects: [], publications: [] };
  assert.deepEqual(inspectResumeReviewSnapshot(base), []);
  assert.ok(inspectResumeReviewSnapshot({ ...base, fields: { ...base.fields, unexpected_fact: "不可默默忽略" } }).length);
  assert.ok(inspectResumeReviewValue("location", [{ city: "上海" }]).issues.length);
  assert.ok(inspectResumeReviewValue("projects", [{ name: "甲", responsibilities: { text: "非法" } }]).issues.length);
  assert.ok(inspectResumeReviewValue("experiences", [{ company_name: "甲", title: "乙", record_kind: "award" }]).issues.length);
  assert.ok(inspectResumeReviewValue("links", [{ url: "javascript:alert(1)" }]).issues.length);
  assert.ok(inspectResumeReviewChange({ id: "x", field: "projects", operation: "set", before: [], after: { name: "非数组" } }).length);
});

test("summary displays a real incoming value and permits the existing explicit selection", () => {
  assert.equal(resumeReviewValue("summary", null, { role: "staged" }), "本次不更新职业概览");
  const summary = "原生生成的职业概览。\n第二行保持。";
  assert.equal(resumeReviewValue("summary", summary, { role: "staged" }), summary);
  assert.match(resumeReviewValue("name_en", "Hao Lin", { nameSource: "generated_pinyin" }), /根据中文名生成拼音/);
  assert.deepEqual(inspectResumeReviewChange({ id: "x", field: "summary", operation: "set", before: null, after: summary }), []);
  assert.ok(inspectResumeReviewChange({ id: "x", field: "summary", operation: "append", before: null, after: summary }).length);
  assert.ok(inspectResumeReviewChange({ id: "x", field: "summary", operation: "set", before: null, after: { text: summary } }).length);
  assert.equal(resumeReviewValue("seniority", "高级"), "高级");
  assert.deepEqual(inspectResumeReviewChange({ id: "level", field: "seniority", operation: "set", before: null, after: "高级" }), []);
  assert.ok(inspectResumeReviewChange({ id: "level", field: "seniority", operation: "set", before: null, after: { level: "高级" } }).length);
});

test("the fictional demo uses the complete known target/staged shape, not a sparse description-only project", () => {
  const initial = initialResumeDemoCandidate({ id: "candidate-linhao", name: "林昊", company: "样例公司", title: "工程师", location: "上海", skills: ["系统研发"] });
  const demo = resumeReviewDemoComparison(initial);
  assert.deepEqual(inspectResumeReviewSnapshot(demo.target), []);
  assert.deepEqual(inspectResumeReviewSnapshot(demo.staged), []);
  assert.equal(demo.staged.projects.at(-1).description, null);
  assert.equal(demo.staged.projects.at(-1).responsibilities.length, 2);
  assert.equal(demo.staged.projects.at(-1).achievements.length, 2);
  assert.equal(demo.staged.publications.length, 31);
  const projectFacts = [demo.staged.projects.at(-1)];
  const next = resumeReviewDemoComparison({ ...initial, projects: projectFacts });
  assert.deepEqual(next.target.projects, projectFacts);
});

test("followup stage text distinguishes write proof, protected/not-needed, and absent receipt binding", () => {
  const receipt = { job_id: "job", candidate_id: "candidate", applied_at: "2026-12-03T00:00:00Z", profile_version: "v1", candidate_updated_at: null };
  const stage = (status, write_outcome = "unknown", reason = null) => ({ status, write_outcome, reason });
  const progress = { revision: 1, receipt_binding: { ...receipt }, industry: stage("completed"), summary: stage("blocked", "applied") };
  assert.equal(resumeReviewFollowupDescription(progress, receipt), "行业：已完成；职业概览：更新状态待核（本次已写入）");
  assert.equal(resumeReviewFollowupDescription({ ...progress, industry: stage("skipped", "not_applied", "not_needed"), summary: stage("skipped", "not_applied", "protected") }, receipt), "行业：无需后续处理；职业概览：受人工保护未更新");
  assert.equal(resumeReviewFollowupDescription({ ...progress, receipt_binding: { ...receipt, candidate_id: "other" } }, receipt), "行业：未记录更新状态；职业概览：未记录更新状态");
});
