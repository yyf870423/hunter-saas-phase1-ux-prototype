// Moving candidates through a position's stages from a task conversation (design 06 §7.5, 02 §7.14).
// Example: “陈楚宁约了一面，梁辰二面过了、进谈薪，周明远客户没通过” →
//   Hunter lists every person with current → target stage and the user's words as the note, then asks
//   “是否执行？请回复“是”“否”，或单独调整某一位。”; “周明远先不动，其他是” writes only the other two.
// Nothing is written before the user confirms; each move records that Hunter made it at the user's request.
import { candidates } from "../stage4/data.js";
import { stageNameById } from "../stage4/pipeline-relations.js";
import { approvalReply } from "./typed-reply.js";

// Later words win when a sentence names two stages (“二面过了、进谈薪” → 谈薪).
const stageWords = [
  [/没通过|未通过|没过|落选|淘汰/g, "rejected"],
  [/候选人不合适|不合适/g, "unsuitable"],
  [/放弃|不考虑了/g, "withdrawn"],
  [/入职/g, "joined"],
  [/谈薪|谈 ?offer/gi, "offer"],
  [/二面/g, "interview-2"],
  [/一面/g, "interview-1"],
  [/已推荐|推荐给客户|推给客户/g, "recommended"],
  [/储备/g, "reserve"],
];

const saveOthers = /^保存其余 ?\d+ ?位吧?[。！!]*$/;
const holdWords = /先不动|不动|不改|不用改|先别|除外|保持/;
const restWords = /其他|其余|别的|剩下/;

// Leaving the process needs a reason: these words alone say the result, not why.
const exitStages = ["rejected", "withdrawn", "unsuitable"];
const resultOnly = /没通过|未通过|没过|落选|淘汰|候选人不合适|不合适|放弃|不考虑了|了|被|已经|已|[\s，,。]/g;
const missingReason = (stage, note) => exitStages.includes(stage) && !note.replace(resultOnly, "");
const reasonNeeded = (stage) => `改为“${stageName(stage)}”要写明原因，回复原因后可以一起保存`;
// A clause that starts with a person who is not in the candidate library must not be read as part of the
// previous person's note, or that person would be moved by mistake.
const unknownPerson = /^(?!周[一二三四五六日天末]|安排)([赵钱孙李周吴郑王冯陈蒋沈韩杨朱秦许何吕张孔曹严华金魏陶姜谢邹章苏潘葛范彭马方任袁柳唐薛贺倪汤罗毕郝安常傅齐康余顾孟黄萧尹姚邵汪毛戴宋庞熊纪舒董梁杜贾江郭梅林钟徐高夏蔡田胡霍万卢丁邓洪石崔程陆甄曲段侯武刘龙叶白][\u4e00-\u9fa5]{1,2}?)(?=约了|约好|进了|进入|过了|一面|二面|没通过|未通过|落选|淘汰|放弃|入职|谈薪|不合适)/;

function lastStage(text) {
  let found = null;
  for (const [pattern, stage] of stageWords) {
    for (const match of text.matchAll(pattern)) {
      if (!found || match.index >= found.index) found = { index: match.index, stage };
    }
  }
  return found?.stage || "";
}

const namesIn = (text, people) =>
  people
    .map((person) => ({ person, index: text.indexOf(person.name) }))
    .filter((item) => item.index >= 0)
    .sort((a, b) => a.index - b.index)
    .map((item) => item.person);

const cleanNote = (text, people) =>
  people
    .reduce((value, person) => value.split(person.name).join(""), text)
    .replace(/^[\s和、及与都也，,；;]+/, "")
    .replace(/[。；;，,\s]+$/, "")
    .trim();

// Parse a message into moves for the position's pipeline. Returns [] when the message names no stage.
export function parsePipelineMessage(text, position) {
  const pipeline = position?.pipeline || [];
  const people = candidates;
  const clauses = text.split(/[，,；;。\n]/).map((part) => part.trim()).filter(Boolean);
  const groups = [];
  for (const clause of clauses) {
    const names = namesIn(clause, people);
    const stranger = names.length ? null : clause.match(unknownPerson)?.[1];
    if (names.length || stranger || !groups.length) groups.push({ names, text: clause, stranger });
    else groups[groups.length - 1].text += "，" + clause;
  }
  const items = [];
  for (const group of groups) {
    const target = lastStage(group.text);
    if (target && group.stranger)
      items.push({ candidateId: `unknown-${group.stranger}`, name: group.stranger, from: "", stage: target, note: "", blocked: "候选人库里没有找到这个人" });
    if (!target || !group.names.length) continue;
    for (const person of group.names) {
      const entry = pipeline.find((item) => item.candidateId === person.id);
      const note = cleanNote(group.text, group.names);
      items.push({
        candidateId: person.id,
        name: person.name,
        from: entry?.stage || "",
        stage: target,
        add: !entry,
        note,
        ...(missingReason(target, note) ? { blocked: reasonNeeded(target), needsReason: true } : {}),
      });
    }
  }
  return items;
}

const stageName = (id) => stageNameById[id] || id;

export const readyItems = (draft) => draft.items.filter((item) => !item.blocked);
export const blockedItems = (draft) => draft.items.filter((item) => item.blocked);

