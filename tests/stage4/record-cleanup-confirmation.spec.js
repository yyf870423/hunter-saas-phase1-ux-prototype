import { expect, test } from "@playwright/test";

for (const width of [1559, 390]) {
  test(`record cleanup confirmation at ${width}`, async ({ page, baseURL }) => {
    const origin = new URL(baseURL).origin;
    await page.route("**/*", route => {
      const request = route.request();
      const url = new URL(request.url());
      return url.origin === origin && ["GET", "HEAD"].includes(request.method())
        ? route.continue() : route.abort();
    });
    await page.setViewportSize({ width, height: 865 });
    await page.goto("#/recycle-bin");
    const rows = page.locator(".s4-recycle-table > article");
    const candidate = rows.filter({ hasText: "沟通后确认下周继续了解岗位" });
    const position = rows.filter({ hasText: "技术面反馈：系统设计符合要求" });
    await expect(candidate).toBeVisible();
    await candidate.getByRole("button", { name: "永久删除", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: "永久删除", exact: true })).toBeVisible();
    await expect(dialog.locator(".s1-modal-body")).toHaveText("将永久删除这条记录、编辑历史及附件，删除后无法恢复。");
    await expect(dialog).not.toContainText("姓名、联系方式、简历摘录");
    await page.screenshot({ path: test.info().outputPath(`candidate-${width}.png`), animations: "disabled" });
    await dialog.getByRole("button", { name: "取消", exact: true }).click();
    await expect(candidate).toBeVisible();
    await candidate.getByRole("button", { name: "永久删除", exact: true }).click();
    await dialog.getByRole("button", { name: "确认永久删除", exact: true }).click();
    await expect(dialog.getByRole("button", { name: "正在清理", exact: true })).toBeDisabled();
    await expect(candidate).toBeVisible();
    await expect(candidate).toHaveCount(0);
    await expect(position).toBeVisible();
    await position.getByRole("button", { name: "永久删除", exact: true }).click();
    await expect(dialog.locator(".s1-modal-body")).toHaveText("将永久删除这条记录、编辑历史及附件，删除后无法恢复。");
    await expect(page.locator(".s1-modal")).toBeVisible();
    await page.screenshot({ path: test.info().outputPath(`position-${width}.png`), animations: "disabled" });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

for (const state of ["failed", "unknown"]) {
  test(`record cleanup keeps ${state} visible`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 865 });
    await page.goto(`#/recycle-bin?cleanupPreview=${state}`);
    const row = page.locator(".s4-recycle-table > article").filter({ hasText: "沟通后确认下周继续了解岗位" });
    await row.getByRole("button", { name: "永久删除", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "确认永久删除", exact: true }).click();
    const action = state === "failed" ? "重试清理" : "核对结果";
    await expect(dialog.getByRole("button", { name: action, exact: true })).toBeVisible();
    await expect(row).toBeVisible();
    await expect(row.getByRole("button", { name: "恢复", exact: true })).toBeDisabled();
    await page.screenshot({ path: test.info().outputPath(`${state}-390.png`), animations: "disabled" });
    await dialog.locator("footer").getByRole("button", { name: "关闭", exact: true }).click();
    await row.getByRole("button", { name: "查看清理状态", exact: true }).click();
    await expect(dialog.getByRole("button", { name: action, exact: true })).toBeVisible();
    await dialog.getByRole("button", { name: action, exact: true }).click();
    await expect(row).toHaveCount(0);
  });
}
