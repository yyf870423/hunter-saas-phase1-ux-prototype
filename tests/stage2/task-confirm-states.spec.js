import { expect, test } from "@playwright/test";

const out = process.env.TASK_CONFIRM_CAPTURE_DIR || "artifacts/task-confirm-states";
const input = (page) => page.getByRole("textbox", { name: "任务对话输入" });
const card = (page) => page.getByRole("region", { name: "本次操作确认" });
const replies = (page) => page.locator(".s2-hunter-reply");
const shot = (page, name) => page.screenshot({ path: `${out}/${page.viewportSize().width}-${name}.png` });
// One demo turn takes 12 seconds, then the reply streams in.
const settle = async (page) => { for (let i = 0; i < 8; i += 1) await page.clock.runFor(3000); };
const send = async (page, text) => { await input(page).fill(text); await input(page).press("Enter"); await settle(page); };
const open = async (page, route) => { await page.goto(`#${route}`); await settle(page); await expect(input(page)).toBeEnabled(); };
// Nothing is stored until the first write, so an untouched position reads as empty.
const position = (page) => page.evaluate(() =>
  JSON.parse(localStorage.getItem("hunter-opportunity-lifecycle-v1") || "null")?.positions.find((item) => item.id === "position-hand") || { salary: "" });

test.describe.configure({ timeout: 90000 });
test.beforeEach(async ({ page }) => {
  page.__errors = [];
  page.on("pageerror", (error) => page.__errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") page.__errors.push(message.text()); });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.clock.install();
});
test.afterEach(async ({ page }) => { expect(page.__errors).toEqual([]); });

test("追问和不明确的回复不影响待确认内容，调整后按新版确认，再处理下一项", async ({ page }) => {
  await open(page, "/tasks/task-update-position");
  await expect(card(page)).toHaveCount(1);
  await expect(card(page)).toContainText("年薪：未填写 → 90–120 万");
  await expect(card(page)).toContainText("处理完这一项后，还有 1 项待确认：按新要求重新匹配人选。");
  await shot(page, "1-待确认并有下一项");

  await send(page, "这个岗位现在的年薪是多少？");
  await expect(replies(page).last()).toContainText("年薪还没有填写");
  await expect(card(page)).toHaveCount(1);
  await expect(card(page).getByRole("button", { name: "保存修改" })).toBeEnabled();
  await shot(page, "2-追问后卡片保留");

  for (const [text, reply] of [["行吧，那就先这样", "还没有执行"], ["等一下", "先不执行"], ["帮我再找五个候选人", "这条要求会单独处理"]]) {
    await send(page, text);
    await expect(replies(page).last()).toContainText(reply);
    await expect(card(page).getByRole("button", { name: "保存修改" })).toBeEnabled();
  }

  await send(page, "确认，但年薪改成100-130万");
  await expect(card(page)).toContainText("年薪：未填写 → 100–130 万刚调整");
  await expect(card(page).getByText("刚调整")).toHaveCount(1);
  await shot(page, "3-调整后的新版");

  await send(page, "没问题");
  await expect(replies(page).last()).toContainText("年薪：未填写 → 100–130 万");
  await expect(card(page)).toHaveCount(1);
  await expect(card(page)).toContainText("按新要求重新匹配人选？");
  await expect(card(page)).not.toContainText("还有 1 项待确认");
  expect(await position(page)).toMatchObject({ salary: "100-130", location: "深圳 / 上海" });
  await shot(page, "4-保存后出现下一项");

  await card(page).getByRole("button", { name: "开始匹配" }).click();
  await settle(page);
  await expect(replies(page).last()).toContainText("已开始按新要求匹配人选");
  await expect(card(page)).toHaveCount(0);
  await page.reload();
  await expect(page.getByText("已开始按新要求匹配人选")).toBeVisible();
  await expect(card(page)).toHaveCount(0);
  await page.getByRole("link", { name: "查看岗位", exact: true }).click();
  await expect(page.getByText("100-130").first()).toBeVisible();
});

test("资料已变化时不覆盖，核对三列后才保存", async ({ page }) => {
  await open(page, "/tasks/task-update-position?state=changed");
  await card(page).getByRole("button", { name: "保存修改" }).click();
  await settle(page);
  await expect(replies(page).last()).toContainText("没有保存");
  await expect(card(page)).toContainText("资料已变化");
  await expect(card(page).getByRole("row", { name: /年薪/ })).toContainText("未填写80–110 万90–120 万");
  expect(await position(page)).toMatchObject({ salary: "80-110", location: "深圳" });
  await shot(page, "5-资料已变化");
  await card(page).getByRole("button", { name: "仍按我的修改保存" }).click();
  await settle(page);
  await expect(replies(page).last()).toContainText("年薪：80–110 万 → 90–120 万");
  expect(await position(page)).toMatchObject({ salary: "90-120", location: "深圳 / 上海" });
});

test("资料已变化后只保留其中一处修改", async ({ page }) => {
  await open(page, "/tasks/task-update-position?state=changed");
  await send(page, "确认");
  await send(page, "年薪按现在的");
  await expect(card(page)).toContainText("工作地点：深圳 → 深圳、上海");
  await expect(card(page)).not.toContainText("年薪：");
  await send(page, "好的");
  expect(await position(page)).toMatchObject({ salary: "80-110", location: "深圳 / 上海" });
});

test("断网后先核对，已保存的不重复执行", async ({ page }) => {
  await open(page, "/tasks/task-update-position?state=checking");
  await card(page).getByRole("button", { name: "保存修改" }).click();
  for (let i = 0; i < 26 && !(await card(page).getByText("正在核对", { exact: true }).count()); i += 1) await page.clock.runFor(500);
  await expect(card(page)).toContainText("核对结束前不会重复执行");
  await expect(card(page).getByRole("button")).toHaveCount(0);
  await expect(page.locator(".s2-task-input-badge").filter({ visible: true })).toHaveCount(2);
  const version = (await position(page)).version;
  await shot(page, "6-正在核对");
  await settle(page);
  await expect(replies(page).last()).toContainText("已核对，刚才的修改已经保存，没有重复执行");
  expect((await position(page)).version).toBe(version);
});

test("核对不到结果时可再次核对，确认没有保存后才能重新提交", async ({ page }) => {
  await open(page, "/tasks/task-update-position?state=checking-missing");
  await card(page).getByRole("button", { name: "保存修改" }).click();
  await settle(page);
  await expect(card(page)).toContainText("暂时无法核对是否已完成");
  await expect(page.getByText("等待再次核对", { exact: true })).toBeVisible();
  await expect(card(page).getByRole("button")).toHaveCount(1);
  await shot(page, "7-暂时无法核对");
  await send(page, "确认");
  await expect(replies(page).last()).toContainText("核对结束前不会再次保存");
  expect((await position(page)).salary).toBe("");
  await page.reload();
  await settle(page);
  await card(page).getByRole("button", { name: "再次核对" }).click();
  await settle(page);
  await expect(card(page)).toContainText("已核对，上次提交没有保存，可以重新确认。");
  await shot(page, "8-核对后没有保存");
  await card(page).getByRole("button", { name: "保存修改" }).click();
  await settle(page);
  await expect(replies(page).last()).toContainText("岗位资料已保存");
  expect((await position(page)).salary).toBe("90-120");
});

test("仅分析模式打字确认不写入，内容保留", async ({ page }) => {
  await open(page, "/tasks/task-update-position");
  await page.getByRole("button", { name: /执行前确认/ }).last().click();
  await page.getByText("仅分析", { exact: true }).last().click();
  await expect(card(page).getByRole("button", { name: "保存修改" })).toBeDisabled();
  await send(page, "确认");
  await expect(replies(page).last()).toContainText("当前是仅分析，没有执行");
  await expect(card(page)).toHaveCount(1);
  expect((await position(page)).salary).toBe("");
});

test("放弃修改时下一项一起取消，说明原因后可以接着改", async ({ page }) => {
  await open(page, "/tasks/task-update-position");
  await card(page).getByRole("button", { name: "保留原内容" }).click();
  await settle(page);
  await expect(replies(page).last()).toContainText("重新匹配也不再进行");
  await expect(card(page)).toHaveCount(0);
  await shot(page, "11-拒绝后可以接着改");
  await send(page, "年薪太高了，改成80到100万");
  await expect(card(page)).toContainText("年薪：未填写 → 80–100 万刚调整");
  await expect(card(page)).toContainText("还有 1 项待确认");
  expect((await position(page)).salary).toBe("");
});

test("处理途中重新演示会取消上一次点击，不会误保存", async ({ page }) => {
  await open(page, "/tasks/task-update-position");
  await card(page).getByRole("button", { name: "保存修改" }).click();
  await page.clock.runFor(2000);
  await page.getByRole("button", { name: "重新演示" }).click();
  await settle(page);
  await expect(card(page).getByRole("button", { name: "保存修改" })).toBeEnabled();
  await expect(page.getByText("岗位资料已保存")).toHaveCount(0);
  expect((await position(page)).salary).toBe("");
});

test("批量推进标出不能改的人，补充原因后一起保存，并逐人给出结果", async ({ page }) => {
  await open(page, "/tasks/position-vla?state=pipeline-check");
  await input(page).press("Enter");
  await settle(page);
  await expect(card(page)).toContainText("先保存其余 2 位的阶段调整？");
  await expect(card(page)).toContainText("周明远：改为“已落选”要写明原因");
  await expect(card(page)).toContainText("李明：候选人库里没有找到这个人");
  await expect(card(page).getByRole("button", { name: "保存其余 2 位" })).toBeEnabled();
  await shot(page, "9-批量里有人不能改");
  await send(page, "周明远是薪资没谈拢");
  await expect(card(page)).toContainText("周明远：一面 → 已落选刚调整");
  await expect(card(page)).toContainText("这 1 位这次不会改动");
  await card(page).getByRole("button", { name: "保存其余 3 位" }).click();
  await settle(page);
  const result = replies(page).last();
  await expect(result).toContainText("写入 2 条推进记录");
  await expect(result).toContainText("没有改动 2 位");
  await expect(result).toContainText("梁辰：确认前刚被改到已入职，保持现在的阶段");
  await expect(result).toContainText("李明：候选人库里没有找到这个人");
  await shot(page, "10-逐人结果");
  // Opening the scene again starts from the same stages, and typing the button text confirms the same card.
  await page.reload();
  await settle(page);
  await input(page).press("Enter");
  await settle(page);
  await expect(card(page)).toContainText("梁辰：二面 → 谈薪");
  await send(page, "保存其余 2 位");
  await expect(replies(page).last()).toContainText("写入 1 条推进记录");
  await expect(replies(page).last()).toContainText("没有改动 3 位");
});

test("手机宽度下五种状态不溢出", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const fits = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await open(page, "/tasks/task-update-position?state=changed");
  await card(page).scrollIntoViewIfNeeded();
  await shot(page, "1-待确认并有下一项");
  await fits();
  await send(page, "确认");
  await card(page).scrollIntoViewIfNeeded();
  await shot(page, "5-资料已变化");
  await fits();
  await open(page, "/tasks/position-vla?state=pipeline-check");
  await input(page).press("Enter");
  await settle(page);
  await card(page).scrollIntoViewIfNeeded();
  await shot(page, "9-批量里有人不能改");
  await fits();
});