export function draftMarkdown(draft, positionName) {
  const blocked = blockedItems(draft);
  if (!readyItems(draft).length)
    return `「${positionName}」的流程还不能更新，原因见下方。`;
  const lines = readyItems(draft).map((item) =>
    item.add
      ? `- ${item.name}：加入岗位储备，并推进到${stageName(item.stage)}，备注“${item.note}”`
      : item.from === item.stage
        ? `- ${item.name}：已在${stageName(item.stage)}，不用改`
        : `- ${item.name}：${stageName(item.from)} → ${stageName(item.stage)}，备注“${item.note}”`,
  );
  const heldText = draft.held?.length
    ? `\n\n${draft.held.map((item) => `${item.name}保持${stageName(item.from)}`).join("，")}，不改。`
    : "";
  const blockedText = blocked.length ? `\n\n另外 ${blocked.length} 位这次还不能改，原因见下方。` : "";
  return `将更新「${positionName}」的流程：\n\n${lines.join("\n")}${heldText}${blockedText}\n\n是否执行？可点击下方确认按钮，或在原对话单独调整某一位。`;
}

function withStage(item, stage, note) {
  if (item.blocked && !item.needsReason) return item;
  const { blocked, needsReason, ...rest } = item;
  return { ...rest, stage, note, edited: true, ...(missingReason(stage, note) ? { blocked: reasonNeeded(stage), needsReason: true } : {}) };
}

// The user's reply to a pending draft: confirm all, decline, hold some people, or change someone's target.
export function replyToDraft(text, draft) {
  const trimmed = text.trim();
  const reply = approvalReply(trimmed, "pipeline");
  if (reply === "confirm" || saveOthers.test(trimmed)) return { action: "apply", items: draft.items, held: draft.held };
  if (reply === "decline") return { action: "decline" };
  const named = namesIn(trimmed, draft.items.map((item) => ({ id: item.candidateId, name: item.name })));
  if (named.length && holdWords.test(trimmed)) {
    const heldIds = new Set(named.map((person) => person.id));
    const items = draft.items.filter((item) => !heldIds.has(item.candidateId));
    const heldItems = draft.items.filter((item) => heldIds.has(item.candidateId));
    const held = [...(draft.held || []), ...heldItems];
    if (restWords.test(trimmed) && /是|确认|执行|可以|好/.test(trimmed.replace(holdWords, "")))
      return { action: "apply", items, held };
    return { action: "redraft", draft: { ...draft, items, held } };
  }
  // “周明远是薪资没谈拢”：the reason that was missing, for the stage already asked for.
  const waiting = named.length === 1 && draft.items.find((item) => item.candidateId === named[0].id && item.needsReason);
  if (waiting) {
    const said = cleanNote(trimmed, named);
    const reason = said.replace(/^(是因为|因为|原因是|是)/, "").trim();
    if (reason && (said !== reason || !lastStage(trimmed)))
      return {
        action: "redraft",
        draft: { ...draft, items: draft.items.map((item) => (item === waiting ? withStage(item, item.stage, reason) : { ...item, edited: false })) },
      };
  }
  const stage = lastStage(trimmed);
  if (named.length && stage) {
    const ids = new Set(named.map((person) => person.id));
    return {
      action: "redraft",
      draft: {
        ...draft,
        items: draft.items.map((item) =>
          ids.has(item.candidateId) ? withStage(item, stage, cleanNote(trimmed, named) || item.note) : { ...item, edited: false },
        ),
      },
    };
  }
  return { action: "ask" };
}

// People whose stage changed between the draft and the confirmation are left alone and reported one by one.
export function splitChanged(items, pipeline) {
  const now = (item) => pipeline.find((entry) => entry.candidateId === item.candidateId)?.stage || "";
  return {
    items: items.filter((item) => now(item) === item.from),
    skipped: items.filter((item) => now(item) !== item.from)
      .map((item) => ({ name: item.name, reason: `确认前刚被改到${stageName(now(item))}，保持现在的阶段` })),
  };
}

export function resultMarkdown(applied, held, positionId, positionName, skipped = []) {
  const moved = applied.filter((item) => item.from !== item.stage || item.add);
  const lines = moved.map((item) =>
    item.add
      ? `- ${item.name}：加入岗位储备 → ${stageName(item.stage)}`
      : `- ${item.name}：${stageName(item.from)} → ${stageName(item.stage)}`,
  );
  const heldText = held?.length
    ? `\n\n${held.map((item) => `${item.name}保持${stageName(item.from)}`).join("，")}，没有改动。`
    : "";
  const skippedText = skipped.length
    ? `\n\n没有改动 ${skipped.length} 位：\n\n${skipped.map((item) => `- ${item.name}：${item.reason}`).join("\n")}`
    : "";
  const links = [
    `[查看岗位泳道](#/positions/${positionId}?tab=pipeline)`,
    ...moved.map((item) => `[${item.name}](#/candidates/${item.candidateId}?tab=matching)`),
  ].join(" · ");
  if (!moved.length) return `「${positionName}」的流程没有改动，没有写入推进记录。${skippedText}\n\n${links}`;
  return `已更新「${positionName}」的流程，写入 ${moved.length} 条推进记录，记录里写明由 Hunter 按对话要求执行：\n\n${lines.join("\n")}${heldText}${skippedText}\n\n岗位泳道、候选人页的岗位推进和岗位人才梳理已同步。\n\n${links}`;
}
