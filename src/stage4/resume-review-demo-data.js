import { canonicalTarget } from "./candidate-canonical-demo.js";
import { initialResumeDemoCandidate } from "./candidate-canonical-fixture.js";

// The incoming virtual file is fixed independently of mutable formal facts.
export function resumeReviewDemoComparison(record) {
  const target = canonicalTarget(record);
  const incoming = initialResumeDemoCandidate({ id: record.candidate_id, name: record.candidate_id === "candidate-linhao" ? "林昊" : record.fields.full_name, company: "拓界机器人", title: "机器人学习负责人", location: "上海", skills: ["机器人学习"] });
  const { fields, experiences, education, projects } = incoming;
  const stagedFields = { ...fields, name_en: "Hao Lin", name_en_source: "generated_pinyin", current_title: "机器人学习与数据平台负责人", experience_years: 13, location: { country: "中国", state: null, city: "上海" }, soft_skills: [], links: fields.links.map(link => ({ ...link, status: "unverified" })) };
  stagedFields.summary = "围绕机器人学习与数据平台开展算法研发，具备多模态评测和跨团队协作经验。（虚构原型资料）";
  delete stagedFields.current_company_id; delete stagedFields._resume_files;
  return {
    target,
    staged: {
      job_id: "fixture-job", job_revision: 1, file_sha256: "fixture-only-not-a-real-file-hash", parser_version: "fixture-parser", prompt_version: "fixture-prompt", schema_version: "resume-update-v1", coverage: { file_sha256: "fixture-only-not-a-real-file-hash", input_sha256: "fixture-only", input_characters: 5000, total_characters: 5000, complete: true, limitations: [] }, fields: stagedFields,
      experiences: [...experiences, {
        item_key: "demo-work-addition", company_name: "原型示例研究中心", title: "研究工程师",
        department_text: null, team_size: null, start_date: "2016-01-01", end_date: "2018-01-01",
        date_precision: "year", is_current: false,
        description: "负责多模态评测数据整理。\n1. 建立评测流水线。\n2. 保留原始评测记录。",
        record_kind: "internship", source_quote: "2016—2018，原型示例研究中心，研究工程师，负责多模态评测数据整理。",
      }],
      education: [...education, { item_key: "demo-education-addition", school_name: "原型示例学院", degree: "进修", major: "评测方法", start_date: "2020-01-01", end_date: null, start_date_raw: "2020年", end_date_raw: null, date_precision: "year", source_quote: null }],
      projects: [...projects, {
        item_key: "demo-project-addition", name: "多模态评测流水线（原型示例）", role: "实施负责人",
        parent_work_item_key: "demo-work-addition", parent_link_missing: false, description: null, team_size: " 20+ / 约12人 ",
        start_date: "2023-01-01", end_date: null, start_date_raw: "2023年", end_date_raw: null, date_precision: "year",
        responsibilities: ["整理跨页项目资料，保留原始评测记录。", "构建跨团队回归评测流水线。"], achievements: ["交付可复查的评测结果。", "建立失败样例复盘记录。"],
        evidence: [{ kind: "resume_quote", snippet: "实施负责人，构建回归评测并保留指标依据。" }],
      }],
      publications: Array.from({ length: 31 }, (_, index) => ({ item_key: `demo-citation-${index + 1}`, source_index: index + 1, raw_citation: index === 0 ? "[1] H. Lin; A. Chen. Evaluation Workflows. Prototype Workshop, pp. 12–18.（虚构原型声明，未外部核实）" : index === 1 ? "[2] 原始引用跨行且缺少可确定题名。\n保留原文，不补作者身份或年份。（虚构原型声明）" : `[${index + 1}] 原型虚构引用${index + 1}。\n保留跨行原文，不补题名、作者或年份。`, title: null, authors: [], year: null, url: null, evidence: [] })),
      evidence: [{ kind: "name_transliteration", field: "name_en", generated_from: incoming.fields.full_name, generator_version: "fixture-only" }, { kind: "resume_coverage", input_characters: 5000, total_characters: 5000, complete: true }, { kind: "resume_processing", field: "soft_skills", status: "processed", complete: true }],
    },
  };
}
