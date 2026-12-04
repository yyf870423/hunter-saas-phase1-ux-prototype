import { test, expect } from "@playwright/test";
import { writeFile } from "node:fs/promises";
import { expectNoHorizontalOverflow, trackConsoleErrors } from "../stage1/helpers";

const key = "hunter-prototype-resume-update-jobs-v1", cid = "candidate-linhao";
const state = page => page.evaluate(key => JSON.parse(sessionStorage.getItem(key)), key);
const currentJob = async page => { const id = new URLSearchParams(page.url().split("?")[1]).get("job"); return (await state(page)).jobs[id]; };
const group = (page, title) => page.locator(".s4-field-group").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
const settle = node => node.evaluate(async n => { await document.fonts.ready; await Promise.allSettled(n.getAnimations({ subtree: true }).filter(a => a.effect.getTiming().iterations !== Infinity).map(a => a.finished)); });
async function upload(page) {
  await page.goto("#/candidates/candidate-linhao?tab=files");
  await page.getByRole("button", { name: "上传新简历", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "上传新简历", exact: true });
  await dialog.locator("input[type=file]").setInputFiles({ name: "canonical-fictional.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n% fictional UI fixture only\n%%EOF") });
  await dialog.getByRole("button", { name: "上传并解析", exact: true }).click();
  await expect(page.getByRole("heading", { name: "林昊 · 核对简历归属", exact: true })).toBeVisible();
}
test.beforeEach(async ({ page }) => {
  await page.route("**/*", route => {
    const request = route.request(), url = new URL(request.url());
    if (!["localhost", "127.0.0.1"].includes(url.hostname) || !["GET", "HEAD"].includes(request.method())) return route.abort();
    return route.continue();
  });
});

