import { expect, test } from "@playwright/test";

const cards = (page) => page.locator(".s4-academic-list > article");
const options = (page) => page.locator(".s4-select-options").getByRole("button");
const option = (page, name) => page.locator(".s4-select-options").getByRole("button", { name, exact: typeof name === "string" });
const outcomes = "#/candidates/candidate-linhao?tab=relations&relation=outcomes";

test.beforeEach(({ page }) => {
  page.failures = [];
  page.on("pageerror", (error) => page.failures.push(error.message));
});
test.afterEach(({ page }) => expect(page.failures).toEqual([]));

async function search(page, sentence) {
  await page.getByLabel(/想看哪方面的/).fill(sentence);
  await page.getByRole("button", { name: "查找", exact: true }).click();
}

test("第一次打开是空的；说一句话、核对条件后才显示", async ({ page }) => {
  await page.goto("#/papers");
  await expect(page.getByRole("heading", { name: "想看哪方面的论文？" })).toBeVisible();
  await expect(cards(page)).toHaveCount(0);
  await search(page, "机器人抓取，近两年的");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("正在理解这句话");
  await expect(dialog.getByLabel("名称")).toHaveValue("机器人抓取");
  await expect(dialog.getByRole("button", { name: "年份", exact: true })).toContainText("近 2 年");
  await expect(dialog).toContainText("找到 4 篇论文，其中 4 项和候选人有关");
  // 条件改动后数量跟着变。
  await dialog.getByRole("checkbox", { name: "只看题目或摘要写到这些词的" }).click();
  await expect(dialog).not.toContainText("找到 4 篇论文，");
  await dialog.getByRole("checkbox", { name: "只看题目或摘要写到这些词的" }).click();
  await dialog.getByRole("checkbox", { name: /^专利/ }).click();
  await dialog.getByRole("button", { name: "显示这些" }).click();
  await expect(page.getByRole("tab", { name: /机器人抓取/ })).toHaveAttribute("aria-selected", "true");
  await expect(cards(page)).toHaveCount(4);
  await expect(cards(page).first()).toContainText("已关联 林昊");
  await page.goto("#/patents");
  await expect(page.getByRole("tab", { name: /机器人抓取/ })).toBeVisible();
});

test("库里没有的条件、对不上的说法、太宽的范围和断网都有说明", async ({ page }) => {
  await page.goto("#/papers");
  await search(page, "北京团队做的自动驾驶感知，被引高的");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("“团队所在地”“被引次数”用不上");
  await dialog.getByRole("button", { name: "改一下说法" }).click();
  await dialog.getByLabel(/想看哪方面的/).fill("孟德尔遗传");
  await dialog.getByRole("button", { name: "查找", exact: true }).click();
  await expect(dialog).toContainText("没有对应的专业方向");
  await expect(dialog).toContainText("库里暂时没有");
  await expect(dialog.getByRole("button", { name: "先保存条件" })).toBeEnabled();
  await dialog.getByRole("button", { name: "改一下说法" }).click();
  await dialog.getByLabel(/想看哪方面的/).fill("模拟断网");
  await dialog.getByRole("button", { name: "查找", exact: true }).click();
  await expect(dialog).toContainText("网络连接中断，没有完成");
  await expect(dialog.getByLabel(/想看哪方面的/)).toHaveValue("模拟断网");
  await expect(dialog.getByRole("button", { name: "重试" })).toBeEnabled();
});

test("保存了条件但库里没有时，说明以后会自动出现", async ({ page }) => {
  await page.goto("#/papers");
  await search(page, "孟德尔遗传");
  await page.getByRole("dialog").getByRole("button", { name: "先保存条件" }).click();
  await expect(page.getByText("库里暂时没有符合的论文")).toBeVisible();
  await expect(page.getByRole("button", { name: "修改条件" })).toBeVisible();
});

