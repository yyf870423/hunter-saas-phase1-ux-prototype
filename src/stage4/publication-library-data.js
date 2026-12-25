import { papers, patents } from "./data.js";

// 【原型示例】论文库和专利库。字段与真实底库一致：没有被引次数，也没有专利法律状态。
const paperMeta = {
  "paper-vla-survey": [["机器人学习", "多模态学习与融合", "机器人操作"], ["具身智能与机器人", "人工智能"]],
  "paper-diffusion": [["机器人操作", "机器人学习", "生成模型理论与方法"], ["具身智能与机器人"]],
  "paper-dataclosed": [["机器人学习", "数据工程"], ["具身智能与机器人"]],
  "paper-sim2real": [["机器人仿真与迁移", "强化学习"], ["具身智能与机器人"]],
};

const patentMeta = {
  "patent-manipulation": [["机器人操作", "机器人学习", "多模态学习与融合"], ["具身智能与机器人"]],
  "patent-hand": [["机械结构与传动", "机器人操作"], ["具身智能与机器人"]],
  "patent-data": [["机器人学习", "数据工程"], ["具身智能与机器人"]],
  "patent-tactile": [["触觉感知与交互", "机器人操作"], ["具身智能与机器人"]],
  "patent-sim2real": [["机器人仿真与迁移", "强化学习"], ["具身智能与机器人"]],
  "patent-vla-planner": [["机器人运动规划", "多模态学习与融合"], ["具身智能与机器人"]],
  // 有些专利没有专业方向，要靠题目和摘要才能找到。
  "patent-joint-module": [[], ["具身智能与机器人"]],
  "patent-teleop": [["机器人学习", "人机协作与共享控制"], ["具身智能与机器人"]],
  "patent-safety": [["人机协作与共享控制"], ["具身智能与机器人", "工业自动化"]],
  "patent-dataset-label": [["机器人学习", "视觉识别与理解"], ["具身智能与机器人"]],
  "patent-legged-control": [["机器人动力学与控制", "强化学习"], ["具身智能与机器人"]],
  "patent-grasp-pose": [[], ["具身智能与机器人"]],
};

const lab = "Shanghai AI Laboratory";
const tuojie = "Tuojie Robotics";
const tsinghua = "Tsinghua University";
const sjtu = "Shanghai Jiao Tong University";
const zju = "Zhejiang University";
const pku = "Peking University";

