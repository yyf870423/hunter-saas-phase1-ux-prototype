// The input box is the main way forward; confirmation and choice cards are shortcuts for it.
// These rules read a typed reply the same way for every card, so typing gives the same result as clicking.
// When a reply is not clear enough it is never taken as a confirmation or as a choice.
import { executionApprovalCopy } from "./execution-approval-copy.js";

const agree = /^(?:是|是的|好|好的|好呀|嗯+|行|行的|可以|可以的|确认|没问题|没有问题|同意|就?这样(?:办|做)?|就?这么(?:办|做)|按这个来|照这个来|按这个办|执行|ok)(?:吧|了|啦|呀)?$/i;
// Sending to somebody outside cannot be undone, so a casual “嗯” is not enough for it.
const agreeToSend = /^(?:是|是的|好|好的|可以|可以的|确认|同意|执行)(?:吧|了)?$/;
const refuse = /^(?:否|不|不行|不了|不同意|取消|算了|先不改|放弃)(?:吧|了)?$/;
const wait = /^(?:等一下|等一等|等等|等会儿?|稍等|先等等|先别|我想想|我再想想|晚点再说|回头再说|先放着)(?:吧|哈)?$/;
const filler = /^(?:谢谢|辛苦了?|麻烦了?|那|那就|好|对)$/;
// What users call each operation, besides the text on its button.
const verbs = {
  general: "执行|保存|写入|更新|创建|处理",
  "task-plan": "执行|开始", identity: "处理", email: "发送|发出|发出去|发", reserve: "加入|加入储备", pipeline: "保存|更新|推进",
  import: "导入|写入", "import-match": "导入|导入并匹配", opportunity: "入库|写入|保存|创建", position: "创建|写入|保存|入库", update: "保存|写入|更新",
  rematch: "匹配|重新匹配", mapping: "保存|更新", contacts: "建档|保存", "research-contacts": "继续|继续核实|核实",
  followup: "保存|安排", "followup-record": "保存|记录", "followup-cancel": "取消安排", periodic: "创建|保存", "periodic-update": "保存|更新",
};
const anyVerb = [...new Set(Object.values(verbs).flatMap((item) => item.split("|")))].join("|");
const refuseVerb = new RegExp(`^(?:邮件)?(?:先|暂|暂时|还是|这次)*(?:不(?:用|要|必)?|别)(?:${anyVerb}|修改|改|匹配)?(?:了|吧)?$`);

const clean = (text) => String(text || "").trim().replace(/[。.!！~～\s]+$/, "").trim();
const bare = (text) => clean(text).replace(/^(?:那就|那|请|帮我|麻烦|就(?!这))(?=.)/, "").replace(/\s+/g, "");
const asks = (text) => /[?？]$|吗$|是否|多少|哪[个家里些位]|是谁|什么|为什么|怎么|几[个位]/.test(clean(text));

// "confirm" | "decline" | "wait" | "question" | "unsure" | "other"
export function approvalReply(text, action = "", { approveLabel, declineLabel } = {}) {
  const value = clean(text);
  if (!value) return "other";
  const copy = executionApprovalCopy[action];
  const says = (label, clause) => Boolean(label) && bare(clause).replace(/吧$/, "") === label.replace(/\s+/g, "");
  const confirms = (clause) => (action === "email" ? agreeToSend : agree).test(bare(clause)) ||
    says(approveLabel, clause) || says(copy?.approve, clause) ||
    Boolean(verbs[action]) && new RegExp(`^(?:确认|可以|直接|现在)?(?:${verbs[action]})(?:吧|了)?$`).test(bare(clause));
  const declines = (clause) => refuse.test(bare(clause)) || refuseVerb.test(bare(clause)) || says(declineLabel, clause) || says(copy?.decline, clause);
  if (asks(value)) return "question";
  const clauses = value.split(/[，,；;。\n]/).map(clean).filter((clause) => clause && !/^(?:谢谢|辛苦了?|麻烦了?)$/.test(clause));
  if (!clauses.length) return "other";
  if (clauses.every(confirms)) return "confirm";
  if (clauses.every((clause) => wait.test(bare(clause)))) return "wait";
  // On “取消这次安排？” a bare “取消” can mean either answer.
  if (action === "followup-cancel" && /^取消(?:吧|了)?$/.test(bare(value))) return "unsure";
  if (clauses.every(declines)) return "decline";
  // Half an agreement (“行吧，那就先这样”), an objection, or the button of another card: ask instead of guessing.
  const half = clauses.some((clause) => !/^(?:这样|这么办)吧?$/.test(bare(clause)) && (confirms(clause) || declines(clause) || agree.test(bare(clause))));
  return value.length <= 12 && (half || /^(?:确认|不对|不是|错了|有问题|好像不|不太对)/.test(value)) ? "unsure" : "other";
}

// “好的”“嗯” only acknowledge what was said last. “是”“确认”, or naming the operation, says more than that.
const nod = (clause) => agree.test(bare(clause)) && !/^(?:是|是的|确认|执行)(?:吧|了|啦|呀)?$/.test(bare(clause));
export const nods = (text) => {
  const clauses = clean(text).split(/[，,；;。\n]/).map(clean).filter((clause) => clause && !/^(?:谢谢|辛苦了?|麻烦了?)$/.test(clause));
  return clauses.length > 0 && clauses.every(nod);
};

