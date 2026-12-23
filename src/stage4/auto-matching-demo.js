import { candidates } from "./data.js";
import { normalizeEducation, normalizeEducationMode } from "./education-policy.js";
import { matchingCatalog } from "./matching-catalog.js";
import { gridPositions, gridResults, matchGridExample } from "./match-grid-demo.js";
import { batchPersonMatch, batchPosition, batchPositions, screenPerson } from "./prescreen-demo.js";

// 自动匹配的虚构演示数据：岗位页、候选人页、导入详情都从这里取，同一个人在同一个岗位上分数、结论、理由一致。
// 仅用于原型；正式产品使用同一套 AI 匹配结果。

export const openPositions = [
  { id: "position-vla", name: "具身智能 VLA 算法负责人", company: "星澜机器人", minEducation: "硕士" },
  { id: "position-platform", name: "机器人数据平台负责人", company: "拓界机器人" },
  { id: "position-hand", name: "灵巧手结构工程师", company: "灵跃科技" },
  { id: "demo-position-embedded", name: "嵌入式软件工程师", company: "沐风科技" },
  { id: "demo-position-supply", name: "供应链总监", company: "云序科技" },
  { id: "demo-position-test", name: "整机测试负责人", company: "穹顶智能", minYears: 8 },
  { id: "demo-position-sales", name: "大客户销售总监", company: "灵跃科技" },
  { id: "demo-position-battery", name: "电池研发工程师", company: "沐风科技" },
  ...gridPositions.filter(position => gridResults[position.id]),
];
export const openPositionLabel = (position) => `${position.name} · ${position.company}`;
export const hasPositionPage = (position) => position.id.startsWith("position-");
export const positionsByLabel = (labels = []) =>
  openPositions.filter((position) => labels.includes(openPositionLabel(position)) || labels.includes(position.id));

// 匹配范围 → 岗位。写入时记录的是岗位名称，读取时换回岗位。
export const matchingPositions = (matching) =>
  matching?.manyPositions ? batchPositions :
    matching?.scope === "selected" ? positionsByLabel(matching.positions) : openPositions;

export const demoNewCandidate = {
  id: "demo-xuning",
  name: "许宁",
  company: "云序科技",
  title: "数据产品经理",
  location: "上海",
  education: "",
  experience: "",
  phone: "13800000002",
  email: "xuning@example.com",
  pipeline: "未进入",
  industries: [],
  skills: [],
  updatedAt: "刚刚",
  folders: [],
};

const RESULTS = {
  ...gridResults,
  "position-vla": {
    "candidate-xiaoran": [88, "匹配", "具身智能研究与真机实验经历和岗位方向一致，带过小型研究团队。"],
    "candidate-qianmo": [83, "匹配", "多模态大模型经验可以迁移到 VLA 训练，缺少真机部署经历。"],
    "candidate-fanyu": [76, "可考虑", "机器人算法基础扎实，应用场景偏康复设备，需要确认转方向的意愿。"],
    "candidate-penghao": [74, "可考虑", "灵巧手控制经验相关，团队管理范围偏小。"],
    "candidate-chensong": [72, "可考虑", "感知算法经验可迁移，缺少机器人操作经历。"],
  },
  "position-platform": {
    "candidate-songyi": [88, "匹配", "负责具身数据平台的采集和训练链路，与岗位职责直接对应。"],
    "candidate-linhao": [74, "可考虑", "数据闭环经历匹配，但近期职责以算法团队管理为主，需要确认是否愿意做平台。"],
    "candidate-liangchen": [71, "可考虑", "仿真平台管理经验可迁移，真实数据链路经历较少。"],
    "demo-xuning": [66, "可考虑", "做过数据产品规划，但没有带过平台研发团队。"],
  },
  "position-hand": {
    "candidate-penghao": [72, "可考虑", "熟悉灵巧手系统，主要做控制算法，结构设计经历需要核实。"],
    "candidate-jiangtao": [64, "可考虑", "有机械臂开发经历，精密传动设计经验较少。"],
  },
};
// 手动新建的人没有预设结果，按职位给一个说得通的示例。
const TITLE_SAMPLES = [
  ["position-platform", /数据(平台|工程|架构|开发)|大数据/, [72, "可考虑", "职位与数据平台相关，团队管理经历还没有写明。"]],
  ["position-vla", /算法|学习|VLA|具身|多模态/i, [75, "可考虑", "算法方向相关，真机部署经历还没有写明。"]],
  ["position-hand", /结构|机械/, [70, "可考虑", "结构设计方向相关，精密传动经验还没有写明。"]],
  ["demo-position-embedded", /嵌入式/, [78, "匹配", "嵌入式开发方向与岗位一致。"]],
  ["demo-position-supply", /供应链|采购/, [73, "可考虑", "供应链方向相关，管理范围还没有写明。"]],
  ["demo-position-sales", /销售|客户/, [71, "可考虑", "销售方向相关，大客户经历还没有写明。"]],
  ["demo-position-battery", /电池/, [77, "匹配", "电池研发方向与岗位一致。"]],
];
// 没写明年限时不按年限拦截，与正式产品一致。
const YEARS = { "demo-zhouyao": 2 };
const EDUCATION = ["大专", "本科", "硕士", "博士"];
const yearsOf = (person) => YEARS[person.id] ?? (Number.parseInt(person.experience, 10) || null);
const hash = (text) => [...text].reduce((sum, char) => (sum * 31 + char.codePointAt(0)) % 9973, 7);
// 同一份示例资料反复上传会带上序号，匹配结果按原始人选取。
const personKey = (person) => person.sampleOf || person.id;

