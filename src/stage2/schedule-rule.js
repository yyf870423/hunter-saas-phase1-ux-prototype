export const scheduleTimezone = "Asia/Shanghai";
export const weekdayNames = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"];
export const defaultScheduleRule = { version: 1, frequency: "weekly", timezone: scheduleTimezone, hour: 9, minute: 0, weekdays: [1], monthdays: [] };

export function scheduleRuleError(rule) {
  if (!rule || rule.version !== 1 || rule.timezone !== scheduleTimezone || !["daily", "weekly", "monthly"].includes(rule.frequency)) return "请选择有效的执行周期。";
  if (!Number.isInteger(rule.hour) || rule.hour < 0 || rule.hour > 23 || !Number.isInteger(rule.minute) || rule.minute < 0 || rule.minute > 59) return "请填写有效的小时和分钟。";
  for (const [key, max] of [["weekdays", 7], ["monthdays", 31]]) {
    if (!Array.isArray(rule[key]) || rule[key].some(value => !Number.isInteger(value) || value < 1 || value > max) || new Set(rule[key]).size !== rule[key].length) return "请选择有效的执行日期。";
  }
  if (rule.frequency === "weekly" && !rule.weekdays.length) return "请至少选择一个星期。";
  if (rule.frequency === "monthly" && !rule.monthdays.length) return "请至少选择一个日期。";
  if (rule.frequency !== "weekly" && rule.weekdays.length || rule.frequency !== "monthly" && rule.monthdays.length) return "执行周期与日期不一致。";
  return "";
}

export function scheduleRuleLabel(rule) {
  if (scheduleRuleError(rule)) return "执行周期未设置完整";
  const prefix = rule.frequency === "daily" ? "每天" : rule.frequency === "weekly" ? "每" + [...rule.weekdays].sort((a, b) => a - b).map(day => weekdayNames[day - 1]).join("、") : "每月 " + [...rule.monthdays].sort((a, b) => a - b).join("、") + " 日";
  return `${prefix} ${String(rule.hour).padStart(2, "0")}:${String(rule.minute).padStart(2, "0")}`;
}

export function parseScheduleRule(label) {
  const time = label.match(/(\d{1,2}):(\d{2})$/);
  if (!time) return null;
  const rule = { ...defaultScheduleRule, weekdays: [], monthdays: [], hour: Number(time[1]), minute: Number(time[2]) };
  if (/^每天\s/.test(label)) rule.frequency = "daily";
  else if (/^每周/.test(label)) {
    rule.frequency = "weekly";
    rule.weekdays = [...label.matchAll(/周([一二三四五六日天])/g)].map(match => match[1] === "天" ? 7 : "一二三四五六日".indexOf(match[1]) + 1);
  } else if (/^每月\s/.test(label)) {
    rule.frequency = "monthly";
    rule.monthdays = (label.match(/^每月\s+([\d、]+)\s+日/)?.[1] || "").split("、").map(Number);
  } else return null;
  return scheduleRuleError(rule) ? null : rule;
}

// Local prototype preview only, not the product scheduler. China has no DST.
export function nextSchedulePreview(rule, now = new Date()) {
  if (scheduleRuleError(rule)) return null;
  const shifted = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  for (let offset = 0; offset < 370; offset++) {
    const local = new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate() + offset, rule.hour, rule.minute));
    const candidate = new Date(local.getTime() - 8 * 60 * 60 * 1000);
    if (candidate <= now) continue;
    if (rule.frequency === "weekly" && !rule.weekdays.includes(local.getUTCDay() || 7)) continue;
    if (rule.frequency === "monthly" && !rule.monthdays.includes(local.getUTCDate())) continue;
    return candidate;
  }
  return null;
}

export function schedulePreviewLabel(rule, now) {
  const next = nextSchedulePreview(rule, now);
  return next ? new Intl.DateTimeFormat("zh-CN", { timeZone: scheduleTimezone, year: "numeric", month: "2-digit", day: "2-digit", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(next) : "—";
}
