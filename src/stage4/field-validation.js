// 公共字段校验：按字段类型给出显示在输入框下方的错误文案（空字符串表示合法）。
// 表单即时提示和提交时的校验共用这里的规则，不在页面里各写一套。
// 只校验类型和格式，不设长度上限（测试期间不设功能上限）。

const UNKNOWN = new Set(["", "待确认"]);

const clean = (value) => (typeof value === "string" ? value.trim() : "");

/** 必填文字：只有空格也算没填。 */
export function requiredText(value, message) {
  return clean(value) ? "" : message;
}

/** 地点：要有地名文字，不能只有数字或符号。没填或“待确认”合法。 */
export function placeName(value) {
  const input = clean(value);
  if (UNKNOWN.has(input)) return "";
  return /\p{L}/u.test(input) ? "" : "请填写城市或地区名称，例如 上海、北京·海淀";
}

/** 岗位名称：必填，要有文字，不能只有数字或符号。 */
export function positionTitle(value) {
  if (!clean(value)) return "请输入岗位名称";
  return /\p{L}/u.test(value) ? "" : "岗位名称要有文字，例如 视觉算法负责人";
}

/** 招聘公司名称：必填，不能只有符号（“360”“1688”这类数字名称合法）。 */
export function companyName(value) {
  if (!clean(value)) return "请选择或输入招聘公司";
  return /[\p{L}\p{N}]/u.test(value) ? "" : "公司名称不能只有符号";
}

/** 关键技能：每一项都不能只有符号（“C++”“5G”“8051”合法）。 */
export function skillNames(values = []) {
  return values.every((value) => /[\p{L}\p{N}]/u.test(value)) ? "" : "技能不能只有符号，请取消勾选后重新填写";
}

/** 年薪，单位固定为万（写在字段名上）：“40-60”“80.5”；顺手写了“万”也认。 */
const SALARY = /^(\d+(?:\.\d+)?)\s*万?(?:\s*[-–—~～至到]+\s*(\d+(?:\.\d+)?)\s*万?)?$/;
const SALARY_MAX_WAN = 10_000;

/**
 * 薪资（年薪，万）：一个数字或一个范围，最低不能高于最高。
 * 大于 1 亿的是按元写的（“800000-1200000”），不能当成万存；月薪和 k 换算不成年薪，也不接受。
 */
export function salaryRange(value) {
  const input = clean(value);
  if (UNKNOWN.has(input)) return "";
  if (/月|[kK]/.test(input)) return "请按年薪填写，例如 40-60";
  const match = SALARY.exec(input);
  if (!match) return "请填写数字或范围，例如 40-60；不确定可以留空";
  const low = Number(match[1]);
  const high = match[2] === undefined ? low : Number(match[2]);
  if (Math.max(low, high) > SALARY_MAX_WAN) return "单位是万，请填写 40-60 这样的数字";
  if (low > high) return "最低薪资不能高于最高薪资";
  return low < 1 ? "年薪不能低于 1 万" : "";
}

/** JD 原文里的年薪（“年薪 50-80 万”“50-80万/年”）→ 表单写法“50-80”；没写清单位的不猜。 */
export function salaryFromText(value) {
  const input = clean(value).replace(/^(?:年薪|每年)\s*/, "").replace(/\s*元?\s*[/每]?\s*年薪?$/, "");
  const problem = /万/.test(input) || /月|[kK]/.test(input) ? salaryRange(input) : "单位看起来不对，请按年薪填写，例如 40-60";
  return problem ? { problem } : { value: input.replace(/[万\s]/g, "") };
}

/** 详情页显示：“40-60” → “40-60 万”。 */
export const salaryLabel = (value) => (clean(value) && !/万|待确认/.test(value) ? `${clean(value)} 万` : clean(value));

/** 年限：一个 0 到 50 之间的数字（最多一位小数），可写“年”“以上”“及以上”“+”。没填或“待确认”合法。 */
const YEARS = /^(\d+(?:\.\d)?)\s*(?:[+＋]\s*年?|年\s*(?:[+＋]|及?以上)?|及?以上)?$/;

export function yearsValue(value) {
  const input = clean(value);
  if (UNKNOWN.has(input)) return "";
  const match = YEARS.exec(input);
  if (!match) return "请填写最低年限，一个数字，例如 5 或 5 年以上";
  return Number(match[1]) <= 50 ? "" : "年限请填写 0 到 50 之间的数字";
}

/** 还在输入时就能确定不对的内容，不等离开输入框就提示；只是还没写完的（“40-”“3 年及”）不提示。 */
export function salaryTyping(value) {
  const error = salaryRange(value);
  return /月|[kK]|[^\d.\s\-–—~～至到万]/.test(clean(value)) || error.startsWith("单位是万") ? error : "";
}

export function yearsTyping(value) {
  const error = yearsValue(value);
  return /^\d+\.$|^\d+(?:\.\d)?\s*年?\s*及?以?$/.test(clean(value)) && !error.startsWith("年限请") ? "" : error;
}

/** 地点文字与城市列表互转：表单里用地点选择组件（数组），保存仍是“北京、上海”这样的文字。 */
export function splitLocations(value) {
  return clean(value).split(/[、,，;；/|\s]+/).map((item) => item.trim()).filter((item) => item && item !== "待确认");
}

export function joinLocations(values) {
  return values.join("、");
}

/** 只保留有错误的字段。 */
export function compactErrors(errors) {
  return Object.fromEntries(Object.entries(errors).filter(([, message]) => message));
}
