import { test, expect } from "@playwright/test";

const button = (root, name) => root.getByRole("button", { name, exact: true });
const tab = (root, name) => root.getByRole("tab", { name, exact: true });
const start = async (page, sample = "机器人操作负责人") => {
  await page.goto("#/positions/new?mode=agent&match=none");
  await button(page, sample).click();
  await button(page, "开始解析").click();
  await expect(page.getByLabel("岗位分析进度")).toBeVisible();
};
test.beforeEach(async ({ page }) => {
  page.on("pageerror", (error) => {
    throw error;
  });
});
test("较长的交付说明不挤压上下游，难度标签不改变正文起点", async ({ page }) => {
  await page.goto("#/positions/position-vla?profile=analysis");
  await button(page, "编辑解析").click();
  const output = "交付真机部署方案，复测节拍和失败场景。\n".repeat(5).trim();
  await page.getByRole("dialog").getByRole("textbox", { name: "本岗交付", exact: true }).fill(output);
  await button(page, "保存修改").click();
  await expect(page.getByText(output, { exact: true })).toBeVisible();
  const difficulty = page
    .locator(".s4-field-group")
    .filter({ has: page.getByRole("heading", { name: /招聘难度与找人建议/ }) });
  const rects = (locator) =>
    locator.evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().toJSON()));
  for (const width of [1559, 1030, 390]) {
    await page.setViewportSize({ width, height: 865 });
    const [input, delivery, acceptance] = await rects(page.locator(".pa-chain p"));
    expect(input.bottom).toBeLessThanOrEqual(delivery.top);
    expect(delivery.bottom).toBeLessThanOrEqual(acceptance.top);
    const [reason, appeal, path] = await rects(difficulty.locator(".s4-field-group-body p"));
    expect(reason.left).toBe(appeal.left);
    expect(reason.left).toBe(path.left);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  }
  // 旧版允许自由填写；用已保存的长值继续验证窄屏标签。
  await page.evaluate(() => {
    const key = "hunter-opportunity-lifecycle-v1";
    const state = JSON.parse(localStorage.getItem(key));
    const position = state.positions.find((item) => item.id === "position-vla");
    position.hiringAnalysis.value.difficulty = "较高，具体取决于客户是否接受跨行业的机器视觉人才";
    localStorage.setItem(key, JSON.stringify(state));
  });
  await page.reload();
  const badge = difficulty.locator(".s1-status");
  await expect(badge).toContainText("机器视觉人才");
  expect(await badge.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBeTruthy();
});
test("招聘难度仅可单选，取消不变，保存后回显", async ({ page }) => {
  await page.goto("#/positions/position-vla?profile=analysis");
  const section = page.locator(".pa-strategy");
  const badge = section.locator(".s1-status");
  const dialog = page.getByRole("dialog");
  const select = button(dialog, "招聘难度");
  await button(section, "编辑").click();
  await expect(dialog.getByRole("textbox", { name: "招聘难度", exact: true })).toHaveCount(0);
  await expect(dialog.getByRole("textbox")).toHaveCount(3);
  await expect(select).toHaveText("较高");
  await select.click();
  await expect(page.locator(".s4-select-options button")).toHaveText(["较低", "中等", "较高", "待判断"]);
  await button(page, "中等").click();
  await expect(select).toHaveText("中等");
  await button(dialog, "取消").click();
  await expect(badge).toHaveText("较高");
  await button(section, "编辑").click();
  await select.click();
  await button(page, "待判断").click();
  await button(dialog, "保存修改").click();
  await page.reload();
  await expect(badge).toHaveText("待判断");
  await button(section, "编辑").click();
  await expect(select).toHaveText("待判断");
});
test("直接确认后进入匹配，回到岗位能读到招聘分析", async ({ page }) => {
  await page.goto("#/positions/new?mode=agent");
  await button(page, "机器人操作负责人").click();
  await button(page, "开始解析").click();
  await button(page, "创建岗位").click({ timeout: 12000 });
  await expect(page).toHaveURL(/tab=matching/);
  await tab(page, "岗位资料").click();
  await tab(page, "招聘分析").click();
  await expect(page.getByText("上游输入", { exact: true })).toBeVisible();
});
test("每组用一个输入框，多个关键词用空格分开，保存和复制不包含寻访目的", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("#/positions/position-vla?profile=analysis");
  const section = page
    .locator(".s4-field-group")
    .filter({ has: page.getByRole("heading", { name: "寻访关键词", exact: true }) });
  const dialog = page.getByRole("dialog");
  const terms = dialog.getByRole("textbox", { name: "关键词", exact: true });
  await button(section, "编辑").click();
  await expect(terms).toHaveCount(3);
  await expect(terms.first()).toHaveValue("VLA 真机部署");
  const purpose = dialog.getByRole("textbox", { name: "寻访目的" }).first();
  const original = await purpose.inputValue();
  await terms.first().fill("   ");
  await button(dialog, "保存修改").click();
  await expect(dialog.getByText("每组至少需要一个关键词。")).toBeVisible();
  const query = "VLA 真机部署 模仿学习 机械臂";
  await terms.first().fill(" VLA   真机部署　模仿学习 机械臂 ");
  await button(dialog, "保存修改").click();
  await page.reload();
  await expect(section.getByText(query, { exact: true })).toBeVisible();
  await button(section, "复制").first().click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(query);
  await button(section, "编辑").click();
  await expect(terms.first()).toHaveValue(query);
  await expect(purpose).toHaveValue(original);
});
test("只优化关键词，放弃后原结果保留", async ({ page }) => {
  await page.goto("#/positions/position-vla?profile=analysis");
  await button(page, "重新分析").click();
  await button(page, "只改关键词").click();
  await button(page, "开始分析").click();
  await button(page, "查看建议").click({ timeout: 12000 });
  await expect(page.getByRole("checkbox")).toHaveCount(1);
  await expect(page.getByRole("checkbox", { name: "采纳寻访关键词" })).toBeVisible();
  await button(page, "放弃建议").click();
  await button(page, "确认放弃").click();
  await page.reload();
  await expect(button(page, "重新分析")).toBeVisible();
  await expect(page.getByText(/汽车零部件\s*\+?\s*量产导入/)).toHaveCount(0);
  await expect(page.getByText("VLA 真机部署", { exact: true })).toBeVisible();
});
test("单独采纳 JD，历史版本和原分析都保留", async ({ page }) => {
  await page.goto("#/positions/position-vla");
  await button(page, "AI 解析").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("checkbox", { name: "同时生成岗位 JD 修改建议" }).click();
  await button(dialog, "补充目标团队").click();
  await dialog.getByRole("textbox").fill("补充上海量产团队");
  await button(dialog, "开始解析").click();
  await button(page, "查看建议").click({ timeout: 12000 });
  await page.getByRole("checkbox", { name: "采纳岗位 JD" }).click();
  await button(page, "采纳 1 项").click();
  await expect(page.getByText("禾序自动化", { exact: true })).toHaveCount(0);
  await tab(page, "岗位信息").click();
  await expect(page.getByText("有跨团队项目交付和复盘经验优先。", { exact: true })).toBeVisible();
  await button(page, "版本历史").click();
  await expect(dialog.getByText("v4 · 当前版本", { exact: true }).first()).toBeVisible();
  await dialog.getByText("v3", { exact: true }).click();
  await expect(dialog.getByText("有跨团队项目交付和复盘经验优先。", { exact: true })).toHaveCount(0);
});
test("分析与岗位一起保存；离开、校对和再次打开不重算", async ({ page }) => {
  await start(page);
  await button(page, "返回岗位列表").click();
  await button(page, "解析记录").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: /查看进度|继续创建/ }).click();
  await page.reload();
  await expect(button(page, "创建岗位")).toBeVisible({ timeout: 12000 });
  await page.getByRole("textbox", { name: /岗位名称/ }).fill("机器人操作技术专家");
  await tab(page, "招聘分析").click();
  await expect(page.getByText("上游输入", { exact: true })).toBeVisible();
  await button(page, "编辑解析").click();
  await page
    .getByRole("dialog")
    .getByRole("textbox", { name: "岗位定位", exact: true })
    .fill("按产线节拍验证算法效果");
  await button(page, "保存修改").click();
  await page.reload();
  await expect(page.getByText("按产线节拍验证算法效果")).toBeVisible();
  await expect(page.getByText(/需更新|重新计算|资料已修改/)).toHaveCount(0);
  await button(page, "创建岗位").click();
  await expect(page.getByRole("heading", { name: "机器人操作技术专家", exact: true })).toBeVisible();
  await tab(page, "招聘分析").click();
  await page.reload();
  await expect(page.getByText("按产线节拍验证算法效果")).toBeVisible();
  await page.goto("#/positions");
  await expect(page.getByText("机器人操作技术专家", { exact: true })).toHaveCount(1);
  await expect(button(page, "解析记录")).toHaveCount(0);
});

