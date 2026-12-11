import test from "node:test";
import assert from "node:assert/strict";
import { initialResumeDemoCandidate } from "../src/stage4/candidate-canonical-fixture.js";
import { canonicalCandidateProjection } from "../src/stage4/candidate-canonical-demo.js";
import {
  applyEnrichmentCanonical,
  candidateEnrichmentGroups,
  enrichmentProcessRecord,
  validateEnrichmentSelection,
} from "../src/stage4/candidate-enrichment-demo.js";

const base = {
  id: "candidate-linhao",
  name: "林昊",
  company: "拓界机器人",
  title: "机器人学习负责人",
  skills: ["机器人学习"],
};
const record = () => initialResumeDemoCandidate(base);
const groups = (value) =>
  candidateEnrichmentGroups({
    ...base,
    ...canonicalCandidateProjection(value),
  });
test("unadoptable leads are excluded from suggestions and review counts", () => {
  const visible = groups(record());
  assert.equal(visible.length, 6);
  assert.equal(visible.flatMap((group) => group.alternatives).length, 12);
  assert.equal(visible.some((group) => group.id === "academic"), false);
  assert.equal(
    visible.some((group) => group.alternatives.some((item) => item.disabled)),
    false,
  );
  assert.throws(() => validateEnrichmentSelection(visible, ["education-namesake"]));
});
test("single-value and conflicting tag alternatives cannot both be selected", () => {
  assert.throws(
    () =>
      validateEnrichmentSelection(groups(record()), [
        "position-platform",
        "position-research",
      ]),
    /互斥/,
  );
  assert.throws(
    () =>
      validateEnrichmentSelection(groups(record()), [
        "skills-platform",
        "skills-research",
      ]),
    /互斥/,
  );
});
test("unknown, duplicate and unverified suggestions cannot be adopted", () => {
  for (const ids of [
    ["unknown"],
    ["work-current", "work-current"],
    ["paper-policy"],
  ])
    assert.throws(() => validateEnrichmentSelection(groups(record()), ids));
});
test("multiple independent work suggestions update one atomic revision and preserve dates", () => {
  const before = record(),
    result = applyEnrichmentCanonical(before, 1, groups(before), [
      "work-current",
      "work-lab",
    ]);
  assert.equal(result.record.revision, 2);
  assert.equal(
    result.record.experiences[0].start_date,
    before.experiences[0].start_date,
  );
  assert.equal(
    result.record.experiences[1].end_date_raw,
    before.experiences[1].end_date_raw,
  );
  assert.notEqual(
    result.record.experiences[0].description,
    before.experiences[0].description,
  );
  assert.equal(before.revision, 1);
});
test("scalar adoption does not write unselected facts and resolves its competing value", () => {
  const before = record(),
    result = applyEnrichmentCanonical(before, 1, groups(before), [
      "position-platform",
    ]);
  assert.equal(result.record.fields.current_title, "机器人学习与数据平台主管");
  assert.deepEqual(result.record.education, before.education);
  assert.deepEqual(result.declined, ["position-research"]);
});
test("stale root does not mutate original or pretend to rebase", () => {
  const before = record();
  assert.throws(
    () => applyEnrichmentCanonical(before, 0, groups(before), ["work-current"]),
    /资料已更新/,
  );
  assert.equal(before.revision, 1);
});
test("partial adoption cannot replay an already resolved suggestion", () => {
  assert.throws(() =>
    validateEnrichmentSelection(
      groups(record()),
      ["work-current"],
      ["work-current"],
    ),
  );
});
test("append links preserves all existing links", () => {
  const before = record(),
    result = applyEnrichmentCanonical(before, 1, groups(before), [
      "link-homepage",
      "link-author",
    ]);
  assert.equal(
    result.record.fields.links.length,
    before.fields.links.length + 2,
  );
  assert.deepEqual(
    result.record.fields.links.slice(0, before.fields.links.length),
    before.fields.links,
  );
});
test("growing process records preserve historical event identity and phase", () => {
  const running = enrichmentProcessRecord({}, base, "running", null),
    complete = enrichmentProcessRecord({}, base, "review", null);
  assert.equal(complete.events.length, 1248);
  assert.deepEqual(
    complete.events.slice(0, running.events.length),
    running.events,
  );
  assert.equal(
    complete.sources.find((item) => item.name === "Exa").status,
    "未配置",
  );
});
