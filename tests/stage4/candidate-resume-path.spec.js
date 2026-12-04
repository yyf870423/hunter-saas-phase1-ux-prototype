import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow, trackConsoleErrors } from "../stage1/helpers";

async function settle(element) {
  await element.evaluate(async node => Promise.allSettled(node.getAnimations({ subtree: true }).filter(animation => animation.effect.getTiming().iterations !== Infinity).map(animation => animation.finished)));
}

async function storedFileKeys(page) {
  return page.evaluate(async () => {
    if (!(await indexedDB.databases()).some(db => db.name === "hunter-contact-files")) return [];
    const db = await new Promise((resolve, reject) => { const request = indexedDB.open("hunter-contact-files", 1); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    try { return await new Promise((resolve, reject) => { const request = db.transaction("files", "readonly").objectStore("files").getAllKeys(); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); }); }
    finally { db.close(); }
  });
}

async function uploadDemo(page) {
  await page.goto("#/candidates/candidate-linhao?tab=files");
  await page.getByRole("button", { name: "上传新简历", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "上传新简历", exact: true });
  await dialog.locator("input[type=file]").setInputFiles({ name: "Hao_Lin_updated_demo.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n% Prototype UI fixture only\n%%EOF") });
  await dialog.getByRole("button", { name: "上传并解析", exact: true }).click();
  await expect(page).toHaveURL(/#\/reviews\/resume\/candidate-linhao\?job=/);
}

for (const width of [1559, 1030]) test(`${width}px 定向简历先归属后采纳，默认不选且不自动换原件`, async ({ page }, info) => {
  const check = trackConsoleErrors(page); await page.setViewportSize({ width, height: 865 });
  await uploadDemo(page);
  await expect(page.getByRole("heading", { name: "林昊 · 核对简历归属", exact: true })).toBeVisible();
  await expect(page.locator(".s4-field-change-table")).toContainText("工作经历");
  await expect(page.locator(".s4-field-change-table")).toContainText("教育经历");
  await page.screenshot({ path: info.outputPath(`resume-identity-${width}.png`) });
  await page.getByRole("button", { name: "属于此人", exact: true }).click();
  let state = await page.evaluate(() => JSON.parse(sessionStorage.getItem("hunter-prototype-resume-update-jobs-v1")));
  expect(state.profiles).toEqual({}); expect(state.files).toEqual({}); expect(state.current).toEqual({});
  await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(0);
  await page.getByRole("checkbox", { name: "采用", exact: true }).first().click();
  await page.screenshot({ path: info.outputPath(`resume-fields-${width}.png`) });
  await page.getByRole("button", { name: "应用所选变化", exact: true }).click();
  await expect(page.getByText("已应用1项变化，原件已保存", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "返回候选人", exact: true }).last().click();
  const original = page.locator(".s4-file-list > article").filter({ hasText: "林昊_机器人学习负责人_2026.pdf" });
  const added = page.locator(".s4-file-list > article").filter({ hasText: "Hao_Lin_updated_demo.pdf" });
  await expect(original.locator(".s1-status")).toHaveText("当前简历"); await expect(added.locator(".s1-status")).toHaveText("已保存");
  await expect(page.getByText("解析成功", { exact: true })).toHaveCount(0);
  await added.getByRole("button", { name: "设为当前原件", exact: true }).click(); await page.reload();
  await expect(added.locator(".s1-status")).toHaveText("当前简历"); await expect(original.locator(".s1-status")).toHaveText("已保存");
  await page.screenshot({ path: info.outputPath(`resume-selected-older-newer-${width}.png`) });
  await page.getByRole("tab", { name: "候选人资料", exact: true }).click();
  await expect(page.locator("dl > div").filter({ has: page.locator("dt", { hasText: /^当前职位$/ }) })).toContainText("机器人学习与数据平台负责人");
  await expectNoHorizontalOverflow(page); await check();
});

test("不是此人、暂不处理及冲突不写正式值，不自动重新解析", async ({ page }, info) => {
  await uploadDemo(page);
  const url = page.url();
  await page.getByRole("button", { name: "暂不处理", exact: true }).click(); await page.reload();
  await expect(page.getByText("已暂存本次审核，正式资料未改变", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "继续审核", exact: true }).click();
  await page.goto(url + "&state=conflict"); await page.reload();
  await expect(page.getByRole("button", { name: "属于此人", exact: true })).toBeDisabled();
  await page.screenshot({ path: info.outputPath("resume-conflict.png") });
  await page.getByRole("button", { name: "重新比较", exact: true }).click();
  await page.getByRole("button", { name: "不是此人", exact: true }).click();
  const state = await page.evaluate(() => JSON.parse(sessionStorage.getItem("hunter-prototype-resume-update-jobs-v1")));
  expect(state.profiles).toEqual({}); expect(state.files).toEqual({}); expect(state.current).toEqual({});
  expect(Object.values(state.jobs)[0].step).toBe("rejected");
});

test("数组和人工保护可读，整组更新与逐项新增区分，暂存重开仍先核归属", async ({ page }, info) => {
  await page.setViewportSize({ width: 1030, height: 865 });
  await uploadDemo(page);
  await expect(page.locator(".s4-field-change-table")).toContainText("原始引用跨行且缺少可确定题名");
  await page.getByRole("button", { name: "属于此人", exact: true }).click();
  const work = page.locator(".s4-field-change-table > article").filter({ has: page.locator("b", { hasText: /^工作经历/ }) });
  await expect(work).toContainText("已有人工维护内容");
  await expect(work).toContainText("更新整组");
  await expect(work).toContainText("原型示例研究中心");
  await expect(work).not.toContainText(/\[object Object\]|company_name|source_quote/);
  await work.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath("resume-array-fields-1030.png") });
  await work.getByRole("button", { name: "查看依据", exact: true }).click();
  const source = page.getByRole("dialog");
  await expect(source).toContainText("原文引用：2016—2018，原型示例研究中心");
  await source.getByRole("button", { name: "关闭", exact: true }).last().click();
  const soft = page.locator(".s4-field-change-table > article").filter({ has: page.locator("b", { hasText: /^软性能力/ }) });
  await expect(soft).toContainText("空列表（将清空此组）");
  await expect(soft.getByRole("checkbox")).not.toBeChecked();
  await work.getByRole("checkbox").check();
  await page.getByRole("button", { name: "暂不处理", exact: true }).click();
  await page.getByRole("button", { name: "继续审核", exact: true }).click();
  await expect(page.getByRole("heading", { name: "林昊 · 核对简历归属", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "属于此人", exact: true }).click();
  await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(0);
  await page.locator(".s4-field-change-table > article").filter({ has: page.locator("b", { hasText: /^项目经历/ }) }).getByRole("checkbox").check();
  await page.locator(".s4-field-change-table > article").filter({ has: page.locator("b", { hasText: /^论文声明/ }) }).first().getByRole("checkbox").check();
  await page.getByRole("button", { name: "应用所选变化", exact: true }).click();
  await page.getByRole("button", { name: "返回候选人", exact: true }).last().click();
  await page.getByRole("tab", { name: "工作与教育", exact: true }).click();
  await expect(page.getByText("多模态评测流水线（原型示例）", { exact: true })).toBeVisible();
  await page.getByRole("tab", { name: "关联信息", exact: true }).click();
  await page.getByRole("tab", { name: /学术成果/ }).click();
  const table = page.getByRole("tabpanel", { name: "学术成果", exact: true });
  await table.getByRole("textbox", { name: "搜索学术成果", exact: true }).fill("Evaluation Workflows");
  await expect(table.locator("tbody > tr")).toHaveCount(1);
  await expect(table).toContainText("未核实");
  await expect(table.getByRole("button", { name: "打开详情", exact: true })).toHaveCount(0);
  await expectNoHorizontalOverflow(page);
});