// [编号, 年份, 发表处, 标题, 中文标题, 作者与单位, 专业方向, 行业, 中文摘要, DOI, arXiv]
const morePapers = [
  ["paper-grasp-clutter", 2026, "ICRA", "Reliable Grasping in Cluttered Bins with Contact-Aware Policies", "杂乱料箱中的接触感知抓取策略",
    [["Hao Lin", [tuojie]], ["Rui Chen", [tuojie]], ["Mengqi Sun", ["Fudan University"]]], ["机器人操作", "机器人感知"], ["具身智能与机器人", "工业自动化"],
    "针对料箱里物体互相遮挡、容易打滑的问题，提出把接触力预测放进抓取策略的方法。策略先判断哪些物体可以稳定抓取，再根据指尖受力调整姿态。在三种工业料箱上连续运行两周，单次抓取成功率从 87% 提高到 95%。", "10.1109/ICRA.2026.2204512", "2602.07731"],
  ["paper-grasp-dexterous", 2025, "CoRL", "Dexterous In-Hand Grasp Transitions from Human Demonstrations", "从人类示范学习灵巧手的抓取转换",
    [["Chuning Chen", ["Lingyue AI"]], ["Tianyi Liu", [zju]]], ["机器人操作", "机器人学习"], ["具身智能与机器人"],
    "研究灵巧手在不放下物体的情况下切换抓取方式。方法从人手视频中提取接触点变化，转成机器人手指的动作序列，再用少量真机数据校准。实验覆盖工具、瓶罐和柔性包装，说明示范数据可以减少大部分手工调参。", "10.5555/corl.2025.0917", "2508.11243"],
  ["paper-grasp-foundation", 2026, "RSS", "A Foundation Model for Zero-Shot Robotic Grasping", "面向零样本抓取的基础模型",
    [["Xingyu Zhao", ["Xinglan Robotics"]], ["Ziyang Xu", ["Qiongding AI"]], ["Qian Yu", [sjtu]]], ["机器人操作", "多模态学习与融合"], ["具身智能与机器人"],
    "用两千万条合成抓取数据训练一个统一模型，输入图像和一句话，直接给出抓取位置。没有见过的物体平均成功率 82%，换用不同夹爪时只需要几十条数据微调。文中还分析了透明物体和薄片物体失败的原因。", null, "2604.02219"],
  ["paper-grasp-old", 2022, "IROS", "Suction Grasp Planning for Warehouse Picking", "仓库拣选中的吸盘抓取规划",
    [["Yuhan Gao", [tsinghua]], ["Shuo Yang", [tsinghua]]], ["机器人操作"], ["货运/物流/仓储"],
    "面向电商仓库的混合拣选，给出吸盘位置和吸附力的联合规划方法，重点处理软包装和不平整表面。方法不依赖物体模型，直接从点云判断可吸附区域，在三个仓库现场测试中每小时拣选件数提高约两成。", "10.1109/IROS.2022.9981170", null],
  ["paper-tactile-slip", 2025, "Science Robotics", "Slip Detection with High-Density Tactile Skin", "高密度触觉皮肤的滑移检测",
    [["Jia Xu", ["Lingyue AI"]], ["Wei Tang", [zju]]], ["触觉感知与交互", "传感器与测量"], ["具身智能与机器人"],
    "设计一种高密度触觉皮肤，能在物体开始滑动的 20 毫秒内发出信号。文中给出传感器结构、标定流程和信号处理方法，并在灵巧手上验证抓取鸡蛋、纸杯和湿滑金属件时的稳定性，为接触丰富的操作提供可靠反馈。", "10.1126/scirobotics.adk2025", null],
  ["paper-humanoid-loco", 2026, "ICRA", "Whole-Body Control for Humanoid Loco-Manipulation", "人形机器人边走边操作的全身控制",
    [["Hao Lin", [tuojie]], ["Yuan Gao", ["Tencent Robotics X"]]], ["机器人动力学与控制", "机器人操作"], ["具身智能与机器人"],
    "把行走和双臂操作放进同一个控制框架，让人形机器人在移动中完成搬运、开门和递送。控制器会根据负载变化调整重心和步态，在真机上连续搬运 200 次没有跌倒，并给出不同负载下的稳定边界。", "10.1109/ICRA.2026.2207783", "2603.09915"],
  ["paper-robot-data-scale", 2024, "NeurIPS", "How Much Real Robot Data Is Enough", "真机数据要多少才够",
    [["Hao Lin", [lab]], ["Wenting He", [lab]], ["Jiaqi Li", [lab]]], ["机器人学习", "数据工程"], ["具身智能与机器人"],
    "比较了仿真、遥操作和线上回流三类数据对操作策略的作用。结果显示，任务种类比单个任务的数据量更重要，少量失败样本带来的提升大于成倍增加成功样本。文章给出一套估算数据需求的经验公式，供团队规划采集。", "10.5555/neurips.2024.3318", "2406.10457"],
  ["paper-mobile-manip", 2023, "RSS", "Learning Mobile Manipulation Across Homes", "跨家庭环境的移动操作学习",
    [["Hao Lin", [lab]], ["Zixuan Wang", [pku]]], ["机器人学习", "机器人运动规划"], ["具身智能与机器人", "智能硬件/消费电子"],
    "在 40 个真实家庭中采集移动操作数据，研究策略换到新家庭时为什么会失败。主要原因是光照、家具高度和物品摆放差异。提出先探索再操作的两阶段方法，新家庭里的任务完成率提高到 71%。", "10.5555/rss.2023.0452", "2305.18220"],
  ["paper-vla-noaff", 2025, "arXiv", "Compact Vision-Language-Action Policies for On-Board Control", "可在机载芯片上运行的小型视觉语言动作策略",
    [["Hao Lin", []], ["Songyan Li", []]], ["机器人学习", "模型压缩与高效学习"], ["具身智能与机器人"],
    "把大型视觉语言动作模型压缩到可以在机器人机载芯片上运行的规模，控制频率达到 30 赫兹。压缩过程保留对动作最关键的层，并用回放数据补偿精度损失，在五项桌面任务上的成功率只下降 2 个百分点。", null, "2511.04478"],
  ["paper-llm-speculative", 2026, "OSDI", "Speculative Decoding at Data-Center Scale", "数据中心规模的推测解码",
    [["Wei Guo", ["Horizon Robotics"]], ["Jun Zhou", [tsinghua]]], ["模型推理系统", "模型压缩与高效学习"], ["人工智能", "云计算/大数据"],
    "研究推测解码在大规模在线服务中的实际收益。提出按请求负载动态选择草稿模型长度的调度方法，在千卡集群上让大模型推理的平均延迟降低 38%，并说明在高并发时收益变小的原因和应对办法。", null, "2605.01884"],
  ["paper-llm-kv-cache", 2025, "MLSys", "KV-Cache Compression for Long-Context Inference", "面向长上下文推理的键值缓存压缩",
    [["Mo Qian", ["Huawei Noah's Ark Lab"]], ["Yu Wang", [tsinghua]]], ["模型推理系统", "模型压缩与高效学习"], ["人工智能"],
    "针对长文本场景里缓存占用过大的问题，提出按注意力重要性分层压缩的方法。在 128K 长度下显存占用减少六成，推理速度提高 1.9 倍，问答准确率基本不变。文中给出在国产加速卡上的实现细节。", null, "2503.15220"],
  ["paper-llm-serving", 2024, "SOSP", "Disaggregated Prefill and Decode for LLM Serving", "大模型服务中的预填充与解码分离",
    [["Lei Wang", ["Alibaba Cloud"]], ["Jie Zhou", [pku]]], ["模型推理系统", "分布式计算"], ["云计算/大数据"],
    "把大模型推理的预填充和解码放到不同机器上运行，减少互相争抢。系统给出缓存搬运、容量规划和故障恢复的完整方案，在线上流量回放中，同样的机器能多承接 2.1 倍请求，首字延迟更稳定。", "10.1145/3694715.3695948", null],
  ["paper-llm-quant", 2026, "ICML", "Mixed-Precision Quantization Without Calibration Data", "不需要校准数据的混合精度量化",
    [["Yang Liu", [sjtu]], ["Kai Sun", ["Fudan University"]]], ["模型压缩与高效学习"], ["人工智能"],
    "提出一种不需要校准数据的混合精度量化方法，按层估计误差并自动分配位宽。在多个开源大模型上，4 比特版本的精度损失小于 1%，量化时间从数小时缩短到十分钟，适合经常更新模型的团队。", null, "2602.13307"],
  ["paper-ad-bev", 2025, "CVPR", "Long-Range BEV Perception with Sparse Queries", "基于稀疏查询的远距离鸟瞰感知",
    [["Song Chen", ["XPeng Motors"]], ["Yu Zhang", [zju]]], ["三维视觉与空间感知", "机器人感知"], ["自动驾驶"],
    "为高速场景设计的远距离感知方法，用稀疏查询代替稠密网格，把有效感知距离提高到 200 米，算力只有原来的一半。文中报告了雨雾和夜间条件下的结果，并在量产车型的计算平台上完成部署验证。", "10.1109/CVPR.2025.01422", "2501.09934"],
  ["paper-ad-occupancy", 2026, "CVPR", "Occupancy Forecasting for Urban Driving", "城市驾驶中的占据预测",
    [["Xin Deng", ["DJI Automotive"]], ["Hao Wang", [tsinghua]]], ["三维视觉与空间感知", "世界模型"], ["自动驾驶"],
    "预测未来 3 秒内道路空间被占据的情况，用来提前发现被遮挡的行人和车辆。模型只使用摄像头输入，在城市路口的危险场景召回率提高 12%，同时给出预测不确定性，方便规划模块保守处理。", "10.1109/CVPR.2026.00873", "2511.20118"],
  ["paper-ad-e2e", 2024, "ECCV", "End-to-End Driving with Latent World Models", "基于隐空间世界模型的端到端驾驶",
    [["Yang Liu", ["Li Auto"]], ["Fan Yang", [tsinghua]]], ["世界模型", "自动规划与决策"], ["自动驾驶"],
    "把感知、预测和规划合并成一个模型，先在隐空间里推演未来，再输出行驶轨迹。相比分模块方案，闭环测试中的接管次数减少三成。论文也讨论了模型在施工路段和临时标志前表现不稳定的问题。", "10.1007/978-3-031-73235-5_12", null],
  ["paper-rl-agent", 2025, "ICLR", "Agentic Reinforcement Learning with Tool Feedback", "基于工具反馈的智能体强化学习",
    [["Ran Sun", ["DAMO Academy"]], ["Siyuan Huang", [pku]]], ["大模型后训练", "智能体架构与协同", "强化学习"], ["人工智能"],
    "让大模型在调用工具的过程中学习，奖励来自工具返回的真实结果而不是人工打分。方法解决了长任务中奖励稀疏的问题，在代码修复和表格分析任务上，成功率比只用监督训练提高 15 个百分点。", null, "2501.12088"],
  ["paper-battery-electrolyte", 2025, "Nature Energy", "Low-Temperature Electrolytes for Fast-Charging Cells", "面向快充电池的低温电解液",
    [["Ming Li", [tsinghua]], ["Hao Lin", ["University of Science and Technology of China"]]], ["电化学与储能", "材料设计与表征"], ["新能源"],
    "提出一种在零下 20 度仍能快速充电的电解液配方，通过调整溶剂化结构降低界面阻抗。软包电池在低温下 15 分钟充到 70%，循环 800 次容量保持 86%，并给出放大生产时的成本估算。", "10.1038/s41560-025-01721-4", null],
  ["paper-wangyi-assembly", 2026, "ICRA", "Force-Adaptive Assembly Policies Learned from Few Demonstrations", "少量示范学习的力自适应装配策略",
    [["Yi Wang", ["Xinglan Robotics"]], ["Fan Meng", ["Xinglan Robotics"]]], ["机器人学习", "机器人操作"], ["具身智能与机器人", "工业自动化"],
    "研究机械臂在装配中怎样根据受力调整动作。方法先从二十次人工示范中学出基本动作，再在真机上用力反馈修正，插接、拧紧和卡扣三类工序的一次成功率平均达到 93%，换一种零件时只需要补采几次示范。", null, "2601.05518"],
  ["paper-wangyi-residual", 2025, "CoRL", "Residual Reinforcement Learning on Real Robot Arms", "真实机械臂上的残差强化学习",
    [["Qi Luo", ["Xinglan Robotics"]], ["Yi Wang", ["Xinglan Robotics"]]], ["强化学习", "机器人学习"], ["具身智能与机器人"],
    "在已有控制器之外，再学一个小幅修正动作的策略，让机械臂可以直接在真机上安全地继续学习。文中给出限制修正幅度的办法和自动复位流程，连续训练 36 小时没有人工干预，精细对位任务的误差减少一半。", "10.5555/corl.2025.1108", "2509.02764"],
  ["paper-wangyi-teaching", 2023, "IROS", "Selecting Useful Teleoperation Data for Policy Learning", "为策略学习挑选有用的遥操作数据",
    [["Yi Wang", ["Xinglan Robotics"]], ["Fan Meng", ["Xinglan Robotics"]], ["Qi Luo", ["Xinglan Robotics"]]], ["机器人学习", "数据工程"], ["具身智能与机器人"],
    "遥操作采集的数据质量参差不齐，直接用来训练会拉低策略效果。提出一种按动作连贯程度和任务进展打分的筛选方法，只用四成数据就达到全部数据的训练效果，并说明哪几类操作员失误对策略影响最大。", "10.1109/IROS.2023.10341982", null],
];

