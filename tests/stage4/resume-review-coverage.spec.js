import { test, expect } from "@playwright/test";

for (const width of [1559, 390]) test(`${width}px 读取范围提示位于审核顶部且不改变归属和默认选择`, async ({ page }, info) => {
  await page.setViewportSize({ width, height: width === 390 ? 844 : 865 });
  await page.route("**/*", route => {
    const request = route.request(), url = new URL(request.url());
    return ["127.0.0.1", "localhost"].includes(url.hostname) && ["GET", "HEAD"].includes(request.method()) ? route.continue() : route.abort();
  });
  await page.goto("#/candidates/candidate-linhao?tab=files");
  await page.getByRole("button", { name: "上传新简历", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "上传新简历", exact: true });
  await dialog.locator("input[type=file]").setInputFiles({ name: "coverage-fictional.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n% fictional only\n%%EOF") });
  await dialog.getByRole("button", { name: "上传并解析", exact: true }).click();
  await expect(page.getByRole("heading", { name: "林昊 · 核对简历归属", exact: true })).toBeVisible();
  await expect(page.locator(".s4-state-banner").filter({ hasText: "本次简历未完整解析" })).toHaveCount(0);
  await page.evaluate(() => {
    const key = "hunter-prototype-resume-update-jobs-v1";
    const state = JSON.parse(sessionStorage.getItem(key));
    const job = state.jobs[new URLSearchParams(location.hash.split("?")[1]).get("job")];
    job.comparison.staged.coverage = { ...job.comparison.staged.coverage, complete: false, input_characters: 18000, total_characters: 24000, limitations: ["本次模型输入未覆盖全部已读取文本。"] };
    sessionStorage.setItem(key, JSON.stringify(state));
  });
  await page.reload();
  const banner = page.locator(".s4-state-banner-warning").filter({ hasText: "本次简历未完整解析" });
  await expect(banner).toBeVisible();
  await expect(banner).toContainText("18,000 / 24,000 字符");
  await expect(banner).toContainText("请核对原件后再确认");
  const dimensions = await banner.boundingBox();
  const table = await page.locator(".s4-field-change-table").boundingBox();
  expect(dimensions.y + dimensions.height).toBeLessThanOrEqual(table.y);
  expect(dimensions.x).toBeGreaterThanOrEqual(0);
  expect(dimensions.x + dimensions.width).toBeLessThanOrEqual(width);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: info.outputPath(`coverage-${width}.png`), animations: "disabled" });
  await page.getByRole("button", { name: "属于此人", exact: true }).click();
  await expect(page.getByRole("heading", { name: "林昊 · 审核资料变化", exact: true })).toBeVisible();
  await expect(banner).toBeVisible();
  await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(0);
});