test("定向简历上传准确显示20MB且过限不创建演示job", async ({ page }) => {
  await page.goto("#/candidates/candidate-linhao?tab=files");
  await page.getByRole("button", { name: "上传新简历", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "上传新简历", exact: true });
  await expect(dialog).toContainText("20MB");
  const before = await page.evaluate(() => JSON.parse(sessionStorage.getItem("hunter-prototype-resume-update-jobs-v1")));
  const bytesBefore = await storedFileKeys(page);
  await dialog.locator("input[type=file]").setInputFiles({ name: "oversize-demo.pdf", mimeType: "application/pdf", buffer: Buffer.alloc(20 * 1024 * 1024 + 1) });
  await dialog.getByRole("button", { name: "上传并解析", exact: true }).click();
  await expect(dialog).toContainText("不超过20 MB");
  const after = await page.evaluate(() => JSON.parse(sessionStorage.getItem("hunter-prototype-resume-update-jobs-v1")));
  expect(after.jobs).toEqual({}); expect(after.files).toEqual({}); expect(after.current).toEqual({}); expect(after.canonical).toEqual(before.canonical);
  expect(await storedFileKeys(page)).toEqual(bytesBefore);
});

test("项目四字段真实联动，新增空白且描述可空，编辑角色不丢日期和正文", async ({ page }, info) => {
  await page.setViewportSize({ width: 1030, height: 865 });
  await page.goto("#/candidates/candidate-linhao?tab=experience");
  await page.getByRole("button", { name: "添加项目", exact: true }).click();
  let dialog = page.getByRole("dialog", { name: "添加项目经历", exact: true });
  await expect(dialog.locator("input").first()).toHaveValue("");
  await expect(dialog.locator("textarea")).toHaveValue("");
  await expect(dialog).toContainText("保存到当前候选人的项目经历。");
  await dialog.getByRole("button", { name: "保存记录", exact: true }).click();
  await expect(dialog).toContainText("请输入项目名称");
  await dialog.locator("input").first().fill("原型空描述项目");
  await dialog.getByRole("button", { name: "保存记录", exact: true }).click();
  await expect(page.getByText("原型空描述项目", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "编辑多任务机器人操作策略平台项目经历", exact: true }).click();
  dialog = page.getByRole("dialog", { name: "编辑项目经历", exact: true });
  await expect(dialog.locator("textarea")).toHaveValue("统一 26 类操作任务的数据、训练和评测流程，真实场景成功率提升 18%。");
  const description = await dialog.locator("textarea").inputValue();
  const role = dialog.locator("label").filter({ hasText: /^项目角色/ }).locator("input");
  await role.fill("技术负责人（原型修改）");
  await settle(dialog);
  await page.screenshot({ path: info.outputPath("project-modal-1030.png") });
  await dialog.getByRole("button", { name: "保存记录", exact: true }).click();
  await page.reload();
  await page.getByRole("button", { name: "编辑多任务机器人操作策略平台项目经历", exact: true }).click();
  dialog = page.getByRole("dialog", { name: "编辑项目经历", exact: true });
  await expect(dialog.locator("textarea")).toHaveValue(description);
  await expect(dialog.locator("label").filter({ hasText: /^项目角色/ }).locator("input")).toHaveValue("技术负责人（原型修改）");
  const state = await page.evaluate(() => JSON.parse(sessionStorage.getItem("hunter-prototype-resume-update-jobs-v1")));
  expect(state.canonical["candidate-linhao"].projects[0].start_date_raw).toBe("2023年");
  expect(state.canonical["candidate-linhao"].projects[0].date_precision).toBe("year");
  await expectNoHorizontalOverflow(page);
});

