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
    // 宽屏三栏并排、窄屏上下排列，都不能互相压住，正文也不能超出自己的卡片。
    const stages = await rects(page.locator(".pv-stage"));
    const texts = await rects(page.locator(".pv-stage > p"));
    expect(stages).toHaveLength(3);
    for (const i of [0, 1])
      expect(
        stages[i].right <= stages[i + 1].left || stages[i].bottom <= stages[i + 1].top,
      ).toBeTruthy();
    stages.forEach((stage, i) => {
      expect(texts[i].bottom).toBeLessThanOrEqual(stage.bottom);
      expect(texts[i].right).toBeLessThanOrEqual(stage.right);
    });
    const [order, reason, appeal] = await rects(difficulty.locator(".s4-field-group-body h3"));
    // 中等宽度时难点和吸引力并列在核实顺序右侧，其余宽度同列对齐。
    expect(reason.left).toBe(appeal.left);
    if (width === 1030) expect(order.right).toBeLessThanOrEqual(reason.left);
    else expect(order.left).toBe(reason.left);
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
  const section = page.locator(".pv-strategy");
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
    .filter({ has: page.getByRole("heading", { name: "寻访路线", exact: true }) });
  const dialog = page.getByRole("dialog");
  const terms = dialog.getByRole("textbox", { name: "关键词", exact: true });
  await button(section, "编辑关键词").click();
  await expect(terms).toHaveCount(3);
  await expect(dialog.getByRole("heading", { level: 3 })).toHaveText(["先这样搜", "人选太少", "再扩一层"]);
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
  await button(section, "复制：" + query).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(query);
  await button(section, "编辑关键词").click();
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
  await expect(page.getByRole("checkbox", { name: "采纳寻访策略与关键词" })).toBeVisible();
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
    await expect(page.getByText("闭环验证经验可迁移，仍要核实机械臂控制和真机部署。")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  });

test("默认精简，单独和全部展开收起，展开后能看到完整分析", async ({ page }) => {
  await page.goto("#/positions/position-vla?profile=analysis");
  const short = page.getByText("产品给出场景和节拍目标，硬件说明传感器与接口限制。", { exact: true });
  const full = page.getByText("产品负责人给出任务场景和节拍目标，硬件团队明确传感器与控制接口的限制。");
  const route = page.getByRole("heading", { name: "去哪里找，怎么搜", exact: true });
  await expect(short).toBeVisible();
  await expect(full).toHaveCount(0);
  await button(page, "展开岗位解析全文").click();
  await expect(full).toBeVisible();
  await expect(route).toHaveCount(0);
  await button(page, "展开全部").click();
  await expect(route).toBeVisible();
  await expect(page.locator('.pf-reveal[aria-expanded="false"]')).toHaveCount(0);
  await expect(page.locator(".pf-reveal")).toHaveCount(6);
  await button(page, "收起全部").click();
  await expect(short).toBeVisible();
  await expect(page.locator('.pf-reveal[aria-expanded="true"]')).toHaveCount(0);
});
test("关键词按寻访路线增减，保存后仍在原路线里", async ({ page }) => {
  await page.goto("#/positions/position-vla?profile=analysis");
  const dialog = page.getByRole("dialog");
  const group = (name) =>
    dialog.locator("section").filter({ has: page.getByRole("heading", { name, exact: true }) });
  await button(page, "编辑关键词").click();
  const wider = group("人选太少");
  await button(wider, "添加组合").click();
  await wider.getByRole("textbox", { name: "关键词", exact: true }).last().fill("示教 遥操作");
  await button(dialog, "保存修改").click();
  await expect(dialog.getByText("请填写每组关键词的寻访目的。")).toBeVisible();
  await wider.getByRole("textbox", { name: "寻访目的" }).last().fill("核实示教数据由谁采集。");
  await button(dialog, "保存修改").click();
  await page.reload();
  const route = (team) => page.locator(".pf-route").filter({ hasText: team });
  await expect(route("做过示教和真机验证的机械臂团队").locator(".pf-query")).toHaveCount(2);
  await expect(route("做过示教和真机验证的机械臂团队")).toContainText("核实示教数据由谁采集。");
  await expect(route("机器人厂商的操作策略团队").locator(".pf-query")).toHaveCount(1);
  await expect(route("自动驾驶决策规划团队")).toContainText("决策规划 闭环验证");
});
test("公司缺项不能保存，依据里可以查看公司资料或发起梳理", async ({ page }) => {
  await page.goto("#/positions/position-vla?profile=analysis");
  const section = page
    .locator(".s4-field-group")
    .filter({ has: page.getByRole("heading", { name: "建议挖猎的公司", exact: true }) });
  const dialog = page.getByRole("dialog");
  await button(section, "编辑").click();
  await dialog.getByRole("textbox", { name: "推荐理由" }).first().fill(" ");
  await button(dialog, "保存修改").click();
  await expect(dialog.getByText("请填全公司、目标团队和推荐理由，或移除空白公司。")).toBeVisible();
  await button(dialog, "取消").click();
  await button(section, "查看依据").first().click();
  await expect(button(dialog, "查看公司资料")).toBeVisible();
  await button(dialog, "发起梳理").click();
  await expect(page.getByText("梳理灵跃科技的组织结构（部门 / 关键岗位 / 任职人）")).toBeVisible();
  await page.goBack();
  await expect(section).toBeVisible();
  // 没有公司档案的，只看依据。
  await button(section, "查看依据").nth(1).click();
  await expect(dialog.getByText("建议核实")).toBeVisible();
  await expect(button(dialog, "查看公司资料")).toHaveCount(0);
});
test("招聘要求建议逐条采纳，确认后才进入已确认招聘要求", async ({ page }) => {
  const dialog = page.getByRole("dialog");
  // 先保存一次分析，让示例状态落到本地，再换成带编号要求的 JD。
  await page.goto("#/positions/position-vla?profile=analysis");
  await button(page, "编辑解析").click();
  await button(dialog, "保存修改").click();
  await page.goto("#/positions/position-vla?tab=profile");
  await expect(button(page, "编辑 JD")).toBeVisible();
  await page.evaluate(() => {
    const key = "hunter-opportunity-lifecycle-v1";
    const state = JSON.parse(localStorage.getItem(key));
    state.positions.find((item) => item.id === "position-vla").jd =
      "岗位职责\n负责操作策略研发与真机部署。\n\n任职要求\n1. 做过真机抓取项目\n2. 能带队完成现场验收";
    localStorage.setItem(key, JSON.stringify(state));
  });
  await page.reload();
  await button(page, "AI 解析").click();
  await button(dialog, "开始解析").click();
  await button(page, "查看建议").click({ timeout: 12000 });
  await expect(page.getByText("采纳后仍需确认，不直接成为硬性要求。")).toHaveCount(2);
  await page.getByRole("checkbox", { name: "招聘要求建议 · 做过真机抓取项目" }).click();
  await button(page, "采纳 1 项").click();
  await tab(page, "岗位信息").click();
  const confirmed = page.locator(".s4-confirmed-requirements");
  await expect(confirmed.getByText("做过真机抓取项目", { exact: true })).toHaveCount(0);
  await button(page, "AI 解析").click();
  await expect(dialog.getByText("待确认招聘要求")).toBeVisible();
  await expect(dialog.getByText("能带队完成现场验收", { exact: true })).toHaveCount(0);
  await button(dialog, "确认").click();
  await expect(dialog.getByText("待确认招聘要求")).toHaveCount(0);
  await button(dialog, "取消").click();
  await page.reload();
  await expect(confirmed.getByText("做过真机抓取项目", { exact: true })).toBeVisible();
});
