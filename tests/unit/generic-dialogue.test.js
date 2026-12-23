import assert from "node:assert/strict";
import test from "node:test";
import { genericContents } from "../../src/stage2/generic-task-data.js";
import { answerAboutContent, answerQuestion, contentScope, replyToContent } from "../../src/stage2/generic-dialogue.js";

const single = genericContents.single.items, batch = genericContents.batch.items;
const value = (items, id, key) => items.find((item) => item.id === id)?.fields.find((field) => field.key === key)?.value;
// Content that appears nowhere in the prototype: the rules must not know any sample by heart.
const unseen = [{ id: "a", name: "九章医药", fields: [{ key: "x", label: "合同编号", value: "A-1" }, { key: "y", label: "到期日", value: "2027-01-01" }] },
  { id: "b", name: "海岸能源", fields: [{ key: "x", label: "合同编号", value: "B-2" }, { key: "y", label: "到期日", value: "" }] }];

test("确认卡列出全部内容，没有内容的写明不写入", () => {
  assert.equal(contentScope("保存面试记录", single).length, single[0].fields.length + 1);
  assert.match(contentScope("保存面试记录", single)[1], /面试轮次：未注明，这一项不写入/);
  assert.deepEqual(contentScope("归档合同", unseen), ["操作：归档合同（2 项）", "九章医药：合同编号 A-1；到期日 2027-01-01", "海岸能源：合同编号 B-2；到期日 未注明"]);
});

test("按字段名修改，没见过的内容也一样", () => {
  const one = replyToContent("面试官改成李工", single);
  assert.equal(one.action, "edit"); assert.equal(value(one.items, "interview-linhao", "interviewer"), "李工");
  assert.deepEqual(one.edited, ["interview-linhao.interviewer"]);
  assert.equal(value(replyToContent("主要反馈：真机经验好，沟通清楚", single).items, "interview-linhao", "feedback"), "真机经验好，沟通清楚");
  assert.equal(value(replyToContent("确认，但是下一步改成下周三二面", single).items, "interview-linhao", "next"), "下周三二面");
  const other = replyToContent("海岸能源的到期日改成2027-06-30可以吗？", unseen);
  assert.equal(value(other.items, "b", "y"), "2027-06-30"); assert.equal(value(other.items, "a", "y"), "2027-01-01");
  assert.equal(value(single, "interview-linhao", "interviewer"), "周工（算法团队）", "原内容不被改动");
});

test("多条内容：没说改哪一项时先问，不会全部改掉", () => {
  assert.deepEqual(replyToContent("合同编号改成C-3", unseen), { action: "which", label: "合同编号" });
  const less = replyToContent("去掉海岸能源", unseen);
  assert.deepEqual(less.items.map((item) => item.name), ["九章医药"]);
  assert.deepEqual(replyToContent("把海岸能源加回来", less.items, unseen).items.map((item) => item.name), ["九章医药", "海岸能源"]);
  assert.equal(replyToContent("去掉团队规模", batch).items.every((item) => item.fields.length === 2), true);
  assert.equal(replyToContent("九章医药和海岸能源都不要", unseen).action, "empty");
});

test("确认、放弃、等一下、追问和含糊的话", () => {
  for (const [text, action] of [["好的", "confirm"], ["保存吧", "confirm"], ["确认执行", "confirm"], ["不用", "decline"], ["暂不执行", "decline"], ["等一下", "wait"], ["面试官是谁？", "question"], ["行吧，那就先这样", "unsure"], ["帮我再找五个候选人", "other"]])
    assert.equal(replyToContent(text, single).action, action, text);
  assert.equal(answerAboutContent("面试官是谁？", single), "面试官目前写的是“周工（算法团队）”。");
  assert.equal(answerAboutContent("海岸能源的合同编号是多少？", unseen), "海岸能源的合同编号目前写的是“B-2”。");
  assert.equal(answerAboutContent("他多大年纪？", single), "");
});

test("选择题：单选填一项，多选决定保留哪些内容", () => {
  const question = genericContents.single.question;
  assert.equal(value(answerQuestion(question, single, ["second"]), "interview-linhao", "round"), "技术二面");
  assert.equal(value(answerQuestion(question, single, [], "加面"), "interview-linhao", "round"), "加面");
  assert.deepEqual(answerQuestion(genericContents.batch.question, batch, ["direction", "place"])[0].fields.map((field) => field.key), ["direction", "place"]);
  assert.equal(answerQuestion(genericContents.batch.question, batch, [], "融资情况"), null);
});