test("联系路径要求可编辑并保留，不出现固定假阶段或我认识对方的边", async ({ page }, info) => {
  const check = trackConsoleErrors(page); await page.setViewportSize({ width: 1030, height: 865 });
  await page.goto("#/candidates/candidate-linhao?tab=contact-path");
  await page.getByRole("button", { name: "寻找联系路径", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "创建联系路径", exact: true });
  const goal = "只使用已有资料整理引荐关系，不自动联系任何人。";
  await dialog.locator("textarea").fill(goal); await expect(dialog.locator("textarea")).toHaveValue(goal);
  await settle(dialog);
  await page.screenshot({ path: info.outputPath("contact-goal-editable.png") });
  await dialog.getByRole("button", { name: "开始创建", exact: true }).click();
  await expect(page.getByText(`本次要求：${goal}`, { exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "直接渠道", exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "引荐关系", exact: true })).toBeVisible();
  await expect(page.locator(".s3-relationship-node")).toHaveCount(3);
  await expect(page.locator('[data-node-id="path-me"], [data-node-id="path-phone"]')).toHaveCount(0);
  await page.locator('[data-node-id="path-chen"]').click();
  await expect(page.locator(".s3-relationship-detail")).toHaveCount(0);
  await page.locator('[data-node-id="path-chen"]').dblclick();
  const edit = page.getByRole("dialog"); await expect(edit).toContainText("节点");
  await edit.getByRole("button", { name: "取消", exact: true }).click();
  await expect(page.locator(".s3-relationship-detail")).toHaveCount(0);
  await page.getByRole("button", { name: "查看来源", exact: true }).click();
  await expect(page.getByText("本人归属依据", { exact: true })).toBeVisible();
  await settle(page.locator(".s1-drawer-overlay"));
  const details = page.locator(".s1-drawer .s4-definition-grid-1 > div");
  await expect(details).toHaveCount(4);
  const boxes = await details.evaluateAll(items => items.map(item => { const box = item.getBoundingClientRect(); return { x: box.x, y: box.y }; }));
  expect(new Set(boxes.map(box => box.x)).size).toBe(1);
  expect(boxes.every((box, index) => index === 0 || box.y > boxes[index - 1].y)).toBe(true);
  await page.screenshot({ path: info.outputPath("contact-source-single-column.png") });
  const source = page.getByRole("link", { name: "机构个人主页", exact: true }); await expect(source).toHaveAttribute("rel", "noopener noreferrer");
  await expectNoHorizontalOverflow(page); await check();
});

