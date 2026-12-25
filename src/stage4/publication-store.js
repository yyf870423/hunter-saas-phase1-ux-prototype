import { useSyncExternalStore } from "react";
import { initialLinks, libraryWorks } from "./publication-library-data.js";
import { autoLinks, workPeople } from "./publication-scope.js";
import { answerSentence, searchWith } from "./publication-search.js";
import { privateWork } from "./publication-work.js";

// 仅供原型演示：列表里有哪些作品（found 找到的、imports 导入的）和候选人关联保存在浏览器本地，新标签页也能看到。
// 只记作品，不记当时的说法和条件。
const storageKey = "hunter-publications-v3";
const kinds = ["papers", "patents"];

const trashedWorks = () => [
  { ...privateWork("papers", "paper-old", {
    title: "Learning Dexterous Manipulation from Human Videos", titleZh: "从人类视频学习灵巧操作", year: 2025,
    authorships: [["Lan Shen", ["Fudan University"]]], authors: ["Lan Shen"], institutions: ["Fudan University"],
    summary: "从公开的人手操作视频中提取动作，再迁移到灵巧手上。",
  }), deletedAt: "12-12 09:12", remaining: 17 },
  { ...privateWork("papers", "paper-old-collected", {
    title: "Suction Grasp Planning for Warehouse Picking", titleZh: "仓库拣选中的吸盘抓取规划", year: 2022,
  }), deletedAt: "12-20 15:40", remaining: 25 },
];

const sampleImports = () => ({
  imports: [
    { kind: "papers", workId: "paper-vla-survey" },
    { kind: "papers", workId: "paper-dataclosed" },
    { kind: "papers", workId: "paper-private-report" },
    { kind: "papers", workId: "paper-private-workshop" },
    { kind: "patents", workId: "patent-private-wrist" },
  ],
  privateWorks: [
    privateWork("papers", "paper-private-report", {
      title: "多任务机器人策略评测与数据闭环", year: 2025, venue: "技术报告",
      authorships: [["林昊", ["拓界机器人"]], ["陈松", ["拓界机器人"]]], authors: ["林昊", "陈松"], institutions: ["拓界机器人"],
      summary: "总结机器人策略的数据建设、离线评测与真机验证做法，给出一套可以重复执行的评测流程，并说明评测指标和真实任务成功率之间的关系。",
      fileName: "多任务机器人策略评测与数据闭环.pdf",
    }),
    privateWork("papers", "paper-private-workshop", {
      title: "Field Notes on Fleet Learning for Household Robots", titleZh: "家用机器人群体学习的现场记录", year: 2026, venue: "Workshop",
      authorships: [["Wei Tang", [ "Zhejiang University"]]], authors: ["Wei Tang"], institutions: ["Zhejiang University"],
      doi: "10.48999/fleet.2026.017", summary: "记录一批家用机器人在真实家庭中持续学习半年的过程，说明哪些数据值得回传，以及模型更新后如何避免原有能力变差。",
    }),
    privateWork("patents", "patent-private-wrist", {
      title: "一种机械臂腕部力矩传感装置", type: "实用新型", applicant: "苏州衡力传感有限公司", inventors: ["许佳"], year: 2026,
      publicationNo: "CN223456712U", applicationNo: "CN202620011223.4", applicationDate: "2026-01-09",
      summary: "提供一种安装在机械臂腕部的力矩传感装置，结构紧凑，可以在不更换法兰的情况下加装。",
    }),
  ],
});

const freshState = () => ({
  demo: "fresh", found: [], imports: [], privateWorks: [], trash: trashedWorks(), links: initialLinks,
});

const sampleFound = [["papers", "大模型推理加速"], ["papers", "具身智能"], ["papers", "机器人抓取，近两年的"], ["patents", "具身智能"], ["patents", "机器人抓取"]];