export function personMatch(person, position) {
  const key = personKey(person);
  if (position.batchIndex != null && person.batchIndex != null) return batchPersonMatch(person, position);
  if (position.id === "position-vla") {
    const known = screenPerson(key) || matchingCatalog.find((item) => item.id === key);
    if (Number.isFinite(known?.score)) {
      const tier = known.score < 60 || known.roleGate === "拒绝" ? "不匹配" : known.roleGate === "有条件" ? "可考虑" : "匹配";
      return { position, score: known.score, tier, reason: known.reason };
    }
  }
  const years = yearsOf(person);
  if (position.minEducation && EDUCATION.includes(person.education) &&
    EDUCATION.indexOf(person.education) < EDUCATION.indexOf(position.minEducation))
    return { position, score: null, tier: "不匹配", gate: true };
  if (position.minYears && years && years < position.minYears)
    return { position, score: null, tier: "不匹配", gate: true };
  const result = RESULTS[position.id]?.[key] ||
    (key.startsWith("demo-") && TITLE_SAMPLES.find(([id, title]) => id === position.id && title.test(person.title || ""))?.[2]);
  return result
    ? { position, score: result[0], tier: result[1], reason: result[2] }
    : { position, score: 28 + (hash(key + position.id) % 26), tier: "不匹配" };
}

// 用户新建的岗位：按岗位内容和候选人职位、技能的重合程度给出示例分数，只用于原型。
const TERMS = [
  ["VLA", /VLA/i], ["强化学习", /强化学习/], ["机器人学习", /机器人学习|具身/], ["真机部署", /真机/], ["数据闭环", /数据/],
  ["仿真", /仿真/], ["运动控制", /控制|运控/], ["感知算法", /感知|视觉|SLAM/i], ["多模态大模型", /多模态|大模型/], ["灵巧操作", /灵巧|机械臂/],
  ["推理优化", /推理|端侧/], ["算法研发", /算法/], ["团队管理", /负责人|总监|主管|经理/],
];
const LEVELS = ["不限", "大专", "本科", "硕士", "博士"];
export const CREATED_MATCH_MS = 3600;
export function createdPositionMatches(position) {
  const name = position.name || "";
  const wanted = `${name} ${(position.skills || []).join(" ")} ${position.jd || ""}`;
  const level = normalizeEducation(position.education);
  const years = Number.parseInt(position.experience, 10) || 0;
  return candidates.flatMap((person) => {
    const short = LEVELS.indexOf(level) - LEVELS.indexOf(person.education);
    const flexible = normalizeEducationMode(position.educationMode) === "可酌情降低" && short === 1;
    const own = yearsOf(person);
    if ((short > 0 && !flexible) || (years && own && own < years)) return [];
    const hits = TERMS.filter(([, term]) => term.test(wanted) && term.test(`${person.title} ${person.skills.join(" ")}`));
    if (hits.every(([label]) => label === "团队管理")) return [];
    const weight = hits.reduce((sum, [, term]) => sum + (term.test(person.title) ? (term.test(name) ? 18 : 10) : 6), 0);
    const score = Math.round(Math.min(95, 46 + weight - (hash(person.id + name) % 5)) * (flexible ? 0.9 : 1));
    if (score < 60) return [];
    const fit = score >= 75 && !flexible;
    const strong = hits.map(([label]) => label).slice(0, 3).join("、");
    return [{
      ...person, score, roleGate: fit ? "通过" : "有条件", pipelineStage: null,
      reason: `${strong}方面的经历与岗位要求${fit ? "直接对应" : "部分重合"}，有${own ? ` ${own} 年` : "相关"}经验。${flexible ? `学历为${person.education}，比要求低一级，分数已降低。` : ""}`,
      risk: "最近项目的个人贡献、薪资预期和到岗时间还没有核实。",
      dimensions: [
        { label: "技能与经验", score: Math.min(98, score + 2), basis: `简历写明的${strong}与岗位要求${fit ? "一致" : "部分一致"}。` },
        { label: "岗位角色", score: fit ? score : 68, basis: fit ? `现任${person.title}，职责与目标岗位接近。` : `现任${person.title}，与目标岗位的职责范围有差异，需要先确认。` },
        { label: "行业与场景", score: Math.max(62, score - 3), basis: `目前在${person.company}，行业与岗位相近。` },
        { label: "地点与意愿", score: null, basis: "求职意愿没有写明，不计入综合分。" },
      ],
      actions: ["核实最近项目中的个人贡献。", "确认求职意愿、薪资预期和到岗时间。"],
    }];
  }).sort(byScore);
}

