// 仅在多岗位审阅链接启用，不改变默认候选人及原有的匹配、导入样本。
export const matchGridExample = typeof window !== "undefined" &&
  new URLSearchParams(window.location.search).get("sample") === "match-grid";

export const gridCandidateId = "candidate-chenchuning";
const jobs = matchGridExample ? [
  {
    id: "position-grasp", name: "灵巧手算法负责人", company: "灵跃科技",
    result: [93, "匹配", "主导过灵巧手抓取与力控方案，带队完成从仿真到样机的验证。"],
    stage: "一面", note: "周五下午技术面，重点聊抓取稳定性",
  },
  {
    id: "position-policy", name: "机器人学习研究员", company: "澄岳机器人",
    result: [91, "匹配", "擅长模仿学习和多任务策略训练，有真实机械臂的部署经验。"],
    stage: "二面", note: "技术面已通过，等业务负责人确认复试时间",
  },
  {
    id: "position-bimanual", name: "双臂协作与精密装配算法专家", company: "云序科技",
    result: [87, "匹配", "做过双臂协同操作和柔性物体抓取，算法方向吻合。精密装配场景更看重节拍和良率，需要进一步了解量产验证经验。"],
    stage: "谈薪", note: "已沟通薪资范围，等待书面方案",
  },
  {
    id: "position-robot-rl", name: "强化学习算法专家", company: "拓界机器人",
    result: [85, "匹配", "有机械臂策略训练和真机调优经验，符合岗位的核心要求。"],
    stage: "储备", note: "候选人希望当前项目交付后再沟通",
  },
  {
    id: "position-mobile-arm", name: "移动操作算法工程师", company: "星澜机器人",
    result: [80, "匹配", "抓取规划与控制经验能直接复用，移动底盘协同经验较少。"],
  },
  {
    id: "position-sim-transfer", name: "仿真迁移算法负责人", company: "拓界机器人",
    result: [74, "可考虑", "有仿真训练和真机验证经验，尚未独立负责过大规模仿真集群。"],
    stage: "已推荐", note: "客户希望了解训练平台的规模",
  },
  {
    id: "position-tactile", name: "触觉感知研究员", company: "灵跃科技",
    result: [71, "可考虑", "做过力反馈控制，需要确认是否参与过触觉传感器标定和多模态数据融合。"],
    stage: "储备", note: "待补充传感器相关项目经历",
  },
  {
    id: "position-control", name: "机械臂运动控制工程师", company: "澄岳机器人",
    result: [67, "可考虑", "运动控制方向有交集，岗位更偏实时控制器和底层驱动开发。"],
  },
  {
    id: "position-lab", name: "具身智能实验室负责人", company: "穹顶智能",
    stage: "储备", note: "客户正在调整团队架构，暂缓面试",
  },
  {
    id: "position-applications", name: "机器人应用研发经理", company: "云序科技",
    stage: "一面", note: "面试已结束，等待团队反馈",
  },
  {
    id: "position-vision", name: "三维视觉算法专家", company: "沐风科技",
    stage: "已落选", note: "客户更看重工业相机标定经验",
  },
] : [];

const activeStage = stage => ["已推荐", "一面", "二面", "谈薪"].includes(stage);
export const gridPositions = jobs.map(({ id, name, company, result, stage }) => ({
  id, name, company, location: "上海", status: stage === "已落选" ? "已关闭" : "招聘中",
  skills: ["机器人学习", "真机部署"], updatedAt: "今天",
  matches: result ? 1 : 0, reserve: Number(stage === "储备"), progress: Number(activeStage(stage)),
  hired: 0, failed: Number(stage === "已落选"),
}));
export const gridRelations = jobs.filter(job => job.stage).map(({ id, stage, note }) => ({
  candidateId: gridCandidateId, positionId: id, stage, note, active: activeStage(stage), stageDays: 1,
}));
export const gridResults = Object.fromEntries(jobs.filter(job => job.result)
  .map(({ id, result }) => [id, { [gridCandidateId]: result }]));

export const isGridPosition = id => matchGridExample && (id === "position-vla" || jobs.some(job => job.id === id));
