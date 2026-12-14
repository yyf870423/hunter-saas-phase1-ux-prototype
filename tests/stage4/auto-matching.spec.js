import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow, trackConsoleErrors } from "../stage1/helpers";

test.describe.configure({ mode: "parallel" });
const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const option = (page) => page.locator(".s4-post-write-matching");
const summary = (page) => page.getByRole("region", { name: "岗位匹配" });
const tabCount = (page, name) => page.getByRole("tablist", { name: "岗位匹配分类" }).getByRole("tab", { name: new RegExp(`^${name}`) });

for (const [name, url, label] of [
  ["手动新建候选人", "#/candidates/new", "创建后立即人岗匹配"],
  ["上传简历", "#/candidates/new?mode=upload", "写入后立即人岗匹配"],
  ["批量导入", "#/candidates/new?mode=batch", "写入后立即人岗匹配"],
  ["数据导入候选人", "#/data/imports?type=candidates", "写入后立即人岗匹配"],
  ["数据导入岗位", "#/data/imports?type=positions", "创建后立即人岗匹配"],
  ["新建岗位", "#/positions/new", "创建后立即人岗匹配"],
]) test(`${name}默认勾选匹配，取消后收起范围`, async ({ page }) => {
  const check = trackConsoleErrors(page);
  await page.goto(url);
  const box = page.getByRole("checkbox", { name: label, exact: true });
  await expect(box).toBeChecked();
  await box.click();
  await expect(box).not.toBeChecked();
  await expect(page.getByText("匹配范围", { exact: true })).toHaveCount(0);
  await check();
});

test("论文等其他导入类型没有匹配选项，也不显示匹配汇总", async ({ page }) => {
  await page.goto("#/data/imports?type=papers");
  await expect(page.getByRole("dialog", { name: "导入业务数据" })).toBeVisible();
  await expect(option(page)).toHaveCount(0);
  await page.goto("about:blank");
  await page.goto("#/data/imports?detail=import-papers");
  await expect(page.getByRole("dialog")).toContainText("已处理");
  await expect(summary(page)).toHaveCount(0);
});

test("没有招聘中的岗位时不可勾选并说明原因", async ({ page }) => {
  await page.goto("#/candidates/new?mode=upload&match=unavailable");
  await expect(page.getByRole("checkbox", { name: "写入后立即人岗匹配" })).toBeDisabled();
  await expect(option(page)).toContainText("还没有招聘中的岗位");
});

test("上传新候选人：写入后打开岗位匹配，逐个出结果，离开再回来继续", async ({ page }) => {
  const check = trackConsoleErrors(page);
  await page.goto("#/candidates/new?mode=upload");
  await button(page, "示例：新候选人").click();
  await button(page, "上传并解析").click();
  await expect(page).toHaveURL(/candidates\/demo-xuning-.*tab=matching/);
  await expect(page.getByText(/正在匹配岗位，已完成 \d \/ 8 个/)).toBeVisible();
  await expect(button(page, "匹配岗位")).toBeDisabled();
  const url = page.url();
  await page.goto("#/candidates");
  await page.goto(url.slice(url.indexOf("#")));
  await expect(page.getByText(/正在匹配岗位/)).toHaveCount(0, { timeout: 12_000 });
  // 只有“匹配”和“可考虑”两个标签，默认打开有结果的那个。
  await expect(page.getByRole("tablist", { name: "岗位匹配分类" }).getByRole("tab")).toHaveText([/^匹配\s*0$/, /^可考虑\s*1$/]);
  await expect(tabCount(page, "可考虑")).toHaveAttribute("aria-selected", "true");
  await page.reload();
  await expect(tabCount(page, "可考虑")).toContainText("1");
  // 点进岗位，定位到这个人，分数和结论一致。
  await page.getByRole("link", { name: "查看机器人数据平台负责人的匹配结果" }).click();
  await expect(page).toHaveURL(/positions\/position-platform\?tab=matching&candidate=demo-xuning/);
  const detail = page.locator(".s4-match-detail-head");
  await expect(detail).toContainText("许宁");
  await expect(detail).toContainText("66 分");
  await expect(page.locator(".s4-match-result-list .is-active")).toContainText("可考虑");
  await check();
});

