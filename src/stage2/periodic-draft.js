import { parseScheduleRule, scheduleRuleLabel } from "./schedule-rule.js";

export const periodicDraftKey = "hunter-periodic-confirmed-drafts-v1";
export const periodicOverridesKey = "hunter-periodic-config-overrides-v1";
export const periodicRunsKey = "hunter-periodic-runs-v1";

const cadence = /^(?:每\s*[1-9]\d*\s*天|每两周周[一二三四五六日天]|每周[一二三四五六日天]?|每天|每月\s*(?:[1-9]|[12]\d|3[01])\s*日)\s*(?:(?:[01]?\d|2[0-3]):[0-5]\d)?\s*[，,：:]?\s*/;

export function periodicGoal(text) {
  const trimmed = text.trim();
  return trimmed.replace(cadence, "") || trimmed;
}

const hours = ["零", "一", "二", "三", "四", "五", "六", "七", "八", "九", "十", "十一", "十二"];
// “下午3点半” → “ 15:30”
export const clockTime = (text) => text.replace(/(凌晨|早上|上午|中午|下午|晚上)?\s*(\d{1,2}|十[一二]?|[一二两三四五六七八九])\s*点\s*(半|(\d{1,2})\s*分?)?/g, (_, part, value, half, minute) => {
  let hour = Number(value) || hours.indexOf(value === "两" ? "二" : value);
  if (/下午|晚上/.test(part || "") && hour < 12) hour += 12;
  return ` ${String(hour).padStart(2, "0")}:${half === "半" ? "30" : String(minute || 0).padStart(2, "0")}`;
});

export function periodicSchedule(said, defaultTime = "") {
  const text = clockTime(said);
  if (parseScheduleRule(text.trim())) return scheduleRuleLabel(parseScheduleRule(text.trim()));
  const explicit = text.match(/(?:每天|每周[一二三四五六日](?:、周[一二三四五六日])*|每月\s+[\d、]+\s+日)\s+\d{1,2}:\d{2}/)?.[0];
  if (explicit && parseScheduleRule(explicit)) return scheduleRuleLabel(parseScheduleRule(explicit));
  const schedule = text.match(/(?:每两周周[一二三四五六日天]|每周[一二三四五六日天]|每天|每\s*[1-9]\d*\s*天|每月\s*(?:[1-9]|[12]\d|3[01])\s*日)\s*(?:[01]?\d|2[0-3]):[0-5]\d/)?.[0].replace(/\s+/g, " ");
  if (schedule || !defaultTime) return schedule || "";
  const frequency = text.match(/(?:每两周周[一二三四五六日天]|每周[一二三四五六日天]|每天|每\s*[1-9]\d*\s*天|每月\s*(?:[1-9]|[12]\d|3[01])\s*日)/)?.[0];
  return frequency ? frequency.replace(/\s+/g, " ") + " " + defaultTime : "";
}

export function readPeriodicOverrides(storage = sessionStorage) {
  try {
    const value = JSON.parse(storage.getItem(periodicOverridesKey) || "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch { return {}; }
}

export function readPeriodicRuns(fallback, storage = sessionStorage) {
  try {
    const values = JSON.parse(storage.getItem(periodicRunsKey) || "null");
    return Array.isArray(values) && values.every((item) => item && typeof item.id === "string" && typeof item.taskId === "string" && typeof item.status === "string") ? values : fallback;
  } catch { return fallback; }
}

export function readPeriodicDrafts(storage = sessionStorage) {
  try {
    const values = JSON.parse(storage.getItem(periodicDraftKey) || "[]");
    return Array.isArray(values) ? values.filter((item) => item && typeof item.id === "string" && typeof item.prompt === "string" && typeof item.schedule === "string" && item.prompt && periodicSchedule(item.schedule) === item.schedule) : [];
  } catch { return []; }
}