for (const width of [1559, 1030]) test(`${width}px 完整采纳、详情刷新、仅改项目角色及下轮全量target一致`, async ({ page }, info) => {
  const check = trackConsoleErrors(page); await page.setViewportSize({ width, height: 865 }); await upload(page);
  const first = await currentJob(page), before = (await state(page)).canonical[cid];
  expect(before.fields.experience_years).toBe(12.3);
  expect(first.comparison.staged.education.at(-1)).toMatchObject({ degree: "进修", start_date_raw: "2020年", date_precision: "year" });
  expect(first.comparison.staged.fields).toMatchObject({ experience_years: 13, soft_skills: [], name_en_source: "generated_pinyin" });
  expect(first.comparison.staged.publications).toHaveLength(31);
  expect(first.comparison.staged.projects.at(-1).description).toBeNull();
  await page.getByRole("button", { name: "属于此人", exact: true }).click();
  await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(0);
  for (const field of ["education", "experience_years", "soft_skills", "name_en", "projects", "publications"]) {
    const rows = page.locator(`[data-review-field="${field}"]`);
    for (const row of await rows.all()) await row.getByRole("checkbox").check();
  }
  await expect(page.locator('[data-review-field="experiences"]').getByRole("checkbox")).not.toBeChecked();
  await expect(page.locator('[data-review-field="current_title"]').getByRole("checkbox")).not.toBeChecked();
  await page.getByRole("button", { name: "应用所选变化", exact: true }).click();
  await expect(page.getByText("已应用36项变化，原件已保存", { exact: true })).toBeVisible();
  const adopted = (await state(page)).canonical[cid];
  expect(adopted.fields).toEqual({ ...before.fields, experience_years: 13, soft_skills: [], name_en: first.comparison.staged.fields.name_en, name_en_source: "generated_pinyin" });
  expect(adopted.experiences).toEqual(before.experiences);
  expect(adopted.education.slice(0, 2)).toEqual(before.education);
  expect(adopted.education.at(-1)).toEqual({ ...first.comparison.staged.education.at(-1), id: expect.any(String), candidate_id: cid, source: "resume_llm", source_file_sha256: first.comparison.staged.file_sha256 });
  expect(adopted.projects.slice(0, 2)).toEqual(before.projects);
  expect(adopted.projects.at(-1)).toEqual({ ...first.comparison.staged.projects.at(-1), id: expect.any(String), candidate_id: cid, source: "resume", source_file_sha256: first.comparison.staged.file_sha256, parent_work_experience_id: null, parent_link_missing: true });
  expect(adopted.publications).toEqual(first.comparison.staged.publications.map(row => ({ ...row, id: expect.any(String), candidate_id: cid, source: "resume", source_file_sha256: first.comparison.staged.file_sha256, review_status: "accepted", verification_status: "unverified" })));
  await page.getByRole("button", { name: "返回候选人", exact: true }).last().click();
  await page.getByRole("tab", { name: "候选人资料", exact: true }).click(); await page.reload();
  await expect(group(page, "当前概览")).toContainText("13 年");
  await expect(group(page, "基本资料")).toContainText("根据中文名生成拼音");
  await expect(group(page, "技能与行业").locator(".s4-labeled-row").filter({ has: page.locator("b", { hasText: /^软性能力$/ }) })).toContainText("未记录");
  await page.screenshot({ path: info.outputPath(`profile-adopted-${width}.png`) });
  await group(page, "当前概览").screenshot({ path: info.outputPath(`years-13-${width}.png`) });
  await group(page, "技能与行业").screenshot({ path: info.outputPath(`soft-empty-${width}.png`) });
  await page.getByRole("tab", { name: "工作与教育", exact: true }).click();
  await expect(group(page, "教育经历")).toContainText("评测方法 · 进修");
  await expect(group(page, "教育经历")).toContainText("2020年 — 未记录");
  await group(page, "教育经历").screenshot({ path: info.outputPath(`education-raw-${width}.png`) });
  const projectTitle = "多模态评测流水线（原型示例）";
  await page.getByRole("button", { name: `编辑${projectTitle}项目经历`, exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "编辑项目经历", exact: true });
  await expect(dialog.locator("textarea")).toHaveValue("");
  const role = dialog.locator("label").filter({ hasText: /^项目角色/ }).locator("input");
  await expect(role).toHaveValue("实施负责人"); await role.fill("人工核定项目角色"); await settle(dialog);
  await dialog.screenshot({ path: info.outputPath(`raw-project-modal-${width}.png`) });
  await dialog.getByRole("button", { name: "保存记录", exact: true }).click(); await page.reload();
  const edited = (await state(page)).canonical[cid], oldProject = adopted.projects.at(-1);
  expect(edited.projects.at(-1)).toEqual({ ...oldProject, role: "人工核定项目角色", manually_maintained: true });
  expect(edited.fields).toEqual(adopted.fields); expect(edited.education).toEqual(adopted.education); expect(edited.publications).toEqual(adopted.publications);
  expect(edited.provenance.items[`projects:${oldProject.id}`].manual_fields).toEqual(["role"]);
  await expect(group(page, "项目经历")).toContainText("人工核定项目角色");
  await expect(group(page, "项目经历")).toContainText("构建跨团队回归评测流水线");
  await group(page, "项目经历").screenshot({ path: info.outputPath(`projects-edited-${width}.png`) });
  await page.getByRole("tab", { name: "关联信息", exact: true }).click(); await page.getByRole("tab", { name: /学术成果/ }).click();
  const academic = page.getByRole("tabpanel", { name: "学术成果", exact: true });
  await academic.getByRole("textbox", { name: "搜索学术成果", exact: true }).fill("原型虚构引用31");
  await expect(academic.locator("tbody > tr")).toHaveCount(1);
  await expect(academic).toContainText("[31]");
  await academic.screenshot({ path: info.outputPath(`citation-31-${width}.png`) });
  await upload(page);
  const next = await currentJob(page);
  expect(next.comparison.target).toEqual({ candidate_id: cid, updated_at: null, profile_version: `demo-v2-${edited.revision}`, fields: edited.fields, experiences: edited.experiences, education: edited.education, projects: edited.projects, publications: edited.publications, manual_fields: edited.manual_fields });
  expect(next.comparison.staged.projects.at(-1).role).toBe("实施负责人");
  expect((await state(page)).jobs[first.id].comparison.target).toEqual(first.comparison.target);
  await writeFile(info.outputPath("canonical-snapshots.json"), JSON.stringify({ boundary: "fictional UI fixture; no real API or model", before, staged: first.comparison.staged, adopted, edited, nextTarget: next.comparison.target }, null, 2), { mode: 0o600 });
  await expect(page.locator('[data-review-field="projects"] .s4-asset-long-text').first()).toContainText("人工核定项目角色");
  await page.locator('[data-review-field="education"]').scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath(`next-target-${width}.png`) });
  await expectNoHorizontalOverflow(page); await check();
});