for (const width of [1559, 1030, 871, 390]) test(`${width}px 直接渠道文本完整且来源抽屉单列不受响应式覆盖`, async ({ page }, info) => {
  await page.setViewportSize({ width, height: 865 });
  await page.goto("#/candidates/candidate-linhao?tab=contact-path&path=direct-only");
  await expect(page.getByText("暂未形成有据引荐路径", { exact: false })).toBeVisible();
  const row = page.getByRole("region", { name: "直接渠道", exact: true }).locator("article");
  const text = row.locator("span").first();
  await expect(text).toContainText("hao.lin@example.org");
  const textBox = await text.boundingBox();
  const buttonBox = await row.getByRole("button", { name: "查看来源", exact: true }).boundingBox();
  expect(textBox.width).toBeGreaterThan(90); expect(buttonBox.width).toBeLessThan(140);
  await row.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath(`contact-channel-${width}.png`) });
  await row.getByRole("button", { name: "查看来源", exact: true }).click();
  const overlay = page.locator(".s1-drawer-overlay"); await settle(overlay);
  const drawer = page.getByRole("dialog", { name: "直接渠道来源", exact: true });
  const box = await drawer.boundingBox(); expect(box.x).toBeGreaterThanOrEqual(0); expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
  const details = drawer.locator(".s4-definition-grid-1");
  expect(await details.evaluate(node => getComputedStyle(node).gridTemplateColumns.split(" ").length)).toBe(1);
  const positions = await details.locator(":scope > div").evaluateAll(items => items.map(item => { const b = item.getBoundingClientRect(); return { x: b.x, y: b.y }; }));
  expect(new Set(positions.map(item => item.x)).size).toBe(1); expect(positions.every((item, index) => !index || item.y > positions[index - 1].y)).toBe(true);
  await page.screenshot({ path: info.outputPath(`contact-source-${width}.png`) }); await expectNoHorizontalOverflow(page);
});

