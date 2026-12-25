import { initialLinks } from "./publication-library-data.js";
import { describeConditions, hasConditions, parseScopeSentence, sortWorks, worksFor } from "./publication-scope.js";

// 【原型说明】正式产品由模型理解这句话，再由代码校验和查库；这里用本地规则模拟同样的结果。

/** 一次找到很多时先放最相关的这些，其余由用户决定要不要。 */
export const firstBatch = 100;

const nouns = { papers: ["论文", "篇"], patents: ["专利", "件"] };
const followUp = /^(那|就)?(只要|只看|只留|不要|去掉|再加上?|加上|换成|改成|还是刚才|年份|时间|放宽|不限)/;
const takeBack = /^(撤销|取消|都不要|(刚才|刚刚|上面).*(不要|去掉|移除)|把.+(那个|那些|这些)去掉)/;

// 不是在找论文的话，用一句话回应。
const elsewhere = [
  [/导出/, (noun) => ({ text: `这里只能找${noun}。导出在“数据管理”里，可以导出你导入的和候选人已关联的。` })],
  [/(从库里|库里的).*(删|去掉)|删(掉|除)/, () => ({ text: "库里的内容不能删。不想看的可以在列表里勾选后移除。" })],
  [/找\s*\d*\s*(个|位|名).*(候选人|人选|人才)|联系(这|那|他|她|作者)|写(一篇|封|个)|发(邮件|消息)|天气/, (noun) => ({ text: `这里只能找论文和专利。这件事可以到任务里说；想先看这方面的${noun}，直接说方向就行。`, toTask: true })],
];

function merge(before, after) {
  const { conditions, unmatched } = after;
  const next = { ...before };
  for (const key of ["industries", "venues", "patentTypes", "units", "people"]) if (conditions[key].length) next[key] = conditions[key];
  if (conditions.directions.length) Object.assign(next, { directions: conditions.directions, keywords: conditions.keywords, mustInclude: conditions.mustInclude });
  else if (unmatched) next.also = [...(before.also || []), ...conditions.keywords];
  if (conditions.from) Object.assign(next, { from: conditions.from, to: conditions.to });
  if (conditions.firstAuthor) next.firstAuthor = true;
  next.excludes = [...new Set([...before.excludes, ...conditions.excludes])];
  return next;
}

const relaxable = [
  ["venues", "不限会议或期刊", { venues: [] }], ["patentTypes", "不限专利类型", { patentTypes: [] }], ["from", "不限年份", { from: null, to: null }],
  ["firstAuthor", "不限第一作者", { firstAuthor: false }], ["units", "不限单位", { units: [], firstAuthor: false }], ["people", "不限人名", { people: [], firstAuthor: false }],
];

export function searchWith(conditions, kinds, rest = {}) {
  const found = Object.fromEntries(kinds.map((kind) => [kind, sortWorks(worksFor(kind, conditions), conditions, initialLinks).map((work) => work.id)]));
  const total = kinds.reduce((sum, kind) => sum + found[kind].length, 0);
  const base = { ...rest, conditions, kinds, total };
  if (!total) return {
    ...base, type: "none",
    relax: relaxable.filter(([key]) => (Array.isArray(conditions[key]) ? conditions[key].length : conditions[key])).map(([, label, change]) => {
      const looser = { ...conditions, ...change };
      return { label, conditions: looser, count: kinds.reduce((sum, kind) => sum + worksFor(kind, looser).length, 0) };
    }).filter((item) => item.count).slice(0, 2),
  };
  return {
    ...base, type: "found",
    results: Object.fromEntries(kinds.map((kind) => [kind, found[kind].slice(0, firstBatch)])),
    rest: Object.fromEntries(kinds.map((kind) => [kind, found[kind].slice(firstBatch)])),
  };
}

