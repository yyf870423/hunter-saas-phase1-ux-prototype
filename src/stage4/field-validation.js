// 公共字段校验：按字段类型给出显示在输入框下方的错误文案（空字符串表示合法）。
// 表单即时提示和提交时的校验共用这里的规则，不在页面里各写一套。
// 只校验类型和格式，不设长度上限（测试期间不设功能上限）。

const NUMBER = /\d+(?:\.\d+)?/g;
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

/**
 * 薪资（年薪）：一个数字或一个范围，可带“万”“元”“/年”；最低不能高于最高。
 * 与产品的薪资解析同一口径：最多两个数字，“万”自动换算；月薪和 k 无法换算成年薪，所以不接受。
 */
export function salaryRange(value) {
  const input = clean(value);
  if (UNKNOWN.has(input)) return "";
  if (/月|[kK]/.test(input)) return "请按年薪填写，例如 40-60万";
  const numbers = input.match(NUMBER)?.map(Number) ?? [];
  const leftover = input.replace(NUMBER, "").replace(/[\s\-–—~～至到万元年薪/每]/g, "");
  if (!numbers.length || numbers.length > 2 || leftover)
    return "请填写数字或范围，例如 40-60万；不确定可以留空";
  if (numbers.length === 2 && numbers[0] > numbers[1]) return "最低薪资不能高于最高薪资";
  return "";
}

/** 年限：一个 0 到 50 之间的数字，可写“年”“以上”“及以上”。没填或“待确认”合法。 */
export function yearsValue(value) {
  const input = clean(value);
  if (UNKNOWN.has(input)) return "";
  const numbers = input.match(NUMBER) ?? [];
  const leftover = input.replace(NUMBER, "").replace(/[\s年以及上+＋]/g, "");
  if (numbers.length !== 1 || leftover) return "请填写最低年限，一个数字，例如 5 或 5 年以上";
  const years = Number(numbers[0]);
  return years >= 0 && years <= 50 ? "" : "年限请填写 0 到 50 之间的数字";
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