const summaryPatents = [
  ["patent-gripper-soft", "用于易碎物品的柔性夹爪及抓取控制方法", "上海柔触科技有限公司", ["王磊", "周凯"], "CN202511887766.5", "CN118902211A", "2025-11-18", 2026, [], ["具身智能与机器人", "货运/物流/仓储"],
    "提供一种柔性夹爪和对应的抓取控制方法，夹爪手指内设有可变刚度的气囊，根据压力反馈逐级收紧，适合抓取玻璃杯、水果等易碎物品。控制方法同时监测滑移和变形量，超过阈值时自动降低夹紧力并重新调整位置。"],
  ["patent-bin-picking", "一种料箱无序抓取的碰撞检测方法", "拓界机器人（上海）有限公司", ["陈锐", "林昊"], "CN202610223311.0", "CN118833445A", "2026-02-27", 2026, ["机器人操作", "机器人运动规划"], ["具身智能与机器人", "工业自动化"],
    "针对料箱内零件无序堆放的抓取场景，先根据点云估计零件之间的遮挡关系，再对候选抓取姿态做快速碰撞检测，排除会碰到箱壁或相邻零件的姿态。方法把单次检测时间控制在 30 毫秒内，可用于连续上料。"],
  ["patent-tool-change", "机械臂末端工具的快速更换装置", "深圳灵跃科技有限公司", ["林昊", "赵敏"], "CN202420991122.3", "CN222345678U", "2024-05-09", 2025, ["机械结构与传动"], ["具身智能与机器人"],
    "提供一种机械臂末端工具快速更换装置，采用锥面定位和电磁锁紧结合的方式，更换时间小于 3 秒，重复定位精度达到 0.02 毫米。装置带有断电保持结构，避免意外断电时工具脱落，适合多工序切换的产线。"],
  ["patent-inference-cache", "大模型推理的缓存调度方法、装置及电子设备", "杭州云枢智能技术有限公司", ["王磊", "郭巍"], "CN202510667788.1", "CN117990011A", "2025-05-21", 2025, ["模型推理系统"], ["人工智能", "云计算/大数据"],
    "公开一种大模型推理的缓存调度方法，根据请求的上下文长度和历史命中情况决定缓存保留、压缩还是迁移，在多个推理节点之间共享前缀缓存。方法降低了重复计算，提高同时处理的请求数量，并给出节点故障时的恢复流程。"],
  ["patent-battery-cooling", "动力电池包的浸没式散热结构", "常州星源电池有限公司", ["李强", "沈鹏"], "CN202420334455.7", "CN221998877U", "2024-02-26", 2024, ["传热与热管理", "电化学与储能"], ["新能源汽车"],
    "涉及一种动力电池包的浸没式散热结构，电芯之间设有导流通道，冷却液从底部进入并沿电芯侧面均匀上升，减少上下温差。结构中设有泄压和回收部件，单个电芯异常发热时可以延缓热量向相邻电芯传递。"],
  ["patent-lidar-window", "车载激光雷达的自清洁视窗", "苏州明视光电有限公司", ["张伟", "陆震"], "CN202510112299.8", "CN117665544A", "2025-01-24", 2025, ["光学设计与成像", "传感器与测量"], ["自动驾驶", "汽车零部件及配件"],
    "提供一种车载激光雷达自清洁视窗，在视窗边缘布置喷嘴和导流结构，根据回波强度判断污损位置，只清洗受影响的区域。相比整面清洗可以节约大部分清洗液，并避免清洗过程中感知中断。"],
];

