import { mkdir } from "node:fs/promises";
import { expect, test } from "@playwright/test";

// Content nobody designed a page for must still get the question, the confirmation and the details on the right.
const out = process.env.GENERIC_TASK_CAPTURE_DIR;
const input = (page) => page.getByRole("textbox", { name: "任务对话输入" });
const card = (page) => page.getByRole("region", { name: "本次操作确认" });
const question = (page) => page.locator(".s2-task-question");
const side = (page) => page.locator("#research-result");
const settle = async (page) => {
  for (let i = 0; i < 6; i++) await page.clock.runFor(4_000);
  await expect(page.locator("[data-output-busy=true]")).toHaveCount(0);
};
const open = async (page, route) => { await page.goto(route); await settle(page); };
const send = async (page, text) => {
  await expect(input(page)).toBeEnabled();
  await input(page).fill(text);
  await input(page).press("Enter");
  await settle(page);
};
const shot = async (page, name) => {
  if (!out) return;
  await mkdir(out, { recursive: true });
  await page.screenshot({ path: `${out}/${name}-${page.viewportSize().width}.png`, animations: "disabled" });
};

test.beforeEach(async ({ page }) => {
  page.__errors = [];
  page.on("pageerror", (error) => page.__errors.push(error.message));
  await page.clock.install();
  if (process.env.GENERIC_TASK_WIDTH) await page.setViewportSize({ width: Number(process.env.GENERIC_TASK_WIDTH), height: 844 });
});
test.afterEach(async ({ page }) => expect(page.__errors).toEqual([]));

test("单条内容只打字：回答、修改、放弃、恢复、确认", async ({ page }) => {
  await open(page, "#/tasks/task-generic");
  await send(page, "面试官是谁？");
  await expect(page.locator(".s2-task-timeline")).toContainText("面试官目前写的是“周工（算法团队）”");
  await expect(question(page)).toBeVisible();
  await shot(page, "question");
  await send(page, "第二个");
  await expect(question(page)).toHaveCount(0);
  for (const text of ["操作：保存面试记录", "面试轮次：技术二面", "面试时间：2026-12-23 14:00", "面试结论：通过，建议进入下一轮", "下一步：本周内约下一轮时间"])
    await expect(card(page)).toContainText(text);
  await send(page, "面试官改成李工");
  await expect(card(page)).toContainText("面试官：李工");
  await expect(card(page)).toContainText("刚调整");
  await shot(page, "confirm");
  await page.getByRole("button", { name: "查看详细内容", exact: true }).click();
  for (const text of ["技术二面", "李工", "通过，建议进入下一轮", "本周内约下一轮时间"]) await expect(side(page)).toContainText(text);
  await side(page).getByRole("button", { name: "关闭结果" }).click();
  await send(page, "不用");
  await expect(card(page)).toHaveCount(0);
  await send(page, "好的");
  await expect(card(page)).toHaveCount(0);
  await expect(page.locator(".s2-task-timeline")).not.toContainText("已执行：");
  await send(page, "确认执行");
  await expect(card(page)).toContainText("面试官：李工");
  await expect(page.locator(".s2-task-timeline")).not.toContainText("已执行：");
  await send(page, "是");
  await expect(card(page)).toHaveCount(0);
  await expect(page.locator(".s2-task-timeline")).toContainText("已执行：保存面试记录");
});

test("暂不回答：没有的内容写明不写入", async ({ page }) => {
  await open(page, "#/tasks/task-generic");
  await send(page, "先跳过");
  await expect(card(page)).toContainText("面试轮次：未注明，这一项不写入");
});

test("多条内容：多选、增减、指明哪一项再改", async ({ page }) => {
  await open(page, "#/tasks/task-generic?state=batch");
  await question(page).getByText("主营方向", { exact: true }).click();
  await question(page).getByText("研发地点", { exact: true }).click();
  await question(page).getByRole("button", { name: "提交回答" }).click();
  await settle(page);
  await expect(card(page)).toContainText("更新公司资料（3 项）");
  await expect(card(page)).not.toContainText("团队规模");
  await expect(card(page)).toContainText("这 1 项这次不会改动");
  await send(page, "去掉穹顶智能");
  await expect(card(page)).toContainText("更新公司资料（2 项）");
  await send(page, "研发地点改成杭州");
  await expect(page.locator(".s2-task-timeline")).toContainText("要改哪一项的研发地点？");
  await expect(card(page)).toContainText("北京、苏州");
  await send(page, "星澜机器人的研发地点改成杭州");
  await expect(card(page)).toContainText("研发地点 杭州");
  await expect(card(page)).toContainText("研发地点 深圳");
});

test("右侧详情：跟随新版、旧版标明、来源证据只列实际来源", async ({ page }) => {
  await open(page, "#/tasks/task-generic?state=batch");
  await send(page, "都要");
  await page.getByRole("button", { name: "查看详细内容（3）" }).click();
  await expect(side(page)).toContainText("公司资料补充");
  await expect(side(page)).toContainText("团队规模");
  await shot(page, "details");
  await side(page).getByRole("button", { name: "查看上一版结果" }).click();
  await expect(side(page)).toContainText("历史快照");
  await send(page, "去掉团队规模");
  await expect(side(page)).not.toContainText("历史快照");
  await expect(side(page)).not.toContainText("团队规模");
  await side(page).getByRole("button", { name: /星澜机器人/ }).click();
  await expect(side(page)).toContainText("双臂操作与工业装配");
  await side(page).getByRole("button", { name: /返回/ }).click();
  await expect(side(page)).toContainText("拓界机器人");
  await side(page).getByRole("button", { name: "关闭结果" }).click();
  await page.getByRole("button", { name: "查看来源证据" }).click();
  await expect(page.getByRole("complementary", { name: "当前检查内容" })).toContainText("公司官网");
});

test("刷新后待确认的内容还在；仅分析模式不执行", async ({ page }) => {
  await open(page, "#/tasks/task-generic");
  await send(page, "技术一面");
  await page.reload();
  await settle(page);
  await expect(card(page)).toContainText("面试轮次：技术一面");
  await page.locator(".s2-composer [aria-haspopup=listbox]").click();
  await page.getByRole("option", { name: /仅分析/ }).click();
  await send(page, "是");
  await expect(page.locator(".s2-task-timeline")).toContainText("当前是仅分析，没有执行");
  await expect(page.locator(".s2-task-timeline")).not.toContainText("已执行：");
});