const filledState = () => {
  const samples = sampleImports();
  const base = { ...freshState(), ...samples, demo: "filled", links: [...initialLinks, ...samples.privateWorks.flatMap(autoLinks)] };
  return sampleFound.reduce((current, [kind, sentence]) => putFound(current, answerSentence({ sentence, kind }).results).state, base);
};

function load() {
  try { return JSON.parse(localStorage.getItem(storageKey)) || freshState(); }
  catch { return freshState(); }
}

let state = load();
const listeners = new Set();
const tell = () => listeners.forEach((listener) => listener());
if (typeof window !== "undefined")
  window.addEventListener("storage", (event) => { if (event.key === storageKey) { state = load(); tell(); } });
function commit(next) {
  state = next;
  try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* 隐私模式下只保留在内存 */ }
  tell();
}
const subscribe = (listener) => { listeners.add(listener); return () => listeners.delete(listener); };
export const publicationState = () => state;
export const usePublications = () => useSyncExternalStore(subscribe, () => state, () => state);

export const resetPublications = (demo = "fresh") => {
  for (const kind of kinds) { window.clearTimeout(timers[kind]); runs[kind] = undefined; }
  commit(demo === "filled" ? filledState() : freshState());
};

export const findWork = (current, kind, id) =>
  libraryWorks[kind].find((work) => work.id === id) ||
  current.privateWorks.find((work) => work.kind === kind && work.id === id);

/** 列表里的作品：找到的和导入的合在一起，最近放进来的在前。 */
export function listedWorks(current, kind) {
  const entries = [...current.found, ...current.imports].filter((item) => item.kind === kind).sort((a, b) => (b.at || 0) - (a.at || 0));
  return [...new Set(entries.map((item) => item.workId))].map((id) => findWork(current, kind, id)).filter(Boolean);
}

const nextAt = (current) => Math.max(0, ...[...current.found, ...current.imports].map((item) => item.at || 0)) + 1;
/** 把一批作品放到列表最前面，返回哪些是新放进来的。 */
function putFound(current, results) {
  const at = nextAt(current);
  const inList = new Set([...current.found, ...current.imports].map((item) => item.workId));
  const ids = new Set(Object.values(results).flat());
  return {
    added: Object.fromEntries(Object.entries(results).map(([kind, list]) => [kind, list.filter((id) => !inList.has(id))])),
    state: { ...current, found: [
      ...Object.entries(results).flatMap(([kind, list]) => list.map((workId) => ({ kind, workId, at }))),
      ...current.found.filter((item) => !ids.has(item.workId)),
    ] },
  };
}
const dropFound = (current, added) => {
  const ids = new Set(Object.values(added || {}).flat());
  return { ...current, found: current.found.filter((item) => !ids.has(item.workId)) };
};

export const workLinks = (current, workId) => current.links.filter((item) => item.workId === workId && item.status !== "rejected");
export const candidateLinks = (current, candidateId, status) =>
  current.links
    .filter((item) => item.candidateId === candidateId && item.status === status)
    .map((item) => ({ ...item, work: findWork(current, item.workId.startsWith("patent") ? "patents" : "papers", item.workId) }))
    .filter((item) => item.work);

// 每个页面最近说的一句：run.answer 是正在显示的回复，run.base 是能接着改的那次结果。
// 只在打开期间保留，离开页面再回来还能接着说；不存起来。
const runs = {};
const timers = {};
export const usePublicationRun = (kind) => useSyncExternalStore(subscribe, () => runs[kind], () => runs[kind]);
const setRun = (kind, run) => { runs[kind] = run; tell(); };