// 用户在岗位页标记过“不合适”的人：以用户的判断为准，不再算作合适。
const samplePrefix = matchGridExample ? "match-grid:" : "";
export const exclusionKey = (positionId) => `${samplePrefix}hunter-prototype-match-exclusions:${positionId}`;
export function excludedIds(positionId) {
  const sample = [matchingCatalog[17].id];
  try { return JSON.parse(localStorage.getItem(exclusionKey(positionId)) || "null") || sample; } catch { return sample; }
}
const markedUnsuitable = (person, position) => excludedIds(position.id).includes(person.id);
// 生成推荐报告后返回时用来恢复列表位置；从别的页面点进来看指定的人时先清掉。
export const matchReturnKey = (positionId) => `hunter-prototype-match-return:${positionId}`;
export const clearMatchReturn = (positionId) => sessionStorage.removeItem(matchReturnKey(positionId));
function currentMatch(person, position) {
  const result = personMatch(person, position);
  return result.tier !== "不匹配" && markedUnsuitable(person, position)
    ? { ...result, tier: "不匹配", markedFrom: result.tier }
    : result;
}

export const byScore = (a, b) => (b.score ?? -1) - (a.score ?? -1);
export const canMatch = (person) => Boolean(String(person?.title || "").trim());

// 时间推算进度：离开页面再回来，进度照常往前走。
const PERSON_GAP = 160;
const POSITION_GAP = 130;
const finishedAt = (person, index) => (person.savedAt || 0) + (person.order || 0) * PERSON_GAP + (index + 1) * POSITION_GAP;
const FAULTS = 3;

/** 一批候选人对一组岗位：总次数、已完成次数，以及每个岗位目前算好的人。 */
export function batchProgress(people, positions, matching, now) {
  const stopped = matching?.fault === "stopped";
  const total = people.length * positions.length;
  let done = 0;
  const rows = positions.map((position, index) => {
    const results = stopped ? [] : people.filter((person) => finishedAt(person, index) <= now)
      .map((person) => ({ person, ...currentMatch(person, position) }));
    done += results.length;
    return { position, results: results.sort(byScore) };
  });
  const complete = !stopped && done === total;
  const failed = complete && matching?.fault === "partial" ? Math.min(FAULTS, total) : 0;
  return { total, done: done - failed, rows, running: !stopped && done < total, complete, failed, stopped };
}

