import { expect, test } from "@playwright/test";

for (const width of [1559, 1030]) {
  test.describe(`single insight state at ${width}px`, () => {
    test.use({ viewport: { width, height: 865 } });

    test("no insights uses one full-width empty state and a working task link", async ({ page }, testInfo) => {
      const errors = [];
      const writes = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("request", (request) => {
        if (!["GET", "HEAD"].includes(request.method())) writes.push(request.url());
      });
      await page.goto("#/signals?state=empty");
      const content = page.locator(".s2-signals-page");
      await expect(content.getByRole("heading", { name: "洞察中心", exact: true })).toBeVisible();
      await expect(content.locator(".s1-empty-state")).toHaveCount(1);
      await expect(content.getByRole("heading", { name: "还没有洞察", exact: true })).toBeVisible();
      await expect(content.locator(".s2-signal-list-pane, .s2-signal-detail")).toHaveCount(0);
      await expect(content.getByPlaceholder("搜索公司、人物或洞察")).toHaveCount(0);
      const bounds = await content.locator(".s2-signal-page-state").boundingBox();
      const pageBounds = await content.boundingBox();
      expect(Math.abs(bounds.width - pageBounds.width)).toBeLessThanOrEqual(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.screenshot({ path: testInfo.outputPath("empty.png") });
      await content.getByRole("button", { name: "查看任务", exact: true }).click();
      await expect(page).toHaveURL(/#\/tasks$/);
      expect(errors).toEqual([]);
      expect(writes).toEqual([]);
    });

    test("filtered zero results has only one state and clearing restores the split view", async ({ page }, testInfo) => {
      await page.goto("#/signals?signal=signal-xinglan");
      await expect(page.locator(".s2-signal-detail h2")).toHaveText("星澜机器人 VLA 团队扩招");
      await page.screenshot({ path: testInfo.outputPath("populated.png") });
      await page.getByPlaceholder("搜索公司、人物或洞察").fill("不存在的空态验收内容");
      const content = page.locator(".s2-signals-page");
      await expect(content.locator(".s1-empty-state")).toHaveCount(1);
      await expect(content.locator(".s2-signal-detail")).toHaveCount(0);
      await expect(content.getByRole("heading", { name: "还没有洞察", exact: true })).toHaveCount(0);
      await expect(content.getByRole("heading", { name: "没有符合条件的洞察", exact: true })).toBeVisible();
      await expect(content.getByRole("tab", { name: /全部/ })).toBeVisible();
      await page.screenshot({ path: testInfo.outputPath("filtered-empty.png") });
      await content.getByRole("button", { name: "清空条件", exact: true }).click();
      await expect(content.locator(".s2-signal-feed > button")).toHaveCount(8);
      await expect(content.locator(".s2-signal-detail")).toBeVisible();
      await expect(content.locator(".s1-empty-state")).toHaveCount(0);
    });

    test("loading never claims there are no insights", async ({ page }, testInfo) => {
      await page.goto("#/signals?state=loading");
      const state = page.locator(".s2-signal-page-state");
      await expect(state).toHaveAttribute("aria-busy", "true");
      await expect(state.getByRole("heading", { name: "正在加载洞察", exact: true })).toBeVisible();
      await expect(page.getByRole("heading", { name: "还没有洞察", exact: true })).toHaveCount(0);
      await expect(page.locator(".s2-signal-list-pane, .s2-signal-detail")).toHaveCount(0);
      await page.screenshot({ path: testInfo.outputPath("loading.png") });
    });

    test("error is distinct and retry restores existing insights", async ({ page }, testInfo) => {
      await page.goto("#/signals?state=error");
      const state = page.locator(".s2-signal-page-state");
      await expect(state).toHaveAttribute("role", "alert");
      await expect(state.getByRole("heading", { name: "洞察加载失败", exact: true })).toBeVisible();
      await expect(page.getByRole("heading", { name: "还没有洞察", exact: true })).toHaveCount(0);
      await page.screenshot({ path: testInfo.outputPath("error.png") });
      await state.getByRole("button", { name: "重新加载", exact: true }).click();
      await expect(page.locator(".s2-signal-feed > button")).toHaveCount(8);
      await expect(page.locator(".s2-signal-detail")).toBeVisible();
      await expect(page.locator(".s2-signal-page-state")).toHaveCount(0);
    });
  });
}