// 同名同公司的专利很多时怎么判断：王奕所在公司有一批署名“王奕”的专利，来自几组不同的人。
const xinglan = "星澜机器人（北京）有限公司";
const sameNameTeams = [
  [["陈雨", "韩磊", "周启明"], 94, 2021, ["机械结构与传动", "电机与驱动", "可靠性与寿命工程"],
    ["谐波减速器", "关节模组", "中空轴走线", "力矩电机", "关节制动器", "足端缓冲机构", "腰部传动机构", "膝关节连杆", "末端法兰", "髋关节轴承"]],
  [["吴越", "冯凯"], 41, 2022, ["传感器与测量", "信号处理与状态估计"], ["六维力传感器", "关节编码器", "电流采样电路", "惯性测量单元", "足底压力垫"]],
  [["何苗"], 23, 2023, ["软件测试与调试", "数据治理"], ["整机测试用例", "设备运行日志", "固件版本"]],
  ...["线束护套", "充电触点", "包装托盘", "急停按钮", "外壳卡扣", "散热风道", "标定支架", "搬运把手", "维修工装"].map((part, index) => [[], 1, 2018 + index % 7, ["机械加工与制造"], [part]]),
];
const treatments = ["装配方法", "温度补偿方法", "间隙检测装置", "密封结构", "寿命测试方法", "轻量化结构", "标定方法", "故障诊断方法", "润滑结构", "减振装置"];
const sameNamePatents = sameNameTeams.flatMap(([partners, total, since, directions, parts], team) =>
  Array.from({ length: total }, (_, index) => {
    const part = parts[index % parts.length];
    const treatment = treatments[(Math.floor(index / parts.length) + team) % treatments.length];
    const year = since + (index % (2026 - since + 1));
    const serial = String(team * 100 + index).padStart(4, "0");
    const utility = /结构|装置/.test(treatment);
    return [`patent-xinglan-${serial}`, `一种机器人${part}的${treatment}`, xinglan,
      partners.length ? ["王奕", ...partners.filter((_name, at) => partners.length < 3 || at !== index % 3)] : ["王奕"],
      `CN${year}1${serial}377.${index % 10}`, `CN${utility ? 2191 : 1165}${serial}${10 + index % 89}${utility ? "U" : index % 2 ? "B" : "A"}`, `${year}-${String(1 + index % 12).padStart(2, "0")}-16`, year,
      [directions[index % directions.length]], ["具身智能与机器人"], `公开一种机器人${part}的${treatment}，用于提高长时间运行时的稳定性，并减少现场维护次数。`];
  }));

