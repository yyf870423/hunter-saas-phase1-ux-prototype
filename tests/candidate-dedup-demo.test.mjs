import assert from "node:assert/strict";
import test from "node:test";
import {
  advanceDedupScan,
  applyDedupDecision,
  dedupDecision,
  defaultDedupDraft,
  newDedupDemo,
  pendingDedupIds,
  resumeDedupScan,
  stageDedupSelection,
  startDedupScan,
  undoDedupCluster,
} from "../src/stage4/candidate-dedup-demo.js";

test("the large case contains 36 records with no automatic identity decisions", () => {
  const state = newDedupDemo();
  assert.equal(state.groups[3].ids.length, 36);
  assert.equal(
    pendingDedupIds(state.groups[3], defaultDedupDraft()).length,
    36,
  );
  assert.equal(dedupDecision(state.groups[3], defaultDedupDraft()), null);
});

test("interrupted scanning keeps its progress and completes the same scope", () => {
  let state = startDedupScan(
    { ...newDedupDemo(), groups: [], scenario: "扫描中断" },
    0,
  );
  state = advanceDedupScan(state, 1500);
  assert.equal(state.scan.status, "interrupted");
  assert.equal(state.scan.checked, 8);
  assert.equal(state.groups.length, 1);
  state = advanceDedupScan(resumeDedupScan(state, 2000), 10000);
  assert.equal(state.scan.checked, 54);
  assert.equal(state.groups.length, 4);
});

test("budget pause keeps progress and a single check leaves the full scan alone", () => {
  let state = startDedupScan({ ...newDedupDemo(), groups: [], scenario: "核对额度用完" }, 0);
  state = advanceDedupScan(state, 1500);
  assert.equal(state.scan.status, "interrupted");
  assert.equal(state.scan.budget, true);
  const single = { id: "candidate-linhao", name: "林昊" };
  state = startDedupScan({ ...state, scenario: "正常处理" }, 2000, single);
  state = advanceDedupScan(state, 20000, single);
  assert.equal(state.single.status, "complete");
  assert.deepEqual(state.groups.map((group) => group.id), ["lin"]);
  assert.equal(state.scan.status, "interrupted");
  state = advanceDedupScan(resumeDedupScan(state, 20000), 40000);
  assert.equal(state.scan.status, "complete");
  assert.equal(state.scan.budget, false);
});

test("complete empty scan does not invent matches", () => {
  const state = advanceDedupScan(
    startDedupScan(
      { ...newDedupDemo(), groups: [], scenario: "无新增疑似" },
      0,
    ),
    10000,
  );
  assert.equal(state.groups.length, 0);
  assert.equal(state.scan.status, "complete");
});

test("cross-page selection becomes one person and clears only the selection", () => {
  const group = newDedupDemo().groups[3];
  const draft = stageDedupSelection(
    group,
    { ...defaultDedupDraft(), selected: ["d1", "d13", "d25"] },
    "merge",
  );
  assert.equal(draft.clusters.length, 1);
  assert.deepEqual(draft.clusters[0].ids, ["d1", "d13", "d25"]);
  assert.equal(draft.clusters[0].primary, "d1");
  assert.equal(pendingDedupIds(group, draft).length, 33);
  assert.deepEqual(draft.selected, []);
  assert.equal(dedupDecision(group, draft), null);
});

test("one selected record cannot form a merge group", () => {
  const group = newDedupDemo().groups[0];
  const draft = { ...defaultDedupDraft(), selected: ["a1"] };
  assert.deepEqual(stageDedupSelection(group, draft, "merge"), draft);
});

test("append and regroup retain disjoint assignments", () => {
  const group = newDedupDemo().groups[0];
  let draft = stageDedupSelection(
    group,
    { ...defaultDedupDraft(), selected: ["a1", "a2"] },
    "merge",
  );
  draft = stageDedupSelection(
    group,
    { ...draft, selected: ["a3"] },
    "append",
    draft.clusters[0].id,
  );
  assert.deepEqual(draft.clusters[0].ids, ["a1", "a2", "a3"]);
  assert.equal(dedupDecision(group, draft).parts.length, 1);
  draft = undoDedupCluster(draft, draft.clusters[0].id);
  assert.equal(pendingDedupIds(group, draft).length, 3);
  assert.equal(dedupDecision(group, draft), null);
});

test("only an explicit separate decision completes remaining records", () => {
  const group = newDedupDemo().groups[1];
  let draft = stageDedupSelection(
    group,
    { ...defaultDedupDraft(), selected: ["b1", "b2"] },
    "merge",
  );
  assert.equal(dedupDecision(group, draft), null);
  draft = stageDedupSelection(
    group,
    { ...draft, selected: ["b3", "b4", "b5"] },
    "independent",
  );
  assert.equal(dedupDecision(group, draft).parts.length, 4);
});

test("36 records can form 12 groups, with a different retained record in each", () => {
  const state = newDedupDemo(),
    group = state.groups[3];
  let draft = defaultDedupDraft();
  for (let index = 1; index <= 12; index++) {
    draft = stageDedupSelection(
      group,
      { ...draft, selected: [`d${index}`, `d${index + 12}`, `d${index + 24}`] },
      "merge",
    );
    draft.clusters[index - 1].primary = `d${index + 24}`;
  }
  assert.equal(draft.clusters.length, 12);
  const result = applyDedupDecision(state, dedupDecision(group, draft));
  assert.equal(result.groups[3].status, "resolved");
  assert.equal(result.groups[3].ids.length, 12);
  assert.equal(result.total, 30);
  assert.equal(result.scan.total, 54);
  assert.equal(
    result.records.find((row) => row.id === "d25").originRecords.length,
    3,
  );
  assert.equal(state.records.length, 46);
});

test("same-evidence scans preserve resolved decisions", () => {
  const state = newDedupDemo(),
    group = state.groups[2];
  const draft = stageDedupSelection(
    group,
    { ...defaultDedupDraft(), selected: group.ids },
    "independent",
  );
  const decided = applyDedupDecision(state, dedupDecision(group, draft));
  const rescanned = advanceDedupScan(startDedupScan(decided, 10000), 20000);
  assert.equal(rescanned.groups.length, 4);
  assert.equal(rescanned.groups[2].status, "resolved");
  assert.equal(rescanned.groups[2].history.length, 1);
});

test("overlapping assignments cannot produce a valid decision", () => {
  const group = newDedupDemo().groups[0];
  const draft = {
    ...defaultDedupDraft(),
    independent: ["a3"],
    clusters: [
      { id: "p1", ids: ["a1", "a2"], primary: "a1" },
      { id: "p2", ids: ["a2"], primary: "a2" },
    ],
  };
  assert.equal(dedupDecision(group, draft), null);
});