/** 一句话 → 找到什么。last 是页面上还显示着的上一次，接着说时在它的基础上改。 */
export function answerSentence({ sentence, kind, last }) {
  const said = sentence.trim();
  const [noun] = nouns[kind];
  if (last && takeBack.test(said)) return { type: "undo" };
  const elsewhereReply = elsewhere.find(([pattern]) => pattern.test(said));
  if (elsewhereReply) return { type: "ask", ...elsewhereReply[1](noun) };

  const follow = Boolean(last?.conditions) && followUp.test(said);
  const words = follow ? said.replace(/^(那|就)?(还是刚才(那个|那些)?[，,\s]*)?(再加上?|加上|换成|改成)?/, "") : said;
  const parsed = parseScopeSentence(words.replace(/(放宽|缩小|缩短|改|调)到\s*([一二两三四五六七八九十\d]{1,2})\s*年/, "近$2年"), kind);
  if (follow) {
    const topic = parsed.conditions.directions.length || parsed.conditions.industries.length;
    // “只看清华做大模型推理的”自己就说全了，和上一次找到的没有交集，当作新的一次。
    const already = new Set(Object.values(last.results || {}).flat());
    const fresh = topic && /^(只要|只看|只留)/.test(said) && !parsed.kinds.some((one) => worksFor(one, parsed.conditions).some((work) => already.has(work.id)));
    const kinds = /论文|文章|专利/.test(said) ? parsed.kinds : last.kinds;
    // “年份放宽到五年”里剩下的字不是关键词。
    const own = { ...parsed, unmatched: parsed.unmatched && !/^(年份|时间|放宽|不限|还是刚才)/.test(said) };
    const merged = fresh ? null : searchWith(merge(last.conditions, own), kinds, { follow: true, unsupported: parsed.unsupported });
    if (merged && (merged.type === "found" || !topic)) return merged;
  }
  if (!hasConditions(parsed.conditions) || /^(全部|所有|随便)/.test(said)) return {
    type: "ask",
    text: /全部|所有|整个/.test(said)
      ? `整个${noun}库太大，没法一次都放进来。说一下想看哪方面的，比如一个研究方向、一家公司或一个人名。`
      : "想看哪方面的？说一个研究方向、公司、学校或人名都可以。",
  };
  return searchWith(parsed.conditions, parsed.kinds, { follow: false, unsupported: parsed.unsupported });
}

const listed = (kinds, counts) => kinds.filter((kind) => counts[kind]).map((kind) => `${counts[kind]} ${nouns[kind][1]}${nouns[kind][0]}`).join("、");
const size = (groups = {}) => Object.values(groups).reduce((sum, ids) => sum + ids.length, 0);

/** answer 加上 added（这次新放进列表的）和 related（和候选人有关的数量）→ 给用户看的话。 */
export function replyText(answer, kind) {
  const note = answer.unsupported?.length ? `库里没有“${answer.unsupported.join("”“")}”，这部分没有用上。` : "";
  if (answer.type === "ask") return { text: answer.text, note };
  const how = describeConditions(answer.conditions);
  if (answer.type === "none") {
    const names = answer.kinds.map((one) => nouns[one][0]).join("和");
    // 只按原话查题目和摘要的，直接说没有写到这个词的；其余说明是按什么找的。
    const literal = how === `写到${answer.conditions.keywords.map((word) => `“${word}”`).join("或")}`;
    return { text: `没有找到${literal ? `${how}的` : "符合的"}${names}${answer.follow ? "，列表没有变" : ""}。`, how: literal ? "" : how, note };
  }
  const placed = size(answer.results), added = size(answer.added), known = placed - added;
  const several = answer.kinds.length > 1, elsewhereOnly = !several && answer.kinds[0] !== kind;
  const counts = Object.fromEntries(answer.kinds.map((one) => [one, answer.results[one].length + answer.rest[one].length]));
  const unit = several ? "项" : nouns[answer.kinds[0]][1];
  const total = several || elsewhereOnly ? listed(answer.kinds, counts) : `${answer.total} ${unit}`;
  const where = several ? "各自的列表" : elsewhereOnly ? `${nouns[answer.kinds[0]][0]}列表` : "列表";
  const changed = answer.follow && !elsewhereOnly;
  const parts = [changed ? `改好了，现在是 ${total}` : `找到 ${total}`];
  if (answer.total > placed) parts.push(`先放进最相关的 ${placed} ${unit}`);
  else if (changed) { /* 换掉的是刚才那批，不用再说放进列表 */ }
  else if (!added) return { text: `找到 ${total}，列表里都已经有了，现在排在最前面。`, how, note };
  else if (known) parts.push(`其中 ${known} ${unit}列表里已有`, `新放进 ${added} ${unit}`);
  else parts.push(`已放进${where}`);
  if (answer.related) parts.push(answer.related === placed && (changed || !known) ? "都和候选人有关" : `${known && !changed ? "" : "其中 "}${answer.related} ${unit}和候选人有关`);
  return { text: `${parts.join("，")}。`, how, note };
}