// 王奕已经确认过是本人的一批专利，和上面待判断的来自不同的人。
const confirmedPatents = ["示教数据", "动作轨迹", "训练样本", "仿真场景"].flatMap((part, row) => ["筛选方法", "生成方法", "标注方法"].map((way, column) => {
  const index = row * 3 + column, year = 2022 + index % 5;
  return [`patent-wangyi-${index}`, `一种机器人${part}的${way}`, xinglan, index % 2 ? ["孟凡", "王奕"] : ["王奕", "罗琪", "孟凡"],
    `CN${year}1088${20 + index}166.${index % 10}`, `CN11708${1100 + index}${index % 3 ? "B" : "A"}`, `${year}-${String(1 + index).padStart(2, "0")}-09`, year,
    [index % 3 ? "机器人学习" : "数据工程"], ["具身智能与机器人"], `公开一种机器人${part}的${way}，用于减少训练机器人时的人工整理工作，并让不同批次的数据保持一致。`];
}));

const patentType = (publicationNo) => (publicationNo.endsWith("U") ? "实用新型" : "发明专利");

export const libraryPapers = [
  ...papers.map(({ tags, citations, relation, summary, openAlexId, ...paper }) => ({
    ...paper,
    kind: "papers",
    directions: paperMeta[paper.id][0],
    industries: paperMeta[paper.id][1],
    summary,
  })),
  ...morePapers.map(([id, year, venue, title, titleZh, authorships, directions, industries, summary, doi, arxivId]) => ({
    id, kind: "papers", year, venue, title, titleZh, authorships, directions, industries, summary, doi, arxivId,
    abstractZh: summary,
    authors: authorships.map(([name]) => name),
    institutions: [...new Set(authorships.flatMap(([, units]) => units))],
  })),
];

