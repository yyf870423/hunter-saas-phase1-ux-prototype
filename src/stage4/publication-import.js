import { matchImport, readIdentifiers } from "./publication-scope.js";
import { privateWork } from "./publication-work.js";

// 导入只收论文、专利的文件，只和 Hunter 的库比对，不联网：库里有就用库里的，没有就给用户单独存一份。
const labels = { papers: "论文", patents: "专利" };


/** 只收 PDF 和 Word（.docx）。选文件时先挡住，不留到处理时才报错。 */
export const unsupportedFiles = (files) => files.filter((file) => !/\.(pdf|docx)$/i.test(file.name));

const slip = "Slip Detection with High-Density Tactile Skin";
// 【原型示例】不读取文件内容：这些文件名各演示一种结果，其他文件用文件名当标题。
const demoFiles = {
  papers: {
    "2606.07783v2.pdf": { title: "Whole-Body Control for Humanoid Loco-Manipulation" },
    "Robust Tool Use_投稿版.docx": {
      title: "Robust Tool Use from Sparse Demonstrations", fields: {
        year: 2026, venue: "Workshop",
        authorships: [["Hao Lin", ["Tuojie Robotics"]], ["Nan Zhou", ["Zhejiang University"]]], authors: ["Hao Lin", "Nan Zhou"], institutions: ["Tuojie Robotics", "Zhejiang University"],
        summary: "用很少的示范让机器人学会使用常见工具，重点处理工具长度和重心变化带来的误差。",
      },
    },
    "触觉皮肤_预印本.pdf": { title: slip, number: "10.48999/preprint.771" },
    "扫描件_20260312.pdf": { fault: "untitled" },
    "2606.07783v2 (1).pdf": { title: "Whole-Body Control for Humanoid Loco-Manipulation" },
    "林昊_个人简历.pdf": { title: "林昊_个人简历", fault: "not-work", looksLike: "简历" },
    "论文终稿_加密.pdf": { fault: "locked" },
  },
  patents: {
    "CN118833445A.pdf": { title: "一种料箱无序抓取的碰撞检测方法" },
    "关节力矩补偿_申请文件.docx": {
      title: "一种机器人关节的力矩补偿方法", number: "CN119900112A", fields: {
        type: "发明专利", applicant: "拓界机器人（上海）有限公司", inventors: ["林昊", "陈锐"], year: 2026,
        applicationDate: "2026-03-05", summary: "根据关节温度和历史负载补偿力矩误差，减少长时间运行后的定位偏差。",
      },
    },
    "自清洁视窗_交底书.pdf": { title: "车载激光雷达的自清洁视窗", number: "CN120001234A" },
    "扫描件_20260312.pdf": { fault: "untitled" },
    "CN118833445A (1).pdf": { title: "一种料箱无序抓取的碰撞检测方法" },
    "专利年费通知.pdf": { title: "专利年费通知", fault: "not-work", looksLike: "缴费通知" },
    "权利要求书_加密.pdf": { fault: "locked" },
  },
};
export const sampleFiles = (kind) => Object.keys(demoFiles[kind]).map((name) => ({ name }));

/** 一份文件算一篇（件）。正式产品从文件里读出标题、作者、单位、年份和编号。 */
export const readFiles = (kind, files) => files.map(({ name }) => {
  // 重复下载的文件常带“(1)”，不影响识别。
  const plain = name.replace(/\s*\(\d+\)(?=\.\w+$)/, "");
  const { title, number = "", fields = {}, fault, looksLike } = demoFiles[kind][name] || demoFiles[kind][plain] || { title: plain.replace(/\.(pdf|docx)$/i, "") };
  return { name, source: name, fileName: name, raw: [title, number].filter(Boolean).join(" "), fields, fault, looksLike };
});

const finished = { stage: "处理结束", updatedAt: "刚刚" };

function useLibrary(kind, item, work) {
  return {
    ...item, ...finished, status: "library", needsTitle: false, notWork: false, twinId: undefined, workId: work.id, name: work.titleZh || work.title,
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
    title, ...numbers, ...item.fields, fileName: item.fileName,
  });
  return {
    ...item, ...finished, status: "private", needsTitle: false, notWork: false, twinId: undefined, workId: work.id, work, name: title,
    reason: "库里没有，已单独保存",
    suggestion: `只有你能看到。可以在${labels[kind]}详情里删除。`,
    asset: { label: title, path: `/${kind}/${work.id}` },
  };
}

const alreadyImported = (item, { name, asset }) =>
  ({ ...item, ...finished, status: "skipped", needsTitle: false, notWork: false, name, asset, reason: "已经导入过", suggestion: "不用处理。" });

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
  return savePrivate(kind, item, match.title);
}

const unread = (kind, item) => {
  const label = labels[kind];
  return {
    untitled: { status: "pending", needsTitle: true, reason: "没有认出标题，可能是扫描件", suggestion: "补上标题就可以继续。" },
    "not-work": { status: "pending", notWork: true, reason: `内容不像${label}，像一份${item.looksLike}`, suggestion: `确实是${label}就继续保存。` },
    locked: { status: "failed", reason: "文件有密码，打不开", suggestion: "去掉密码后重新上传这一份。" },
  }[item.fault];
};

/** importedIds：这个用户以前导入过的。 */
export function finishPublicationItems(kind, items, works, importedIds, ownWorks = []) {
  const seen = new Set(importedIds);
  const own = ownWorks.filter((work) => work.kind === kind);
  return items.map((item) => {
    if (!["queued", "processing"].includes(item.status)) return item;
    if (item.fault) return { ...item, ...finished, ...unread(kind, item) };
    const next = matchItem(kind, item, item.raw, works, own);
    if (next.workId && seen.has(next.workId)) return alreadyImported(item, next);
    if (next.workId) seen.add(next.workId);
    if (next.work) own.push(next.work);
    return next;
  });
}

export const completeTitle = (kind, item, title, works, own = []) =>
  matchItem(kind, { ...item, needsTitle: false }, `${title.trim()} ${item.raw}`, works, own.filter((work) => work.kind === kind));

/** 用户确认确实是论文（专利）的，照常和库里比对。 */
export const keepFile = (kind, item, works, own = []) => matchItem(kind, item, item.raw, works, own.filter((work) => work.kind === kind));
export const discardFile = (item) => ({ ...item, ...finished, status: "skipped", notWork: false, reason: "你选择了不保存", suggestion: "不用处理。" });

export function answerTwin(kind, item, same) {
  if (same) return useLibrary(kind, item, { id: item.twinId, title: item.twin.title });
  return savePrivate(kind, { ...item, twin: undefined }, item.name);
}

export const importedFrom = (items) =>
  items.filter((item) => ["library", "private"].includes(item.status)).map((item) => (item.work ? { work: item.work } : { workId: item.workId }));

export const publicationOutcome = (item) => (item.needsTitle ? "need-title" : item.notWork ? "not-work" : item.twinId ? "twin" : item.status);
