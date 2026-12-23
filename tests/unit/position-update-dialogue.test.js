import assert from "node:assert/strict";
import test from "node:test";
import { answerAboutPosition, baseline, changeLines, conflictingFields, replyToPositionDraft, requested } from "../../src/stage2/position-update-dialogue.js";
import { blockedItems, parsePipelineMessage, readyItems, replyToDraft, resultMarkdown, splitChanged } from "../../src/stage2/pipeline-dialogue.js";

const draft = { kind: "update", patch: requested, before: baseline };
const reply = (text) => replyToPositionDraft(text, draft, baseline);
const position = {
  name: "VLA",
  pipeline: [
    { candidateId: "candidate-chenchuning", stage: "recommended" },
    { candidateId: "candidate-liangchen", stage: "interview-2" },
    { candidateId: "candidate-zhoumingyuan", stage: "interview-1" },
  ],
};

test("同意、拒绝、等待都能用平常说法或按钮文字表达", () => {
  for (const text of ["是", "嗯", "好的", "确认吧", "没问题", "就这样", "保存修改", "嗯，可以"]) assert.equal(reply(text).action, "confirm", text);
  assert.equal(replyToPositionDraft("仍按我的修改保存", { ...draft, conflict: true }, baseline).action, "confirm");
  for (const text of ["否", "不用了", "算了", "取消", "保留原内容", "不改了"]) assert.equal(reply(text).action, "decline", text);
  for (const text of ["等一下", "我想想"]) assert.equal(reply(text).action, "wait", text);
});

test("追问、含糊和无关的话都不算确认", () => {
  for (const text of ["这个岗位现在的年薪是多少？", "是哪个城市？", "可以吗？"]) assert.equal(reply(text).action, "question", text);
  for (const text of ["行吧，那就先这样", "不对"]) assert.equal(reply(text).action, "unsure", text);
  assert.equal(reply("帮我再找五个候选人").action, "other");
});

test("带修改内容的回复只调整草稿，不当作确认", () => {
  assert.deepEqual(reply("确认，但年薪改成100-130万"), { action: "edit", patch: { salary: "100-130", location: "深圳 / 上海" }, edited: ["salary"] });
  assert.equal(reply("年薪改成100-130万可以吗？").action, "edit");
  assert.deepEqual(reply("年薪按现在的").patch, { location: "深圳 / 上海" });
  assert.deepEqual(reply("地点再加上杭州").patch.location, "深圳 / 上海 / 杭州");
});

test("只有草稿涉及的内容被别人改过才算冲突", () => {
  assert.deepEqual(conflictingFields(draft, { ...baseline, salary: "80-110", status: "暂停" }), ["salary"]);
  assert.deepEqual(conflictingFields(draft, { ...baseline, status: "暂停" }), []);
  assert.deepEqual(changeLines(requested, baseline), ["年薪：未填写 → 90–120 万", "工作地点：深圳 → 深圳、上海"]);
  assert.match(answerAboutPosition("年薪是多少？", { salary: "80-110" }), /80–110 万/);
});

test("批量推进分开列出能改和不能改的人", () => {
  const items = parsePipelineMessage("陈楚宁约了一面，梁辰二面过了、进谈薪，周明远淘汰，李明约了二面", position);
  assert.deepEqual(readyItems({ items }).map((item) => [item.name, item.stage]), [["陈楚宁", "interview-1"], ["梁辰", "offer"]]);
  assert.deepEqual(blockedItems({ items }).map((item) => item.name), ["周明远", "李明"]);
  assert.deepEqual(parsePipelineMessage("陈楚宁过了一面，周三约了二面", position).map((item) => [item.name, item.stage]), [["陈楚宁", "interview-2"]]);
  const next = replyToDraft("周明远是薪资没谈拢", { items }).draft;
  assert.deepEqual(readyItems(next).at(-1), { ...readyItems(next).at(-1), name: "周明远", stage: "rejected", note: "薪资没谈拢", edited: true });
  assert.equal(replyToDraft("保存其余 2 位", { items }).action, "apply");
});

test("确认前阶段被别人改过的人保持不动，并写进结果", () => {
  const items = readyItems({ items: parsePipelineMessage("陈楚宁约了一面，梁辰二面过了、进谈薪", position) });
  const pipeline = position.pipeline.map((item) => (item.candidateId === "candidate-liangchen" ? { ...item, stage: "joined" } : item));
  const split = splitChanged(items, pipeline);
  assert.deepEqual(split.items.map((item) => item.name), ["陈楚宁"]);
  assert.match(resultMarkdown(split.items, [], "p", "VLA", split.skipped), /写入 1 条推进记录[\s\S]*没有改动 1 位[\s\S]*梁辰：确认前刚被改到已入职/);
  assert.match(resultMarkdown([], [], "p", "VLA", split.skipped), /没有写入推进记录/);
});
