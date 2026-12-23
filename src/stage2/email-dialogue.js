// Reads what the user types while an email draft waits to be sent. The draft stays until it is sent or declined.
import { adjustNames, approvalReply, pendingReply } from "./typed-reply.js";

const quoted = (value) => value.trim().replace(/^[“"「『]/, "").replace(/[”"」』]?[。]?$/, "").trim();
const asksEdit = /主题|标题|正文|开头|结尾|落款|语气|措辞|客气|正式|简短|精简|短一点|长一点|改一下|改改|重写|附件/;

// Returns { action: "confirm" | "decline" | "edit" | "keep", ... }, or null when the message is about something else.
export function readEmailReply(text, { subject, body, recipients, people = [] }) {
  const value = text.trim();
  const reply = approvalReply(value, "email");
  if (reply === "confirm" || reply === "decline") return { action: reply };
  const patch = {}, changed = [];
  const title = value.match(/(?:主题|标题)(?:再)?(?:改成|改为|换成|改到|写成|用)[：:]?\s*(.+)$/)?.[1];
  if (title) { patch.subject = quoted(title); changed.push("主题"); }
  const added = value.match(/(?:加上|加一句|加一段|补一句|补充一句|加)(?:一句)?(?:话)?[：:]?\s*(?=[“"「『])(.+)$/)?.[1] || value.match(/(?:加上|加一句|加一段|补一句|补充一句)(?:话)?[：:]\s*(.+)$/)?.[1];
  if (added && !title) {
    // New sentences go before the signature, which is the last paragraph.
    const parts = body.split("\n\n");
    parts.splice(-1, 0, quoted(added));
    patch.body = parts.join("\n\n"); changed.push("正文");
  }
  const included = people.filter((person) => recipients.includes(person.email));
  const next = title || added ? null : adjustNames(value, included, people);
  if (next && next.length !== included.length && next.length) {
    patch.recipients = next.map((person) => person.email).join(", ");
    changed.push("收件人");
  }
  if (changed.length) return { action: "edit", patch, message: `已改好${changed.join("和")}，邮件还没有发出。请核对后回复“确认发送”，或继续说明要改哪里。` };
  if (next && !next.length) return { action: "keep", message: "这样就没有收件人了，所以没有改动。不想发送的话，回复“先不发”就可以。" };
  if (asksEdit.test(value) && reply !== "question")
    return { action: "keep", message: "这条修改要求已记下，邮件还没有发出。\n\n> 【原型说明，正式实现不展示】本地演示只能按“主题改成……”“加一句：……”“不要发给某人”实际修改；正式产品由 Hunter 改写后再给用户核对。" };
  const kept = pendingReply(value, "email");
  return kept ? { action: "keep", message: kept } : null;
}
