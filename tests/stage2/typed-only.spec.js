import { mkdir } from "node:fs/promises";
import { expect, test } from "@playwright/test";

// Every task that waits for the user must be able to go on with the input box alone. No card is ever clicked here.
const out = process.env.TYPED_ONLY_CAPTURE_DIR;
const input = (page) => page.getByRole("textbox", { name: "任务对话输入" });
const card = (page) => page.getByRole("region", { name: /本次操作确认|本次业务选择/ }).last();
const send = async (page, text) => {
  await expect(input(page)).toBeEnabled();
  await input(page).fill(text);
  await input(page).press("Enter");
  for (let i = 0; i < 6; i++) await page.clock.runFor(4_000);
  await expect(page.locator("[data-output-busy=true]")).toHaveCount(0);
};
const open = async (page, route) => {
  await page.goto(route);
  for (let i = 0; i < 6; i++) await page.clock.runFor(4_000);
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
  if (process.env.TYPED_ONLY_WIDTH) await page.setViewportSize({ width: Number(process.env.TYPED_ONLY_WIDTH), height: 844 });
});
test.afterEach(async ({ page }) => expect(page.__errors).toEqual([]));

test("单选和导入确认：说选项、追问、改主意、确认", async ({ page }) => {
  await open(page, "#/tasks/position-vla?state=candidate-ingestion");
  const question = page.locator(".s2-task-question");
  await send(page, "匹配哪些岗位？");
  await expect(question).toContainText("单选");
  await send(page, "第二个");
  await expect(card(page)).toContainText("匹配全部 8 个招聘中岗位");
  await expect(page.locator(".s2-user-message").filter({ hasText: "第二个" })).toBeVisible();
  await send(page, "这里面有重复的人吗？");
  await expect(card(page)).toContainText("匹配全部 8 个招聘中岗位");
  await send(page, "还是只写入吧，先不匹配");
  await expect(card(page)).toContainText("仅写入候选人资产");
  await shot(page, "ingestion");
  await send(page, "没问题");
  await expect(page.locator(".s2-timeline")).toContainText("本版本地演示范围已确认");
  await expect(page.getByText("已点击")).toHaveCount(0);
});

test("单选可以说跳过", async ({ page }) => {
  await open(page, "#/tasks/position-vla?state=candidate-ingestion");
  await send(page, "先跳过");
  await expect(page.locator(".s2-task-question")).toContainText("暂不回答");
  await expect(page.locator(".s2-timeline")).toContainText("这批资料先不处理");
});

test("多选可以说几项，不清楚的话不替用户选", async ({ page }) => {
  await open(page, "#/tasks/mapping-embodied?state=gaps");
  await send(page, "先核实身份和汇报关系");
  await expect(page.locator(".s2-task-question")).toContainText("已回答");
  await expect(page.locator(".s2-decision-thread").last()).toContainText("任职人身份、团队与汇报关系");
  await expect(page.locator(".s2-decision-thread").last().locator(".s2-user-message")).toContainText("先核实身份和汇报关系");
  await shot(page, "multiple");
});

test("岗位储备：追问、减人、加人、说别的事，最后确认", async ({ page }) => {
  await open(page, "#/tasks/position-vla?state=review");
  await send(page, "将85分以上的人加入岗位储备，但不要选择赵星羽");
  const before = await card(page).textContent();
  await send(page, "这批人什么时候能联系？");
  expect(await card(page).textContent()).toBe(before);
  await send(page, "看看银行背景的候选人");
  await expect(page.locator(".s2-decision-thread, .s2-timeline").last()).toContainText("不影响你先做别的");
  expect(await card(page).textContent()).toBe(before);
  await send(page, "赵星羽还是加上吧");
  await expect(card(page)).toContainText("赵星羽");
  await expect(card(page)).not.toContainText("赵星羽不在本次范围");
  await send(page, "去掉赵星羽");
  await expect(card(page)).toContainText("赵星羽不在本次范围");
  await shot(page, "reserve");
  await send(page, "嗯，可以");
  await expect(card(page)).toHaveCount(0);
  await expect(page.locator(".s2-timeline")).toContainText("已应用审核决定");
});

