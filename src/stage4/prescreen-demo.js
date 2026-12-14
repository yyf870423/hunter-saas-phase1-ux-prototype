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
const people = new Map([...large, ...small, ...additions].map(person => [person.id, person]));
export const screenPerson = id => people.get(id);
export const importedMatches = [...large, ...small].filter(person => person.score >= 60);

export const screenImports = [
  { id: "import-screen-small", name: "控制方向 · 40 份简历", people: small },
  { id: "import-screen-large", name: "算法方向 · 120 份简历", people: large },
].map(({ id, name, people }) => ({
  id, name, file: name + ".zip", type: "候选人", unit: "份文件",
  time: "昨天 16:00", createdAt: "昨天 15:30", updatedAt: "昨天 16:00",
  matching: { enabled: true, scope: "selected", positions: [SAMPLE_POSITION] },
  items: people.map(person => ({
    id: person.id, name: person.name, source: person.name + ".pdf",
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