// Declining closes the card. Afterwards only a clear reply brings the content back; “好的” never runs it.
export const resumesDeclined = (text, action, labels) => approvalReply(text, action, labels) === "confirm" && !nods(text);
// `review`: the content is shown again first instead of running right away.
export const howToResume = (action, review = false) => `需要时回复“${executionApprovalCopy[action].approve}”${review ? "，会先重新打开给你核对" : "就可以"}。`;

// What Hunter says when the reply neither decides nor changes the pending content. The content stays.
export function pendingReply(text, action, labels) {
  const reply = approvalReply(text, action, labels);
  if (reply === "wait") return "好的，先不执行。这份内容会一直保留，随时可以回来确认。";
  if (reply === "unsure") return action === "email"
    ? "邮件还没有发出。要发送的话，请回复“确认发送”；要调整的话，直接说改哪里。"
    : "还没有执行。要按下面的内容执行，回复“是”；要调整的话，直接说改哪里。";
  if (reply === "question") return "这份内容还没有执行，会一直保留，可以随时确认。\n\n> 【原型说明，正式实现不展示】本地演示不能回答任意问题；正式产品由 Hunter 结合任务资料回答。";
  return "";
}

// “不要赵星羽”“只要林昊和陈楚宁”“把周明远加回来”：changes who is included. Returns the new list, or null when the
// message does not change it. `included` and `known` hold objects with a name.
export function adjustNames(text, included, known) {
  if (/为什么|怎么|是否|是谁|多少|哪/.test(text)) return null;
  let list = null;
  for (const clause of clean(text).split(/[，,；;。\n]/)) {
    const named = known.filter((person) => clause.includes(person.name));
    if (!named.length) continue;
    const has = (person) => named.some((item) => item.name === person.name);
    const now = list || included;
    if (/不要|不选|不加|不发|不存|不用|不建|去掉|删掉|删除|移除|排除|除了|除去|先不|别/.test(clause)) list = now.filter((person) => !has(person));
    else if (/只|仅/.test(clause)) list = named;
    else if (/加|补|也|还有|带上/.test(clause)) list = [...now, ...named.filter((person) => !now.some((item) => item.name === person.name))];
  }
  return list;
}

const digits = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, a: 1, b: 2, c: 3, d: 4, e: 5 };
const number = (value) => digits[value.toLowerCase()] || Number(value);
const negative = /不|别|无需|除了|除去/;

export const skipsQuestion = (text) => /^(?:这次|暂时|先)*(?:暂不回答|不回答|不选了?|跳过|都不要|都不选|没有了?|不清楚|不确定|以后再说)(?:吧)?$/.test(bare(text)) || approvalReply(text) === "decline";

// Reads a typed answer to a choice card. Options may carry `match` for how users say them, and `matchNot` for
// the same choice said as a negative sentence (“不要合并” → keep separate). Returns null when it is not clear.
export function choiceReply(text, options, mode = "single") {
  const value = clean(text);
  const list = options.filter((option) => option.value !== "custom");
  if (!list.length || !value || asks(value)) return null;
  const chosen = new Set();
  let extra = false;
  const clauses = value.split(mode === "multiple" ? /[，,；;。\n、]|和|以及/ : /[，,；;。\n]/).map(bare).filter(Boolean);
  for (const clause of clauses) {
    const core = clause.replace(/^(?:我)?(?:先)?(?:选择?|要|按)(?=.)/, "").replace(/(?:就行|就好|就可以|都?可以|吧)$/, "");
    const ordinal = core.match(/^第?([一二三四五1-5a-eA-E])(?:个|项|条|种)?(?:方案|选项)?$/);
    const first = core.match(/^前([两二三四2-4])(?:个|项|条)?$/);
    if (ordinal && number(ordinal[1]) <= list.length) chosen.add(list[number(ordinal[1]) - 1].value);
    else if (/^最后(?:一)?(?:个|项|条)$/.test(core)) chosen.add(list.at(-1).value);
    else if (mode === "multiple" && first) list.slice(0, number(first[1])).forEach((option) => chosen.add(option.value));
    else if (mode === "multiple" && /^(?:都要|都选|全选|全都要|全部|都核实|[三3]个都要|全部都要)$/.test(core)) list.forEach((option) => chosen.add(option.value));
    else {
      const no = negative.test(clause);
      const exact = list.filter((option) => clause.includes(option.label.replace(/\s+/g, "")));
      const found = exact.length ? exact : list.filter((option) => (no ? option.matchNot : option.match)?.test(clause));
      found.forEach((option) => chosen.add(option.value));
      if (found.length !== 1 || clause.length > 12) extra ||= !filler.test(clause);
    }
  }
  if (!chosen.size || (mode !== "multiple" && chosen.size > 1)) return null;
  return { values: list.filter((option) => chosen.has(option.value)).map((option) => option.value), extra };
}
