import { expect, test } from "@playwright/test";

const button = (root, name) => root.getByRole("button", { name, exact: true });

test("核对额度用完后先确认再继续，已发现的结果保留", async ({ page }) => {
  await page.goto("#/candidates/duplicates");
  await button(page, "原型演示场景").click();
  await button(page, "核对额度用完").click();
  await button(page, "重新扫描全部候选人").click();
  await button(page.getByRole("dialog"), "开始扫描").click();
  const scan = page.getByRole("region", { name: "扫描状态" });
  await expect(scan).toContainText("本次扫描尚未完成");
  await expect(scan).toContainText("已检查 8 / 54 份");
  await button(scan, "继续本次扫描").click();
  const dialog = page.getByRole("dialog", { name: "继续核对剩余档案？" });
  await expect(dialog).toContainText("继续后最多增加40次模型核对，按实际调用计费；用完后再次暂停，不会自动追加。");
  await button(dialog, "暂不继续").click();
  await expect(scan).toContainText("已检查 8 / 54 份");
  await button(scan, "继续本次扫描").click();
  await button(dialog, "继续核对").click();
  await expect(scan).toContainText("本次扫描已完成", { timeout: 12000 });
  await expect(page.getByRole("tab", { name: "待处理 4" })).toBeVisible();
});

test("从候选人详情只检查这个人，不影响全部扫描", async ({ page }) => {
  await page.goto("#/candidates/candidate-linhao");
  await button(page, "检查疑似重复").click();
  await expect(page.getByRole("heading", { name: "当前候选人的重复检查" })).toBeVisible();
  const scan = page.getByRole("region", { name: "扫描状态" });
  await expect(scan).toContainText("本次扫描已完成", { timeout: 12000 });
  await expect(page.locator(".s4-dedup-group-row")).toHaveCount(1);
  await expect(page.locator(".s4-dedup-group-row")).toContainText("林昊 / Hao Lin");
  await button(page, "重新检查当前候选人").click();
  const dialog = page.getByRole("dialog", { name: "重新检查当前候选人？" });
  await expect(dialog).toContainText("以当前候选人为起点，与当前工作空间内有权查看的有效档案核对。");
  await button(dialog, "开始检查").click();
  await expect(scan).toContainText("正在检查候选人");
  await page.goto("#/candidates/duplicates");
  await expect(page.getByRole("heading", { name: "重复候选人" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "待处理 4" })).toBeVisible();
});