test("给候选人发邮件：改标题、减收件人、含糊时反问，说清楚才发送", async ({ page }) => {
  await open(page, "#/tasks/position-vla?state=review");
  await send(page, "给这几位候选人发邮件");
  const mail = page.getByRole("region", { name: "邮件发送确认" });
  await expect(mail).toBeVisible();
  await send(page, "主题改成“北京 VLA 负责人机会，想听听你的看法”");
  await expect(mail.getByLabel("主题")).toHaveValue("北京 VLA 负责人机会，想听听你的看法");
  await send(page, "不要发给周明远");
  await expect(mail.getByLabel("收件人")).not.toHaveValue(/qiongding/);
  await send(page, "嗯");
  await expect(page.locator(".s2-timeline")).toContainText("邮件还没有发出。要发送的话");
  await expect(page.getByText("邮件还没有发出。要发送的话")).toBeInViewport();
  await shot(page, "email");
  await send(page, "发吧");
  await expect(mail).toHaveCount(0);
  await expect(page.locator(".s2-timeline")).toContainText("等待 2 位候选人回复邮件");
});

test("客户开发：入库、核实联系人、建档、发邮件全程只打字", async ({ page }) => {
  await open(page, "#/tasks/client-xinglan");
  await expect(card(page)).toContainText("招聘机会");
  await send(page, "这家公司最近融资了吗？");
  await expect(card(page)).toContainText("招聘机会");
  await send(page, "可以，入库吧");
  await expect(card(page)).toContainText("是否继续核实招聘联系人");
  await send(page, "继续吧");
  await expect(page.getByRole("button", { name: "查看联系人结果", exact: true })).toBeVisible();
  await send(page, "保存陈雨、周琪为联系人");
  await expect(card(page)).toContainText("陈雨、周琪");
  await send(page, "周琪先不要");
  await expect(card(page)).not.toContainText("周琪");
  await shot(page, "client-contacts");
  await send(page, "好的");
  const mail = page.getByRole("region", { name: "邮件发送确认" });
  await expect(mail).toBeVisible();
  await send(page, "确认发送");
  await expect(mail).toHaveCount(0);
  await expect(page.locator(".s2-timeline")).toContainText("等待陈雨回复招聘合作邮件");
  await shot(page, "client-sent");
});

test("人才地图：追问不丢草稿，确认后保存", async ({ page }) => {
  await open(page, "#/tasks/mapping-embodied?state=gaps");
  await send(page, "保存当前人才地图");
  await expect(card(page)).toContainText("保留未知任职人");
  await send(page, "会覆盖我手工改过的内容吗？");
  await expect(card(page)).toContainText("保留未知任职人");
  await send(page, "行，保存吧");
  await expect(page.getByRole("heading", { name: "人才地图已更新", exact: true })).toBeVisible();
});

test("创建岗位：追问后仍能确认", async ({ page }) => {
  await open(page, "#/tasks/task-create-position?state=position-ingestion");
  await expect(card(page)).toBeVisible();
  await send(page, "等一下");
  await expect(card(page)).toBeVisible();
  await send(page, "确认创建岗位");
  await expect(page.locator(".s2-task-timeline")).toContainText("请回复新的名称");
  await send(page, "岗位名称：具身智能 VLA 算法负责人（深圳）");
  await expect(card(page)).toContainText("（深圳）");
  await send(page, "可以，创建吧");
  await expect(card(page)).toHaveCount(0);
  await expect(page.getByRole("link", { name: /查看岗位|打开岗位|（深圳）/ }).first()).toBeVisible();
  await shot(page, "position-create");
});

test("周期计划：平常说法改时间，再确认创建", async ({ page }) => {
  await open(page, "#/new?state=periodic");
  await expect(card(page)).toBeVisible();
  await send(page, "改成每周三上午10点");
  await expect(card(page)).toContainText("每周三 10:00");
  await send(page, "时间改到下午3点半");
  await expect(card(page)).toContainText("每周三 15:30");
  await shot(page, "periodic");
  await send(page, "就这样");
  await expect(page).toHaveURL(/tasks\/periodic\?selected=/);
});

test("新任务目标不明确时，可以打字回答选择题", async ({ page }) => {
  await open(page, "#/new?state=clarify");
  await send(page, "持续跟踪，顺便找联系人");
  await expect(page).not.toHaveURL(/state=clarify/);
});

test("周期运行：不要合并、追问、确认", async ({ page }) => {
  await open(page, "#/tasks/periodic?view=runs&run=run-position-waiting");
  await send(page, "不要合并，是两个人");
  await expect(card(page)).toContainText("本次判断：保留为不同人物");
  await expect(page.locator(".s2-user-message").filter({ hasText: "不要合并，是两个人" })).toBeVisible();
  await send(page, "这两份资料分别是哪天的？");
  await expect(card(page)).toContainText("本次判断：保留为不同人物");
  await expect(card(page)).toBeInViewport();
  await shot(page, "identity");
  await send(page, "好");
  await expect(page.locator(".s2-run-timeline")).toContainText("决定已经写入这一轮");
});

