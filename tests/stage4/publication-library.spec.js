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

const ask = (page) => page.getByRole("textbox", { name: /想看哪方面的/ });
const turn = (page) => page.locator(".s4-ask-turn");
async function say(page, sentence) {
  await ask(page).fill(sentence);
  await ask(page).press("Enter");
  await expect(turn(page)).toContainText(sentence);
  await expect(turn(page)).not.toContainText("库里找");
}

test("第一次打开是空的；说一句话直接开始找，找到的直接进列表，不弹窗", async ({ page }) => {
  await page.goto("#/papers");
  await expect(page.getByRole("heading", { name: "想看哪方面的论文？" })).toBeVisible();
  await expect(cards(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "发送" })).toBeDisabled();
  await page.getByRole("button", { name: "机器人抓取，近两年的" }).click();
  await expect(ask(page)).toHaveValue("机器人抓取，近两年的");
  await page.getByRole("button", { name: "发送" }).click();
  await expect(page.getByRole("status")).toContainText("正在从论文库里找");
  await expect(cards(page)).toHaveCount(4);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("tab")).toHaveCount(0);
  await expect(turn(page)).toContainText("找到 4 篇，都和候选人有关，已放进列表。");
  await expect(turn(page)).toContainText("按这样找的：机器人操作 · 2025—2026 年");
  await expect(cards(page).first()).toContainText("已关联 林昊");
});

test("每次找到的都加进列表，接着说也不会让之前的变少；撤销只去掉这次新加的", async ({ page }) => {
  await page.goto("#/papers");
  await say(page, "机器人抓取，近两年的");
  await say(page, "只要今年的");
  await expect(turn(page)).toContainText("找到 2 篇，都和候选人有关，列表里都已经有了，现在排在最前面。");
  await expect(cards(page)).toHaveCount(4);
  await expect(page.getByRole("button", { name: "撤销", exact: true })).toHaveCount(0);
  await say(page, "刚才这些不要了");
  await expect(turn(page)).toContainText("刚才那句没有新加论文，列表没有变");
  await expect(cards(page)).toHaveCount(4);
  await page.goto("about:blank");
  await page.goto("#/papers");
  await expect(cards(page)).toHaveCount(4);
  await expect(turn(page)).toHaveCount(0);
  await say(page, "机器人抓取，近两年的");
  // 去看一篇再回来，还能接着说。
  await cards(page).first().getByRole("button", { name: "查看详情" }).click();
  await page.goBack();
  await say(page, "年份放宽到五年");
  await expect(turn(page)).toContainText("4 篇列表里已有，新加 1 篇。");
  await expect(cards(page)).toHaveCount(5);
  await page.getByRole("button", { name: "撤销", exact: true }).click();
  await expect(cards(page)).toHaveCount(4);
  await expect(turn(page)).toContainText("机器人抓取，近两年的");
  await say(page, "大模型推理加速");
  await expect(page.locator(".s4-result-count")).toHaveText("9 条");
  await say(page, "刚才这些不要了");
  await expect(turn(page)).toContainText("刚才新加的 5 篇已经移出列表。");
  await expect(cards(page)).toHaveCount(4);
});

test("换个方面再说，加在同一个列表里，新的在最前；已有的不重复", async ({ page }) => {
  await page.goto("#/papers");
  await say(page, "机器人抓取，近两年的");
  await say(page, "大模型推理加速");
  await expect(turn(page)).toContainText("已加进列表，现在一共 9 篇。");
  await expect(page.locator(".s4-result-count")).toHaveText("9 条");
  await expect(cards(page).first()).toContainText("Speculative Decoding");
  await say(page, "机器人抓取");
  await expect(turn(page)).toContainText("4 篇列表里已有，新加 1 篇，现在一共 10 篇。");
  await expect(page.locator(".s4-result-count")).toHaveText("10 条");
  await expect(cards(page).first()).toContainText("Reliable Grasping");
});

test("找不到时说清楚，给出能找到的放宽办法；列表不变", async ({ page }) => {
  await page.goto("#/papers");
  await say(page, "131431");
  await expect(turn(page)).toContainText("没有找到写到“131431”的论文。");
  await expect(cards(page)).toHaveCount(0);
  await say(page, "SOSP 上的机器人抓取，近两年的");
  await expect(turn(page)).toContainText("没有找到符合的论文。");
  await page.getByRole("button", { name: "不限会议或期刊（4 篇）" }).click();
  await expect(cards(page)).toHaveCount(4);
  await say(page, "只要 SOSP 的");
  await expect(turn(page)).toContainText("没有找到符合的论文，下面还是原来的列表。");
  await expect(cards(page)).toHaveCount(4);
});

