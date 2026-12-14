import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow, trackConsoleErrors } from "../stage1/helpers";

const position = "#/positions/position-vla?tab=matching";
const button = (page, name) => page.getByRole("button", { name, exact: true });
const summary = page => page.getByRole("region", { name: "岗位匹配" });
const resultLink = page => page.getByRole("link", { name: /查看具身智能 VLA 算法负责人的匹配结果/ });
const header = page => page.locator(".s4-match-overview");
const detail = page => page.locator(".s4-match-detail-head h2");
const list = page => page.locator(".s4-match-result-list");
const tab = (page, name) => page.getByRole("tablist", { name: "匹配结果分类" })
  .getByRole("tab", { name: new RegExp("^" + name) });

const manyJobs = "#/data/imports?detail=import-screen-many";
const showJobs = dialog => button(dialog, "查看全部 36 个有匹配结果的岗位");

test("多岗位按匹配人数预览前三，在原弹窗翻完 36 个岗位，查看对应批次", async ({ page }) => {
  const check = trackConsoleErrors(page);
  await page.goto(manyJobs);
  const dialog = page.getByRole("dialog");
  await expect(summary(page)).toContainText("匹配全部 50 个招聘中岗位");
  const preview = summary(page).getByRole("listitem");
  await expect(preview).toHaveCount(3);
  await expect(preview.first()).toContainText("匹配 32");
  await expect(preview.first()).toContainText("可考虑 15");
  const firstThree = await preview.allTextContents();
  const original = await dialog.elementHandle();
  await showJobs(dialog).click();
  const items = dialog.getByRole("listitem");
  await expect(dialog).toHaveCount(1);
  await expect(dialog).toHaveAccessibleName("有匹配结果的岗位");
  expect(await original.evaluate(el => el.isConnected)).toBe(true);
  const positions = [];
  for (const count of [10, 10, 10, 6]) {
    if (positions.length) await button(dialog, "下一页").click();
    await expect(items).toHaveCount(count);
    await expect(dialog.locator(".s4-pagination-summary")).toContainText(
      `第 ${positions.length + 1}–${positions.length + count} 条`);
    if (!positions.length) expect((await items.allTextContents()).slice(0, 3)).toEqual(firstThree);
    positions.push(...await items.evaluateAll(els => els.map(el => el.firstElementChild.textContent)));
  }
  expect(new Set(positions).size).toBe(36);
  await expect(button(dialog, "下一页")).toBeDisabled();
  const last = items.last();
  const role = await last.locator("b").innerText();
  const company = await last.locator("small").first().innerText();
  const counts = await last.locator(".s4-batch-matching-counts").innerText();
  const total = counts.match(/\d+/g).reduce((sum, v) => sum + Number(v), 0);
  await last.getByRole("button").click();
  await expect(page).toHaveURL(/tab=matching&batch=import-screen-many/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(role);
  await expect(page.locator(".s4-detail-page").first()).toContainText(company);
  await expect(header(page)).toContainText("本次导入的匹配结果");
  await expect(header(page)).toContainText(`${total} 位候选人可供查看`);
  await expect(detail(page)).toContainText("研发样本");
  await check();
});

test("只有三个匹配岗位时不多加一个入口", async ({ page }) => {
  await page.goto("#/data/imports?detail=import-resumes");
  await expect(summary(page).getByRole("listitem")).toHaveCount(3);
  await expect(summary(page).getByRole("button", { name: /查看全部/ })).toHaveCount(0);
});

for (const width of [1440, 1180, 390]) test(width + "px：多岗位搜索、限高、返回原导入明细", async ({ page }) => {
  const check = trackConsoleErrors(page);
  const height = width === 390 ? 844 : 865;
  await page.setViewportSize({ width, height });
  await page.goto(manyJobs);
  const dialog = page.getByRole("dialog");
  const body = dialog.locator(".s1-modal-body");
  const imported = dialog.getByPlaceholder("搜索名称、文件名、行号或原因");
  const success = dialog.getByRole("tab", { name: /^成功/ });
  await success.click();
  await imported.fill("研发样本");
  await button(dialog, "下一页").click();
  const expand = dialog.getByRole("button", { name: /研发样本 011的明细/ });
  await expand.click();
  await expect(expand).toHaveAttribute("aria-expanded", "true");
  const savedTop = await body.evaluate(el => { el.scrollTop = 210; return el.scrollTop; });
  expect(savedTop).toBeGreaterThan(0);
  await showJobs(dialog).click();
  const search = dialog.getByPlaceholder("搜索岗位名称或公司名称");
  await expect(search).toBeVisible();
  const top = (await search.boundingBox()).y;
  expect((await dialog.boundingBox()).height).toBeLessThanOrEqual(
    (width === 390 ? height * 0.92 : Math.min(800, height * 0.82)) + 1);
  const geometry = () => dialog.evaluate(el => {
    const body = el.querySelector(".s1-modal-body");
    return {
      head: el.querySelector("header").getBoundingClientRect().top,
      footer: el.querySelector("footer").getBoundingClientRect().bottom,
      overflow: body.scrollWidth - body.clientWidth,
      listOverflow: getComputedStyle(body.querySelector("ul")).overflowY,
    };
  });
  const before = await geometry();
  expect(before.overflow).toBe(0);
  expect(before.listOverflow).toBe("visible");
  await body.evaluate(el => { el.scrollTop = el.scrollHeight; });
  expect(await body.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
  expect(await geometry()).toEqual(before);
  await button(dialog, "下一页").click();
  await expect(search).toBeInViewport();
  await search.fill("星澜机器人");
  const rows = dialog.getByRole("listitem");
  await expect(rows.first()).toBeVisible();
  expect((await rows.allTextContents()).every(value => value.includes("星澜机器人"))).toBe(true);
  await search.fill("研发经理");
  await expect(rows).toHaveCount(4);
  await search.fill("不存在的名称");
  await expect(dialog.getByText("没有找到相关岗位")).toBeVisible();
  expect((await search.boundingBox()).y).toBeCloseTo(top, 0);
  await button(dialog, "清空搜索").click();
  await expect(rows).toHaveCount(10);
  await expectNoHorizontalOverflow(page);
  await button(dialog, "返回导入详情").click();
  await expect(imported).toHaveValue("研发样本");
  await expect(success).toHaveAttribute("aria-selected", "true");
  await expect(expand).toHaveAttribute("aria-expanded", "true");
  expect(await body.evaluate(el => el.scrollTop)).toBe(savedTop);
  await expect(showJobs(dialog)).toBeFocused();
  await check();
});

test("本批达标者全部在总榜外，切换、搜索与翻页不改变两种范围", async ({ page }) => {
  const check = trackConsoleErrors(page);
  await page.goto("#/data/imports?detail=import-screen-small");
  await expect(summary(page)).toContainText("40 位候选人");
  await expect(summary(page)).toContainText("可考虑 10");
  await summary(page).getByRole("listitem").getByRole("button").click();
  await expect(list(page).locator("button")).toHaveCount(10);
  await expect(detail(page)).toHaveText("控制样本 001");
  await expect(tab(page, "可考虑")).toContainText("10");
  await button(page, "看全部").click();
  await expect(header(page)).toContainText("230 位符合要求");
  await expect(tab(page, "全部结果")).toContainText("100");
  const search = page.getByPlaceholder("搜索姓名、公司或职位");
  await search.fill("控制样本");
  await expect(list(page).locator("button")).toHaveCount(0);
  await expect(detail(page)).toHaveCount(0);
  await search.clear();
  await button(page, "下一页").click();
  await expect(page.locator(".s4-match-workspace .s4-pagination")).toContainText("第 2 / 10 页");
  await button(page, "只看本次导入").click();
  await expect(detail(page)).toHaveText("控制样本 001");
  await expect(list(page).locator("button")).toHaveCount(10);
  await check();
});

test("本批 120 人达标，仅前 100 可查；标记与恢复按排名递补", async ({ page }) => {
  await page.goto("#/data/imports?detail=import-screen-large");
  await expect(summary(page)).toContainText("共 120 位符合要求，展示前 100 位");
  await expect(summary(page)).toContainText("匹配 95");
  await expect(summary(page)).toContainText("可考虑 25");
  await summary(page).getByRole("listitem").getByRole("button").click();
  await expect(header(page)).toContainText("120 位符合要求");
  await button(page, "查看匹配过程").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("本批 120 位候选人完成详细评估");
  await expect(dialog).not.toContainText("初筛");
  await button(dialog.locator("footer"), "关闭").click();
  await expect(tab(page, "匹配")).toContainText("95");
  await expect(tab(page, "可考虑")).toContainText("5");
  await expect(detail(page)).toHaveText("算法样本 001");
  await button(page, "不合适").click();
  await expect(header(page)).toContainText("119 位符合要求");
  await expect(tab(page, "全部结果")).toContainText("100");
  const search = page.getByPlaceholder("搜索姓名、公司或职位");
  await search.fill("101");
  await expect(detail(page)).toHaveText("算法样本 101");
  await search.clear();
  await tab(page, "不合适").click();
  await expect(detail(page)).toHaveText("算法样本 001");
  await button(page, "恢复到结果").click();
  await expect(header(page)).toContainText("120 位符合要求");
  await search.fill("101");
  await expect(list(page).locator("button")).toHaveCount(0);
});

test("总榜第 100 名从档案回来仍选中本人，第 101 名只查看本人且不能挤榜", async ({ page }) => {
  const check = trackConsoleErrors(page);
  await page.goto(position);
  const lastPage = page.locator(".s4-match-workspace .s4-pagination button").filter({ hasText: /^10$/ });
  await lastPage.click();
  await expect(list(page)).toContainText("算法样本 060");
  const ranking = await list(page).locator(".s4-match-person-heading b").allTextContents();
  await list(page).locator("button").last().click();
  await button(page, "查看候选人").click();
  await page.getByRole("tab", { name: /匹配与推进/ }).click();
  await page.reload();
  await resultLink(page).click();
  await expect(detail(page)).toHaveText(ranking[9]);
  await expect(list(page).locator("button").last()).toHaveClass(/is-active/);
  await page.goto("#/candidates/screen-large-061?tab=matching");
  await resultLink(page).click();
  await expect(detail(page)).toHaveText("算法样本 061");
  await expect(list(page)).toHaveCount(0);
  await page.reload();
  await expect(detail(page)).toHaveText("算法样本 061");
  await button(page, "看全部").click();
  await expect(page).not.toHaveURL(/candidate=/);
  await lastPage.click();
  await expect(list(page).locator(".s4-match-person-heading b")).toHaveText(ranking);
  await page.goBack();
  await expect(detail(page)).toHaveText("算法样本 061");
  await button(page, "不合适").click();
  await expect(detail(page)).toHaveCount(0);
  await page.reload();
  await expect(page.getByText("该候选人当前不在可查看的匹配结果中")).toBeVisible();
  await check();
});

test("无效链接不回落到别人或全库", async ({ page }) => {
  await page.goto(position + "&candidate=missing");
  await expect(page.getByText("该候选人当前不在可查看的匹配结果中")).toBeVisible();
  await expect(detail(page)).toHaveCount(0);
  await page.goto(position + "&batch=missing");
  await expect(header(page)).toContainText("暂时无法查看本次导入");
  await expect(button(page, "重新匹配")).toHaveCount(0);
  await expect(list(page).locator("button")).toHaveCount(0);
});

for (const width of [1440, 1180, 390]) test(width + "px：导入、榜外详情、初筛和精评进度", async ({ page }) => {
  const check = trackConsoleErrors(page);
  await page.setViewportSize({ width, height: 900 });
  await page.clock.install();
  await page.goto("#/data/imports?detail=import-screen-large");
  await expect(summary(page)).toContainText("展示前 100 位");
  await expectNoHorizontalOverflow(page);
  await page.goto("#/candidates/screen-small-001?tab=matching");
  await resultLink(page).click();
  await expect(detail(page)).toHaveText("控制样本 001");
  await expectNoHorizontalOverflow(page);
  await button(page, "看全部").click();
  await button(page, "重新匹配").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText(/正在初筛，已处理 \d+ \/ 300 位/);
  await expect(dialog.locator(".s4-match-run-process article")).toHaveCount(4);
  await expectNoHorizontalOverflow(page);
  await button(page, "在后台继续").click();
  await expect(button(page, "重新匹配")).toBeDisabled();
  await page.reload();
  await expect(page.locator(".s4-match-append")).toContainText("正在初筛");
  await page.clock.fastForward(11000);
  await button(page, "查看匹配过程").click();
  await expect(dialog).toContainText(/正在详细评估，已处理 \d+ \/ 150 位/);
  await page.clock.fastForward(13000);
  await expect(dialog).toContainText("本轮已处理 305 位，150 位完成详细评估");
  await expect(dialog).toContainText("155 位未入选，不计为评估失败");
  await expectNoHorizontalOverflow(page);
  await button(dialog.locator("footer"), "关闭").click();
  await expect(header(page)).toContainText("242 位符合要求");
  await expect(tab(page, "全部结果")).toContainText("100");
  await check();
});
