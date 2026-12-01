import assert from "node:assert/strict";
import test from "node:test";
import { candidates } from "../../src/stage4/data.js";

test("原型候选人的关键标签符合已确认的数量与用词边界，不验证真实模型生成质量", () => {
  const tools = new Set([
    "C",
    "C++",
    "C语言",
    "Java",
    "Python",
    "PyTorch",
    "Photoshop",
  ]);
  for (const candidate of candidates) {
    assert.ok(candidate.skills.length <= 8);
    for (const value of candidate.skills) {
      const size = Array.from(value.trim()).length;
      assert.ok(size >= 2 && size <= (/\p{Script=Han}/u.test(value) ? 12 : 24));
      assert.ok(!tools.has(value));
    }
  }
});
