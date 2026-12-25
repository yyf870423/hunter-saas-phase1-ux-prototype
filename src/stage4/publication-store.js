import { useSyncExternalStore } from "react";
import { initialLinks, libraryWorks } from "./publication-library-data.js";
import { autoLinks, parseScopeSentence, worksFor } from "./publication-scope.js";
import { privateWork } from "./publication-work.js";

// 仅供原型演示：用户选的方向、导入的内容和候选人关联保存在浏览器本地，新标签页也能看到。
const storageKey = "hunter-publications-v1";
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
  demo: "fresh", scopes: [], imports: [], privateWorks: [], trash: trashedWorks(), collected: [], refused: [], links: initialLinks,
});

const sampleScope = (kind, sentence, name) => {
  const parsed = parseScopeSentence(sentence, kind);
  return { id: `scope-${kind}-${name}`, kind, sentence, name, conditions: parsed.conditions };
};

const filledState = () => ({
  ...freshState(), ...sampleImports(), demo: "filled",
  links: [...initialLinks, ...sampleImports().privateWorks.flatMap(autoLinks)],
  scopes: [
    sampleScope("papers", "机器人抓取，近两年的", "机器人抓取"),
    sampleScope("papers", "具身智能", "具身智能"),
    sampleScope("papers", "大模型推理加速", "大模型推理加速"),
    sampleScope("patents", "机器人抓取", "机器人抓取"),
    sampleScope("patents", "具身智能", "具身智能"),
  ],
});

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

export const resetPublications = (demo = "fresh") => commit(demo === "filled" ? filledState() : freshState());

/** 库里的作品，含运营后来收录的；不含用户单独保存的。 */
export const collectedLibrary = (current) =>
  Object.fromEntries(kinds.map((kind) => [kind, [...libraryWorks[kind], ...current.collected.filter((work) => work.kind === kind)]]));

export const findWork = (current, kind, id) =>
  collectedLibrary(current)[kind].find((work) => work.id === id) ||
  current.privateWorks.find((work) => work.kind === kind && work.id === id);

export const importedWorks = (current, kind) =>
  current.imports.filter((item) => item.kind === kind).map((item) => findWork(current, kind, item.workId)).filter(Boolean);

/** 列表能看到的只有两类：所选方向命中的，和自己导入的。 */
export function visibleWorks(current, kind, tab = "all") {
  if (tab === "imported") return importedWorks(current, kind);
  const library = collectedLibrary(current);
  const scopes = current.scopes.filter((scope) => scope.kind === kind && (tab === "all" || scope.id === tab));
  const works = scopes.flatMap((scope) => worksFor(kind, scope.conditions, library));
  if (tab === "all") works.push(...importedWorks(current, kind));
  return [...new Map(works.map((work) => [work.id, work])).values()];
}

export const workLinks = (current, workId) => current.links.filter((item) => item.workId === workId && item.status !== "rejected");
export const candidateLinks = (current, candidateId, status) =>
  current.links
    .filter((item) => item.candidateId === candidateId && item.status === status)
    .map((item) => ({ ...item, work: findWork(current, item.workId.startsWith("patent") ? "patents" : "papers", item.workId) }))
    .filter((item) => item.work);

export function addScopes(scopes) {
  const added = scopes.map((scope) => ({ ...scope, id: `scope-${crypto.randomUUID()}` }));
  commit({ ...state, scopes: [...state.scopes, ...added] });
  return added;
}
export const updateScope = (id, patch) =>
  commit({ ...state, scopes: state.scopes.map((scope) => (scope.id === id ? { ...scope, ...patch } : scope)) });
export const removeScope = (id) => commit({ ...state, scopes: state.scopes.filter((scope) => scope.id !== id) });

/** works：库里已有的传 { workId }，单独保存的传 { work }。 */
export function addImports(kind, works) {
  const own = works.filter((item) => item.work).map((item) => item.work);
  const known = new Set(state.imports.map((item) => item.workId));
  const added = works.map((item) => item.workId || item.work.id).filter((id) => !known.has(id));
  commit({
    ...state,
    privateWorks: [...own, ...state.privateWorks],
    imports: [...added.map((workId) => ({ kind, workId })), ...state.imports],
    links: [...state.links, ...own.flatMap(autoLinks)],
  });
}

export function removeImported(ids) {
  const own = state.privateWorks.filter((work) => ids.includes(work.id));
  commit({
    ...state,
    imports: state.imports.filter((item) => !ids.includes(item.workId)),
    privateWorks: state.privateWorks.filter((work) => !ids.includes(work.id)),
    trash: [...own.map((work) => ({ ...work, deletedAt: "刚刚", remaining: 30 })), ...state.trash],
  });
}

const sameTitle = (left, right) => left.trim().toLowerCase() === right.trim().toLowerCase();
/** 删除期间库里已经收录了同一篇时，返回库里的那篇。 */
export const collectedTwin = (current, work) =>
  collectedLibrary(current)[work.kind].find((item) => sameTitle(item.title, work.title));

export function restoreWork(id) {
  const work = state.trash.find((item) => item.id === id);
  if (!work) return;
  const twin = collectedTwin(state, work);
  const { deletedAt, remaining, ...restored } = work;
  commit({
    ...state,
    trash: state.trash.filter((item) => item.id !== id),
    privateWorks: twin ? state.privateWorks : [restored, ...state.privateWorks],
    imports: state.imports.some((item) => item.workId === (twin?.id || id))
      ? state.imports
      : [{ kind: work.kind, workId: twin?.id || id }, ...state.imports],
  });
}
export const purgeWork = (id) => commit({ ...state, trash: state.trash.filter((item) => item.id !== id) });

/** 用户确认、否认或解除关联。用户的决定优先，系统重新比对时不改。 */
export function decideLink(workId, person, candidateId, status) {
  const others = state.links.filter((item) => !(item.workId === workId && item.person === person && item.candidateId === candidateId));
  const existing = state.links.filter((item) => item.workId === workId && item.person === person && item.status === "linked");
  const kept = status === "linked" ? others.filter((item) => !existing.includes(item)) : others;
  commit({ ...state, links: [...kept, { workId, person, candidateId, status, source: "user", reason: "你确认过是本人" }] });
}

/** 运营收录：进入 Hunter 的库，用户单独保存的那份换成库里的，候选人关联保留。 */
export function collectWork(id, fields) {
  const work = state.privateWorks.find((item) => item.id === id);
  if (!work) return;
  const { private: _own, fileName, ...collected } = work;
  commit({
    ...state,
    privateWorks: state.privateWorks.filter((item) => item.id !== id),
    collected: [...state.collected, { ...collected, ...fields }],
  });
}
export const refuseWork = (id) => commit({ ...state, refused: [...state.refused, id] });
