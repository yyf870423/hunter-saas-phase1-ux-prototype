import { candidates, importTasks, papers } from "./data.js";
import { screenImports } from "./prescreen-demo.js";

export const importItemStates = {
  queued: { label: "排队中", tone: "neutral" },
  processing: { label: "处理中", tone: "info" },
  created: { label: "成功 · 新建", tone: "success" },
  updated: { label: "成功 · 更新", tone: "success" },
  // 论文、专利不新建资产：库里有就用库里的，没有就单独保存。
  library: { label: "成功 · 库里已有", tone: "success" },
  private: { label: "成功 · 单独保存", tone: "success" },
  failed: { label: "失败", tone: "danger" },
  pending: { label: "待确认", tone: "warning" },
  skipped: { label: "已跳过", tone: "neutral" },
};

const successStates = ["created", "updated", "library", "private"];

export function importCounts(task) {
  const counts = {
    all: task.items.length,
    active: 0,
    success: 0,
    failed: 0,
    pending: 0,
    skipped: 0,
    queued: 0,
    processing: 0,
  };
  for (const item of task.items) {
    if (successStates.includes(item.status)) counts.success++;
    else counts[item.status]++;
  }
  if (task.publication)
    for (const status of ["library", "private"])
      counts[status] = task.items.filter((item) => item.status === status).length;
  counts.needsName = task.items.filter((item) => item.needsName).length;
  counts.fieldPending = task.items.filter((item) => item.fieldPending?.length).length;
  counts.active = counts.queued + counts.processing;
  counts.handled = counts.all - counts.active;
  return counts;
}

export function importTaskSummary(task) {
  const counts = importCounts(task);
  const status = task.fileError
    ? "失败"
    : counts.active
      ? "处理中"
      : counts.failed || counts.pending
        ? "需要处理"
        : "已完成";
  return {
    ...task,
    status,
    progress: counts.all ? Math.round((counts.handled / counts.all) * 100) : 0,
    result:
      task.fileError?.reason ||
      `已处理 ${counts.handled} / ${counts.all} · 成功 ${counts.success} · 失败 ${counts.failed} · 待确认 ${counts.pending} · 跳过 ${counts.skipped}`,
  };
}

export function filterImportItems(items, status = "all", query = "") {
  const needle = query.trim().toLocaleLowerCase();
  return items.filter((item) => {
    const matches =
      status === "all" ||
      (status === "active"
        ? ["queued", "processing"].includes(item.status)
        : status === "success"
          ? successStates.includes(item.status)
          : item.status === status);
    return (
      matches &&
      [item.name, item.source, item.reason, item.stage, item.suggestion]
        .join(" ")
        .toLocaleLowerCase()
        .includes(needle)
    );
  });
}

const libraryTwin = {
  id: "paper-tactile-slip",
  title: "Slip Detection with High-Density Tactile Skin",
  titleZh: "高密度触觉皮肤的滑移检测",
  doi: "10.1126/scirobotics.adk2025",
  year: 2025,
};
const paperTopics = [
  "多模态模型的机器人动作规划",
  "基于示范学习的灵巧操作",
  "机器人视觉表征与迁移学习",
  "分布式训练系统的资源调度",
  "大模型推理服务的缓存管理",
  "复杂环境下的移动机器人定位",
  "强化学习策略的安全评估",
  "具身智能系统的数据合成",
];
const candidateNames = [
  ...candidates.map((item) => item.name),
  "许知遥",
  "何明川",
  "程亦舟",
  "梁书宁",
  "顾远航",
  "杜景行",
  "陈时安",
  "苏清和",
  "周以宁",
  "陆知行",
  "余星河",
  "沈泽宇",
  "姜云舒",
  "唐予安",
  "谢闻溪",
];