test("正式岗位找人：加减名单后确认", async ({ page }) => {
  await open(page, "#/new?positionId=position-vla");
  await send(page, "为当前岗位整理人选，不要联系。");
  await expect(page.locator(".s2-task-timeline")).toContainText("人选结果已整理");
  await send(page, "将林昊、赵星羽加入岗位储备");
  await expect(card(page)).toContainText("赵星羽");
  await send(page, "不要赵星羽了");
  await expect(card(page)).not.toContainText("赵星羽");
  await send(page, "可以");
  await expect(card(page)).toHaveCount(0);
});

test("从洞察进来处理：发邮件前可以改，说清楚才发出", async ({ page }) => {
  await open(page, "#/tasks/periodic?view=runs&run=run-startups-success&quote=signal-cloudchip");
  await send(page, "给他们发封邮件问问");
  await expect(card(page)).toContainText("收件人");
  await send(page, "语气再客气一点");
  await expect(card(page)).toContainText("修改要求：语气再客气一点");
  await send(page, "行");
  await expect(page.locator(".s2-run-timeline")).toContainText("邮件还没有发出。要发送的话");
  await expect(card(page)).toBeInViewport();
  await shot(page, "insight-email");
  await send(page, "确认发送");
  await expect(page.locator(".s2-run-timeline")).toContainText("已发出，这条洞察已标记");
});

test("从洞察进来处理：更新资料的草稿不会因为追问而作废", async ({ page }) => {
  await open(page, "#/tasks/periodic?view=runs&run=run-candidate-partial&quote=signal-chensong");
  await send(page, "更新一下他的资料");
  await send(page, "他是什么时候换的工作？");
  await send(page, "可以，保存吧");
  await expect(page.locator(".s2-run-timeline")).toContainText("已写入，这条洞察已标记");
});

// Declining closes the card. “好的” afterwards only acknowledges it; naming the operation brings it back.
const closed = async (page) => {
  await expect(page.locator(".s2-execution-approval")).toHaveCount(0);
  await expect(page.locator(".s2-agent-work").filter({ hasText: "等待你的确认" })).toHaveCount(0);
};

test("说了不用：核实联系人的卡片收起，离开再回来也不出现", async ({ page }) => {
  await open(page, "#/tasks/client-xinglan");
  await send(page, "可以，入库吧");
  await expect(card(page)).toContainText("是否继续核实招聘联系人");
  await send(page, "不用");
  await closed(page);
  await expect(page.locator(".s2-timeline")).toContainText("好的，这次先不核实联系人，招聘机会已保留。");
  await shot(page, "declined-contacts");
  await send(page, "好的");
  await closed(page);
  await expect(page.getByRole("button", { name: "查看联系人结果", exact: true })).toHaveCount(0);
  await page.reload();
  for (let i = 0; i < 6; i++) await page.clock.runFor(4_000);
  await expect(page.locator(".s2-timeline")).toContainText("好的，这次先不核实联系人");
  await closed(page);
  await send(page, "继续核实联系人");
  await expect(page.getByRole("button", { name: "查看联系人结果", exact: true })).toBeVisible();
});

test("说了不用：邮件草稿只读保留，再要求发送时先重新核对", async ({ page }) => {
  await open(page, "#/tasks/position-vla?state=review");
  await send(page, "给这几位候选人发邮件");
  await send(page, "主题改成“北京 VLA 负责人机会”");
  await send(page, "先不发");
  const draft = page.getByRole("region", { name: "邮件草稿", exact: true });
  await expect(draft).toContainText("这次没有发送");
  await expect(draft.getByRole("button")).toHaveCount(0);
  await expect(draft.getByLabel("主题")).toHaveAttribute("readonly", "");
  await shot(page, "declined-email");
  await send(page, "好的");
  await expect(draft).toBeVisible();
  await send(page, "确认发送");
  const mail = page.getByRole("region", { name: "邮件发送确认" });
  await expect(mail.getByLabel("主题")).toHaveValue("北京 VLA 负责人机会");
  await expect(page.locator(".s2-timeline")).toContainText("已重新打开这封邮件，还没有发出");
  await mail.getByRole("button", { name: "暂不发送", exact: true }).click();
  await expect(draft).toBeVisible();
});