test("旧v1与旁路材料保持只读，不被canonical初始化覆盖", async ({ page }) => {
  const old = JSON.stringify({ jobs: {}, profiles: { [cid]: { name: "旧演示姓名", experience: "13 年", softSkills: [] } }, files: {}, current: {} });
  await page.addInitScript(({ key, old }) => { if (!sessionStorage.getItem(key)) sessionStorage.setItem(key, old); }, { key, old });
  await page.goto("#/candidates/candidate-linhao?tab=profile");
  await expect(page.getByText("旧演示资料缺少完整事实，已保留原会话，仅供查看。", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "旧演示姓名", exact: true })).toBeVisible();
  expect(await page.evaluate(key => sessionStorage.getItem(key), key)).toBe(old);
});

test("普通资料与教育编辑写同一事实，旧审核保选择直到明确重比较", async ({ page }) => {
  await upload(page); const url = page.url(); await page.getByRole("button", { name: "属于此人", exact: true }).click();
  await page.locator('[data-review-field="projects"]').getByRole("checkbox").check();
  await page.goto("#/candidates/candidate-linhao?tab=profile");
  await page.getByRole("button", { name: "编辑当前概览", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "编辑当前概览", exact: true });
  await dialog.locator("label").filter({ hasText: /^当前职位$/ }).locator("input").fill("人工维护的当前职位");
  await dialog.getByRole("button", { name: "保存修改", exact: true }).click();
  await page.goto(url);
  await expect(page.getByText("资料已更新，请重新比较后再确认", { exact: true })).toBeVisible();
  await expect(page.locator('[data-review-field="projects"]').getByRole("checkbox")).toBeChecked();
  await expect(page.getByRole("button", { name: "应用所选变化", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "重新比较", exact: true }).click();
  await expect(page.locator('[data-review-field="current_title"]')).toContainText("人工维护的当前职位");
  expect((await currentJob(page)).selected).toEqual([]);
});

test("存储拒绝时不假保存，项目草稿及完整事实保留", async ({ page }) => {
  await page.goto("#/candidates/candidate-linhao?tab=experience");
  await page.getByRole("button", { name: "编辑多任务机器人操作策略平台项目经历", exact: true }).click();
  const before = (await state(page)).canonical[cid];
  const dialog = page.getByRole("dialog", { name: "编辑项目经历", exact: true });
  const role = dialog.locator("label").filter({ hasText: /^项目角色/ }).locator("input"); await role.fill("失败后保留草稿");
  await page.evaluate(key => { const old = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === key) throw new Error("controlled failure"); return old.call(this, k, v); }; }, key);
  await dialog.getByRole("button", { name: "保存记录", exact: true }).click();
  await expect(dialog).toContainText("演示资料未能保存，当前输入已保留。"); await expect(role).toHaveValue("失败后保留草稿");
  expect((await state(page)).canonical[cid]).toEqual(before);
});