export const libraryPatents = [
  ...patents.map((patent) => ({
    id: patent.id, kind: "patents", title: patent.title, type: patentType(patent.publicationNo), applicant: patent.applicant,
    inventors: patent.inventors, applicationNo: patent.applicationNo, publicationNo: patent.publicationNo,
    applicationDate: patent.applicationDate, grantDate: patent.grantDate, year: Number((patent.applicationDate || "").slice(0, 4)),
    directions: patentMeta[patent.id][0], industries: patentMeta[patent.id][1], summary: patent.summary,
  })),
  ...[...summaryPatents, ...confirmedPatents, ...sameNamePatents].map(([id, title, applicant, inventors, applicationNo, publicationNo, applicationDate, year, directions, industries, summary]) => ({
    id, kind: "patents", title, type: patentType(publicationNo), applicant, inventors, applicationNo, publicationNo,
    applicationDate, grantDate: "—", year, directions, industries, summary,
  })),
];

export const libraryWorks = { papers: libraryPapers, patents: libraryPatents };

// 单位的中英文写法，搜索时一起认。
export const unitAliases = [
  ["清华大学", "清华", tsinghua], ["北京大学", "北大", pku], ["上海交通大学", "上海交大", "交大", sjtu], ["浙江大学", "浙大", zju],
  ["复旦大学", "复旦", "Fudan University"], ["上海人工智能实验室", lab], ["拓界机器人", "拓界", tuojie], ["星澜机器人", "星澜", "Xinglan Robotics"],
  ["灵跃科技", "灵跃", "Lingyue AI"], ["穹顶智能", "Qiongding AI"], ["腾讯", "Tencent Robotics X"], ["华为", "Huawei Noah's Ark Lab"],
  ["阿里云", "Alibaba Cloud"], ["小鹏汽车", "小鹏", "XPeng Motors"], ["理想汽车", "Li Auto"], ["地平线", "Horizon Robotics"], ["达摩院", "DAMO Academy"], ["大疆", "DJI Automotive"], ["银河通用", "Galbot"],
  // 库里没有这家公司的作品：用来看“没有”时怎么回复。
  ["宁德时代", "CATL"],
];