test("说了不用：导入范围和选择题一起收起，不会重新弹出", async ({ page }) => {
  await open(page, "#/tasks/position-vla?state=candidate-ingestion");
  await send(page, "第二个");
  await send(page, "不用");
  await closed(page);
  await expect(page.locator(".s2-task-question")).toHaveCount(0);
  await expect(page.locator(".s2-agent-work.is-working")).toHaveCount(0);
  await send(page, "好的");
  await closed(page);
  await send(page, "第一个");
  await expect(card(page)).toContainText("仅写入候选人资产");
});

test("说了不用：周期计划收起，改时间或说创建时重新核对", async ({ page }) => {
  await open(page, "#/new");
  await send(page, "每周一检查机器人公司的公开招聘变化");
  await send(page, "不用");
  await closed(page);
  await send(page, "好的");
  await closed(page);
  await send(page, "创建周期任务");
  await expect(card(page)).toContainText("创建这个周期任务");
  await expect(page).toHaveURL(/#\/new/);
  await card(page).getByRole("button", { name: "暂不创建", exact: true }).click();
  for (let i = 0; i < 6; i++) await page.clock.runFor(4_000);
  await closed(page);
  await send(page, "改成每周三上午10点");
  await expect(card(page)).toContainText("每周三 10:00");
});

test("说了不用之后回一句“好的”，不会写入招聘机会", async ({ page }) => {
  const count = () => page.evaluate(() => JSON.parse(localStorage.getItem("hunter-opportunity-lifecycle-v1")).opportunities.length);
  await open(page, "#/tasks/client-xinglan");
  await expect(card(page)).toContainText("招聘机会");
  const before = await count();
  await send(page, "先不入库");
  await send(page, "不用");
  await closed(page);
  await send(page, "好的");
  await closed(page);
  await expect(page.getByRole("link", { name: "查看招聘机会", exact: true })).toHaveCount(0);
  expect(await count()).toBe(before);
  await send(page, "确认入库");
  await expect(page.getByRole("link", { name: "查看招聘机会", exact: true })).toBeVisible();
});

test("邮件和入储备同时待确认：一句“好的”只确认后者，邮件不发出也不丢", async ({ page }) => {
  await open(page, "#/tasks/position-vla?state=review");
  await send(page, "给这几位候选人发邮件");
  await send(page, "85分以上的都加入储备");
  await expect(card(page)).toContainText("加入岗位储备");
  await send(page, "好的");
  const mail = page.getByRole("region", { name: "邮件发送确认" });
  await expect(page.locator(".s2-timeline")).toContainText("已应用审核决定");
  await expect(page.locator(".s2-execution-approval")).toHaveCount(0);
  await expect(mail.getByRole("button", { name: "确认发送", exact: true })).toBeVisible();
  await expect(page.locator(".s2-timeline")).not.toContainText("位候选人回复邮件");
  await send(page, "不发了");
  await expect(page.getByRole("region", { name: "邮件草稿", exact: true })).toBeVisible();
});

test("说了不用：首轮计划收起，不启动首轮", async ({ page }) => {
  await open(page, "#/new");
  await send(page, "每周一检查机器人公司的公开招聘变化");
  await send(page, "是");
  await expect(page).toHaveURL(/#\/tasks\/periodic\?selected=/);
  await page.evaluate(() => { location.hash += "&context=initial-plan"; });
  for (let i = 0; i < 6; i++) await page.clock.runFor(4_000);
  await expect(card(page)).toContainText("确认执行这份计划");
  await send(page, "不用");
  await closed(page);
  await send(page, "好的");
  await closed(page);
  await expect(page).toHaveURL(/context=initial-plan/);
  await send(page, "确认执行");
  await expect(page).toHaveURL(/view=runs/);
});

test("新建任务页：默认不显示周期入口，选好时间后才显示并可再改", async ({ page }) => {
  await open(page, "#/new");
  await expect(page.getByRole("heading", { name: "新建任务", exact: true })).toBeVisible();
  await expect(page.locator(".s2-schedule-entry")).toHaveCount(0);
  await page.goto("#/tasks/periodic");
  await page.locator(".s2-periodic-page").getByRole("button", { name: "新建任务", exact: true }).click();
  const editor = page.getByRole("dialog", { name: "设置执行周期" });
  await editor.getByRole("button", { name: "确定", exact: true }).click();
  await expect(page.locator(".s2-schedule-entry")).toHaveText("每周一 09:00");
  await page.locator(".s2-schedule-entry").getByRole("button").click();
  await expect(editor).toBeVisible();
});
