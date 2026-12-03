import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow, trackConsoleErrors } from "../stage1/helpers";

for (const width of [1559, 1030, 871]) {
  test(`${width}px 手机邮箱同排、正文分段且编辑保留完整内容`, async ({ page }, info) => {
    const check = trackConsoleErrors(page), writes = [];
    page.on("request", request => { if (!["GET", "HEAD"].includes(request.method())) writes.push(request.url()); });
    await page.setViewportSize({ width, height: 865 });
    await page.goto("#/candidates/candidate-linhao");
    const contacts = page.locator(".s4-contact-methods > article");
    await expect(contacts).toHaveCount(2);
    const boxes = await contacts.evaluateAll(items => items.map(item => {
      const box = item.getBoundingClientRect(); return { x: box.x, y: box.y, width: box.width };
    }));
    expect(Math.abs(boxes[0].y - boxes[1].y)).toBeLessThan(1);
    expect(boxes[1].x - boxes[0].x - boxes[0].width).toBeCloseTo(8, 0);
    const summary = page.locator(".s4-field-group").filter({ has: page.getByRole("heading", { name: "职业概览", exact: true }) });
    await expect(summary.locator(".s4-asset-long-text > p")).toHaveCount(2);
    await expect(page.locator(".s4-detail-header").getByText("资料版本 v6", { exact: true })).toHaveCount(0);
    await page.screenshot({ path: info.outputPath(`profile-${width}.png`), fullPage: true });
    await summary.getByRole("button", { name: "编辑职业概览", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "编辑职业概览", exact: true });
    await expect(dialog.locator("textarea")).toContainText("12 年机器人学习");
    await expect(dialog.locator("textarea")).toHaveValue(/\n\n近三年带领 14 人/);
    await expectNoHorizontalOverflow(page);
    expect(writes).toEqual([]); await check();
  });

  test(`${width}px 经历条目独立成行，关联页隐藏指定区块`, async ({ page }, info) => {
    const check = trackConsoleErrors(page);
    await page.setViewportSize({ width, height: 865 });
    await page.goto("#/candidates/candidate-linhao?tab=experience");
    const experience = page.locator(".s4-experience-list > article").first();
    await expect(experience.locator("ol > li")).toHaveCount(2);
    await expect(experience).toContainText("45%");
    await page.screenshot({ path: info.outputPath(`experience-${width}.png`), fullPage: true });
    await page.goto("#/candidates/candidate-linhao?tab=relations");
    await expect(page.getByRole("heading", { name: "来源与证据", exact: true })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "AI 处理记录", exact: true })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "关联公司", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "人物与成果关系", exact: true })).toBeVisible();
    await page.screenshot({ path: info.outputPath(`relations-${width}.png`), fullPage: true });
    await expectNoHorizontalOverflow(page); await check();
  });
}

test("候选人长联系方式可读、不挤出状态，窄屏保持单列", async ({ page }, info) => {
  await page.setViewportSize({ width: 1030, height: 865 });
  await page.goto("#/candidates/candidate-linhao");
  const email = page.locator(".s4-contact-methods article").nth(1);
  await email.locator("b").evaluate(element => { element.textContent = "long-address.for-layout-check.only@example-international-company.test"; });
  const sizes = await email.evaluate(element => ({ scroll: element.scrollWidth, width: element.clientWidth }));
  expect(sizes.scroll).toBeLessThanOrEqual(sizes.width + 1);
  await expect(email.locator(".s1-status")).toBeVisible();
  await page.screenshot({ path: info.outputPath("long-email.png"), fullPage: true });
  await page.setViewportSize({ width: 390, height: 865 });
  const boxes = await page.locator(".s4-contact-methods article").evaluateAll(items => items.map(item => item.getBoundingClientRect().y));
  expect(boxes[1]).toBeGreaterThan(boxes[0]);
  await expectNoHorizontalOverflow(page);
});

for (const route of ["positions/position-vla", "companies/company-xinglan", "papers/paper-vla-survey", "patents/patent-manipulation", "opportunities/opportunity-xinglan"]) {
  test(`${route} 详情保留业务状态、隐藏资料版本徽标`, async ({ page }, info) => {
    const check = trackConsoleErrors(page);
    await page.setViewportSize({ width: 1440, height: 865 });
    await page.goto(`#/${route}`);
    const header = page.locator(".s4-detail-header").first();
    await expect(header.locator("h1")).toBeVisible();
    await expect(header.locator(".s1-status").filter({ hasText: /(?:资料版本|岗位资料|公司资料)\s*v\d/i })).toHaveCount(0);
    await page.screenshot({ path: info.outputPath(`${route.replaceAll("/", "-")}.png`) });
    await expectNoHorizontalOverflow(page); await check();
  });
}
