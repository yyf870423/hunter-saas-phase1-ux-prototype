import assert from "node:assert/strict";
import test from "node:test";
import { libraryWorks } from "../../src/stage4/publication-library-data.js";
import {
  answerTwin, completeTitle, finishPublicationItems, importedFrom, publicationOutcome, discardFile, keepFile, readFiles, sampleFiles, unsupportedFiles,
} from "../../src/stage4/publication-import.js";
import { autoLinks } from "../../src/stage4/publication-scope.js";
import { importCounts, importTaskSummary } from "../../src/stage4/import-task-details.js";


const files = (...names) => names.map((name) => ({ name }));
const queue = (entries) => entries.map((entry, index) => ({ id: `i${index}`, status: "processing", ...entry }));
const run = (kind, names, imported = [], own = []) => finishPublicationItems(kind, queue(readFiles(kind, files(...names))), libraryWorks, imported, own);
const samples = (kind) => finishPublicationItems(kind, queue(readFiles(kind, sampleFiles(kind))), libraryWorks, []);

test("只收 PDF 和 Word（.docx），其他格式说明为什么不行", () => {
  assert.deepEqual(unsupportedFiles(files("a.pdf", "b.DOCX", "清单.xlsx", "旧稿.doc")).map((file) => file.name), ["清单.xlsx", "旧稿.doc"]);
  assert.deepEqual(unsupportedFiles(files("a.PDF", "b.docx")), []);
});

test("一份文件一条，名称和来源都能看到原文件名", () => {
  const [item] = readFiles("papers", files("A New Paper.pdf"));
  assert.equal(item.source, "A New Paper.pdf");
  assert.equal(item.fileName, "A New Paper.pdf");
});

test("库里已有的直接显示，库里没有的单独保存并留着原文件", () => {
  const [found, own] = run("papers", ["Reliable Grasping in Cluttered Bins with Contact-Aware Policies.pdf", "A Paper Nobody Has Collected Yet.docx"]);
  assert.equal(found.status, "library");
  assert.equal(found.workId, "paper-grasp-clutter");
  assert.equal(found.asset.path, "/papers/paper-grasp-clutter");
  assert.equal(own.status, "private");
  assert.equal(own.work.private, true);
  assert.equal(own.work.title, "A Paper Nobody Has Collected Yet");
  assert.equal(own.work.fileName, "A Paper Nobody Has Collected Yet.docx");
  assert.deepEqual(importedFrom([found, own]), [{ workId: "paper-grasp-clutter" }, { work: own.work }]);
});

test("示例文件覆盖全部七种结果，成功数拆成库里已有和单独保存", () => {
  for (const kind of ["papers", "patents"]) {
    const items = samples(kind);
    assert.deepEqual([...new Set(items.map(publicationOutcome))].sort(), ["failed", "library", "need-title", "not-work", "private", "skipped", "twin"].sort());
    const counts = importCounts(importTaskSummary({ items, publication: kind }));
    assert.equal(counts.success, counts.library + counts.private);
    assert.equal(counts.all, counts.success + counts.failed + counts.pending + counts.skipped);
  }
});

test("没认出标题的：等用户补标题，补完先和库里比对", () => {
  const item = samples("papers").find((one) => one.needsTitle);
  assert.equal(item.status, "pending");
  assert.equal(completeTitle("papers", item, "A Paper With A Late Title", libraryWorks).status, "private");
  assert.equal(completeTitle("papers", item, "Slip Detection with High-Density Tactile Skin", libraryWorks).status, "library");
});

test("标题相同、编号不同：由用户判断是不是同一篇", () => {
  const item = samples("papers").find((one) => one.twinId);
  assert.equal(item.status, "pending");
  assert.equal(item.twinId, "paper-tactile-slip");
  assert.equal(answerTwin("papers", item, true).status, "library");
  const own = answerTwin("papers", item, false);
  assert.equal(own.status, "private");
  assert.ok(own.work.doi);
});

test("不像论文的先不保存，由用户决定", () => {
  const item = samples("papers").find((one) => one.notWork);
  assert.equal(item.status, "pending");
  assert.equal(discardFile(item).status, "skipped");
  const kept = keepFile("papers", item, libraryWorks);
  assert.equal(kept.status, "private");
  assert.equal(kept.notWork, false);
});

test("导入过的和本次重复的都跳过，不重复保存", () => {
  const name = "A Foundation Model for Zero-Shot Robotic Grasping";
  const [first, again, before] = run("papers", [`${name}.pdf`, `${name} (1).pdf`, "Reliable Grasping in Cluttered Bins with Contact-Aware Policies.pdf"], ["paper-grasp-clutter"]);
  assert.equal(first.status, "library");
  assert.equal(again.status, "skipped");
  assert.equal(before.status, "skipped");
});

test("库里没有的同一篇：再次导入、同一批里重复、补完标题后发现导入过，都不再存一份", () => {
  const first = run("papers", ["A Paper Nobody Has.pdf", "a paper nobody has!.docx"]);
  assert.deepEqual(first.map((item) => item.status), ["private", "skipped"]);
  const own = first.filter((item) => item.work).map((item) => item.work);
  const again = run("papers", ["A Paper Nobody Has.pdf"], own.map((work) => work.id), own);
  assert.equal(again[0].status, "skipped");
  assert.equal(again[0].asset.path, first[0].asset.path);
  const untitled = samples("papers").find((one) => one.needsTitle);
  assert.equal(completeTitle("papers", untitled, "A Paper Nobody Has", libraryWorks, own).status, "skipped");
});

test("单独保存的也和候选人比对，只有姓名相同的不提示", () => {
  const { work } = samples("papers").find((item) => item.status === "private");
  assert.deepEqual(autoLinks(work).map((link) => [link.person, link.candidateId]), [["Hao Lin", "candidate-linhao"]]);
  assert.deepEqual(autoLinks({ ...work, authorships: [["Hao Lin", ["Fudan University"]]], authors: ["Hao Lin"] }), []);
});