// 候选人的中文名和拼音写法。
export const candidateNames = {
  "candidate-linhao": ["林昊", "Hao Lin"], "candidate-zhaoxingyu": ["赵星羽", "Xingyu Zhao"], "candidate-chenchuning": ["陈楚宁", "Chuning Chen"],
  "candidate-zhoumingyuan": ["周明远", "Mingyuan Zhou"], "candidate-hewenting": ["何文婷", "Wenting He"], "candidate-wangyi": ["王奕", "Yi Wang"],
  "candidate-jiangyifan": ["蒋一帆", "Yifan Jiang"], "candidate-sunran": ["孙然", "Ran Sun"], "candidate-chensong": ["陈松", "Song Chen"],
  "candidate-guowei": ["郭巍", "Wei Guo"], "candidate-qianmo": ["钱默", "Mo Qian"], "candidate-dengxin": ["邓昕", "Xin Deng"],
  "candidate-gaoyuan": ["高远", "Yuan Gao"], "candidate-liangchen": ["梁辰", "Chen Liang"],
};

const same = (unit) => `署名单位和任职的${unit}一致`;
const applied = (unit) => `申请人和任职的${unit}一致`;
const common = (count) => `单位对得上，但这个名字在库里对应 ${count} 个单位`;
const link = (workId, person, candidateId, reason, status = "linked") => ({ workId, person, candidateId, status, source: "auto", reason });