/** 只往列表里加，不拿走以前找到的。already：同一次里前面已经加过的。 */
function place(answer, results, already = {}) {
  const { state: next, added } = putFound(state, results);
  commit(next);
  const related = Object.values(results).flat().filter((id) => workLinks(state, id).length).length;
  return {
    ...answer, results, related, listed: listedWorks(state, answer.kinds[0]).length,
    added: Object.fromEntries(Object.entries(added).map(([kind, ids]) => [kind, [...(already[kind] || []), ...ids]])),
  };
}
function finish(kind, sentence, answer, base) {
  if (answer.type === "undo") {
    const count = Object.values(base.added).flat().length;
    commit(dropFound(state, base.added));
    const [noun, unit] = base.kinds.length > 1 ? ["论文和专利", "项"] : base.kinds[0] === "papers" ? ["论文", "篇"] : ["专利", "件"];
    const text = count ? `刚才新加的 ${count} ${unit}已经移出列表。` : `刚才那句没有新加${noun}，列表没有变。要去掉的可以勾选后移出。`;
    return setRun(kind, { status: "done", sentence, answer: { type: "ask", text }, base: count ? base.before : base });
  }
  if (answer.type !== "found") return setRun(kind, { status: "done", sentence, answer: { ...answer, listed: listedWorks(state, kind).length }, base });
  const placed = place(answer, answer.results);
  Object.assign(placed, { sentence, before: base });
  setRun(kind, { status: "done", sentence, answer: placed, base: placed });
}

/** 用户亲手移出过的，接着说时不再放回来。 */
function withoutRemoved(answer, removed) {
  if (!answer.follow || !removed?.length) return answer;
  const keep = (groups = {}) => Object.fromEntries(Object.entries(groups).map(([kind, ids]) => [kind, ids.filter((id) => !removed.includes(id))]));
  const results = keep(answer.results), rest = keep(answer.rest);
  const total = [...Object.values(results), ...Object.values(rest)].flat().length;
  return { ...answer, results, rest, total, removed, type: answer.type === "found" && !total ? "none" : answer.type };
}

/** 说一句话就开始找，找到的直接放进列表。looser：用户点了“不限年份”这类放宽。 */
export function startSearch(kind, sentence, looser) {
  const before = runs[kind];
  const base = before?.base;
  window.clearTimeout(timers[kind]);
  setRun(kind, { status: "running", sentence, before, base });
  timers[kind] = window.setTimeout(() => {
    if (sentence.includes("模拟断网")) return setRun(kind, { status: "failed", sentence, base });
    const answer = looser ? searchWith(looser.conditions, looser.kinds, { follow: looser.follow }) : answerSentence({ sentence, kind, last: base });
    finish(kind, sentence, withoutRemoved(answer, base?.removed), base);
  }, 1100);
}
export function stopSearch(kind) {
  window.clearTimeout(timers[kind]);
  setRun(kind, runs[kind]?.before);
}
/** 撤销这一次：只移出这次新加的，再显示上一次的结果。 */
export function undoSearch(kind) {
  const { added, before } = runs[kind].answer;
  commit(dropFound(state, added));
  setRun(kind, before ? { status: "done", sentence: before.sentence, answer: { ...before, listed: listedWorks(state, before.kinds[0]).length }, base: before } : undefined);
}
/** 把剩下的也放进来。 */
export function placeRest(kind) {
  const { answer, ...run } = runs[kind];
  const all = Object.fromEntries(answer.kinds.map((one) => [one, [...answer.results[one], ...answer.rest[one]]]));
  const placed = place({ ...answer, rest: Object.fromEntries(answer.kinds.map((one) => [one, []])) }, all, answer.added);
  setRun(kind, { ...run, answer: placed, base: placed });
}

/** works：库里已有的传 { workId }，单独保存的传 { work }。 */
export function addImports(kind, works) {
  const own = works.filter((item) => item.work).map((item) => item.work);
  const known = new Set(state.imports.map((item) => item.workId));
  const added = works.map((item) => item.workId || item.work.id).filter((id) => !known.has(id));
  commit({
    ...state,
    privateWorks: [...own, ...state.privateWorks],
    imports: [...added.map((workId) => ({ kind, workId, at: nextAt(state) })), ...state.imports],
    links: [...state.links, ...own.flatMap(autoLinks)],
  });
}

