// Replies to a pending “保存修改” card in the position update task.
// A question or an unclear reply never drops the draft; a change of content makes a new version that needs a
// new confirmation. Local rules stand in for the Agent; the “确认 / 否” decision itself stays rule based.
import { approvalReply } from "./typed-reply.js";

export const positionUpdateId = "position-hand";
export const fieldLabels = { salary: "年薪", location: "工作地点" };
export const rematchTitle = "按新要求重新匹配人选";
export const baseline = { salary: "", location: "深圳" };
export const requested = { salary: "90-120", location: "深圳 / 上海" };
export const colleagueSalary = "80-110";

const keepWords = /不改|不动|按现在|保持现在|保留现在/;
const cities = ["北京", "上海", "深圳", "杭州", "广州", "苏州", "南京", "成都", "武汉", "东莞"];

export function displayField(field, value) {
  if (!value) return "未填写";
  return field === "salary" ? `${value.replace("-", "–")} 万` : value.replaceAll(" / ", "、");
}

function salaryIn(text) {
  const match = text.match(/(\d{1,4})\s*(?:万)?\s*(?:-|–|—|~|～|到|至)\s*(\d{1,4})/) || text.match(/(\d{2,4})\s*万/);
  if (!match) return "";
  return match[2] ? `${Number(match[1])}-${Number(match[2])}` : String(Number(match[1]));
}

// Content the user wants changed in this draft. Returns null when the reply asks for no change.
function editsIn(text, patch, current) {
  const next = { ...patch };
  const touched = [];
  for (const clause of text.split(/[，,；;。\n]/)) {
    const aboutSalary = /年薪|薪资|薪酬/.test(clause) || (salaryIn(clause) && !/地点|城市/.test(clause));
    const aboutPlace = /地点|城市/.test(clause) || cities.some((city) => clause.includes(city));
    if (aboutSalary && keepWords.test(clause)) {
      if ("salary" in next) { delete next.salary; touched.push("salary"); }
    } else if (aboutSalary && salaryIn(clause)) {
      next.salary = salaryIn(clause);
      touched.push("salary");
    }
    if (!aboutPlace) continue;
    const named = cities.filter((city) => clause.includes(city));
    if (!named.length && keepWords.test(clause)) {
      if ("location" in next) { delete next.location; touched.push("location"); }
    } else if (named.length) {
      const before = (next.location ?? current.location ?? "").split(" / ").filter(Boolean);
      const places = /去掉|不要|删掉/.test(clause)
        ? before.filter((city) => !named.includes(city))
        : /加|也|还有/.test(clause) ? [...new Set([...before, ...named])] : named;
      if (!places.length) continue;
      next.location = places.join(" / ");
      touched.push("location");
    }
  }
  if (!touched.length) return null;
  const patchNext = Object.fromEntries(Object.entries(next).filter(([field, value]) => value !== (current[field] || "")));
  return { patch: patchNext, edited: touched.filter((field) => field in patchNext) };
}

// “年薪改成 100–130 万可以吗？” asks for a change, not for information.
const asksChange = /改成|改为|改到|换成|调到|调成|加上|再加|去掉|删掉/;

export function replyToPositionDraft(text, draft, current) {
  const value = text.trim();
  const reply = approvalReply(value, draft.kind, draft.conflict ? { approveLabel: "仍按我的修改保存", declineLabel: "保留现在的内容" } : undefined);
  if (["confirm", "decline", "wait"].includes(reply)) return { action: reply };
  if (draft.kind === "update" && (reply !== "question" || asksChange.test(value))) {
    const edit = editsIn(value, draft.patch, current);
    if (edit) return { action: "edit", ...edit };
  }
  return { action: reply };
}

export function answerAboutPosition(text, position) {
  const facts = [];
  if (/年薪|薪/.test(text)) facts.push(position.salary ? `年薪目前是 ${displayField("salary", position.salary)}` : "年薪还没有填写");
  if (/地点|哪里|城市|在哪/.test(text)) facts.push(`工作地点目前是${displayField("location", position.location)}`);
  if (/公司|客户/.test(text)) facts.push(`这个岗位属于${position.company}`);
  if (/状态|招聘|暂停|关闭/.test(text)) facts.push(`岗位目前是“${position.status}”`);
  if (/要求|技能|经验/.test(text)) facts.push(`岗位要求的技能是${(position.skills || []).join("、")}`);
  return facts.length
    ? `${facts.join("；")}。`
    : `现有岗位资料里没有这项信息。${position.name}属于${position.company}，目前“${position.status}”。`;
}

// Fields whose saved value is no longer the one the draft was prepared from.
export const conflictingFields = (draft, position) =>
  Object.keys(draft.patch).filter((field) => (position[field] || "") !== (draft.before[field] || ""));

export const conflictRows = (draft, position) =>
  Object.keys(draft.patch).map((field) => ({
    label: fieldLabels[field],
    drafted: displayField(field, draft.before[field]),
    current: displayField(field, position[field]),
    next: displayField(field, draft.patch[field]),
  }));

export const changeLines = (patch, before) =>
  Object.keys(patch).map((field) => `${fieldLabels[field]}：${displayField(field, before[field])} → ${displayField(field, patch[field])}`);