// 系统自动比对得出的关联。只有姓名相同的不列入（如电池论文里的 Hao Lin）。
export const initialLinks = [
  link("paper-vla-survey", "Hao Lin", "candidate-linhao", same("拓界机器人")),
  link("paper-vla-survey", "Mingyuan Zhou", "candidate-zhoumingyuan", same("穹顶智能")),
  link("paper-vla-survey", "Yifan Jiang", "candidate-jiangyifan", "单位对得上，但论文发表时已经从上海人工智能实验室离职", "possible"),
  link("paper-diffusion", "Xingyu Zhao", "candidate-zhaoxingyu", same("星澜机器人")),
  link("paper-diffusion", "Chuning Chen", "candidate-chenchuning", common(14), "possible"),
  link("paper-dataclosed", "Wenting He", "candidate-hewenting", same("上海人工智能实验室")),
  link("paper-dataclosed", "Hao Lin", "candidate-linhao", "简历里写明了这篇论文"),
  link("paper-sim2real", "Chen Liang", "candidate-liangchen", same("银河通用")),
  link("paper-sim2real", "Yuan Gao", "candidate-gaoyuan", common(12), "possible"),
  link("paper-humanoid-loco", "Yuan Gao", "candidate-gaoyuan", common(12), "possible"),
  link("paper-grasp-clutter", "Hao Lin", "candidate-linhao", same("拓界机器人")),
  link("paper-grasp-dexterous", "Chuning Chen", "candidate-chenchuning", same("灵跃科技")),
  link("paper-grasp-foundation", "Xingyu Zhao", "candidate-zhaoxingyu", same("星澜机器人")),
  link("paper-humanoid-loco", "Hao Lin", "candidate-linhao", same("拓界机器人")),
  link("paper-robot-data-scale", "Hao Lin", "candidate-linhao", same("上海人工智能实验室")),
  link("paper-robot-data-scale", "Wenting He", "candidate-hewenting", same("上海人工智能实验室")),
  link("paper-mobile-manip", "Hao Lin", "candidate-linhao", same("上海人工智能实验室")),
  link("paper-vla-noaff", "Hao Lin", "candidate-linhao", "论文没有写单位，研究方向和简历一致", "possible"),
  link("paper-llm-speculative", "Wei Guo", "candidate-guowei", same("地平线")),
  link("paper-llm-kv-cache", "Mo Qian", "candidate-qianmo", same("华为诺亚方舟")),
  link("paper-ad-bev", "Song Chen", "candidate-chensong", same("小鹏汽车")),
  link("paper-ad-occupancy", "Xin Deng", "candidate-dengxin", common(11), "possible"),
  link("paper-rl-agent", "Ran Sun", "candidate-sunran", same("达摩院")),
  link("patent-manipulation", "赵星羽", "candidate-zhaoxingyu", applied("星澜机器人")),
  link("patent-manipulation", "王奕", "candidate-wangyi", common(23), "possible"),
  link("patent-hand", "陈楚宁", "candidate-chenchuning", applied("灵跃科技")),
  link("patent-data", "林昊", "candidate-linhao", applied("拓界机器人")),
  link("patent-sim2real", "林昊", "candidate-linhao", applied("拓界机器人")),
  link("patent-vla-planner", "赵星羽", "candidate-zhaoxingyu", applied("星澜机器人")),
  link("patent-joint-module", "陈楚宁", "candidate-chenchuning", applied("灵跃科技")),
  link("patent-teleop", "林昊", "candidate-linhao", applied("拓界机器人")),
  link("patent-safety", "赵星羽", "candidate-zhaoxingyu", applied("星澜机器人")),
  link("patent-safety", "王奕", "candidate-wangyi", common(23), "possible"),
  link("patent-dataset-label", "林昊", "candidate-linhao", applied("拓界机器人")),
  link("patent-legged-control", "陈楚宁", "candidate-chenchuning", applied("灵跃科技")),
  link("patent-grasp-pose", "赵星羽", "candidate-zhaoxingyu", applied("星澜机器人")),
  link("patent-bin-picking", "林昊", "candidate-linhao", applied("拓界机器人")),
  link("patent-tool-change", "林昊", "candidate-linhao", "申请人不是任职过的公司，研究方向和简历一致", "possible"),
  ...["paper-wangyi-assembly", "paper-wangyi-residual", "paper-wangyi-teaching"].map((id) => link(id, "Yi Wang", "candidate-wangyi", "简历里写明了这篇论文")),
  ...confirmedPatents.map(([id]) => ({ ...link(id, "王奕", "candidate-wangyi", "你确认过是本人"), source: "user" })),
  ...sameNamePatents.map(([id]) => link(id, "王奕", "candidate-wangyi", common(23), "possible")),
];
