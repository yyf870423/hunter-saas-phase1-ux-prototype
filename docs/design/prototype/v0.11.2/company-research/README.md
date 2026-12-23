# 公司调研、招聘机会和岗位 | 交互原型

## 2026-12-17 产业链定位与公司详情顺序（用户已通过原型）

按用户最终批注，“付费潜力与合作风险”移至“Base 地点与业务”和“其他招聘要求”之间。保留独立研判和编辑弹窗，不增加调研字段或手动新建项。用户明确无需改后再次送审。桌面和手机截图已核对，company-review-mode 最终 17 项通过（包含 2 项排序及编辑弹窗测试）。

在“公司简介”之后、“融资、上市与市值”之前增加一个可选多行字段。定位、上游和下游为同一段资料，不生成公司关联、岗位上下游或图谱。沿用 FormField、TextArea、FieldGroup、CustomCheckbox 和 CompanySectionEditor，没有新步骤或页签。

| 入口 | 交互与边界 |
| --- | --- |
| [调研结果](https://yyf870423.github.io/hunter-saas-phase1-ux-prototype/#/companies/new?mode=research&research=preview-chain) | 公司与业务下修改多行内容，保存后返回上一步可继续编辑，原调研内容可对照；已有同名档案时未选择更新不得覆盖原文。 |
| [公司详情](https://yyf870423.github.io/hunter-saas-phase1-ux-prototype/#/companies/company-xinglan?tab=profile) | 单独编辑、取消、保存或清空。公司简介不变，空值显示占位符。 |
| [手动新建](https://yyf870423.github.io/hunter-saas-phase1-ux-prototype/#/companies/new) | 可直接填写或稍后补充，创建后详情可继续修改。 |

虚构样例，存储在浏览器中。已构建并执行 company-review-mode、company-step-save、company-typography 三个 Playwright 文件，共 24 项通过。调研页核对 1559、820、390 宽截图，手机样例的上下游可完整显示。未调用模型。

## 2026-12-17 重名核对与上一步编辑

[重名示例](https://yyf870423.github.io/hunter-saas-phase1-ux-prototype/#/companies/new?mode=research&research=preview-duplicate)可直接核对、选择已有档案或回到名称处修改。使用已有公司不会自动覆盖任何资料。进入下一步后可返回编辑。已建档时改名不可通过重名转挂到其他公司。

[历史招聘需求](https://yyf870423.github.io/hunter-saas-phase1-ux-prototype/#/companies/company-xinglan?tab=history&research=preview-update&section=jobs)仅在招聘需求筛选栏提供“补选未采纳需求”，打开后只列尚未采纳的需求。其他栏不再提供补充采纳。只读仅为权限状态模拟。以下为旧版记录。

## 2026-12-17 顺序处理与历史补充（六项修订，历史稿）

- [首次处理](https://yyf870423.github.io/hunter-saas-phase1-ux-prototype/#/companies/new?mode=research&research=preview-jobs)：按步骤保存，名称与地点以确认值为准。机会改名后按已保存的去向继续；搜索结果与跨组累计分开，可往返查看已选。
- [集团归属](https://yyf870423.github.io/hunter-saas-phase1-ux-prototype/#/companies/new?mode=research&research=preview-group)：确认用人单位不会自动建立集团关联。关联企业单独一步。
- [历史记录](https://yyf870423.github.io/hunter-saas-phase1-ux-prototype/#/companies/company-xinglan?tab=history&research=preview-update&section=jobs)：可切换浏览，点“补充采纳”仅修改当前栏，无需再走一次流程。[仅查看](https://yyf870423.github.io/hunter-saas-phase1-ux-prototype/#/companies/new?mode=research&research=preview-group&state=limited)无编辑入口。

示例保存于浏览器。以下为历史说明，交互与本节冲突时以本节为准。

## 第二版：2026-12-17 用户已确认原型

含公司下的招聘机会、独立岗位补关联和招聘需求列表减负。未调用真实检索、模型或用户资料。

1. [集团调研](https://yyf870423.github.io/hunter-saas-phase1-ux-prototype/#/companies/new?mode=research&sample=group)：开始后直接返回公司列表，在「公司调研」看进度或结果。未建档也能回来；右上角通知可重开。停止、重试、已完成的历史均可在「查看全部」找到。
2. 本例有 22 条招聘线索，两条未注明归属。确认一条归属，选择要关联的单位，核对再保存。已有公司重开历史结果时，已保存内容单列，未另做选择不显示保存栏；有关联意向不代表已经确认企业关系。
3. 在集团「概览」看企业范围。已确认关联才计入汇总；可切本部、全部或单家。与[独立公司调研](https://yyf870423.github.io/hunter-saas-phase1-ux-prototype/#/companies/new?mode=research&sample=single)比较。概览只列近期机会，招聘业务页保留完整机会和岗位列表。
4. 进入从调研保存的招聘机会，点需求标题展开详情，可查看资料摘要或原文，回跳原调研定位该条。未取得 JD 时不将摘要伪装成原文。跟进、联系人和机会资料保留在独立页签。
5. [已关联与待处理需求](https://yyf870423.github.io/hunter-saas-phase1-ux-prototype/#/opportunities/opportunity-xinglan)：行尾更多菜单可更换、解除、不再推进或删除需求，确认前说明影响，均保留原岗位。该样例为客户沟通来源，不冒充 AI 调研。更换需有可选的同公司岗位，可先解除另一条有效关联来演示。
6. 形成岗位时可选择 AI 整理、稍后继续、恢复和撤回。只确认创建后写入原型岗位。草稿按机会版本及需求保存，不跨版本覆盖。后台调研和 AI 整理均由本地时钟及浏览器存储模拟，勾选暂存在同一页签会话；不代表正式服务可跨设备恢复。

## 第一版记录（历史）

2026-12-16 初版，含归属待确认交互，覆盖需求 R01–R08。

## 新增：归属待确认

[集团样例](https://yyf870423.github.io/hunter-saas-phase1-ux-prototype/#/companies/new?mode=research&sample=group) → 开始调研 → 招聘需求。原集团样例 20 条之外，最上方的电机工程师、PLC 工程师两条为未注明用人单位的虚构线索。筛选可只看归属待确认，查看依据不等于选用。

确认归属时没有默认值。确认后选中并按公司分组，可更改归属、取消或暂不处理。选择尚未建档单位后，保存前须选择已有或另建。明确保存后才形成机会；重开时按实际保存的公司显示，原始来源不改。未选择的线索不建机会。普通公司样例不增加该步骤。

原型涉及 R03 / R05 / R07：samples.js 提供线索，ResearchSelections.jsx 复用已有列表、状态和弹窗，CompanyResearch.jsx 管理暂存选择，adoption.js 保留原始来源与正式选择的区别。三宽新用例及原回归分别通过 3 / 11；追加检查发现改选已有公司后重开仍显示原单位，修复后受影响 7 项再次通过，包括集团三宽及改选档案回读。均为本地浏览器原型，非产品验收。

## 公司与岗位归属增量（2026-12-17 原型通过）

2026-12-17 复审交互：公司列表「仅看资料待审」只筛仍有任务建议的公司，不代表调研待保存。使用筛选后，点击公司直达公司资料，可返回筛选结果。关联弹窗只保留一个目标选择框，打开后按名称相关性排序，搜索无结果不允许误选。需求列表点标题看依据、原 JD 和待确认信息，行尾保留形成或查看岗位及更多菜单。复用 CustomCheckbox、EntitySelect、IconButton、FloatingPanel 及现有菜单样式，沿用主题令牌和手机布局。

检查：1559、1040、390 下已核筛选返回、搜索选岗与取消、关联确认、需求来源与菜单；另验无损解除、删除确认及回到原调研。初轮 30 条中 24 条通过，6 条未过是待审筛选被重置页码覆盖、测试错误使用占位文本作为控件名称。修复后相关 10 条通过，最后手机排版调整后重验受影响 6 条通过。仅为原型，不代表产品。

公司模块复用 AssetListPage、Tabs 和原机会路由。招聘机会只从主导航移除，通知、历史、详情与创建仍用同一记录。公司详情只按档案 ID 统计。未建档的岗位照常可用。

关联流程复用 EntitySelect、FormField、DefinitionGrid、Modal、Button、StateBanner 和原有机会操作。选择、预览、确认在同一弹窗，原文和目标单位分别展示；没有建议时可主动搜索。公司名相似只改变候选顺序，不预选、不触发建档。确认仅在本地变更原岗位的公司关系，复用原记录；机会路径在同一操作内确认方向与公司，失败两者均不变。集团合计下须明确选择实际用人单位。

试用入口：[#/companies?sample=links](https://yyf870423.github.io/hunter-saas-phase1-ux-prototype/#/companies?sample=links)。在同一浏览器原型内追加三份虚构岗位，不覆盖已做过的操作，不修改产品。普通原型入口不主动加载额外岗位。

| 路径 | 试用与预期 | 验证 |
| --- | --- | --- |
| 公司 → 招聘机会 | 跨公司查看、点公司名回原公司，再返回；原机会链接可打开，侧栏与移动导航不重复 | 资产导航测试及三宽浏览器用例 |
| 星澜机器人 → 招聘业务 | 核对数据闭环工程师，取消仍为 2 个岗位；确认变 3 个，原岗位可打开和返回 | 独立初始样例，1559 / 1040 / 390 |
| 星澜机器人具身智能团队扩张 → 招聘需求 | 机器人学习负责人发现同名，核对原名“星澜”后同时关联；刷新可往返，不增加岗位总数 | 同上；过期、错公司、关闭和解除保留岗位另用单元测试 |
| 运动规划工程师 → 关联公司 | 从“拓界”核对拓界机器人；仅补归属，无机会也可做 | 同上；未选禁用；只填新公司名建岗与未关联筛选另用浏览器核对 |

本轮分次实测：原型构建通过；机会领域 25 条、导航 / 公司调研与流程 37 条、新增三宽浏览器用例 6 条通过。期间修正窄屏跟进信息被隐藏、公司名称嵌套按钮以及试用样例污染默认岗位数量的问题。使用原有列表、移动端卡片、侧栏、Modal 和设计 token。仅为本地交互原型，未验证正式接口、并发、模型识别及真实数据。

## 试用

- [普通公司](https://yyf870423.github.io/hunter-saas-phase1-ux-prototype/#/companies/new?mode=research&sample=single)：先按默认要求调研。公开需求 20 条，勾选前两个学习方向、一个控制方向，确认 3 个方向归 2 条机会。可改分组、查依据、单选联系人或仅建公司。
- [集团](https://yyf870423.github.io/hunter-saas-phase1-ux-prototype/#/companies/new?mode=research&sample=group)：先看任职人才，再在公司资料底部确认同主体名称和关联企业，对比任职人选。产品交付团队演示尚无公司档案。仅保存选择，不会因为发现关联单位批量建档。
- [更新已有公司](https://yyf870423.github.io/hunter-saas-phase1-ux-prototype/#/companies/company-xinglan?research=new)；[导入](https://yyf870423.github.io/hunter-saas-phase1-ux-prototype/#/data/imports)。
- 同一浏览器保留本地样例数据。样例建过后可查看原公司或更新；独立浏览器上下文从头体验。
- 使用虚构样例；要求中的样例城市与团队、整理要求部分关键词驱动不同结果。不是通用解析或真实搜索，公开网页、人物、调研、来源及保存回执均为演示。新建路径可附加 &state=partial、empty、error、permission-limited、conflict、unknown，分别观察部分来源失败、无资料、失败重试、禁止调研、冲突和保存待核对。输入“星澜”演示歧义。

## 交互覆盖清单

| 条款 | 页面 / 组件 | 正常路径 | 异常与边界 | 验证 |
| --- | --- | --- | --- | --- |
|R01|CompanyCreatePage、DataManagementPages|手动、AI 调研；保留旧类型筛选、导出|不展示文件解析及新导入公司选项|浏览器已查入口和选择器；未导出文件|
|R02|CompanyResearch、ResearchReview|输入名称、官网、要求，开始、加载、停止、返回、选择变化|无对象、歧义、无结果、失败和重试、部分来源不可读、禁用|浏览器已查；无外部检索|
|R03|ResearchSelections、adoption|搜索、按组选择、调整机会、查看原文、确认数量和归属|未选不创建；无 JD 仅线索；已有同名机会提示|三宽 3→2；另查移动后 3→1|
|R04|ResearchContacts、ResearchPeople|选择有姓名的联系人；公开渠道单列；任职人才另列|无实名不建档，已存在比对后关联，不改备注|浏览器已查选人和重合|
|R05|ResearchHistory、CompareChoice|按次重开、补选、查看已采纳记录、关联已有记录或另建|原记录不可用不再自动生成；相同来源不再新增|重载 17 条可选，再补 1 条仍为 2 条机会；同名另轮分开保存|
|R06|OpportunityPositionConversion、PositionPreparation|方向内填要求、整理、编辑、撤回、确认，原创建和关联页签保留|输入中禁创建；未有原 JD 区分整理稿；取消不写岗位|三宽创建、撤回、取消、原备注不变；另查已有岗位选择与预览，未实测真实匹配|
|R07|RelationSuggestions、RelatedCompanies、CompanyRecruiting、ResearchPeople|关联依据、公司归属、合计与本公司、现任/历史、去重、解除关联|无档案明确选择，未确认禁保存，业务单位不反向计入集团人员|三宽样例；非真实候选人权限和归属判断|
|R08|ResearchReview、adoption|独立选择、确认回执、刷新查原结果|冲突、失败保留已写项、未知仅核对|浏览器模拟冲突及待核；非数据库事务、并发或跨端恢复证明|

## 复用与检查

沿用原型 SPA 薄入口、导航、列表和详情布局。业务组件与样例在 src/stage4/company-research/，复用 asset-ui 的 Button、FormField、TextInput、TextArea、SelectMenu、EntitySelect、FieldGroup、DetailTabs、CustomCheckbox、Modal、StateBanner、StatusBadge 和 IndustryCascade；岗位沿用 PositionFields、PostWriteMatchingOptions。局部排版沿用 --s1-surface、--s1-line、--s1-accent、--s1-muted 和公共字号，手机保存栏避开 66px 底部导航。设计讨论不改变真实模型、权限、数据、上游下游或产品版本。

- 本地 build 通过；tests/stage4/company-research.spec.js 11 条通过，主流程与集团分别检查 1440、1180、390；已有公司联系人 3 条直接相关用例通过。
- tests/unit/opportunity-domain.test.js：原分支与改动分支同样两条样例 JD 少于 20 字，未到达版本断言。仅补充两条有效样例职责和要求，原断言、正式校验不变。新增来源与线索区分检查，共 22 条通过。
- 调研蓝框上下间距统一为 22px。调整后重新构建，3 个宽度的新建、更新调研及停止重试共 5 条用例通过；未执行整个旧原型测试集。历史任务式整理与旧公司调研入口截图不是本轮目标，保留原历史测试记录。产品开发前仍需按最终 UI 确认正式测试、真实检索、资料保护、恢复及权限验证。