test("方向可以修改和去掉，去掉不影响候选人的关联", async ({ page }) => {
  await page.goto("#/papers?state=filled");
  await page.getByRole("tab", { name: /具身智能/ }).click();
  await expect(page.locator(".s4-scope-line")).toContainText("机器人学习、机器人操作");
  await page.getByRole("button", { name: "修改", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("名称").fill("机器人学习");
  await dialog.getByRole("button", { name: "保存", exact: true }).click();
  await expect(page.getByRole("tab", { name: /机器人学习/ })).toBeVisible();
  await page.getByRole("button", { name: "去掉", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("已经关联到候选人的不受影响");
  await page.getByRole("dialog").getByRole("button", { name: "去掉", exact: true }).click();
  await expect(page.getByRole("tab", { name: /机器人学习/ })).toHaveCount(0);
  await page.goto(outcomes);
  await expect(page.locator(".s4-outcome-table")).toContainText("机器人视觉语言动作模型综述");
});

test("加载中、失败、权限受限都有对应状态", async ({ page }) => {
  await page.goto("#/papers?state=error");
  await expect(page.getByRole("button", { name: /重新加载|重试/ })).toBeVisible();
  await page.goto("#/papers?state=limited");
  await expect(cards(page)).toHaveCount(0);
  await page.goto("#/papers?state=loading");
  await expect(cards(page)).toHaveCount(0);
});

test("库里的论文不能删除，不显示被引次数；作者能看依据、解除和确认", async ({ page }) => {
  await page.goto("#/papers/paper-vla-survey");
  await expect(page.getByRole("heading", { name: "Vision-Language-Action Models for Robotics: A Survey" })).toBeVisible();
  await expect(page.getByRole("button", { name: "删除", exact: true })).toHaveCount(0);
  await expect(page.getByText(/被引/)).toHaveCount(0);
  await page.getByRole("button", { name: "Yifan Jiang" }).click();
  let dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("论文发表时已经从上海人工智能实验室离职");
  await dialog.getByRole("button", { name: "不是本人" }).click();
  await expect(page.locator(".s4-academic-people article").filter({ hasText: "Yifan Jiang" })).toContainText("未关联");
  // 用户说过不是本人的，不再推荐；仍可以自己选人。
  await page.getByRole("button", { name: "Yifan Jiang" }).click();
  dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("没有推荐");
  await expect(dialog.getByRole("button", { name: "关联到所选候选人" })).toBeDisabled();
  await dialog.getByRole("button", { name: "选择候选人", exact: true }).click();
  await option(page, /蒋一帆/).click();
  await dialog.getByRole("button", { name: "关联到所选候选人" }).click();
  await expect(page.locator(".s4-academic-people article").filter({ hasText: "Yifan Jiang" })).toContainText("已关联 蒋一帆");
  await page.getByRole("button", { name: "Yifan Jiang的操作" }).click();
  await page.getByRole("menuitem", { name: "解除关联" }).click();
  await expect(page.locator(".s4-academic-people article").filter({ hasText: "Yifan Jiang" })).toContainText("未关联");
});

test("专利只显示库里有的申请信息，没有法律状态", async ({ page }) => {
  await page.goto("#/patents/patent-manipulation");
  await expect(page.getByText("申请信息")).toBeVisible();
  await expect(page.getByText("法律状态")).toHaveCount(0);
  await expect(page.locator(".s4-academic-people article").filter({ hasText: "王奕" })).toContainText("可能是 王奕");
});

test("候选人页：待确认的能判断，确认后才计入方向", async ({ page }) => {
  await page.goto("#/candidates/candidate-linhao");
  const summary = page.locator(".s4-direction-summary");
  await expect(summary).toContainText("机器人学习");
  await expect(summary).not.toContainText("模型压缩与高效学习");
  await page.getByRole("button", { name: /查看 \d+ 项成果，2 项待确认/ }).click();
  const possible = page.getByRole("region", { name: "可能是本人的成果" });
  await expect(possible.locator("article")).toHaveCount(2);
  await possible.locator("article").filter({ hasText: "小型视觉语言动作策略" }).getByRole("button", { name: "是本人", exact: true }).click();
  await possible.locator("article").filter({ hasText: "快速更换装置" }).getByRole("button", { name: "不是本人" }).click();
  await expect(possible).toHaveCount(0);
  await page.getByRole("button", { name: "按方向筛选" }).click();
  await option(page, /模型压缩与高效学习/).click();
  await expect(page.locator(".s4-outcome-table tbody tr")).toHaveCount(1);
  await expect(page.locator(".s4-outcome-table tbody tr")).toContainText("你确认过是本人");
});

test("没有对得上的候选人：资料页不出现方向块，学术成果说明已找过", async ({ page }) => {
  await page.goto("#/candidates/candidate-hejing");
  await expect(page.getByText("技能与行业").first()).toBeVisible();
  await expect(page.getByText("论文和专利体现的方向")).toHaveCount(0);
  await page.goto("#/candidates/candidate-hejing?tab=relations&relation=outcomes");
  await expect(page.getByText("没有找到对得上的论文和专利")).toBeVisible();
});

async function paste(page, kind, text) {
  await page.goto(`#/${kind}`);
  await page.getByRole("button", { name: /^导入(论文|专利)$/ }).click();
  await page.getByRole("radio", { name: "粘贴编号、链接或标题" }).click();
  await page.getByLabel("粘贴内容").fill(text);
  await page.getByRole("button", { name: "下一步" }).click();
  await page.getByRole("button", { name: "确认导入" }).click();
  await expect(page.getByRole("heading", { name: "导入完成" })).toBeVisible();
}

test("粘贴导入：库里已有直接用，没有的单独保存，只有编号的补标题", async ({ page, context }) => {
  await paste(page, "papers", "10.1109/ICRA.2026.2204512\nA Paper Nobody Has Collected Yet\n10.9999/not.here");
  await page.getByRole("button", { name: "查看每条结果" }).click();
  const dialog = page.getByRole("dialog").first();
  await expect(dialog).toContainText("成功 2：库里已有 1，单独保存 1");
  await dialog.locator("[data-import-item]").nth(2).getByRole("button").click();
  await dialog.getByRole("button", { name: "补充标题" }).click();
  await page.getByLabel("标题", { exact: true }).fill("A Late Title");
  await page.getByRole("button", { name: "保存", exact: true }).click();
  await expect(dialog).toContainText("单独保存 2");
  const opened = context.waitForEvent("page");
  await dialog.getByRole("link", { name: /查看论文：A Late Title/ }).click();
  const detail = await opened;
  await expect(detail.getByRole("heading", { name: "A Late Title" })).toBeVisible();
  await expect(detail.getByText("单独保存")).toBeVisible();
  await detail.close();
  await dialog.getByRole("button", { name: "查看我导入的论文" }).click();
  await expect(cards(page)).toHaveCount(3);
});

test("库里没有的同一篇再导入一次，不会多存一份", async ({ page }) => {
  await paste(page, "papers", "A Paper Nobody Has Collected Yet");
  await paste(page, "papers", "A Paper Nobody Has Collected Yet\nAnother New Paper\nanother new paper");
  await page.getByRole("button", { name: "查看每条结果" }).click();
  await expect(page.getByRole("dialog").first()).toContainText("成功 1");
  await expect(page.getByRole("dialog").first()).toContainText("已跳过 2");
  await page.goto("#/papers?scope=imported");
  await expect(cards(page)).toHaveCount(2);
});

test("表格导入：六种结果都有，标题一样编号不同由用户判断", async ({ page }) => {
  await page.goto("#/data/imports?type=papers");
  await page.locator('input[type="file"]').setInputFiles({ name: "论文清单.csv", mimeType: "text/csv", buffer: Buffer.from("标题,DOI\n") });
  await page.getByRole("button", { name: "校验并解析" }).click();
  await page.getByRole("button", { name: "确认导入" }).click();
  await expect(page.getByRole("heading", { name: "导入完成" })).toBeVisible();
  await page.getByRole("button", { name: "查看每条结果" }).click();
  const dialog = page.getByRole("dialog");
  for (const text of ["成功 · 库里已有", "成功 · 单独保存", "待确认", "待补标题", "已跳过", "失败"])
    await expect(dialog.locator(".s4-import-items-table")).toContainText(text);
  await dialog.locator("[data-import-item]").nth(2).getByRole("button").click();
  await expect(dialog).toContainText("库里的");
  await dialog.getByRole("button", { name: "不是，单独保存" }).click();
  await expect(dialog).toContainText("单独保存 2");
  // 单独保存的也和候选人比对。
  await dialog.getByRole("button", { name: "查看我导入的论文" }).click();
  await expect(cards(page).filter({ hasText: "Robust Tool Use" })).toContainText("已关联 林昊");
});

test("我导入的：移除时分清进回收站和不再显示；可以恢复和永久删除", async ({ page }) => {
  await page.goto("#/papers?state=filled");
  await page.getByRole("tab", { name: /我导入的/ }).click();
  await cards(page).filter({ hasText: "多任务机器人策略评测" }).getByRole("checkbox").click();
  await cards(page).filter({ hasText: "Vision-Language-Action" }).getByRole("checkbox").click();
  await page.locator(".s4-floating-bulk").getByRole("button", { name: "移除" }).click();
  await expect(page.getByRole("dialog")).toContainText("单独保存的 1 篇进回收站");
  await expect(page.getByRole("dialog")).toContainText("库里已有的 1 篇不再列在“我导入的”");
  await page.getByRole("dialog").getByRole("button", { name: "移除" }).click();
  await expect(cards(page)).toHaveCount(2);
  await page.goto("#/recycle-bin");
  const row = (text) => page.locator(".s4-recycle-table article").filter({ hasText: text });
  await row("多任务机器人策略评测").getByRole("button", { name: "恢复" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "确认恢复" }).click();
  await expect(row("多任务机器人策略评测")).toHaveCount(0);
  await row("Suction Grasp Planning").getByRole("button", { name: "恢复" }).click();
  await expect(page.getByRole("dialog")).toContainText("库里已经收录了同一篇");
  await page.getByRole("dialog").getByRole("button", { name: "取消" }).click();
  await row("Learning Dexterous Manipulation").getByRole("button", { name: "永久删除" }).click();
  await expect(page.getByRole("dialog")).toContainText("论文库不受影响");
  await page.getByRole("dialog").getByRole("button", { name: "确认永久删除" }).click();
  await expect(row("Learning Dexterous Manipulation")).toHaveCount(0);
  await page.goto("#/papers");
  await page.getByRole("tab", { name: /我导入的/ }).click();
  await expect(cards(page).filter({ hasText: "多任务机器人策略评测" })).toContainText("已关联 林昊");
});

test("导出论文和专利只能选自己用到的", async ({ page }) => {
  await page.goto("#/data/exports");
  await page.getByRole("button", { name: "新建导出" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "资产类型" }).click();
  await option(page, "论文").click();
  await dialog.getByRole("button", { name: "导出范围" }).click();
  await expect(options(page)).toHaveText(["已关联候选人的", "我导入的"]);
});

test("运营收录：不出现没有编号的，收录后用户那份换成库里的", async ({ page }) => {
  await page.goto("#/papers?state=filled");
  await expect(cards(page).first()).toBeVisible();
  await page.goto("#/ops/publications");
  await expect(page.locator(".ops-table")).toContainText("Field Notes on Fleet Learning");
  await expect(page.locator(".ops-table")).not.toContainText("多任务机器人策略评测");
  await page.getByRole("button", { name: "Field Notes on Fleet Learning for Household Robots", exact: true }).click();
  const drawer = page.getByRole("dialog");
  await expect(drawer.getByRole("button", { name: "收录", exact: true })).toBeDisabled();
  await drawer.getByRole("button", { name: "专业方向" }).click();
  await option(page, "机器人学习").click();
  await page.keyboard.press("Escape");
  await drawer.getByRole("button", { name: "收录", exact: true }).click();
  await expect(page.locator(".ops-table")).not.toContainText("Field Notes on Fleet Learning");
  await page.goto("#/papers?scope=imported");
  const card = cards(page).filter({ hasText: "Field Notes on Fleet Learning" });
  await expect(card).toBeVisible();
  await expect(card).not.toContainText("单独保存");
});

test("手机宽度下各页面没有横向溢出", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["#/papers", "#/papers?state=filled", "#/patents", outcomes, "#/papers/paper-private-report", "#/ops/publications"]) {
    await page.goto(path);
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
  }
});