for (const [state, text] of [["direct-only", "暂未形成有据引荐路径"], ["no-results", "暂未找到可信联系路径"], ["missing-identity", "缺少可核对的公开身份信息"], ["update-failed", "本次更新失败，仍显示上次保存的结果"], ["conflict", "联系路径已被更新，当前编辑未保存"]]) test(`联系路径 ${state} 保持真实状态边界`, async ({ page }, info) => {
  await page.setViewportSize({ width: 1030, height: 865 });
  await page.goto(`#/candidates/candidate-linhao?tab=contact-path&path=${state}`);
  await expect(page.getByText(text, { exact: false }).first()).toBeVisible();
  if (state === "direct-only") await expect(page.getByRole("region", { name: "引荐关系", exact: true })).toHaveCount(0);
  if (["no-results", "missing-identity"].includes(state)) await expect(page.getByRole("region", { name: "直接渠道", exact: true })).toHaveCount(0);
  if (["update-failed", "conflict"].includes(state)) { await expect(page.locator(".s3-relationship-node")).toHaveCount(3); await expect(page.locator(".s3-relationship-detail")).toHaveCount(0); }
  await page.screenshot({ path: info.outputPath(`contact-path-${state}.png`) }); await expectNoHorizontalOverflow(page);
});

test("论文声明完整原文可读可搜，不造题名作者或Publication跳转", async ({ page }, info) => {
  await page.goto("#/candidates/candidate-linhao?tab=relations");
  await page.getByRole("tab", { name: /学术成果/ }).click();
  const table = page.getByRole("tabpanel", { name: "学术成果", exact: true });
  await expect(table).toContainText("简历声明（未核实）");
  await table.getByRole("textbox", { name: "搜索学术成果", exact: true }).fill("Workshop");
  const row = table.locator("tbody > tr"); await expect(row).toHaveCount(1);
  await expect(row).toContainText("pp. 12–18."); await expect(row.getByRole("button", { name: "打开详情", exact: true })).toHaveCount(0);
  await row.getByRole("button", { name: "查看原文与来源", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "简历论文声明", exact: true });
  await expect(dialog).toContainText("未外部核实"); await expect(dialog).toContainText("Workshop");
  await settle(dialog);
  await page.screenshot({ path: info.outputPath("resume-citation-source.png") });
});

async function patchDemoJob(page, patch) {
  await page.evaluate(patch => {
    const key = "hunter-prototype-resume-update-jobs-v1";
    const state = JSON.parse(sessionStorage.getItem(key));
    const id = new URLSearchParams(location.hash.split("?")[1]).get("job"), job = state.jobs[id];
    if (patch.unknownFact) job.comparison.staged.fields.unexpected_fact = "禁止显示的技术内容";
    if (patch.badProject) {
      job.step = "fields";
      const change = job.comparison.changes.find(item => item.field === "projects");
      change.after.responsibilities = { unexpected: "不能交给用户确认的对象" };
      job.selected = [change.id];
    }
    if (patch.missingVersion) delete job.comparison.target.updated_at;
    if (patch.wrongJob) job.comparison.staged.job_id = "other-job";
    sessionStorage.setItem(key, JSON.stringify(state));
  }, patch);
  await page.reload();
}