test("手动新建：没有职位时说明资料不足，不开始匹配；取消勾选时直接进资料页", async ({ page }) => {
  await page.goto("#/candidates/new");
  await page.getByPlaceholder("例如：林昊").fill("测试乙");
  await button(page, "创建候选人").click();
  await expect(page.getByText("资料不足，暂时不能匹配", { exact: true })).toBeVisible();
  await button(page, "补充资料").click();
  await expect(page).toHaveURL(/tab=profile/);
  await page.goto("#/candidates/new");
  await page.getByPlaceholder("例如：林昊").fill("测试丙");
  await page.getByRole("checkbox", { name: "创建后立即人岗匹配" }).click();
  await button(page, "创建候选人").click();
  await expect(page.getByRole("heading", { name: "测试丙", exact: true })).toBeVisible();
  expect(page.url()).not.toContain("tab=matching");
});

test("已有候选人：确认合并之后才匹配，且只匹配指定的岗位", async ({ page }) => {
  await page.goto("#/candidates/new?mode=upload");
  await button(page, "示例：已有候选人").click();
  await option(page).getByRole("radio", { name: /指定岗位/ }).click();
  await button(page, "上传并解析").click();
  await expect(page.getByText("请至少选择一个岗位", { exact: true })).toBeVisible();
  await option(page).getByRole("button", { name: /^选择岗位/ }).click();
  await button(page, "机器人数据平台负责人 · 拓界机器人").click();
  await page.keyboard.press("Escape");
  await button(page, "上传并解析").click();
  await expect(page.getByText(/匹配已选择的 1 个岗位/)).toBeVisible();
  await button(page, "确认合并").click();
  await expect(page).toHaveURL(/candidates\/candidate-linhao\?tab=matching/);
  await expect(page.getByText(/已完成 \d \/ 1 个/)).toBeVisible();
  await expect(page.getByText(/需要更新/)).toHaveCount(0);
});

test("候选人页：部分没有成功可重试，没有完成可重新匹配，原有结果保留", async ({ page }) => {
  await page.goto("#/candidates/candidate-linhao?tab=matching");
  await button(page, "看没有完成").click();
  await expect(page.getByText("这次匹配没有完成", { exact: true })).toBeVisible();
  await expect(tabCount(page, "匹配")).toContainText("1");
  await expect(tabCount(page, "可考虑")).toContainText("1");
  await expect(button(page, "重新匹配")).toHaveCount(1);
  await button(page, "看部分没有成功").click();
  await expect(page.getByText("2 个岗位没有匹配成功", { exact: true })).toBeVisible({ timeout: 12_000 });
  await expect(tabCount(page, "可考虑")).toContainText("1");
  await button(page, "重试").click();
  await expect(page.getByText(/已完成 \d \/ 2 个/)).toBeVisible();
  await expect(page.getByText(/正在匹配岗位/)).toHaveCount(0, { timeout: 12_000 });
  await expect(page.getByText(/没有匹配成功/)).toHaveCount(0);
});

test("导入详情按岗位汇总，点查看只看这一批，可切换看全部", async ({ page }) => {
  const check = trackConsoleErrors(page);
  await page.goto("#/data/imports?detail=import-resumes");
  const box = summary(page);
  await expect(box).toContainText("25 位候选人，匹配全部 8 个招聘中岗位");
  await expect(box.getByRole("listitem")).toHaveCount(3);
  await expect(box).not.toContainText("没有合适人选");
  await expect(box).toContainText("2 份等待确认身份，确认并写入后自动补充匹配");
  const row = box.getByRole("listitem").filter({ hasText: "具身智能 VLA 算法负责人" });
  await expect(row).toContainText("匹配 9");
  await expect(row).toContainText("可考虑 4");
  const popup = page.waitForEvent("popup");
  await row.getByRole("button").click();
  const result = await popup;
  const checkResult = trackConsoleErrors(result);
  await expect(result).toHaveURL(/position-vla\?tab=matching&batch=import-resumes/);
  const list = result.locator(".s4-match-result-list > button");
  await expect(result.getByText("共 13 位", { exact: true })).toBeVisible();
  await expect(result.getByRole("tablist", { name: "匹配结果分类" }).getByRole("tab", { name: /^匹配/ })).toContainText("9");
  await button(result, "看全部").click();
  await expect(list.first().getByText("新", { exact: true })).toBeVisible();
  await button(result, "只看本次导入").click();
  await expect(result.getByText("共 13 位", { exact: true })).toBeVisible();
  await checkResult();
  await result.close();
  await expect(page).toHaveURL(/data\/imports\?detail=import-resumes/);
  await expect(summary(page)).toBeVisible();
  await check();
});

