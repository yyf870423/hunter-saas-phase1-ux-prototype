// 【原型说明，正式实现不展示】原型里模拟“AI 解析 JD”的输出：正式实现由模型抽取，
// 代码再按 field-validation.js 的同一套规则校验，不合法的字段留给用户在表单里改。

import { normalizeEducation } from "./education-policy";

const LABELED = (labels) => new RegExp(`(?:^|\\n)\\s*(?:${labels})\\s*[:：]\\s*([^\\n]+)`);

function pick(text, labels) {
  return text.match(LABELED(labels))?.[1]?.trim() || "";
}

/** 从粘贴的 JD 整理出岗位表单草稿；读不出的字段留空（表单显示“待确认”）。 */
export function draftFromJd(text, companies = []) {
  const source = String(text || "").trim();
  const firstLine = source.split("\n").map((line) => line.trim()).find(Boolean) || "";
  const name = pick(source, "岗位名称|职位名称|岗位|职位") || (firstLine.length <= 40 ? firstLine : "");
  const companyText = pick(source, "招聘公司|公司名称|公司");
  const company = companies.find((item) => companyText && (companyText.includes(item.name) || item.name.includes(companyText)));
  const years = source.match(/(\d+(?:\.\d+)?)\s*年(?:以上|及以上)?(?:工作|相关)?经验/)?.[1] || pick(source, "工作年限|经验要求|年限");
  return {
    name,
    companyId: company?.id || "",
    company: company?.name || companyText,
    location: pick(source, "工作地点|地点|城市|Base|base"),
    salary: pick(source, "薪资范围|薪资|薪酬|年薪|月薪"),
    experience: years,
    // 只认写明的学历要求（“博士优先”不是门槛）。
    education: normalizeEducation(pick(source, "学历要求|学历") || source.match(/(博士|硕士|本科)(?:及以上)?学历/)?.[1]),
    jd: source,
  };
}
