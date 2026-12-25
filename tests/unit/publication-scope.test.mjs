import assert from "node:assert/strict";
import test from "node:test";
import { libraryPapers, libraryPatents, initialLinks, libraryWorks } from "../../src/stage4/publication-library-data.js";
import { professionalDirections, publicationIndustries } from "../../src/stage4/publication-vocabulary.js";
import { autoLinks, describeConditions, emptyConditions, hasConditions, matchImport, parseScopeSentence, sortWorks, worksFor } from "../../src/stage4/publication-scope.js";

const ids = (works) => works.map((item) => item.id).sort();

test("专业方向和行业只来自固定词典", () => {
  assert.equal(professionalDirections.length, 120);
  assert.equal(publicationIndustries.length, 125);
  const industries = new Set(publicationIndustries.map((item) => item.level2));
  for (const work of [...libraryPapers, ...libraryPatents]) {
    for (const name of work.directions) assert.ok(professionalDirections.includes(name), `${work.id} ${name}`);
    for (const name of work.industries) assert.ok(industries.has(name), `${work.id} ${name}`);
  }
});

test("库里没有的字段不进示例：被引次数、法律状态", () => {
  for (const work of [...libraryPapers, ...libraryPatents]) {
    assert.equal(work.citations, undefined);
    assert.equal(work.legalStatus, undefined);
  }
});

test("说得比固定方向细时，要求题目或摘要写到这个词", () => {
  const { conditions, name } = parseScopeSentence("机器人抓取，近两年的", "papers");
  assert.equal(name, "机器人抓取");
  assert.deepEqual(conditions.directions, ["机器人操作"]);
  assert.ok(conditions.keywords.includes("抓取"));
  assert.equal(conditions.mustInclude, true);
  assert.deepEqual([conditions.from, conditions.to], [2025, 2026]);
  const strict = worksFor("papers", conditions);
  assert.ok(strict.every((work) => work.year >= 2025));
  assert.ok(!ids(strict).includes("paper-grasp-old"));
  const loose = worksFor("papers", { ...conditions, mustInclude: false });
  assert.ok(loose.length > strict.length);
});

test("没有专业方向的专利，靠题目和摘要找到", () => {
  const { conditions } = parseScopeSentence("机器人抓取的专利", "patents");
  const found = ids(worksFor("patents", conditions));
  assert.ok(found.includes("patent-grasp-pose"));
  assert.ok(found.includes("patent-gripper-soft"));
});

test("单位和人名认中英文两种写法", () => {
  const unit = parseScopeSentence("清华大学做大模型推理的论文", "papers").conditions;
  assert.deepEqual(unit.units, ["清华大学"]);
  assert.deepEqual(ids(worksFor("papers", unit)), ["paper-llm-kv-cache", "paper-llm-speculative"]);
  const person = parseScopeSentence("林昊的论文", "papers").conditions;
  assert.deepEqual(person.people, ["林昊"]);
  assert.ok(ids(worksFor("papers", person)).includes("paper-vla-survey"));
});

test("库里没有的条件单独告诉用户，其余照常", () => {
  const result = parseScopeSentence("北京团队做的自动驾驶感知，被引高的", "papers");
  assert.deepEqual(result.unsupported, ["团队所在地", "被引次数"]);
  assert.deepEqual(result.conditions.industries, ["自动驾驶"]);
  assert.ok(worksFor("papers", result.conditions).length > 0);
});

test("说到两类时两边一起加；没说时只加当前页", () => {
  assert.deepEqual(parseScopeSentence("机器人抓取的论文和专利", "papers").kinds, ["papers", "patents"]);
  assert.deepEqual(parseScopeSentence("机器人抓取", "patents").kinds, ["patents"]);
});

test("对不上专业方向时，按原话查题目和摘要", () => {
  const { conditions, unmatched } = parseScopeSentence("自清洁视窗", "patents");
  assert.equal(unmatched, true);
  assert.deepEqual(conditions.directions, []);
  assert.deepEqual(ids(worksFor("patents", conditions)), ["patent-lidar-window"]);
});

test("没有任何条件时不返回整个库", () => {
  assert.equal(hasConditions(emptyConditions()), false);
  assert.deepEqual(worksFor("papers", emptyConditions()), []);
});

test("和候选人有关的排在最前", () => {
  const { conditions } = parseScopeSentence("大模型推理加速", "papers");
  const sorted = sortWorks(worksFor("papers", conditions), conditions, initialLinks);
  const related = sorted.map((work) => initialLinks.some((link) => link.workId === work.id && link.status !== "rejected"));
  assert.deepEqual(related, [...related].sort((a, b) => Number(b) - Number(a)));
});

test("条件说明用一行写清", () => {
  const { conditions } = parseScopeSentence("机器人抓取，近两年的", "papers");
  assert.equal(describeConditions(conditions), "机器人操作 · 2025—2026 年 · 写到“抓取”或“grasp”");
});