test("库里没有的信息、不是找论文的话，都用一句话回应", async ({ page }) => {
  await page.goto("#/papers");
  await say(page, "随便看看");
  await expect(turn(page)).toContainText("想看哪方面的？");
  await say(page, "全部论文都给我看");
  await expect(turn(page)).toContainText("没法一次都放进来");
  await expect(cards(page)).toHaveCount(0);
  await say(page, "北京团队做的自动驾驶感知，被引高的");
  await expect(turn(page)).toContainText("库里没有“团队所在地”“被引次数”，这部分没有用上。");
  await expect(cards(page).first()).toBeVisible();
  await say(page, "找 20 个做具身智能的候选人");
  await page.getByRole("button", { name: "到任务里说" }).click();
  await expect(page).toHaveURL(/#\/new/);
});

test("断网时红字提示并能重试；停止后原话回到输入框", async ({ page }) => {
  await page.goto("#/papers");
  await ask(page).fill("模拟断网");
  await ask(page).press("Enter");
  await expect(turn(page)).toContainText("网络连接中断，没有完成");
  await expect(turn(page).getByRole("button", { name: "重试" })).toBeEnabled();
  await ask(page).fill("具身智能");
  await ask(page).press("Enter");
  await page.getByRole("button", { name: "停止" }).click();
  await expect(ask(page)).toHaveValue("具身智能");
  await page.waitForTimeout(1300);
  await expect(cards(page)).toHaveCount(0);
});

test("一次找到很多时先放最相关的 100 件，其余一下就能放进来", async ({ page }) => {
  await page.goto("#/patents");
  await say(page, "星澜机器人的专利");
  await expect(turn(page)).toContainText(/找到 \d+ 件，先放进最相关的 100 件/);
  await expect(page.locator(".s4-result-count")).toHaveText("100 条");
  await page.getByRole("button", { name: /^其余 \d+ 件也放进来$/ }).click();
  await expect(page.locator(".s4-result-count")).toHaveText("183 条");
  await page.getByRole("button", { name: "撤销", exact: true }).click();
  await expect(cards(page)).toHaveCount(0);
});

test("论文和专利都要时，各自进各自的列表", async ({ page }) => {
  await page.goto("#/papers");
  await say(page, "机器人抓取，相关专利也一起加上");
  await expect(turn(page)).toContainText("找到 5 篇论文、5 件专利，其中 7 项和候选人有关，已放进各自的列表。");
  await page.getByRole("button", { name: "去看专利" }).click();
  await expect(cards(page)).toHaveCount(5);
});

test("移出列表不影响候选人的关联；以后可以再找回来", async ({ page }) => {
  await page.goto("#/papers");
  await say(page, "机器人抓取，近两年的");
  await cards(page).first().getByRole("checkbox").click();
  await page.locator(".s4-floating-bulk").getByRole("button", { name: "全选 4 篇" }).click();
  await page.locator(".s4-floating-bulk").getByRole("button", { name: "移出列表" }).click();
  await expect(page.getByRole("dialog")).toContainText("已经关联到候选人的不受影响");
  await page.getByRole("dialog").getByRole("button", { name: "移出", exact: true }).click();
  await expect(cards(page)).toHaveCount(0);
  await page.goto(outcomes);
  await expect(page.locator(".s4-outcome-table")).toContainText("杂乱料箱中的接触感知抓取策略");
  await page.goto("#/papers");
  await say(page, "机器人抓取，近两年的");
  await expect(cards(page)).toHaveCount(4);
});

test("亲手移出过的，接着说时不再放回来", async ({ page }) => {
  await page.goto("#/papers");
  await say(page, "机器人抓取，近两年的");
  const title = await cards(page).first().getByRole("heading").textContent();
  await cards(page).first().getByRole("checkbox").click();
  await page.locator(".s4-floating-bulk").getByRole("button", { name: "移出列表" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "移出", exact: true }).click();
  await expect(cards(page)).toHaveCount(3);
  await expect(turn(page)).toHaveCount(0);
  await say(page, "只要今年的");
  await expect(turn(page)).toContainText("找到 1 篇");
  await expect(cards(page)).toHaveCount(3);
  await expect(cards(page).filter({ hasText: title })).toHaveCount(0);
});

test("列表可以按专业方向、候选人和来源筛选", async ({ page }) => {
  await page.goto("#/papers?state=filled");
  await page.getByRole("button", { name: "专业方向", exact: true }).click();
  await option(page, "数据工程").click();
  await expect(cards(page).filter({ hasNotText: "数据工程" })).toHaveCount(0);
  for (const card of await cards(page).all()) await expect(card).toContainText("数据工程");
  await page.goto(`#/papers?source=${encodeURIComponent("我导入的")}`);
  await expect(cards(page)).toHaveCount(4);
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

test("作者有几十位时，和候选人有关的在前面，其余可以搜索", async ({ page }) => {
  await page.goto("#/papers/paper-vla-survey");
  await expect(page.locator(".s4-academic-people > .s4-authorship-list article")).toHaveCount(5);
  await page.getByRole("button", { name: "还有 79 位作者" }).click();
  const panel = page.getByRole("dialog", { name: "其余作者" });
  await expect(panel).toContainText("还有 29 位没有列出");
  await panel.getByRole("textbox").fill("Peking");
  await expect(panel.locator("article").first()).toContainText("Peking University");
  await panel.getByRole("textbox").fill("没有这个人");
  await expect(panel).toContainText("没有这位作者");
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

const pdf = (name) => ({ name, mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n") });
async function upload(page, kind, files) {
  await page.goto(`#/${kind}`);
  await page.getByRole("button", { name: /^导入(论文|专利)$/ }).click();
  await page.locator('input[type="file"]').setInputFiles(files);
  await page.getByRole("button", { name: "校验并解析" }).click();
  await page.getByRole("button", { name: "确认导入" }).click();
  await expect(page.getByRole("heading", { name: "导入完成" })).toBeVisible();
}
async function importSamples(page, kind) {
  await page.goto(`#/data/imports?type=${kind}`);
  await page.getByRole("button", { name: "放入 7 份示例文件" }).click();
  await page.getByRole("button", { name: "校验并解析" }).click();
  await page.getByRole("button", { name: "确认导入" }).click();
  await expect(page.getByRole("heading", { name: "导入完成" })).toBeVisible();
  await page.getByRole("button", { name: "查看每条结果" }).click();
}

test("导入只有上传文件一种方式，只收 PDF 和 Word", async ({ page }) => {
  await page.goto("#/data/imports?type=papers");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("支持 PDF、Word（.docx）");
  await expect(dialog.getByRole("radio")).toHaveCount(0);
  await expect(dialog).not.toContainText("导入示例");
  await page.locator('input[type="file"]').setInputFiles([pdf("A New Paper.pdf"), { name: "论文清单.xlsx", mimeType: "application/vnd.ms-excel", buffer: Buffer.from("x") }]);
  await expect(dialog).toContainText("“论文清单.xlsx”没有加入。只收 PDF 和 Word（.docx）");
  await expect(dialog.getByText("A New Paper.pdf")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "校验并解析" })).toBeEnabled();
  await page.locator('input[type="file"]').setInputFiles([{ name: "旧稿.doc", mimeType: "application/msword", buffer: Buffer.from("x") }]);
  await expect(dialog).toContainText("旧版 .doc 请先另存为 .docx");
  await expect(dialog.getByRole("button", { name: "校验并解析" })).toBeDisabled();
});

test("库里已有的直接用，没有的单独保存；读错的可以改，改完重新和候选人比对", async ({ page }) => {
  await upload(page, "papers", [pdf("Reliable Grasping in Cluttered Bins with Contact-Aware Policies.pdf"), pdf("A Paper Nobody Has Collected Yet.pdf")]);
  await page.getByRole("button", { name: "去看我导入的论文" }).click();
  await expect(cards(page)).toHaveCount(2);
  await expect(cards(page).filter({ hasText: "Reliable Grasping" })).not.toContainText("单独保存");
  await cards(page).filter({ hasText: "A Paper Nobody" }).getByRole("button", { name: "查看详情" }).click();
  await expect(page.getByText("没有作者信息")).toBeVisible();
  await page.getByRole("button", { name: "编辑", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("标题").fill("A Corrected Title");
  await dialog.getByRole("textbox", { name: "年份" }).fill("20");
  await expect(dialog.getByRole("button", { name: "保存", exact: true })).toBeDisabled();
  await dialog.getByRole("textbox", { name: "年份" }).fill("2026");
  await dialog.getByRole("textbox", { name: "作者" }).fill("Hao Lin，Tuojie Robotics");
  await dialog.getByRole("button", { name: "保存", exact: true }).click();
  await expect(page.getByRole("heading", { name: "A Corrected Title" })).toBeVisible();
  await expect(page.locator(".s4-academic-people article")).toContainText("已关联 林昊");
});

test("库里没有的同一篇再导入一次，不会多存一份", async ({ page }) => {
  await upload(page, "papers", [pdf("A Paper Nobody Has Collected Yet.pdf")]);
  await upload(page, "papers", [pdf("A Paper Nobody Has Collected Yet.pdf"), pdf("Another New Paper.pdf"), pdf("Another New Paper (1).pdf")]);
  await page.getByRole("button", { name: "查看每条结果" }).click();
  await expect(page.getByRole("dialog").first()).toContainText("成功 1");
  await expect(page.getByRole("dialog").first()).toContainText("已跳过 2");
  await page.goto(`#/papers?source=${encodeURIComponent("我导入的")}`);
  await expect(cards(page)).toHaveCount(2);
});

test("七种结果都有；同一篇、不像论文、没认出标题都由用户决定", async ({ page }) => {
  await importSamples(page, "papers");
  const dialog = page.getByRole("dialog").first();
  for (const text of ["成功 · 库里已有", "成功 · 单独保存", "待确认", "待补标题", "已跳过", "失败"])
    await expect(dialog.locator(".s4-import-items-table")).toContainText(text);
  await expect(dialog).toContainText("文件有密码，打不开");
  const open = (name) => dialog.locator("[data-import-item]").filter({ hasText: name }).getByRole("button").click();
  await open("触觉皮肤_预印本.pdf");
  await expect(dialog).toContainText("库里的");
  await dialog.getByRole("button", { name: "不是，单独保存" }).click();
  await expect(dialog).toContainText("单独保存 2");
  await open("林昊_个人简历.pdf");
  await expect(dialog).toContainText("内容不像论文，像一份简历");
  await dialog.getByRole("button", { name: "不保存", exact: true }).click();
  await expect(dialog).toContainText("你选择了不保存");
  await open("扫描件_20260312.pdf");
  await dialog.getByRole("button", { name: "补充标题" }).click();
  await page.getByLabel("标题", { exact: true }).fill("A Late Title");
  await page.getByRole("button", { name: "保存", exact: true }).click();
  await expect(dialog).toContainText("单独保存 3");
  // 单独保存的也和候选人比对。
  await dialog.getByRole("button", { name: "查看我导入的论文" }).click();
  await expect(cards(page).filter({ hasText: "Robust Tool Use" })).toContainText("已关联 林昊");
});

test("一批里同一种待确认有好几份时，可以一次处理完", async ({ page }) => {
  await upload(page, "papers", ["触觉皮肤_预印本.pdf", "林昊_个人简历.pdf", "林昊_个人简历 (1).pdf", "扫描件_20260312.pdf"].map(pdf));
  await page.getByRole("button", { name: "查看每条结果" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("2 份内容不像论文");
  await expect(dialog.getByRole("button", { name: "都算同一篇" })).toHaveCount(0);
  await dialog.getByRole("button", { name: "都不保存" }).click();
  await expect(dialog).toContainText("待确认 2");
  await expect(dialog).toContainText("已跳过 2");
});

const manyPossible = "#/candidates/candidate-wangyi?tab=relations&relation=outcomes";
test("可能是本人的有一百多项：按一起署名的人分组，一次判断一组，可以撤销", async ({ page }) => {
  await page.goto(manyPossible);
  const possible = page.getByRole("region", { name: "可能是本人的成果" });
  const linked = page.getByRole("region", { name: "已关联的成果" });
  await expect(possible.locator("header")).toContainText("可能是本人（169）");
  // 已经有确认过的，两部分都看得到。
  await expect(linked.locator("header")).toContainText("已关联（15）");
  await expect(linked).toContainText("你确认过是本人");
  // 一页 10 条全部直接显示，不用在表格里再滚。
  await expect(linked.locator("tbody tr")).toHaveCount(10);
  expect(await linked.locator(".s4-large-relations-scroll").evaluate((box) => box.scrollHeight - box.clientHeight)).toBeLessThanOrEqual(1);
  await expect(possible.locator("article")).toHaveCount(0);
  await possible.getByRole("button", { name: "去判断" }).click();
  await expect(possible.locator("article")).toHaveCount(4);
  await possible.locator("article").first().getByRole("button", { name: "都是本人" }).click();
  await expect(page.locator(".s4-state-banner")).toContainText("96 件专利已关联到王奕");
  await expect(possible.locator("header")).toContainText("可能是本人（73）");
  await expect(linked.locator("header")).toContainText("已关联（111）");
  await page.getByRole("button", { name: "撤销" }).click();
  await expect(possible.locator("header")).toContainText("可能是本人（169）");
  await possible.locator("article").nth(1).getByRole("button", { name: "都不是本人" }).click();
  await expect(possible.locator("header")).toContainText("可能是本人（128）");
  await expect(page.getByText("你说过不是本人的有 41 项")).toBeVisible();
});

test("一组里有对有错时逐条看：搜索、勾选、全选；判断错了可以改回", async ({ page }) => {
  await page.goto(manyPossible);
  const possible = page.getByRole("region", { name: "可能是本人的成果" });
  await possible.getByRole("button", { name: "去判断" }).click();
  await possible.locator("article").first().getByRole("button", { name: "逐条看" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("全选 96 项");
  await dialog.getByLabel("搜索这些成果").fill("谐波减速器");
  await expect(dialog).toContainText("全选 10 项");
  await dialog.getByRole("checkbox", { name: "全选 10 项" }).click();
  await dialog.locator("footer").getByRole("button", { name: "不是本人" }).click();
  await expect(dialog).toContainText("没有符合的成果");
  await dialog.getByLabel("搜索这些成果").fill("");
  await expect(dialog).toContainText("全选 86 项");
  await dialog.getByRole("button", { name: "关闭" }).first().click();
  await page.getByRole("button", { name: "查看或改回" }).click();
  await page.getByRole("dialog").locator("li").first().getByRole("button", { name: "是本人" }).click();
  await expect(page.getByRole("dialog")).toContainText("全选 9 项");
});

test("已经关联的也能勾选一批，一起改成不是本人", async ({ page }) => {
  await page.goto(outcomes);
  const count = page.getByRole("region", { name: "已关联的成果" }).locator("header b");
  const before = Number((await count.textContent()).match(/\d+/)[0]);
  await page.locator(".s4-outcome-table tbody").getByRole("checkbox").nth(0).click();
  await page.locator(".s4-outcome-table tbody").getByRole("checkbox").nth(1).click();
  await page.locator(".s4-floating-bulk").getByRole("button", { name: "不是本人" }).click();
  await expect(count).toHaveText(`已关联（${before - 2}）`);
});

test("会议、专利类型、不要的都能直接说；用不上的说明", async ({ page }) => {
  await page.goto("#/papers");
  await say(page, "ICRA 和 RSS 上的机器人抓取，不要综述，通讯作者是清华的");
  await expect(turn(page)).toContainText("库里没有“通讯作者”");
  await expect(turn(page)).toContainText("ICRA、RSS");
  await page.goto("#/patents");
  await say(page, "机器人的实用新型，不要拓界机器人");
  await expect(cards(page).first()).toBeVisible();
  await expect(cards(page).filter({ hasText: "拓界机器人" })).toHaveCount(0);
  await expect(cards(page).filter({ hasText: "发明专利" })).toHaveCount(0);
});

test("从候选人页能看出正在比对", async ({ page }) => {
  await page.goto(`${outcomes}&outcomes=matching`);
  await expect(page.getByText("正在整个论文库和专利库里找")).toBeVisible();
});

test("我导入的：移除时分清进回收站和不再显示；可以恢复和永久删除", async ({ page }) => {
  const mine = `#/papers?source=${encodeURIComponent("我导入的")}`;
  await page.goto("#/papers?state=filled");
  await expect(cards(page).first()).toBeVisible();
  await page.goto(mine);
  await cards(page).filter({ hasText: "多任务机器人策略评测" }).getByRole("checkbox").click();
  await cards(page).filter({ hasText: "Vision-Language-Action" }).getByRole("checkbox").click();
  await page.locator(".s4-floating-bulk").getByRole("button", { name: "移出列表" }).click();
  await expect(page.getByRole("dialog")).toContainText("单独保存的 1 篇进回收站");
  await expect(page.getByRole("dialog")).toContainText("库里的 1 篇不再显示在列表里");
  await page.getByRole("dialog").getByRole("button", { name: "移出", exact: true }).click();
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
  await page.goto(mine);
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

test("手机宽度下各页面没有横向溢出", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["#/papers", "#/papers?state=filled", "#/patents", outcomes, manyPossible, "#/papers/paper-private-report"]) {
    await page.goto(path);
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
  }
});