test("在岗位页标记不合适后，候选人页和导入汇总一致", async ({ page }) => {
  await page.goto("#/positions/position-vla?tab=matching&batch=import-resumes");
  await button(page, "不合适").click();
  await expect(page.getByText("共 12 位", { exact: true })).toBeVisible();
  await page.getByRole("tablist", { name: "匹配结果分类" }).getByRole("tab", { name: /^不合适/ }).click();
  await expect(page.locator(".s4-match-detail-head")).toContainText("林昊");
  await page.goto("#/candidates/candidate-linhao?tab=matching");
  await expect(tabCount(page, "匹配")).toContainText("0");
  await expect(page.getByRole("link", { name: "查看机器人数据平台负责人的匹配结果" })).toBeVisible();
  await expect(page.getByRole("link", { name: "查看具身智能 VLA 算法负责人的匹配结果" })).toHaveCount(0);
  await page.goto("#/data/imports?detail=import-resumes");
  await expect(summary(page).getByRole("listitem").filter({ hasText: "具身智能 VLA 算法负责人" })).toContainText("匹配 8");
});

async function createPosition(page, name, jd, matching = true) {
  await page.goto("#/positions/new");
  await page.getByLabel("岗位名称", { exact: false }).fill(name);
  await button(page, "招聘公司*").click();
  await page.getByRole("button", { name: /^星澜机器人/ }).first().click();
  await page.getByLabel("完整岗位 JD", { exact: false }).fill(jd);
  if (!matching) await page.getByRole("checkbox", { name: "创建后立即人岗匹配" }).click();
  await button(page, "创建岗位").click();
  await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
}
const perceptionJd = "岗位职责\n负责机器人视觉感知算法研发和团队管理。\n任职要求\n有感知算法和真机部署经验。";