test("导入比对：编号一致直接用库里的；标题一致但编号不同要确认；只有编号要补标题", () => {
  const list = libraryWorks;
  assert.equal(matchImport("papers", "https://doi.org/10.1109/ICRA.2026.2204512", list).result, "library");
  assert.equal(matchImport("papers", "arXiv:2604.02219v2", list).workId, "paper-grasp-foundation");
  assert.equal(matchImport("patents", "cn 118902211 a", list).workId, "patent-gripper-soft");
  assert.equal(matchImport("papers", "A Foundation Model for Zero-Shot Robotic Grasping", list).result, "library");
  assert.equal(matchImport("papers", "Slip Detection with High-Density Tactile Skin 10.9999/other.1", list).result, "confirm");
  assert.equal(matchImport("papers", "10.9999/not.in.library", list).result, "need-title");
  assert.equal(matchImport("papers", "A Paper Nobody Has Collected Yet", list).result, "private");
});

test("每条自动关联都能在作品里找到这位作者", () => {
  const works = new Map([...libraryPapers, ...libraryPatents].map((work) => [work.id, work]));
  for (const link of initialLinks) {
    const work = works.get(link.workId);
    assert.ok(work, link.workId);
    assert.ok((work.authors || work.inventors).includes(link.person), `${link.workId} ${link.person}`);
  }
});

test("姓名和任职单位都对得上的，示例里都有关联；对不上的不出现", () => {
  const key = (link) => `${link.workId} ${link.person} ${link.candidateId}`;
  const listed = new Set(initialLinks.map(key));
  const missing = [...libraryPapers, ...libraryPatents].flatMap(autoLinks).map(key).filter((item) => !listed.has(item));
  assert.deepEqual(missing, []);
});

test("会议、第一作者、不要的，都能换成条件", () => {
  const { conditions } = parseScopeSentence("ICRA 和 RSS 上的机器人抓取，不要综述", "papers");
  assert.deepEqual(conditions.venues, ["ICRA", "RSS"]);
  assert.deepEqual(conditions.excludes, ["综述", "survey", "review"]);
  assert.deepEqual(ids(worksFor("papers", conditions)), ["paper-grasp-clutter", "paper-grasp-foundation"]);
  assert.equal(describeConditions(conditions), "机器人操作 · ICRA、RSS · 写到“抓取”或“grasp” · 不要“综述”“survey”“review”");
  const first = parseScopeSentence("清华一作的", "papers").conditions;
  assert.deepEqual([first.units, first.firstAuthor], [["清华大学"], true]);
  const works = worksFor("papers", first);
  assert.ok(works.length > 0);
  assert.ok(works.every((work) => work.authorships[0][1].includes("Tsinghua University")));
  assert.ok(works.length < worksFor("papers", { ...first, firstAuthor: false }).length);
});

test("顶会按固定名单，不含预印本；通讯作者库里没有", () => {
  const { conditions, unsupported } = parseScopeSentence("具身智能的顶会论文，通讯作者是上海人工智能实验室的", "papers");
  assert.deepEqual(conditions.venues, ["顶会"]);
  assert.deepEqual(unsupported, ["通讯作者"]);
  assert.ok(worksFor("papers", { ...conditions, units: [] }).every((work) => !["arXiv", "Science Robotics"].includes(work.venue)));
});

test("专利类型从公开号判断：实用新型、已授权的发明都能选", () => {
  const utility = parseScopeSentence("机器人的实用新型", "patents").conditions;
  assert.deepEqual(utility.patentTypes, ["实用新型"]);
  const works = worksFor("patents", utility);
  assert.ok(works.length > 0 && works.every((work) => work.publicationNo.endsWith("U")));
  const granted = parseScopeSentence("已经授权的机器人抓取发明专利", "patents");
  assert.deepEqual([granted.conditions.patentTypes, granted.unsupported], [["已授权的发明"], []]);
  const invented = worksFor("patents", parseScopeSentence("已授权的发明专利", "patents").conditions);
  assert.ok(invented.length > 0 && invented.every((work) => work.publicationNo.endsWith("B")));
  assert.deepEqual(parseScopeSentence("还在有效期内的机器人抓取专利", "patents").unsupported, ["法律状态"]);
  // 论文没有专利类型，带着这个条件时不受影响。
  assert.deepEqual(worksFor("papers", { ...utility, patentTypes: [] }), worksFor("papers", utility));
});

test("不要的可以是公司，中英文名都排除", () => {
  const { conditions } = parseScopeSentence("机器人抓取，不要拓界机器人", "patents");
  assert.deepEqual(conditions.excludes, ["拓界机器人"]);
  assert.deepEqual(conditions.units, []);
  const works = worksFor("patents", conditions);
  assert.ok(works.length > 0 && works.every((work) => !work.applicant.includes("拓界")));
  assert.ok(worksFor("papers", conditions).every((work) => !work.institutions.includes("Tuojie Robotics")));
});
