import { matchImport, readIdentifiers } from "./publication-scope.js";
import { privateWork } from "./publication-work.js";

// 导入只和 Hunter 的库比对，不联网：库里有就用库里的，没有就给用户单独存一份。
const labels = { papers: "论文", patents: "专利" };

export function recognizedAs(kind, raw) {
  const found = readIdentifiers(kind, raw);
  const number = kind === "patents" ? found.number && "公开号或申请号" : found.doi ? "DOI" : found.arxiv && "arXiv 编号";
  return number ? (found.title ? `${number}和标题` : number) : "标题";
}

export const readPastedLines = (kind, text) =>
  text.split("\n").map((line) => line.trim()).filter(Boolean)
    .map((raw, index) => ({ raw, name: raw, source: `粘贴内容 · 第 ${index + 1} 行`, recognized: recognizedAs(kind, raw) }));

export const readUploadedFiles = (kind, files) =>
  files.flatMap((file) => (/\.(xlsx|xlsm|csv)$/i.test(file.name)
    ? sampleTableLines(kind, file.name)
    : [{ raw: file.name.replace(/\.pdf$/i, ""), name: file.name, source: file.name, recognized: "标题", fileName: file.name }]));

/** 【原型示例】表格固定按这几行演示，每种结果各有一行。 */
export function sampleTableLines(kind, fileName) {
  const rows = kind === "papers"
    ? [
      ["10.1109/ICRA.2026.2207783", { title: "Whole-Body Control for Humanoid Loco-Manipulation" }],
      ["Robust Tool Use from Sparse Demonstrations", {
        title: "Robust Tool Use from Sparse Demonstrations", year: 2026, venue: "Workshop",
        authorships: [["Hao Lin", ["Tuojie Robotics"]], ["Nan Zhou", ["Zhejiang University"]]], authors: ["Hao Lin", "Nan Zhou"], institutions: ["Tuojie Robotics", "Zhejiang University"],
        summary: "用很少的示范让机器人学会使用常见工具，重点处理工具长度和重心变化带来的误差。",
      }],
      ["Slip Detection with High-Density Tactile Skin 10.48999/preprint.771", {}],
      ["10.48999/unknown.2026.08", {}],
      ["10.1109/ICRA.2026.2207783", {}],
      ["", {}],
    ]
    : [
      ["CN118833445A", {}],
      ["一种机器人关节的力矩补偿方法 CN119900112A", {
        title: "一种机器人关节的力矩补偿方法", type: "发明专利", applicant: "拓界机器人（上海）有限公司", inventors: ["林昊", "陈锐"], year: 2026,
        applicationDate: "2026-03-05", summary: "根据关节温度和历史负载补偿力矩误差，减少长时间运行后的定位偏差。",
      }],
      ["车载激光雷达的自清洁视窗 CN120001234A", {}],
      ["CN120005678A", {}],
      ["CN118833445A", {}],
      ["", {}],
    ];
  return rows.map(([raw, fields], index) => ({
    raw, name: fields.title || raw || `没有内容的一行`, source: `${fileName} · 第 ${index + 2} 行`, fields,
  }));
}

const finished = { stage: "处理结束", updatedAt: "刚刚" };

function useLibrary(kind, item, work) {
  return {
    ...item, ...finished, status: "library", needsTitle: false, twinId: undefined, workId: work.id, name: work.titleZh || work.title,
    reason: "库里已有，直接显示库里的这一" + (kind === "papers" ? "篇" : "件"),
    suggestion: "不用处理。",
    asset: { label: work.titleZh || work.title, path: `/${kind}/${work.id}` },
  };
}

function savePrivate(kind, item, title) {
  const found = readIdentifiers(kind, item.raw);
  const numbers = kind === "papers"
    ? { doi: found.doi, arxivId: found.arxiv }
    : { publicationNo: found.number, type: /U$/.test(found.number) ? "实用新型" : found.number ? "发明专利" : "" };
  const work = privateWork(kind, `${kind === "papers" ? "paper" : "patent"}-own-${crypto.randomUUID()}`, {
    title, ...numbers, ...(item.fields || {}), ...(item.fileName ? { fileName: item.fileName } : {}),
  });
  return {
    ...item, ...finished, status: "private", needsTitle: false, twinId: undefined, workId: work.id, work, name: title,
    reason: "库里没有，已单独保存",
    suggestion: `只有你能看到。可以在${labels[kind]}详情里删除。`,
    asset: { label: title, path: `/${kind}/${work.id}` },
  };
}

const alreadyImported = (item, { name, asset }) =>
  ({ ...item, ...finished, status: "skipped", needsTitle: false, name, asset, reason: "已经导入过", suggestion: "不用处理。" });

/** own：这个用户已经单独保存的，再次导入同一篇时不再存一份。 */
function matchItem(kind, item, raw, works, own = []) {
  const match = matchImport(kind, raw, works);
  const saved = match.result === "library" ? null : own.find((one) => one.id === matchImport(kind, raw, { [kind]: own }).workId);
  if (saved) return alreadyImported(item, useLibrary(kind, item, saved));
  const work = works[kind].find((one) => one.id === match.workId);
  if (match.result === "library") return useLibrary(kind, item, work);
  if (match.result === "confirm")
    return {
      ...item, ...finished, raw, status: "pending", needsTitle: false, twinId: work.id, name: match.title,
      twin: { title: work.titleZh || work.title, number: work.doi || work.arxivId || work.publicationNo, year: work.year },
      reason: "标题和库里的一样，但编号不同",
      suggestion: "看一下是不是同一" + (kind === "papers" ? "篇。" : "件。"),
    };
  if (match.result === "need-title")
    return {
      ...item, ...finished, status: "pending", needsTitle: true,
      reason: "库里没有这个编号，缺少标题",
      suggestion: "补上标题就可以保存。",
    };
  return savePrivate(kind, item, match.title);
}

/** importedIds：这个用户以前导入过的。 */
export function finishPublicationItems(kind, items, works, importedIds, ownWorks = []) {
  const seen = new Set(importedIds);
  const own = ownWorks.filter((work) => work.kind === kind);
  return items.map((item) => {
    if (!["queued", "processing"].includes(item.status)) return item;
    if (!item.raw)
      return { ...item, ...finished, status: "failed", reason: "这一行没有标题，也没有编号", suggestion: "在原表格补上标题或编号后，重新导入这一行。" };
    const next = matchItem(kind, item, item.raw, works, own);
    if (next.workId && seen.has(next.workId)) return alreadyImported(item, next);
    if (next.workId) seen.add(next.workId);
    if (next.work) own.push(next.work);
    return next;
  });
}

export const completeTitle = (kind, item, title, works, own = []) =>
  matchItem(kind, { ...item, needsTitle: false }, `${title.trim()} ${item.raw}`, works, own.filter((work) => work.kind === kind));

export function answerTwin(kind, item, same) {
  if (same) return useLibrary(kind, item, { id: item.twinId, title: item.twin.title });
  return savePrivate(kind, { ...item, twin: undefined }, item.name);
}

export const importedFrom = (items) =>
  items.filter((item) => ["library", "private"].includes(item.status)).map((item) => (item.work ? { work: item.work } : { workId: item.workId }));

export const publicationOutcome = (item) => (item.needsTitle ? "need-title" : item.twinId ? "twin" : item.status);
