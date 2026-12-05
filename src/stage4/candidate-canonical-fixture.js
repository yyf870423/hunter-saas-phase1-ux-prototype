import { isEnglishCandidateName } from "./candidate-canonical-demo.js";

// Explicit fictional source facts. Never reconstruct these from display tuples or array indexes.
export function initialResumeDemoCandidate(base) {
  const detailed = base.id === "candidate-linhao";
  const fields = {
    full_name: base.name, name_en: isEnglishCandidateName(base.name) ? base.name : detailed ? "Hao Lin" : base.englishName || null, name_en_source: isEnglishCandidateName(base.name) || base.englishName ? base.nameEnSource || "legacy_unknown" : detailed ? "legacy_unknown" : null,
    phone: base.phone ?? null, email: base.email ?? null, current_company_text: base.company ?? null, current_company_id: null, current_title: base.title ?? null,
    birth_year: detailed ? 1989 : null, gender: detailed ? "male" : "unknown", experience_years: detailed ? 12.3 : null,
    location: { country: detailed ? "中国" : null, state: null, city: base.location ?? null }, skills: [...(base.skills || [])],
    soft_skills: detailed ? ["跨团队交付"] : [], summary: detailed ? "12 年机器人学习与具身智能经验，长期负责从算法研究到真机部署的数据闭环。\n\n近三年带领 14 人团队完成模仿学习和强化学习平台建设，适合承担 VLA 算法负责人或机器人学习负责人岗位。" : null,
    links: detailed ? [
      { kind: "linkedin", label: "LinkedIn", url: "https://linkedin.com/in/hao-lin-robotics", status: "verified" },
      { kind: "github", label: "GitHub", url: "https://github.com/haolin-robotics", status: "accessible" },
      { kind: "website", label: "Google Scholar", url: "https://scholar.google.com/citations?user=HL2026", status: "verified" },
    ] : [], _resume_files: [],
  };
  const experiences = detailed ? [
    { id: "fixture-work-1", company_name: "拓界机器人", company_id: "company-tuojie", title: "机器人学习负责人", department_text: "智能操作部 / 机器人学习团队", team_size: "14 人", description: "1. 负责 14 人机器人学习团队，建设模仿学习、强化学习与真机数据闭环。\n2. 主导三代操作策略上线，将新任务数据准备周期缩短 45%。", start_date: "2022-03-01", end_date: null, start_date_raw: "2022.03", end_date_raw: "至今", date_precision: "month", is_current: true, source: "manual", claim_ids: [] },
    { id: "fixture-work-2", company_name: "上海人工智能实验室", company_id: "company-ailab", title: "高级研究员", department_text: "具身智能中心", team_size: null, description: "负责视觉运动策略和仿真到真机迁移研究，参与两项国家重点课题，发表 8 篇机器人学习论文。", start_date: "2018-07-01", end_date: "2022-02-01", start_date_raw: "2018.07", end_date_raw: "2022.02", date_precision: "month", is_current: false, source: "manual", claim_ids: [] },
  ] : [];
  const education = detailed ? [
    { id: "fixture-education-1", school_name: "香港科技大学", degree: "doctor", major: "计算机科学", start_date: "2013-01-01", end_date: "2018-01-01", start_date_raw: "2013年", end_date_raw: "2018年", date_precision: "year", source: "manual", claim_ids: [] },
    { id: "fixture-education-2", school_name: "浙江大学", degree: "bachelor", major: "自动化", start_date: "2009-01-01", end_date: "2013-01-01", start_date_raw: "2009年", end_date_raw: "2013年", date_precision: "year", source: "manual", claim_ids: [] },
  ] : [];
  const projects = detailed ? [
    { id: "fixture-project-1", name: "多任务机器人操作策略平台", role: "项目负责人", description: "面向多任务机器人操作策略的数据闭环平台。", responsibilities: ["统一 26 类操作任务的数据、训练和评测流程。"], achievements: ["真实场景成功率提升 18%。"], team_size: null, parent_work_experience_id: null, parent_link_missing: false, start_date: "2023-01-01", end_date: null, start_date_raw: "2023年", end_date_raw: "至今", date_precision: "year", source: "manual", manually_maintained: true, evidence: [], item_key: "fixture-project-1" },
    { id: "fixture-project-2", name: "Sim2Real 数据闭环", role: "算法负责人", description: "面向仿真到真机迁移的数据闭环。", responsibilities: ["建立仿真数据生成和真机失败样本回流链路。"], achievements: ["支持每周稳定迭代。"], team_size: null, parent_work_experience_id: null, parent_link_missing: false, start_date: "2020-01-01", end_date: "2022-01-01", start_date_raw: "2020年", end_date_raw: "2022年", date_precision: "year", source: "manual", manually_maintained: true, evidence: [], item_key: "fixture-project-2" },
  ] : [];
  return { schema_version: 2, revision: 1, candidate_id: base.id, fields, experiences, education, projects, publications: [], manual_fields: [], provenance: { fields: {}, items: {} } };
}