function resumeItems() {
  return Array.from({ length: 28 }, (_, index) => {
    const person = candidates[index];
    const name = candidateNames[index];
    const status =
      index < 18
        ? "created"
        : index < 25
          ? "updated"
          : index < 27
            ? "pending"
            : "failed";
    return {
      id: `resume-${index + 1}`,
      name,
      source: `${name}_简历.pdf`,
      status,
      stage: "处理结束",
      updatedAt: "09:42:18",
      reason:
        status === "created"
          ? "候选人已新建"
          : status === "updated"
            ? "已补充已有候选人的经历，原资料保留"
            : status === "pending"
              ? "发现同名资料，任职时间存在冲突，尚未写入"
              : "PDF 文件已加密，无法读取正文",
      suggestion:
        status === "pending"
          ? "核对身份与任职经历后，再决定是否合并；本次尚未写入。"
          : status === "failed"
            ? "解除文件密码或导出为可读取的 PDF 后，重新上传此文件。"
            : "可打开资产查看导入结果。",
      ...(person && ["created", "updated"].includes(status)
        ? { asset: { label: person.name, path: `/candidates/${person.id}` } }
        : {}),
    };
  });
}

function paperItems() {
  return Array.from({ length: 500 }, (_, index) => {
    // Put a representative of every outcome on the first page without changing totals.
    const swaps = {
      1: 340,
      2: 342,
      3: 332,
      4: 336,
      5: 338,
      6: 324,
      340: 1,
      342: 2,
      332: 3,
      336: 4,
      338: 5,
      324: 6,
    };
    const slot = swaps[index] ?? index;
    const status =
      slot < 324
        ? "library"
        : slot < 332
          ? "private"
          : slot < 336
            ? "failed"
            : slot < 338
              ? "pending"
              : slot < 340
                ? "skipped"
                : slot < 342
                  ? "processing"
                  : "queued";
    const paper = status === "library" ? papers[slot] : null;
    const retryable = status === "failed" && slot % 2 === 0;
    const needsTitle = status === "pending" && slot % 2 === 1;
    const title =
      paper?.title ||
      `${paperTopics[index % paperTopics.length]} · 样例 ${String(index + 1).padStart(3, "0")}`;
    const [reason, suggestion] = {
      library: ["库里已有，直接显示库里的这一篇", "不用处理。"],
      private: ["库里没有，已单独保存", "只有你能看到。可以在论文详情里删除。"],
      failed: retryable
        ? ["保存时服务中断，这一条还没有保存", "可以重试这一条，其他记录不受影响。"]
        : ["这一行没有标题，也没有编号", "在原表格补上标题或编号后，重新导入这一行。"],
      pending: needsTitle
        ? ["库里没有这个编号，缺少标题", "补上标题就可以保存。"]
        : ["标题和库里的一样，但编号不同", "看一下是不是同一篇。"],
      skipped: ["已经导入过", "不用处理。"],
      processing: ["正在和论文库比对", "关闭详情不影响导入。"],
      queued: ["等待处理", "会依次处理。"],
    }[status];
    const twin = libraryTwin;
    return {
      id: `paper-row-${index + 2}`,
      name:
        status === "failed" && !retryable
          ? "没有内容的一行"
          : needsTitle
            ? "10.48999/unknown.2026.31"
            : status === "pending"
              ? twin.title
              : title,
      source: `论文清单 · 第 ${index + 2} 行`,
      raw: needsTitle ? "10.48999/unknown.2026.31" : status === "pending" ? `${twin.title} 10.48999/preprint.52` : title,
      status,
      stage:
        status === "processing" ? "比对论文库" : status === "queued" ? "等待处理" : "处理结束",
      reason,
      retryable,
      needsTitle,
      ...(status === "pending" && !needsTitle ? { twinId: twin.id, twin: { title: twin.titleZh, number: twin.doi, year: twin.year } } : {}),
      updatedAt: ["queued", "processing"].includes(status) ? "10:18:32" : "10:18:20",
      suggestion,
      ...(paper ? { asset: { label: paper.titleZh, path: `/papers/${paper.id}` } } : {}),
    };
  });
}