for (const width of [1559, 1030]) test(`S1-S5 ${width}px 完整事实、原文证据、生成来源与精度可读`, async ({ page }, info) => {
  const check = trackConsoleErrors(page); await page.setViewportSize({ width, height: 865 });
  await uploadDemo(page);
  const project = page.locator('[data-review-field="projects"]');
  for (const text of ["承担职责", "成果", "整理跨页项目资料", "构建跨团队回归评测流水线", "交付可复查的评测结果", "建立失败样例复盘记录", "20+ / 约12人", "原型示例研究中心 · 研究工程师"])
    await expect(project).toContainText(text);
  const education = page.locator('[data-review-field="education"]');
  await expect(education).toContainText("博士"); await expect(education).toContainText("本科");
  await expect(education).toContainText("2020年"); await expect(education).not.toContainText("bachelor");
  await expect(page.locator('[data-review-field="summary"]')).toContainText("本次不更新职业概览");
  await expect(page.locator('[data-review-field="name_en"]')).toContainText("根据中文名生成拼音");
  await expect(page.locator('[data-review-field="publications"]')).toContainText("[31] 原型虚构引用31");
  await project.scrollIntoViewIfNeeded(); await page.screenshot({ path: info.outputPath(`complete-project-${width}.png`) });
  await page.getByRole("button", { name: "属于此人", exact: true }).click();
  await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(0);
  await expect(page.locator('[data-review-field="projects"]')).toContainText("新增一项");
  await expect(page.locator('[data-review-field="experiences"]')).toContainText("更新整组");
  await expect(page.locator('[data-review-field="soft_skills"]')).toContainText("空列表（将清空此组）");
  await page.locator('[data-review-field="education"]').getByRole("button", { name: "查看依据", exact: true }).click();
  const dialog = page.getByRole("dialog"); await expect(dialog).toContainText("未提供逐项原文引用");
  await expect(dialog).toContainText("覆盖记录不是逐项原文引用"); await settle(dialog);
  await dialog.screenshot({ path: info.outputPath(`coverage-not-quote-${width}.png`) });
  await dialog.getByRole("button", { name: "关闭", exact: true }).last().click();
  await page.locator('[data-review-field="name_en"]').getByRole("button", { name: "查看依据", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("此项不是简历原文明示");
  await page.getByRole("dialog").getByRole("button", { name: "关闭", exact: true }).last().click();
  await expectNoHorizontalOverflow(page); await check();
});

for (const [name, patch] of [["未知事实", { unknownFact: true }], ["缺少而非null版本", { missingVersion: true }], ["错误暂存归属", { wrongJob: true }]]) test(`S6 ${name}阻止属于，保留原结果且不写正式值`, async ({ page }) => {
  await uploadDemo(page); await expect(page.getByRole("button", { name: "属于此人", exact: true })).toBeEnabled();
  await patchDemoJob(page, patch);
  await expect(page.getByText("有内容暂无法完整展示，暂不能确认；本次结果已保留", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "属于此人", exact: true })).toBeDisabled();
  await expect(page.locator(".s4-field-change-table")).not.toContainText("禁止显示的技术内容");
  const state = await page.evaluate(() => JSON.parse(sessionStorage.getItem("hunter-prototype-resume-update-jobs-v1")));
  expect(state.profiles).toEqual({}); expect(state.files).toEqual({});
});

test("S6 非法项目对象不能被勾选或绕过确认，不把JSON交给用户", async ({ page }) => {
  await uploadDemo(page); await patchDemoJob(page, { badProject: true });
  const project = page.locator('[data-review-field="projects"]');
  await expect(project.getByRole("checkbox")).toBeDisabled();
  await expect(page.getByRole("button", { name: "应用所选变化", exact: true })).toBeDisabled();
  await expect(project).not.toContainText(/unexpected|\[object Object\]|不能交给用户确认/);
});

test("S6-S7 版本冲突保选择，重新比较生成新ID且不重新上传", async ({ page }) => {
  await uploadDemo(page); await page.getByRole("button", { name: "属于此人", exact: true }).click();
  await page.locator('[data-review-field="projects"]').getByRole("checkbox").check();
  const old = await page.evaluate(() => { const state = JSON.parse(sessionStorage.getItem("hunter-prototype-resume-update-jobs-v1")); const job = Object.values(state.jobs)[0]; return { selected: job.selected, fileId: job.fileId }; });
  await page.goto(page.url() + "&state=conflict"); await page.reload();
  await expect(page.locator('[data-review-field="projects"]').getByRole("checkbox")).toBeChecked();
  await page.getByRole("button", { name: "重新比较", exact: true }).click();
  await expect(page.getByRole("heading", { name: "林昊 · 核对简历归属", exact: true })).toBeVisible();
  const next = await page.evaluate(() => { const state = JSON.parse(sessionStorage.getItem("hunter-prototype-resume-update-jobs-v1")); return Object.values(state.jobs)[0]; });
  expect(next.selected).toEqual([]); expect(next.fileId).toBe(old.fileId);
  expect(next.comparison.changes.some(item => old.selected.includes(item.id))).toBe(false);
});

test("S7 正常采纳后项目完整事实与31声明可见并可刷新，不只检查Toast", async ({ page }, info) => {
  const check = trackConsoleErrors(page); await page.setViewportSize({ width: 1030, height: 865 });
  await uploadDemo(page); await page.getByRole("button", { name: "属于此人", exact: true }).click();
  await page.locator('[data-review-field="projects"]').getByRole("checkbox").check();
  const citations = page.locator('[data-review-field="publications"]'); await expect(citations).toHaveCount(31);
  for (const row of await citations.all()) await row.getByRole("checkbox").check();
  await page.getByRole("button", { name: "应用所选变化", exact: true }).click();
  await expect(page.getByText("已应用32项变化，原件已保存", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "返回候选人", exact: true }).last().click();
  await page.getByRole("tab", { name: "工作与教育", exact: true }).click(); await page.reload();
  const projects = page.locator(".s4-field-group").filter({ has: page.getByRole("heading", { name: "项目经历", exact: true }) });
  for (const text of ["多模态评测流水线（原型示例）", "构建跨团队回归评测流水线", "交付可复查的评测结果", "20+ / 约12人"]) await expect(projects).toContainText(text);
  await expect(projects).not.toContainText("原型示例研究中心");
  await expect(projects).toContainText("原关联工作缺失");
  await projects.scrollIntoViewIfNeeded(); await page.screenshot({ path: info.outputPath("adopted-project-normal-view.png") });
  await page.getByRole("tab", { name: "关联信息", exact: true }).click(); await page.getByRole("tab", { name: /学术成果/ }).click();
  const table = page.getByRole("tabpanel", { name: "学术成果", exact: true });
  await table.getByRole("textbox", { name: "搜索学术成果", exact: true }).fill("原型虚构引用31");
  await expect(table.locator("tbody > tr")).toHaveCount(1); await expect(table).toContainText("[31]");
  await expect(table.getByRole("button", { name: "打开详情", exact: true })).toHaveCount(0);
  await table.getByRole("button", { name: "查看原文与来源", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("保留跨行原文，不补题名、作者或年份。");
  const state = await page.evaluate(() => JSON.parse(sessionStorage.getItem("hunter-prototype-resume-update-jobs-v1")));
  expect(state.canonical["candidate-linhao"].publications).toHaveLength(31);
  expect(state.canonical["candidate-linhao"].projects.at(-1).responsibilities).toHaveLength(2);
  expect(state.canonical["candidate-linhao"].projects.at(-1).parent_link_missing).toBe(true);
  await page.getByRole("dialog").getByRole("button", { name: "关闭", exact: true }).last().click();
  await uploadDemo(page);
  const currentProjects = page.locator('[data-review-field="projects"] .s4-asset-long-text').first();
  for (const text of ["构建跨团队回归评测流水线", "交付可复查的评测结果", "20+ / 约12人"]) await expect(currentProjects).toContainText(text);
  await check();
});

test("S7 项目只关联本次实际采用的父工作，不自动选择依赖", async ({ page }) => {
  await uploadDemo(page);
  await expect(page.locator('[data-review-field="projects"]')).toContainText("采用该工作后才关联");
  await page.getByRole("button", { name: "属于此人", exact: true }).click();
  await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(0);
  await page.locator('[data-review-field="projects"]').getByRole("checkbox").check();
  await expect(page.locator('[data-review-field="experiences"]').getByRole("checkbox")).not.toBeChecked();
  await page.locator('[data-review-field="experiences"]').getByRole("checkbox").check();
  await page.getByRole("button", { name: "应用所选变化", exact: true }).click();
  await page.getByRole("button", { name: "返回候选人", exact: true }).last().click();
  await page.getByRole("tab", { name: "工作与教育", exact: true }).click(); await page.reload();
  const projects = page.locator(".s4-field-group").filter({ has: page.getByRole("heading", { name: "项目经历", exact: true }) });
  await expect(projects).toContainText("关联工作：原型示例研究中心 · 研究工程师");
  const state = await page.evaluate(() => JSON.parse(sessionStorage.getItem("hunter-prototype-resume-update-jobs-v1")));
  expect(state.canonical["candidate-linhao"].experiences.some(item => item.item_key === "demo-work-addition")).toBe(true);
  expect(state.canonical["candidate-linhao"].projects.at(-1).parent_link_missing).toBe(false);
});