/** 新岗位对人才库：导入岗位时按岗位逐个计算。 */
const LIBRARY = 128;
export function positionImportProgress(items, matching, now) {
  const stopped = matching?.fault === "stopped";
  let done = 0;
  const rows = items.map((item, index) => {
    const share = Math.min(1, Math.max(0, (now - (item.savedAt || 0) - index * 600) / 2600));
    const finished = stopped ? 0 : Math.floor(LIBRARY * share);
    done += finished;
    const seed = hash(item.name);
    const none = index % 3 === 2;
    return { position: { id: "position-vla", name: item.name, company: "" }, finished: finished === LIBRARY,
      passed: none ? 0 : 3 + (seed % 4), conditional: none ? 0 : 2 + (seed % 3) };
  });
  const total = items.length * LIBRARY;
  const complete = !stopped && done === total;
  const failed = complete && matching?.fault === "partial" ? FAULTS : 0;
  return { total, done: done - failed, rows, running: !stopped && done < total, complete, failed, stopped };
}

const importedCandidate = (item, index) => {
  if (screenPerson(item.id)) return screenPerson(item.id);
  const linked = item.asset?.path?.startsWith("/candidates/")
    ? candidates.find((person) => item.asset.path.endsWith(`/${person.id}`))
    : null;
  if (linked) return linked;
  // 上传的文件不读取正文，按顺序套用虚构人选。
  const sample = candidates[(index + 13) % candidates.length];
  return index < candidates.length ? sample : { ...sample, id: `${sample.id}-${index}`, sampleOf: sample.id };
};

const PEOPLE_PER_TABLE = 6;
const resumeSampleIds = ["demo-xuning", "candidate-linhao", "demo-linhao-medical", "demo-zhouyao"];

/** 已写入的人；还没写入、等待身份确认和失败的不在内。 */
export function importedPeople(task) {
  const replayAt = task.matching?.startedAt || 0;
  return task.items
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => ["created", "updated"].includes(item.status))
    // 一份表格或压缩包里有多位候选人。
    .flatMap(({ item, index }) => (!item.asset && /\.(xlsx|zip)$/i.test(item.name)
      ? Array.from({ length: PEOPLE_PER_TABLE }, (_, row) => importedCandidate(item, index * PEOPLE_PER_TABLE + row))
      : [importedCandidate(item, index)]).map((person) => ({ ...person, savedAt: Math.max(replayAt, item.savedAt || 0) })))
    .map((person, order) => ({ ...person, order }));
}
export const importedPositions = (task) => task.items
  .filter((item) => item.status === "created")
  .map((item) => ({ ...item, name: item.name.replace(/\.[^.]+$/, ""), savedAt: Math.max(task.matching?.startedAt || 0, item.savedAt || 0) }));
export function resumeBatchPeople(batch) {
  const replayAt = batch.matching?.startedAt || 0;
  const seen = new Set();
  return batch.items
    .filter((item) => item.result)
    .map((item) => ({ ...item.result, id: resumeSampleIds[item.fixture_key % resumeSampleIds.length], savedAt: Math.max(replayAt, item.savedAt || 0) }))
    .filter((person) => !seen.has(person.id) && seen.add(person.id));
}

// 单个候选人的匹配记录。
const runKey = (id) => `${samplePrefix}hunter-prototype-candidate-match:${id}`;
const personStoreKey = "hunter-prototype-created-candidates";
const readJson = (key, fallback) => {
  try { return JSON.parse(sessionStorage.getItem(key) || "null") ?? fallback; } catch { return fallback; }
};

// 原型的临时表格任务只在内存中。新窗口只需本批的虚构匹配输入，不传文件或把人选写进 URL。
const batchViewKey = "hunter-prototype-batch-view";
export function openBatchView(positionId, batchId, people, matching) {
  const url = new URL(import.meta.env.BASE_URL, window.location.href);
  url.hash = `/positions/${encodeURIComponent(positionId)}?tab=matching&batch=${encodeURIComponent(batchId)}`;
  const target = window.open("", "_blank");
  if (!target) return false;
  target.opener = null;
  try {
    target.sessionStorage.removeItem(matchReturnKey(positionId));
    target.sessionStorage.setItem(batchViewKey, JSON.stringify({ positionId, batchId, people, matching }));
    target.location.replace(url.href);
    return true;
  } catch {
    target.close();
    return false;
  }
}

export function readBatchView(positionId, batchId) {
  const view = readJson(batchViewKey, null);
  return view?.positionId === positionId && view.batchId === batchId ? view : null;
}