function rosterItems() {
  const row = (line, item) => ({
    id: `roster-row-${line}`,
    source: `候选人名单 · 第 ${line} 行`,
    stage: "处理结束",
    updatedAt: "14:26:40",
    ...item,
  });
  const saved = (person) => ({
    name: person.name,
    status: "created",
    reason: "候选人已新建",
    suggestion: "可打开资产查看导入结果。",
    asset: { label: person.name, path: `/candidates/${person.id}` },
  });
  return [
    row(2, saved(candidates[0])),
    row(3, {
      ...saved(candidates[1]),
      reason: "候选人已新建，1 个字段待核",
      suggestion: "核对原表后，在候选人资料中补充此字段。",
      fieldPending: [
        {
          field: "工作年限",
          raw: "2023 年起",
          reason: "原表写的是起始年份，无法确定总工作年限。",
          quote: "工作年限：2023 年起",
          column: "F 列",
        },
      ],
    }),
    row(4, {
      name: "未提供姓名",
      status: "pending",
      needsName: true,
      reason: "待补姓名，尚未创建候选人。",
      suggestion: "补充此条姓名后继续处理；其它资料均可缺失，其它条目不重复导入。",
    }),
    row(5, {
      name: "未提供姓名",
      status: "pending",
      needsName: true,
      reason: "待补姓名，尚未创建候选人。",
      suggestion: "补充此条姓名后继续处理；其它资料均可缺失，其它条目不重复导入。",
    }),
    row(6, {
      name: "梁书宁",
      status: "failed",
      reason: "本行内容无法读取，尚未写入",
      suggestion: "修正原表格的这一行后，重新导入此条。",
    }),
  ];
}

const rosterImport = {
  id: "import-roster",
  name: "具身方向候选人名单导入",
  type: "候选人",
  file: "具身方向候选人名单.xlsx",
  unit: "行记录",
  time: "昨天 14:26",
  createdAt: "昨天 14:25",
  updatedAt: "昨天 14:26",
};

// 补齐姓名后只处理这一条，其它已导入条目不变。
export function completeImportName(task, itemId, name) {
  return importTaskSummary({
    ...task,
    updatedAt: "刚刚",
    items: task.items.map((item) =>
      item.id === itemId && item.needsName
        ? {
            ...item,
            name: name.trim(),
            needsName: false,
            status: "created",
            savedAt: Date.now(),
            reason: "姓名已补充，候选人已新建",
            suggestion: "本地样例结果，未写入业务库。",
            updatedAt: "刚刚",
          }
        : item,
    ),
  });
}

// 放弃的批次留在导入记录里：已接收的继续保留，没传上来的不处理。
export function abandonedBatchTask(batch) {
  const states = { created: "created", merged: "updated", failed: "failed", pending: "pending" };
  return importTaskSummary({
    id: `import-${batch.id}`,
    name: "候选人简历批量导入",
    type: "候选人",
    file: `${batch.items.length} 份简历`,
    unit: "份文件",
    time: "刚刚",
    createdAt: "刚刚",
    updatedAt: "刚刚",
    items: batch.items.map((item) => ({
      id: item.id,
      name: ["awaiting", "failed"].includes(item.status) ? item.filename : item.incoming.name,
      source: item.filename,
      status: states[item.status] || "skipped",
      stage: "处理结束",
      reason: item.status === "awaiting" ? "文件没有传上来，已放弃" : item.reason,
      suggestion: item.status === "awaiting" ? "需要时重新选择此文件导入。" : "已接收的文件保留，可稍后处理。",
      updatedAt: "刚刚",
    })),
  });
}

export function createImportDetailSamples() {
  return importTasks.map((task) =>
    importTaskSummary({
      ...task,
      unit: task.type === "候选人" ? "份文件" : "行记录",
      createdAt: task.id === "import-resumes" ? "今天 09:40:02" : task.time,
      updatedAt:
        task.id === "import-resumes" ? "今天 09:42:18" : "今天 10:18:32",
      items:
        task.id === "import-resumes"
          ? resumeItems()
          : task.id === "import-papers"
            ? paperItems()
            : [],
      ...(task.id === "import-papers" ? { publication: "papers" } : {}),
      ...(task.id === "import-resumes"
        ? { matching: { enabled: true, scope: "all", positions: [] } }
        : {}),
      ...(task.id === "import-mapping"
        ? {
            fileError: {
              reason: "组织层级不连续，整份文件未导入",
              location: "知识图谱 · 第 3 行 · C3",
              suggestion:
                "三级节点缺少对应的二级节点。补齐上级节点后重新上传；未创建任何节点或连线。",
            },
          }
        : {}),
    }),
  ).concat([{ ...rosterImport, items: rosterItems() }, ...screenImports].map(importTaskSummary));
}