test("停止、失败与重试不会创建岗位", async ({ page }) => {
  await start(page);
  await button(page, "停止解析").click();
  await button(page.getByRole("dialog"), "确认停止").click();
  await expect(page.getByText("已停止解析")).toBeVisible();
  await start(page, "调研失败");
  await expect(button(page, "重试")).toBeVisible();
  await button(page, "重试").click();
  await expect(button(page, "创建岗位")).toBeVisible({ timeout: 12000 });
  await button(page, "返回岗位列表").click();
  await button(page, "解析记录").click();
  await expect(page.getByRole("dialog").getByText("已停止")).toBeVisible();
  await button(page, "暂时收起").click();
  await button(page.getByRole("dialog"), "关闭").click();
  await expect(button(page, "解析记录")).toHaveCount(0);
  await page.goto("#/positions/new?mode=agent");
  await button(page, "解析记录").click();
  await button(page, "继续创建").click();
  await expect(button(page, "创建岗位")).toBeVisible();
});

for (const width of [1440, 390])
  test("重新分析仅采纳选定项 " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto("#/positions/position-vla?profile=analysis");
    await button(page, "重新分析").click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("textbox").fill("只补充上海的量产团队，接受汽车零部件背景，不改 JD");
    await button(dialog, "开始分析").click();
    await page.reload();
    await button(page, "查看建议").click({ timeout: 12000 });
    await expect(page.getByRole("checkbox")).toHaveCount(2);
    await page.getByRole("checkbox", { name: "采纳建议挖猎的公司" }).click();
    await button(page, "采纳 1 项").click();
    await page.reload();
    await expect(page.getByText("禾序自动化", { exact: true })).toBeVisible();
    await expect(page.getByText(/自动驾驶决策团队有闭环验证经验/)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  });