export function rememberCandidate(person) {
  sessionStorage.setItem(personStoreKey, JSON.stringify({ ...readJson(personStoreKey, {}), [person.id]: person }));
}
// 原榜单的虚构档案也要能在切换页签、刷新后按同一 ID 打开。
export const rememberedCandidate = (id) => readJson(personStoreKey, {})[id] || screenPerson(id) ||
  (id?.startsWith("match-") && matchingCatalog.find(item => item.id === id)) || null;

const SINGLE_GAP = 700;
export function startCandidateMatch(candidateId, positionIds, fault = "") {
  const previous = readJson(runKey(candidateId), null);
  const run = { positions: positionIds, startedAt: Date.now(), fault,
    kept: [...new Set([...(previous?.kept || []), ...(!previous || previous.fault === "stopped" ? [] : previous.fault === "partial" ? previous.positions.slice(0, -2) : previous.positions)])] };
  sessionStorage.setItem(runKey(candidateId), JSON.stringify(run));
  return run;
}

/** 本次之前就有的结果：林昊有一条因资料变化而过期；其余库内候选人按入库时匹配过处理。 */
function earlierMatches(candidate) {
  if (candidate.batchIndex != null) return batchPositions.map(position => [position.id, false]);
  if (screenPerson(candidate.id)) return [["position-vla", false]];
  if (candidate.id === "candidate-linhao") return [["position-vla", false], ["position-platform", true]];
  if (candidates.some((person) => person.id === candidate.id)) return openPositions.map((position) => [position.id, false]);
  if (matchingCatalog.some((person) => person.id === candidate.id && Number.isFinite(person.score))) return [["position-vla", false]];
  return [];
}

export function candidateMatchState(candidate, now = Date.now()) {
  const run = readJson(runKey(candidate.id), null);
  const result = new Map();
  const put = (id, stale) => {
    const position = openPositions.find((item) => item.id === id) || batchPosition(id);
    if (position) result.set(id, { ...currentMatch(candidate, position), stale });
  };
  earlierMatches(candidate).forEach(([id, stale]) => put(id, stale));
  run?.kept.forEach((id) => put(id, false));
  const total = run?.positions.length || 0;
  const reached = run && run.fault !== "stopped" ? Math.min(total, Math.floor((now - run.startedAt) / SINGLE_GAP)) : 0;
  const failed = run?.fault === "partial" && reached === total ? run.positions.slice(-2) : [];
  run?.positions.slice(0, reached).filter((id) => !failed.includes(id)).forEach((id) => put(id, false));
  return {
    // 只给出合适的岗位；不匹配的不列出，只用 matched 区分“没有合适的”和“还没匹配过”。
    items: [...result.values()].filter((item) => item.tier !== "不匹配").sort(byScore),
    matched: result.size,
    running: Boolean(run) && run.fault !== "stopped" && reached < total,
    stopped: run?.fault === "stopped",
    done: reached,
    total,
    failed,
    run,
  };
}

/** 岗位匹配结果页：把本次导入的人（或从候选人页点进来的人）并入列表，标“新”，按分数排序。 */
export function positionCatalog(position, people, progress, isNew = true) {
  const row = progress?.rows.find((item) => item.position.id === position?.id);
  const results = row ? row.results : people.map((person) => ({ person, ...currentMatch(person, position) }));
  // 用户标记不合适的仍保留在列表数据里，由岗位页归入“不合适”。
  const fresh = new Map(results.filter((item) => item.tier !== "不匹配" || item.markedFrom)
    .map((item) => [personKey(item.person), { ...item, ...(item.markedFrom ? personMatch(item.person, position) : {}) }]));
  const incoming = new Set(people.map(personKey));
  const kept = position.batchIndex != null ? [] : matchingCatalog.filter((item) => !incoming.has(item.id));
  const added = [...fresh.entries()].map(([key, item]) => {
    const known = screenPerson(key) || matchingCatalog.find((entry) => entry.id === key);
    return {
      ...item.person, ...(known || {}), id: item.person.id, isNew, score: item.score, reason: item.reason,
      roleGate: item.tier === "匹配" ? "通过" : "有条件", pipelineStage: known?.pipelineStage || null,
      risk: known?.risk || "最近两年的个人贡献、地点意愿和到岗时间仍需沟通核实。",
    };
  });
  return [...kept, ...added].sort(byScore);
}
