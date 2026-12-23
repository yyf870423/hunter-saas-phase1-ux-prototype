// Replies about content that has no rules of its own. Everything here works from item names and field labels,
// so a new kind of work does not need a new parser.
import { adjustNames, approvalReply } from "./typed-reply.js";

export const emptyValue = "未注明";
const removes = /去掉|删掉|删除|不要|不写|不用写|别写|不补/;
const sets = /^(?:的内容)?(?:应该|应|要|就)?(?:改成|改为|改到|换成|写成|写|更新为|是|为|[:：])\s*(.+)$/;
const asksChange = /改成|改为|改到|换成|写成|更新为|去掉|删掉/;

const labelsOf = (field) => [field.label, ...(field.say || [])].sort((a, b) => b.length - a.length);
function fieldIn(clause, fields) {
  for (const field of fields) {
    const label = labelsOf(field).find((item) => clause.includes(item));
    if (label) return { field, rest: clause.slice(clause.indexOf(label) + label.length).trim() };
  }
  return null;
}
// “主要反馈：……，……” keeps its commas; anything else is read clause by clause.
const clausesOf = (text, fields) => text.split("\n").flatMap((line) => {
  const value = line.trim();
  return fields.some((field) => labelsOf(field).some((label) => new RegExp(`^${label}\\s*[:：]`).test(value)))
    ? [value] : value.split(/[，,；;。]/);
}).map((clause) => clause.trim()).filter(Boolean);

function editFields(text, items) {
  const fields = items.flatMap((item) => item.fields);
  const next = items.map((item) => ({ ...item, fields: item.fields.map((field) => ({ ...field })) }));
  const edited = [];
  let unclear = "";
  let named = next.length === 1 ? next : [];
  for (const clause of clausesOf(text, fields)) {
    const mentioned = next.filter((item) => clause.includes(item.name));
    if (mentioned.length) named = mentioned;
    const hit = fieldIn(clause, fields);
    if (!hit) continue;
    const value = hit.rest.match(sets)?.[1].replace(/(?:吧|可以吗|行吗|好吗)?[?？]?$/, "").trim();
    if (value) {
      // A new value for one item is never copied to the others.
      if (named.length !== 1) { unclear = hit.field.label; continue; }
      const target = named[0].fields.find((field) => field.key === hit.field.key);
      if (target && target.value !== value) { target.value = value; edited.push(`${named[0].id}.${target.key}`); }
    } else if (removes.test(clause)) {
      for (const item of named.length ? named : next) {
        if (!item.fields.some((field) => field.key === hit.field.key)) continue;
        item.fields = item.fields.filter((field) => field.key !== hit.field.key);
        edited.push(`${item.id}.${hit.field.key}`);
      }
    }
  }
  return { items: next, edited, unclear };
}

// { action: "confirm" | "decline" | "wait" | "question" | "unsure" | "other" }, or an edit of the content.
export function replyToContent(text, items, allItems = items) {
  const value = text.trim();
  const reply = approvalReply(value, "general");
  if (["confirm", "decline", "wait"].includes(reply)) return { action: reply };
  if (reply === "question" && !asksChange.test(value)) return { action: reply };
  const edit = editFields(value, items);
  if (edit.edited.length) {
    const left = edit.items.filter((item) => item.fields.length);
    return left.length ? { action: "edit", items: left, edited: edit.edited } : { action: "empty" };
  }
  if (edit.unclear) return { action: "which", label: edit.unclear };
  const kept = allItems.length > 1 ? adjustNames(value, items, allItems) : null;
  if (!kept) return { action: reply };
  if (!kept.length) return { action: "empty" };
  const ids = kept.map((item) => item.id);
  if (ids.length === items.length && items.every((item) => ids.includes(item.id))) return { action: "same" };
  // What stays keeps its adjusted values; what comes back starts from the prepared content.
  const back = kept.filter((item) => !items.some((current) => current.id === item.id));
  return { action: "edit", items: allItems.filter((item) => ids.includes(item.id)).map((item) => items.find((current) => current.id === item.id) || item), edited: back.map((item) => item.id) };
}

export function answerAboutContent(text, items) {
  const hit = fieldIn(text, items.flatMap((item) => item.fields));
  if (!hit) return "";
  const named = items.filter((item) => text.includes(item.name));
  return (named.length ? named : items).flatMap((item) => item.fields.filter((field) => field.key === hit.field.key)
    .map((field) => `${items.length > 1 ? `${item.name}的` : ""}${field.label}目前写的是“${field.value || emptyValue}”`)).join("；") + "。";
}

// A single question decides one field; a multiple question decides which fields are kept.
export function answerQuestion(question, items, values, text = "") {
  if (question.pick) return values.length
    ? items.map((item) => ({ ...item, fields: item.fields.filter((field) => values.includes(field.key)) })) : null;
  const value = question.options.find((option) => option.value === values[0])?.label || text;
  return value ? items.map((item) => ({ ...item, fields: item.fields.map((field) => field.key === question.field ? { ...field, value } : field) })) : null;
}

// Every value that will be written is listed. Nothing is left out because the content has no design of its own.
export function contentScope(operation, items, edited = []) {
  if (items.length === 1) return [`操作：${operation}`, ...items[0].fields.map((field) => {
    const text = `${field.label}：${field.value || `${emptyValue}，这一项不写入`}`;
    return edited.includes(`${items[0].id}.${field.key}`) ? { text, tag: "刚调整" } : text;
  })];
  return [`操作：${operation}（${items.length} 项）`, ...items.map((item) => {
    const text = `${item.name}：${item.fields.map((field) => `${field.label} ${field.value || emptyValue}`).join("；")}`;
    return edited.some((id) => id === item.id || id.startsWith(`${item.id}.`)) ? { text, tag: "刚调整" } : text;
  })];
}

export const contentRows = (items) => items.map((item) => ({
  id: item.id, title: item.name, subtitle: item.summary,
  details: Object.fromEntries(item.fields.map((field) => [field.label, field.value || emptyValue])),
}));
