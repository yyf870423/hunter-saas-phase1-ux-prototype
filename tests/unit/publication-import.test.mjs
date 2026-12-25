import assert from "node:assert/strict";
import test from "node:test";
import { libraryWorks } from "../../src/stage4/publication-library-data.js";
import {
  answerTwin, completeTitle, finishPublicationItems, importedFrom, publicationOutcome, readPastedLines, sampleTableLines,
} from "../../src/stage4/publication-import.js";
import { autoLinks } from "../../src/stage4/publication-scope.js";
import { importCounts, importTaskSummary } from "../../src/stage4/import-task-details.js";

const run = (kind, lines, imported = []) => {
  const items = readPastedLines(kind, lines.join("\n")).map((entry, index) => ({ id: `i${index}`, status: "processing", ...entry }));
  return finishPublicationItems(kind, items, libraryWorks, imported);
};

test("粘贴的内容一行一条，空行不算，能看出认出了什么", () => {
  const lines = readPastedLines("papers", "10.1109/ICRA.2026.2204512\n\n  arXiv:2604.02219 \nSome Unknown Title\n");
  assert.deepEqual(lines.map((item) => item.recognized), ["DOI", "arXiv 编号", "标题"]);
});

test("库里已有的直接显示，库里没有的单独保存", () => {
  const [found, own] = run("papers", ["10.1109/ICRA.2026.2204512", "A Paper Nobody Has Collected Yet"]);
  assert.equal(found.status, "library");
  assert.equal(found.workId, "paper-grasp-clutter");
  assert.equal(found.asset.path, "/papers/paper-grasp-clutter");
  assert.equal(own.status, "private");
  assert.equal(own.work.private, true);
  assert.equal(own.work.title, "A Paper Nobody Has Collected Yet");
  assert.deepEqual(importedFrom([found, own]), [{ workId: "paper-grasp-clutter" }, { work: own.work }]);
});

test("只有编号、库里又没有：等用户补标题，不去网上查", () => {
  const [item] = run("papers", ["10.9999/not.in.library"]);
  assert.equal(item.status, "pending");
  assert.equal(item.needsTitle, true);
  const done = completeTitle("papers", item, "A Paper With A Late Title", libraryWorks);
  assert.equal(done.status, "private");
  assert.equal(done.work.doi, "10.9999/not.in.library");
  // 补的标题正好是库里的一篇，编号又不同，仍要用户确认。
  assert.ok(completeTitle("papers", item, "Slip Detection with High-Density Tactile Skin", libraryWorks).twinId);
});

test("标题相同、编号不同：由用户判断是不是同一篇", () => {
  const [item] = run("papers", ["Slip Detection with High-Density Tactile Skin 10.9999/other.1"]);
  assert.equal(item.status, "pending");
  assert.equal(item.twinId, "paper-tactile-slip");
  assert.equal(answerTwin("papers", item, true).status, "library");
  const own = answerTwin("papers", item, false);
  assert.equal(own.status, "private");
  assert.equal(own.work.doi, "10.9999/other.1");
});

test("导入过的和本次重复的都跳过，不重复保存", () => {
  const [first, again, before] = run("papers", ["2604.02219", "arXiv:2604.02219", "10.1109/ICRA.2026.2204512"], ["paper-grasp-clutter"]);
  assert.equal(first.status, "library");
  assert.equal(again.status, "skipped");
  assert.equal(before.status, "skipped");
});

test("示例表格覆盖全部六种结果，成功数拆成库里已有和单独保存", () => {
  for (const kind of ["papers", "patents"]) {
    const items = finishPublicationItems(kind, sampleTableLines(kind, "清单.xlsx").map((entry, index) => ({ id: `r${index}`, status: "processing", ...entry })), libraryWorks, []);
    const outcomes = new Set(items.map(publicationOutcome));
    assert.deepEqual([...outcomes].sort(), ["failed", "library", "need-title", "private", "skipped", "twin"].sort());
    const counts = importCounts(importTaskSummary({ items, publication: kind }));
    assert.equal(counts.success, counts.library + counts.private);
    assert.equal(counts.all, counts.success + counts.failed + counts.pending + counts.skipped);
  }
});

test("单独保存的也和候选人比对，只有姓名相同的不提示", () => {
  const items = finishPublicationItems("papers", sampleTableLines("papers", "清单.xlsx").map((entry, index) => ({ id: `r${index}`, status: "processing", ...entry })), libraryWorks, []);
  const { work } = items.find((item) => item.status === "private");
  assert.deepEqual(autoLinks(work).map((link) => [link.person, link.candidateId]), [["Hao Lin", "candidate-linhao"]]);
  assert.deepEqual(autoLinks({ ...work, authorships: [["Hao Lin", ["Fudan University"]]], authors: ["Hao Lin"] }), []);
});

test("库里没有的同一篇：再次导入、同一批里重复、补完标题后发现导入过，都不再存一份", () => {
  const queue = (lines) => readPastedLines("papers", lines.join("\n")).map((item, index) => ({ ...item, id: `q${index}`, status: "queued" }));
  const first = finishPublicationItems("papers", queue(["A Paper Nobody Has", "a paper nobody has!", "10.9999/only.number"]), libraryWorks, []);
  assert.deepEqual(first.map((item) => item.status), ["private", "skipped", "pending"]);
  const own = first.filter((item) => item.work).map((item) => item.work);
  const again = finishPublicationItems("papers", queue(["A Paper Nobody Has 10.9999/later"]), libraryWorks, own.map((work) => work.id), own);
  assert.equal(again[0].status, "skipped");
  assert.equal(again[0].asset.path, first[0].asset.path);
  const completed = completeTitle("papers", first[2], "A Paper Nobody Has", libraryWorks, own);
  assert.equal(completed.status, "skipped");
});
