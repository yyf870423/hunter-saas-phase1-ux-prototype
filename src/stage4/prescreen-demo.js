// 仅用于交互原型。测试批次、候选人和岗位共用同一组虚构的最终结果。
export const RESULT_LIMIT = 100;
export const SAMPLE_POSITION = "position-vla";

function samplePerson(group, index, score) {
  const number = String(index + 1).padStart(3, "0");
  const conditional = score < 76;
  return {
    id: `screen-${group}-${number}`,
    name: `${{ large: "算法", small: "控制", pool: "具身" }[group]}样本 ${number}`,
    company: ["星澜机器人", "拓界机器人", "灵跃科技"][index % 3],
    title: ["机器人学习负责人", "运动控制算法经理", "具身智能算法总监"][index % 3],
    education: "硕士",
    skills: ["机器人学习", "运动控制"],
    score,
    roleGate: score < 60 ? "拒绝" : conditional ? "有条件" : "通过",
    reason: conditional
      ? "有控制算法和真机部署经验，需要确认是否愿意带领小团队开展 VLA 训练。"
      : "负责机器人操作策略训练，带队完成过从仿真评测到真机上线的交付。",
    risk: "需核实在跨机型部署中承担的具体职责。",
  };
}

const large = Array.from({ length: 120 }, (_, i) => samplePerson("large", i, 94 - Math.floor(i / 5)));
const small = Array.from({ length: 40 }, (_, i) => samplePerson("small", i, i < 10 ? 69 - i : 48));
const additions = Array.from({ length: 12 }, (_, i) => samplePerson("pool", i, 92 - i * 2));
// 仅这个导入示例使用 50 个在招岗位，不改变原来工作空间的岗位选项。
const companies = ["星澜机器人", "拓界机器人", "灵跃科技", "穹顶智能", "沐风科技"];
const roles = ["算法负责人", "技术总监", "研发经理", "机器人学习工程师", "感知算法专家",
  "运动控制专家", "仿真工程师", "算法研究员", "具身智能研究员", "嵌入式工程师"];
export const batchPositions = Array.from({ length: 50 }, (_, index) => ({
  id: "position-screen-" + (index + 1),
  name: roles[index % roles.length],
  company: companies[(index + Math.floor(index / roles.length)) % companies.length],
  status: "招聘中", location: "北京 / 上海", pipeline: [], batchIndex: index,
}));
export const batchPosition = id => batchPositions.find(job => job.id === id);
export const batchPeople = Array.from({ length: 120 }, (_, index) => {
  const number = String(index + 1).padStart(3, "0");
  return {
    id: "screen-team-" + number, name: "研发样本 " + number,
    title: roles[index % roles.length], company: companies[index % companies.length],
    education: "硕士", skills: ["机器人学习", "算法研发"], batchIndex: index,
  };
});

// 汇总、岗位列表和本人详情都按同一对 ID 取结果。后 14 个岗位无人达标。
export function batchPersonMatch(person, position) {
  const index = position.batchIndex;
  const rank = (person.batchIndex + index * 7) % batchPeople.length;
  const [passed, conditional] = [[32, 15], [26, 12], [18, 8]][index] ??
    (index < 36 ? [Math.floor((36 - index) / 2), 1 + (index % 7)] : [0, 0]);
  if (rank >= passed + conditional) return { position, tier: "不匹配", score: 52 };
  const strong = rank < passed;
  return {
    position, tier: strong ? "匹配" : "可考虑",
    score: strong ? 94 - Math.floor(rank / 2) : 75 - (rank - passed),
    reason: strong ? `有机器人算法研发和真机交付经验，与${position.name}的主要工作相符。`
      : "机器人研发经历相关，项目职责和团队规模仍需核实。",
  };
}

const people = new Map([...large, ...small, ...additions, ...batchPeople].map(person => [person.id, person]));
export const screenPerson = id => people.get(id);
export const importedMatches = [...large, ...small].filter(person => person.score >= 60);

export const screenImports = [
  { id: "import-screen-small", name: "控制方向 · 40 份简历", people: small },
  { id: "import-screen-large", name: "算法方向 · 120 份简历", people: large },
  { id: "import-screen-many", name: "研发方向 · 120 位候选人", people: batchPeople, many: true },
].map(({ id, name, people, many }) => ({
  id, name, file: name + (many ? ".xlsx" : ".zip"), type: "候选人", unit: many ? "行记录" : "份文件",
  time: "昨天 16:00", createdAt: "昨天 15:30", updatedAt: "昨天 16:00",
  matching: many ? { enabled: true, scope: "all", manyPositions: true }
    : { enabled: true, scope: "selected", positions: [SAMPLE_POSITION] },
  items: people.map((person, index) => ({
    id: person.id, name: person.name, source: many ? "Sheet1 · 第 " + (index + 2) + " 行" : person.name + ".pdf",
    status: "created", stage: "处理结束", reason: "导入成功，已新建记录", updatedAt: "16:00",
    asset: { label: person.name, path: "/candidates/" + person.id },
  })),
}));

// 按开始时间推算，关闭弹窗、切换页面或刷新均沿用这次演示。
export function sampleProgress({ startedAt, afterCreate, hasPrevious }, now, samplePosition) {
  const elapsed = Math.max(0, now - startedAt);
  // 创建岗位后的旧示例从单人评估中途打开；完整重新匹配才从头演示。
  const usePrescreen = samplePosition && !afterCreate;
  const total = usePrescreen ? 305 : 128;
  const pool = usePrescreen ? 300 : 0;
  const target = usePrescreen ? 150 : total;
  const screeningMs = usePrescreen ? 10000 : 0;
  const evaluatingMs = 12000;
  const screening = elapsed < screeningMs;
  const evaluated = Math.min(target, afterCreate ? 74 + Math.floor(elapsed / 1000)
    : Math.floor(Math.max(0, elapsed - screeningMs) * target / evaluatingMs));
  const running = evaluated < target;
  const screened = screening ? Math.floor(elapsed / screeningMs * pool / 10) * 10 : pool;
  const processed = screening ? 0 : total - target + evaluated;
  const label = screening ? `正在初筛，已处理 ${screened} / ${pool} 位`
    : running ? `正在详细评估，已处理 ${evaluated} / ${target} 位`
    : `本轮已处理 ${total} 位，${target} 位完成详细评估`;
  return {
    total, target, screening, running, label,
    currentPerson: afterCreate && running ? evaluated + 1 : null,
    processed,
    // 初筛的进度条按演示批次推进；只有名单确定后才有已结案人数。
    percent: Math.floor((screening ? screened / pool * (total - target) : processed) * 100 / total),
    results: !usePrescreen ? [] : hasPrevious ? additions : additions.slice(0, Math.floor(evaluated * additions.length / target)),
  };
}