test("既有资料、工作、教育和链接编辑均读取原值并局部保存到同一事实", async ({ page }) => {
  const check = trackConsoleErrors(page);
  await page.goto("#/candidates/candidate-linhao?tab=profile");
  await page.getByRole("button", { name: "编辑资料", exact: true }).click();
  let dialog = page.getByRole("dialog", { name: "编辑基本资料", exact: true });
  const before = (await state(page)).canonical[cid];
  await dialog.locator("label").filter({ hasText: /^英文名$/ }).locator("input").fill("Manual Hao");
  await dialog.getByRole("button", { name: "保存修改", exact: true }).click();
  await expect(group(page, "基本资料")).toContainText("Manual Hao（用户维护）");
  await page.getByRole("button", { name: "编辑职业概览", exact: true }).click();
  dialog = page.getByRole("dialog", { name: "编辑职业概览", exact: true });
  await dialog.locator("textarea").fill("  人工概览原文\n第二段保留  ");
  await dialog.getByRole("button", { name: "保存修改", exact: true }).click();
  await expect(group(page, "职业概览")).toContainText("用户维护的职业概览");
  await page.getByRole("button", { name: "编辑链接", exact: true }).click();
  dialog = page.getByRole("dialog", { name: "编辑公开资料链接", exact: true });
  await dialog.locator("input").last().fill("https://example.org/profile?source=canonical");
  await dialog.getByRole("button", { name: "保存修改", exact: true }).click();
  await expect(group(page, "公开资料链接")).toContainText("example.org/profile?source=canonical");
  await page.getByRole("tab", { name: "工作与教育", exact: true }).click();
  await page.getByRole("button", { name: "编辑香港科技大学教育经历", exact: true }).click();
  dialog = page.getByRole("dialog", { name: "编辑教育经历", exact: true });
  await expect(dialog.locator("label").filter({ hasText: /^专业$/ }).locator("input")).toHaveValue("计算机科学");
  await dialog.locator("label").filter({ hasText: /^专业$/ }).locator("input").fill("人工核定专业");
  await dialog.getByRole("button", { name: "保存记录", exact: true }).click();
  await group(page, "工作经历").getByRole("button", { name: "编辑", exact: true }).first().click();
  dialog = page.getByRole("dialog", { name: "编辑工作经历", exact: true });
  await dialog.locator("label").filter({ hasText: /^部门$/ }).locator("input").fill("人工核定部门");
  await dialog.getByRole("button", { name: "保存经历", exact: true }).click();
  await page.reload();
  const after = (await state(page)).canonical[cid];
  expect(after.education).toEqual([{ ...before.education[0], major: "人工核定专业" }, before.education[1]]);
  expect(after.experiences).toEqual([{ ...before.experiences[0], department_text: "人工核定部门" }, before.experiences[1]]);
  expect(after.projects).toEqual(before.projects);
  expect(after.fields.name_en_source).toBe("user"); expect(after.fields.summary).toBe("  人工概览原文\n第二段保留  ");
  expect(after.fields.links.slice(0, 3)).toEqual(before.fields.links);
  expect(after.fields.links.at(-1)).toEqual({ label: "公开网页", url: "https://example.org/profile?source=canonical", status: "user" });
  await upload(page);
  const next = await currentJob(page); expect(next.comparison.target.fields).toEqual(after.fields);
  expect(next.comparison.target.education).toEqual(after.education); expect(next.comparison.target.experiences).toEqual(after.experiences);
  await check();
});

test("损坏JSON与旧旁路记录不被初始化覆盖，不展示成空数据", async ({ page }) => {
  await page.addInitScript(key => sessionStorage.setItem(key, "{broken legacy payload"), key);
  await page.goto("#/candidates/candidate-linhao?tab=files");
  await expect(page.getByText("演示资料读取失败，原会话未改变。", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "重新读取", exact: true })).toBeVisible();
  expect(await page.evaluate(key => sessionStorage.getItem(key), key)).toBe("{broken legacy payload");
});

test("仅存在旧工作和链接旁路key时不猜迁移，保留两份原材料", async ({ page }) => {
  const work = JSON.stringify([{ company: "旧演示单位", title: "旧职位", period: "只有原文年份" }]);
  const links = JSON.stringify([["公开网页", "https://example.org/legacy", "用户提供"]]);
  await page.addInitScript(({ work, links }) => {
    sessionStorage.setItem("candidate-experiences:candidate-linhao", work);
    localStorage.setItem("hunter-prototype-public-links:candidate-linhao", links);
  }, { work, links });
  await page.goto("#/candidates/candidate-linhao?tab=profile");
  await expect(page.getByText("旧演示资料缺少完整事实，已保留原会话，仅供查看。", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem("candidate-experiences:candidate-linhao"))).toBe(work);
  expect(await page.evaluate(() => localStorage.getItem("hunter-prototype-public-links:candidate-linhao"))).toBe(links);
  expect(await page.evaluate(key => sessionStorage.getItem(key), key)).toBeNull();
});
