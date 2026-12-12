import assert from "node:assert/strict";
import test from "node:test";
import { candidates } from "../../src/stage4/data.js";
import { matchingCatalog } from "../../src/stage4/matching-catalog.js";
import { batchProgress, importedPeople, matchingPositions, openPositionLabel, openPositions, personMatch, positionCatalog } from "../../src/stage4/auto-matching-demo.js";
import { createImportDetailSamples } from "../../src/stage4/import-task-details.js";

const vla = openPositions[0];
const task = createImportDetailSamples().find((item) => item.id === "import-resumes");

test("同一个人在岗位页和候选人页的分数、结论一致", () => {
  for (const person of candidates) {
    const known = matchingCatalog.find((item) => item.id === person.id && Number.isFinite(item.score));
    if (known) assert.equal(personMatch(person, vla).score, known.score);
  }
  const people = importedPeople(task);
  for (const position of openPositions.filter((item) => item.id.startsWith("position-"))) {
    const progress = batchProgress(people, openPositions, task.matching, Date.now());
    const row = progress.rows.find((item) => item.position.id === position.id);
    const catalog = positionCatalog(position, people, progress).filter((item) => item.isNew);
    const fits = row.results.filter((item) => item.tier !== "不匹配");
    assert.deepEqual(catalog.map((item) => [item.id, item.score]).sort(), fits.map((item) => [item.person.id, item.score]).sort());
    for (const item of catalog) assert.equal(item.roleGate === "通过", personMatch(item, position).tier === "匹配");
  }
});

test("结论和分数不矛盾：60 分以下或未过门槛一律不匹配", () => {
  for (const person of candidates) for (const position of openPositions) {
    const result = personMatch(person, position);
    if (result.tier === "不匹配") assert.ok(result.gate ? result.score === null : result.score < 60);
    else { assert.ok(result.score >= 60); assert.ok(result.reason.length > 4); }
  }
});

test("只匹配已写入的人，进度按时间推进且总数等于人数乘岗位数", () => {
  const people = importedPeople(task);
  assert.equal(people.length, 25);
  const start = 1_000_000;
  const replay = people.map((person) => ({ ...person, savedAt: start }));
  const before = batchProgress(replay, openPositions, task.matching, start);
  const middle = batchProgress(replay, openPositions, task.matching, start + 2500);
  const after = batchProgress(replay, openPositions, task.matching, start + 60_000);
  assert.deepEqual([before.total, before.done, before.running], [200, 0, true]);
  assert.ok(middle.done > 0 && middle.done < 200 && middle.running);
  assert.deepEqual([after.done, after.running, after.complete], [200, false, true]);
  assert.equal(batchProgress(replay, openPositions, { ...task.matching, fault: "partial" }, start + 60_000).failed, 3);
  const stopped = batchProgress(replay, openPositions, { ...task.matching, fault: "stopped" }, start + 60_000);
  assert.deepEqual([stopped.done, stopped.running, stopped.complete], [0, false, false]);
});

test("指定岗位只匹配选中的岗位", () => {
  assert.deepEqual(matchingPositions({ scope: "selected", positions: [openPositionLabel(vla)] }), [vla]);
  assert.equal(matchingPositions({ scope: "all", positions: [] }).length, openPositions.length);
});
