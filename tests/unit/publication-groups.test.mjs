import assert from "node:assert/strict";
import test from "node:test";
import { groupPossible } from "../../src/stage4/publication-groups.js";
import { initialLinks, libraryWorks } from "../../src/stage4/publication-library-data.js";

const patent = (id, inventors, applicant = "甲公司", year = 2024, directions = []) => ({ id, kind: "patents", title: id, inventors, applicant, year, directions });
const possible = (...works) => works.map((work) => ({ workId: work.id, person: "张伟", candidateId: "c", status: "possible", reason: "同名的人多", work }));

test("同一单位、有共同署名人的归成一组，可以隔一个人连起来", () => {
  const { groups, rest } = groupPossible(possible(
    patent("a", ["张伟", "李强"]), patent("b", ["李强", "张伟", "王芳"], "甲公司", 2021), patent("c", ["张伟", "王芳"]),
    patent("d", ["张伟", "赵敏"]), patent("e", ["张伟"]),
  ));
  assert.deepEqual(groups.map((group) => group.items.map((item) => item.workId)), [["a", "b", "c"]]);
  assert.deepEqual(rest.map((item) => item.workId), ["d", "e"]);
  assert.deepEqual([groups[0].unit, groups[0].from, groups[0].to], ["甲公司", 2021, 2024]);
  assert.deepEqual(groups[0].people, ["李强", "王芳"]);
});

test("单位不同时，共同署名人相同也不合并", () => {
  const { groups, rest } = groupPossible(possible(patent("a", ["张伟", "李强"]), patent("b", ["张伟", "李强"], "乙公司")));
  assert.equal(groups.length, 0);
  assert.equal(rest.length, 2);
});

test("大的组排在前面；每一条都只出现一次", () => {
  const works = new Map([...libraryWorks.papers, ...libraryWorks.patents].map((work) => [work.id, work]));
  const links = initialLinks.filter((item) => item.candidateId === "candidate-wangyi" && item.status === "possible").map((item) => ({ ...item, work: works.get(item.workId) }));
  assert.ok(links.length > 150);
  const { groups, rest } = groupPossible(links);
  assert.ok(groups.length >= 3 && groups.length <= 6);
  assert.deepEqual(groups.map((group) => group.items.length), [...groups.map((group) => group.items.length)].sort((a, b) => b - a));
  const ids = [...groups.flatMap((group) => group.items), ...rest].map((item) => item.workId);
  assert.equal(ids.length, links.length);
  assert.equal(new Set(ids).size, links.length);
});