test("新建岗位：从页面顶部看到进度，合适的人陆续出现，可加入储备和标记不合适", async ({ page }) => {
  const check = trackConsoleErrors(page);
  await createPosition(page, "机器人感知算法负责人", perceptionJd);
  await expect(page).toHaveURL(/tab=matching/);
  const progress = page.getByText(/正在匹配系统内 25 位可用候选人，已完成 \d+ 位/);
  await expect(progress).toBeInViewport();
  await expect(button(page, "重新匹配")).toBeDisabled();
  const rows = page.locator(".s4-match-result-list > button");
  await expect(rows.first()).toBeVisible();
  await expect(progress).toHaveCount(0, { timeout: 10_000 });
  await expect(page.getByText("人岗匹配完成：10 位候选人合适")).toBeVisible();
  await expect(page.getByText("共 10 位", { exact: true })).toBeVisible();
  const first = await page.locator(".s4-match-detail-head h2").innerText();
  await button(page, "加入岗位储备").click();
  await expect(rows.first()).toContainText("流程中 · 储备");
  await expect(page.getByRole("tab", { name: /^候选人流程/ }).first()).toContainText("1");
  await button(page, "不合适").click();
  await expect(page.getByText("共 9 位", { exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole("tablist", { name: "匹配结果分类" }).getByRole("tab", { name: /^不合适/ }).click();
  await expect(page.locator(".s4-match-detail-head")).toContainText(first);
  await check();
});

test("新建岗位：没有合适的人时说明，取消勾选时不匹配并可手动开始", async ({ page }) => {
  await createPosition(page, "财务总监", "岗位职责\n负责公司财务和税务。\n任职要求\n有上市公司财务经验。");
  await expect(page.getByText("系统内暂时没有合适的候选人", { exact: true })).toBeVisible({ timeout: 10_000 });
  await createPosition(page, "机器人感知算法专家", perceptionJd, false);
  expect(page.url()).not.toContain("tab=matching");
  await button(page, "人岗匹配").click();
  await expect(page.getByText("还没有匹配过候选人", { exact: true })).toBeVisible();
  await button(page, "开始匹配").click();
  await expect(page.getByText(/正在匹配系统内 25 位/)).toBeVisible();
});

test("没有合适岗位的人只说明一句，有合适岗位的点开定位到本人", async ({ page }) => {
  await page.goto("#/candidates/candidate-weilan?tab=matching");
  await expect(page.getByText("暂时没有合适的岗位", { exact: true })).toBeVisible();
  await expect(page.getByRole("tablist", { name: "岗位匹配分类" })).toHaveCount(0);
  await page.goto("#/candidates/candidate-songyi?tab=matching");
  await page.getByRole("link", { name: "查看机器人数据平台负责人的匹配结果" }).click();
  await expect(page.locator(".s4-match-detail-head")).toContainText("宋怡");
});

test("导入匹配进行中：显示进度，岗位页原有结果可查看，完成后可见全部", async ({ page }) => {
  await page.goto("#/data/imports?detail=import-resumes");
  await button(page, "重放匹配过程").click();
  await expect(summary(page)).toContainText(/匹配进度 \d+ \/ 200 组/);
  await page.goto("#/positions/position-vla?tab=matching&batch=import-resumes&view=all");
  await expect(page.getByText(/正在匹配 25 位新候选人，已完成 \d+ 位/)).toBeVisible();
  await expect(page.locator(".s4-match-result-list > button")).toHaveCount(10);
  await expect(page.getByText(/正在匹配 25 位新候选人/)).toHaveCount(0, { timeout: 15_000 });
  await button(page, "只看本次导入").click();
  await expect(page.getByText("共 13 位", { exact: true })).toBeVisible();
});

test("导入匹配失败：候选人已写入，可重试或重新匹配", async ({ page }) => {
  await page.goto("#/data/imports?detail=import-resumes");
  await button(page, "看没有完成").click();
  await expect(summary(page)).toContainText("候选人已经写入，不用重新上传");
  await button(summary(page), "重新匹配").click();
  await expect(summary(page)).toContainText("匹配中");
  await button(page, "看部分没有成功").click();
  await expect(summary(page)).toContainText("有 3 组人岗没有匹配成功", { timeout: 15_000 });
  await button(summary(page), "重试").click();
  await expect(summary(page)).toContainText("已完成", { timeout: 15_000 });
});

test("批量简历：先匹配已写入的人，确认身份后自动补充", async ({ page }) => {
  await page.goto("#/candidates/new?mode=batch");
  await button(page, "使用演示文件").click();
  await button(page, "校验并继续").click();
  await button(page, "确认导入").click();
  await expect(summary(page)).toContainText("1 位候选人", { timeout: 15_000 });
  await expect(summary(page)).toContainText("2 份等待确认身份", { timeout: 15_000 });
  await button(page, "查看并判断").first().click();
  await button(page, "确认同一人并合并").click();
  await expect(summary(page)).toContainText("2 位候选人");
  await expect(summary(page).getByRole("listitem").filter({ hasText: "具身智能 VLA 算法负责人" })).toContainText("匹配 1", { timeout: 15_000 });
  const popup = page.waitForEvent("popup");
  await summary(page).getByRole("button", { name: "查看具身智能 VLA 算法负责人的匹配结果" }).click();
  const result = await popup;
  await expect(result.locator(".s4-match-overview")).toContainText("本次导入的匹配结果");
  await expect(result.locator(".s4-match-detail-head")).toContainText("林昊");
  await result.close();
  await expect(summary(page)).toContainText("2 位候选人");
});

test("指定岗位导入：没有合适的岗位时说明一句", async ({ page }) => {
  await page.goto("#/candidates/new?mode=batch");
  await button(page, "使用演示文件").click();
  await option(page).getByRole("radio", { name: /指定岗位/ }).click();
  await option(page).getByRole("button", { name: /^选择岗位/ }).click();
  await button(page, "供应链总监 · 云序科技").click();
  await page.keyboard.press("Escape");
  await button(page, "校验并继续").click();
  await expect(page.getByRole("dialog")).toContainText("匹配已选择的 1 个岗位");
  await button(page, "确认导入").click();
  await expect(summary(page)).toContainText("匹配指定的 1 个岗位");
  await expect(summary(page)).toContainText("这批候选人暂时没有合适的岗位", { timeout: 20_000 });
  await expect(summary(page).getByRole("listitem")).toHaveCount(0);
});

test("岗位导入：按新岗位汇总合适人数", async ({ page }) => {
  await page.goto("#/data/imports?type=positions");
  await page.locator('input[type="file"]').setInputFiles(["算法负责人.docx", "测试经理.docx", "采购主管.docx"].map((name) => ({ name, mimeType: "application/octet-stream", buffer: Buffer.from("fictional") })));
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: /校验/ }).click();
  await expect(dialog).toContainText("只匹配成功创建的岗位");
  await dialog.getByRole("button", { name: /确认导入|开始导入/ }).click();
  await dialog.getByRole("button", { name: /查看.*(任务|导入)|任务详情/ }).first().click();
  await button(page, "刷新状态").click();
  await expect(summary(page)).toContainText("3 个新岗位，匹配系统内可用候选人");
  await expect(summary(page)).toContainText("已完成", { timeout: 15_000 });
  await expect(summary(page).getByRole("listitem")).toHaveCount(2);
});

for (const width of [1180, 871, 390]) test(`${width}px 各匹配页面没有横向溢出`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  for (const url of ["#/candidates/new", "#/candidates/candidate-linhao?tab=matching", "#/data/imports?detail=import-resumes", "#/positions/position-vla?tab=matching&batch=import-resumes"]) {
    await page.goto(url);
    await page.waitForTimeout(300);
    await expectNoHorizontalOverflow(page);
  }
});
