# 资产页面与正式产品对齐（2026-12-24）

资产部分以正式产品的主线代码为准，原型跟着改。任务、洞察、设置、运营端和官网这次没有改动。

全部内容仍是浏览器本地示例，不调用模型、不保存真实资料。

## 改了什么

| 位置 | 现在的行为 | 入口 |
| --- | --- | --- |
| 岗位 · 招聘分析 | 所有岗位统一用精简版布局：判断、寻访路线、简历判断与初聊、客户确认事项，可逐块或一次展开完整内容；关键词按路线分组编辑 | `#/positions/position-vla?profile=analysis` |
| 岗位 · AI 解析 | 招聘要求建议逐条采纳，采纳后先进“待确认招聘要求”，确认后才成为已确认要求；JD 建议可先改再采纳；取消后回到岗位信息 | `#/positions/position-vla` |
| 岗位 · 候选人流程 | 修复切换到“列表”时页面报错，列表人数与泳道一致 | `#/positions/position-vla?tab=pipeline` |
| 候选人 · 批量导入 | 上传中断的一批可以放弃，放弃后留在导入记录里，已接收的文件保留；确认弹窗只列文件 | `#/candidates/new?mode=batch` |
| 数据导入 · 任务详情 | 缺姓名的条目可直接补姓名；字段待核对单独计数；可下载失败报告 | `#/data/imports?detail=import-roster` |
| 候选人 · 跟进记录 | 可加附件、看编辑历史；删除后进回收站，30 天内可恢复 | `#/candidates/candidate-linhao?tab=timeline` |
| 回收站 | 按删除时间筛选、批量恢复；已有同名公司时提示单独恢复；记录可看编辑历史 | `#/recycle-bin` |
| 重复检查 | 模型核对额度用完时先确认再继续；从候选人详情可只检查这一个人，不影响全部扫描的进度 | `#/candidates/duplicates` |
| 收藏夹 | 每位候选人只放在一个收藏夹，重新选择会替换原归属 | `#/candidates` |
| 知识图谱 | 多选节点可建立分组（名称加颜色）并解散；系统推导的关系删除后只是隐藏，改名和隐藏都能在“隐藏的推导”里恢复 | `#/mappings/mapping-candidate-relations?tab=content` |

收藏夹的规则替换了 [2026-12-02 已验收优化](../../../../frontend-decisions-local-20261202.md) 里“可同时加入多个收藏夹”的写法。

## 演示入口

- 批量导入中断：批量导入页的“演示上传中断”。
- 核对额度用完：重复检查页右上角的演示场景选“核对额度用完”，再重新扫描。

## 组件

- 新增：`RecruitingFocus`（招聘分析布局）、`ManualRecordHistory`、`RecordAttachments`（跟进记录）、`NodeGroupEditor`、`NodeGroupChip`、`HiddenRelationsPanel`（图谱）。
- 其余沿用 `src/stage4/asset-ui.jsx` 的公共按钮、弹窗、表单、筛选栏、批量操作栏和状态横幅，没有新增基础控件样式。

## 与正式产品的一处文字差异

“隐藏的推导”里，产品的来源文字后面带一个内部编号，原型只写“资料推导”。

## 用例

`tests/stage4/` 下的 `position-analysis`、`position-pipeline-list`、`candidate-batch-import`、`import-task-details`、`record-cleanup-confirmation`、`candidate-dedup-page`、`prototype-feedback-20261202`、`topic-graphs`，以及 `tests/candidate-dedup-demo.test.mjs`、`tests/unit/import-task-details.test.mjs`。
