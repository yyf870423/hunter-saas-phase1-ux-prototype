import assert from "node:assert/strict";
import test from "node:test";
import { initialLinks, libraryWorks } from "../../src/stage4/publication-library-data.js";
import { answerSentence, firstBatch, replyText } from "../../src/stage4/publication-search.js";

const ask = (sentence, kind = "papers", last = null) => answerSentence({ sentence, kind, last });
const grasp = ask("机器人抓取，近两年的");

test("说一句话直接得到结果，不需要核对条件", () => {
  assert.equal(grasp.type, "found");
  assert.deepEqual(Object.keys(grasp.results), ["papers"]);
  assert.ok(grasp.results.papers.length >= 4);
});

test("接着说：收窄、放宽、不要、加单位，都在上一句基础上改", () => {
  const narrow = ask("只要今年的", "papers", grasp);
  assert.equal(narrow.follow, true);
  assert.ok(narrow.results.papers.length > 0 && narrow.results.papers.length < grasp.results.papers.length);
  assert.ok(narrow.results.papers.every((id) => grasp.results.papers.includes(id)));
  const wide = ask("年份放宽到五年", "papers", grasp);
  assert.deepEqual([wide.conditions.from, wide.conditions.to], [2022, 2026]);
  assert.ok(wide.results.papers.includes("paper-grasp-old"));
  assert.deepEqual(ask("不要综述了", "papers", grasp).conditions.excludes, ["综述", "survey", "review"]);
  const unit = ask("再加上清华的", "papers", wide);
  assert.deepEqual([unit.conditions.units, unit.results.papers], [["清华大学"], ["paper-grasp-old"]]);
  assert.deepEqual(ask("只要料箱的", "papers", grasp).results.papers, ["paper-grasp-clutter"]);
});

test("接着说换成专利，或说刚才的不要了", () => {
  const patents = ask("还是刚才那个，换成专利", "papers", grasp);
  assert.deepEqual(Object.keys(patents.results), ["patents"]);
  assert.deepEqual(patents.conditions.directions, ["机器人操作"]);
  assert.equal(ask("把机器人抓取那个去掉", "papers", grasp).type, "undo");
  assert.equal(ask("刚才这些不要了", "papers", grasp).type, "undo");
});

test("换了话题就是新的一次，不在上一句基础上改", () => {
  const next = ask("大模型推理加速", "papers", grasp);
  assert.equal(next.follow, false);
  assert.equal(next.conditions.from, null);
  assert.equal(ask("只看清华做大模型推理的", "papers", grasp).follow, false);
});

test("说到专利就找专利，两样都说就两样都找", () => {
  assert.deepEqual(Object.keys(ask("机器人抓取的专利").results), ["patents"]);
  assert.deepEqual(Object.keys(ask("机器人抓取，相关专利也一起加上").results), ["papers", "patents"]);
  assert.deepEqual(Object.keys(ask("论文和专利都要，人形机器人步态的").results), ["papers", "patents"]);
});

test("没说方面、或不是在找论文时，用一句话回应，不给出整个库", () => {
  for (const sentence of ["全部论文都给我看", "随便看看", "把论文库整个导出来给我", "帮我联系这几个作者", "找 20 个做具身智能的候选人", "帮我写一篇强化学习的综述", "把这篇从库里删掉", "今天上海天气怎么样", "不要综述"]) {
    const answer = ask(sentence);
    assert.equal(answer.type, "ask", sentence);
    assert.ok(answer.text.length > 5, sentence);
  }
  assert.equal(ask("找 20 个做具身智能的候选人").toTask, true);
  assert.equal(ask("随便看看").toTask, undefined);
  assert.equal(ask("帮我看看候选人做的这个方向：大模型推理").type, "found");
});

test("找不到时说清楚，并给出能找到的放宽办法", () => {
  const none = ask("131431");
  assert.equal(none.type, "none");
  assert.deepEqual(none.relax, []);
  assert.equal(replyText(none, "papers").text, "没有找到写到“131431”的论文。");
  assert.equal(replyText({ ...none, listed: 4 }, "papers").text, "没有找到写到“131431”的论文，下面还是原来的列表。");
  const strict = ask("SOSP 上的机器人抓取，近两年的");
  assert.equal(strict.type, "none");
  assert.equal(strict.relax[0].label, "不限会议或期刊");
  assert.ok(strict.relax[0].count > 0);
});

test("一次找到很多时，先放最相关的一批，其余能全部放进来", () => {
  const many = ask("星澜机器人的专利", "patents");
  assert.equal(many.results.patents.length, firstBatch);
  assert.ok(many.rest.patents.length > 0);
  assert.equal(new Set([...many.results.patents, ...many.rest.patents]).size, many.total);
  assert.match(replyText({ ...many, added: many.results, related: 100 }, "patents").text, new RegExp(`找到 ${many.total} 件，先放进最相关的 ${firstBatch} 件`));
});

test("回复说清找到几篇、列表里已有几篇、几篇和候选人有关", () => {
  const four = { ...grasp, results: { papers: ["a", "b", "c", "d"] }, total: 4, related: 4 };
  assert.equal(replyText({ ...four, added: { papers: ["a", "b", "c", "d"] } }, "papers").text, "找到 4 篇，都和候选人有关，已放进列表。");
  assert.equal(replyText({ ...four, related: 1, listed: 9, added: { papers: ["a"] } }, "papers").text, "找到 4 篇，其中 1 篇和候选人有关，3 篇列表里已有，新加 1 篇，现在一共 9 篇。");
  assert.equal(replyText({ ...four, listed: 9, added: { papers: ["a", "b", "c", "d"] } }, "papers").text, "找到 4 篇，都和候选人有关，已加进列表，现在一共 9 篇。");
  assert.equal(replyText({ ...four, added: { papers: [] } }, "papers").text, "找到 4 篇，都和候选人有关，列表里都已经有了，现在排在最前面。");
  const both = { ...four, kinds: ["papers", "patents"], rest: { papers: [], patents: [] }, results: { papers: ["a"], patents: ["p", "q"] }, total: 3, related: 0, added: { papers: ["a"], patents: ["p", "q"] } };
  assert.equal(replyText(both, "papers").text, "找到 1 篇论文、2 件专利，已放进各自的列表。");
});

test("库里没有的信息写在回复里，不影响其余部分", () => {
  const answer = ask("北京团队做的自动驾驶感知，被引高的");
  assert.equal(answer.type, "found");
  assert.match(replyText({ ...answer, added: answer.results, related: 0 }, "papers").note, /库里没有“团队所在地”“被引次数”，这部分没有用上/);
});

test("示例里和候选人有关的排在前面", () => {
  const related = new Set(initialLinks.map((item) => item.workId));
  const flags = ask("具身智能").results.papers.map((id) => related.has(id));
  assert.deepEqual(flags, [...flags].sort((a, b) => Number(b) - Number(a)));
  assert.ok(libraryWorks.papers.length > flags.length);
});
