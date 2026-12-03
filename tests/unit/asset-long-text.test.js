import assert from "node:assert/strict";
import test from "node:test";
import { formatAssetLongText } from "../../src/stage4/asset-long-text.js";
import { isAssetVersionBadge } from "../../src/stage4/asset-detail-visibility.js";

test("clear inline numbered items become separate items without dropping facts", () => {
  assert.equal(formatAssetLongText("1. 训练 v1.2 模型，准确率 60%→90%。 2. 2025.11 上线。 3. 延迟 0.6 秒。"), "1. 训练 v1.2 模型，准确率 60%→90%。\n2. 2025.11 上线。\n3. 延迟 0.6 秒。");
  assert.equal(formatAssetLongText("1、负责训练； 2、评估部署。"), "1. 负责训练；\n2. 评估部署。");
});

test("ambiguous numbers, ordinary punctuation and existing paragraphs stay readable", () => {
  for (const value of ["版本 v1.2、工作 0.6 年、2025.11 上线。", "职责：训练；验证；部署。", "1. 保留 3. 非连续。", "https://example.com/1.2?a=3", "第一段。\n\n第二段。", "1. 已分行。\n2. 保持原行。"])
    assert.equal(formatAssetLongText(value), value);
});

test("overview label boundaries are separated, internal clauses retained", () => {
  assert.equal(formatAssetLongText("专业方向：机器人；核心竞争力：训练；评测；职业特点：研究到落地。", "overview"), "**专业方向：**机器人；\n\n**核心竞争力：**训练；评测；\n\n**职业特点：**研究到落地。");
  assert.equal(formatAssetLongText("原文提到专业方向：机器人；核心竞争力：训练。", "overview"), "原文提到专业方向：机器人；核心竞争力：训练。");
});

test("only asset revision badges are hidden, not business or review statuses", () => {
  for (const label of ["资料版本 v6", "岗位资料 v3", "公司资料 v1", "论文资料 v2"]) assert.equal(isAssetVersionBadge(label), true);
  for (const label of ["招聘中", "资料已确认", "资料版本过期", "3 个来源", "等待用户"]) assert.equal(isAssetVersionBadge(label), false);
});