/** 移出列表：单独保存的进回收站，库里的只是不再显示。 */
export function removeWorks(ids) {
  const own = state.privateWorks.filter((work) => ids.includes(work.id));
  commit({
    ...state,
    found: state.found.filter((item) => !ids.includes(item.workId)),
    imports: state.imports.filter((item) => !ids.includes(item.workId)),
    privateWorks: state.privateWorks.filter((work) => !ids.includes(work.id)),
    trash: [...own.map((work) => ({ ...work, deletedAt: "刚刚", remaining: 30 })), ...state.trash],
  });
  // 刚才那句回复里的数量已经不对了，不再显示；列表里还有内容时仍然可以接着说。
  for (const kind of kinds) {
    const base = runs[kind]?.base;
    if (runs[kind] && runs[kind].status !== "running") setRun(kind, base && listedWorks(state, kind).length ? { status: "quiet", base: { ...base, removed: [...(base.removed || []), ...ids] } } : undefined);
  }
}

const sameTitle = (left, right) => left.trim().toLowerCase() === right.trim().toLowerCase();
/** 删除期间库里已经收录了同一篇时，返回库里的那篇。 */
export const collectedTwin = (work) =>
  libraryWorks[work.kind].find((item) => sameTitle(item.title, work.title));

export function restoreWork(id) {
  const work = state.trash.find((item) => item.id === id);
  if (!work) return;
  const twin = collectedTwin(work);
  const { deletedAt, remaining, ...restored } = work;
  commit({
    ...state,
    trash: state.trash.filter((item) => item.id !== id),
    privateWorks: twin ? state.privateWorks : [restored, ...state.privateWorks],
    imports: state.imports.some((item) => item.workId === (twin?.id || id))
      ? state.imports
      : [{ kind: work.kind, workId: twin?.id || id, at: nextAt(state) }, ...state.imports],
  });
}
export const purgeWork = (id) => commit({ ...state, trash: state.trash.filter((item) => item.id !== id) });

const pairOf = (item) => `${item.workId}|${item.person}|${item.candidateId}`;
/** 用户确认、否认或解除关联，可以一次处理很多条，返回撤销的方法。用户的决定优先，系统重新比对时不改。 */
export function decideLinks(items, status) {
  const pairs = new Set(items.map(pairOf));
  // 同一处署名只能是一个人：确认时替换掉原来关联的人。
  const people = new Set(items.map((item) => `${item.workId}|${item.person}`));
  const replaced = (item) => pairs.has(pairOf(item)) || (status === "linked" && item.status === "linked" && people.has(`${item.workId}|${item.person}`));
  const before = state.links.filter(replaced);
  const decided = items.map(({ workId, person, candidateId }) =>
    ({ workId, person, candidateId, status, source: "user", reason: status === "linked" ? "你确认过是本人" : "你说过不是本人" }));
  commit({ ...state, links: [...state.links.filter((item) => !replaced(item)), ...decided] });
  return () => commit({ ...state, links: [...state.links.filter((item) => !pairs.has(pairOf(item))), ...before] });
}
export const decideLink = (workId, person, candidateId, status) => decideLinks([{ workId, person, candidateId }], status);

/** 单独保存的可以改；作者或单位变了要重新和候选人比对，用户判断过的不动。 */
export function updatePrivateWork(id, fields) {
  const work = { ...state.privateWorks.find((item) => item.id === id), ...fields };
  const kept = state.links.filter((item) => item.workId !== id || (item.source === "user" && workPeople(work).includes(item.person)));
  const decided = new Set(kept.map(pairOf));
  commit({
    ...state,
    privateWorks: state.privateWorks.map((item) => (item.id === id ? work : item)),
    links: [...kept, ...autoLinks(work).filter((item) => !decided.has(pairOf(item)))],
  });
}