export function advanceImportSample(task) {
  let remaining = 8;
  const items = task.items.map((item) => {
    if (!["queued", "processing"].includes(item.status) || remaining <= 0)
      return item;
    remaining--;
    if (task.publication)
      return {
        ...item,
        status: "library",
        stage: "处理结束",
        reason: "库里已有，直接显示库里的这一篇",
        suggestion: "不用处理。",
        updatedAt: "刚刚",
      };
    return {
      ...item,
      status: "created",
      // 写入时间：写入后才开始匹配，匹配进度由此推算。
      savedAt: Date.now(),
      stage: "处理结束",
      reason: "导入成功，已新建记录",
      suggestion: "本地样例结果，未写入业务库。",
      updatedAt: "刚刚",
    };
  });
  const nextQueued = items.findIndex((item) => item.status === "queued");
  if (nextQueued >= 0)
    items[nextQueued] = {
      ...items[nextQueued],
      status: "processing",
      stage: "解析与标准化",
      reason: "正在解析，尚未写入",
      updatedAt: "刚刚",
    };
  return importTaskSummary({ ...task, items, updatedAt: "刚刚（本地模拟）" });
}

export function retryImportSample(task) {
  const items = task.items
    .filter((item) => item.status === "failed" && item.retryable)
    .map((item) => ({
      ...item,
      id: `retry-${item.id}`,
      status: "queued",
      stage: "等待处理",
      reason: "等待重试，原任务记录保留",
      suggestion: "本次只重试临时错误，不包含需修正原文件的条目。",
      retryable: false,
      updatedAt: "刚刚",
    }));
  if (!items.length) return null;
  return importTaskSummary({
    ...task,
    id: `${task.id}-retry`,
    name: `${task.name} · 失败项重试`,
    parentId: task.id,
    retryTaskId: undefined,
    ...(task.matching
      ? { matching: { ...task.matching, startedAt: undefined, fault: "" } }
      : {}),
    time: "刚刚",
    createdAt: "刚刚",
    updatedAt: "刚刚",
    items,
  });
}

export function createUploadedImportSample(type, files) {
  const id = `import-local-${crypto.randomUUID()}`;
  const items = files.map((file, index) => ({
    id: `${id}-${index}`,
    name: file.name,
    source: file.name,
    status: index ? "queued" : "processing",
    stage: index ? "等待解析" : "文件格式校验",
    reason: index ? "等待处理" : "正在读取文件结构",
    suggestion: "仅模拟文件级处理，条目清单需实际解析后获取。",
    updatedAt: "刚刚",
  }));
  return importTaskSummary({
    id,
    name: `${type}文件导入`,
    type,
    file: files.map((file) => file.name).join("、"),
    unit: "份文件",
    time: "刚刚",
    createdAt: "刚刚",
    updatedAt: "刚刚",
    items,
  });
}

export function createPublicationImportTask(kind, entries, file) {
  const type = kind === "papers" ? "论文" : "专利";
  const id = `import-local-${crypto.randomUUID()}`;
  return importTaskSummary({
    id,
    name: `${type}导入`,
    type,
    publication: kind,
    file,
    unit: "条",
    time: "刚刚",
    createdAt: "刚刚",
    updatedAt: "刚刚",
    items: entries.map((entry, index) => ({
      ...entry,
      id: `${id}-${index}`,
      status: index ? "queued" : "processing",
      stage: index ? "等待处理" : `比对${type}库`,
      reason: index ? "等待处理" : `正在和${type}库比对`,
      suggestion: "关闭详情不影响导入。",
      updatedAt: "刚刚",
    })),
  });
}

export const replaceImportItem = (task, next) =>
  importTaskSummary({
    ...task,
    updatedAt: "刚刚",
    items: task.items.map((item) => (item.id === next.id ? next : item)),
  });

export function importFailureCsv(task) {
  const escapeCell = (value) =>
    `"${String(value ?? "")
      .replace(/^[\s]*[=+@-]/u, (match) => `'${match}`)
      .replaceAll('"', '""')}"`;
  const rows = [
    ["来源", "名称", "状态", "原因", "处理建议", "可直接重试"],
    ...task.items
      .filter((item) => item.status === "failed")
      .map((item) => [
        item.source,
        item.name,
        "失败",
        item.reason,
        item.suggestion,
        item.retryable ? "是" : "否",
      ]),
  ];
  if (task.fileError)
    rows.push([
      task.fileError.location,
      task.file,
      "校验失败",
      task.fileError.reason,
      task.fileError.suggestion,
      "否",
    ]);
  return (
    "\uFEFF" + rows.map((row) => row.map(escapeCell).join(",")).join("\r\n")
  );
}
