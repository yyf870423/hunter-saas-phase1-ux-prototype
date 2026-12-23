import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow, trackConsoleErrors } from "../stage1/helpers";

for (const width of [1440, 390])
  test(`${width}px 岗位流程可切换到列表，人数与看板一致并能打开记录`, async ({ page }) => {
    const noErrors = trackConsoleErrors(page);
    await page.setViewportSize({ width, height: 900 });
    await page.goto("#/positions/position-vla?tab=pipeline");
    const toolbar = page.locator(".s4-pipeline-toolbar");
    const cards = await page.locator(".s4-kanban article").count();
    expect(cards).toBeGreaterThan(0);
    await toolbar.getByRole("button", { name: "列表", exact: true }).click();
    const rows = page.locator(".s4-compact-table > article");
    await expect(rows).toHaveCount(cards);
    await rows.first().getByRole("button", { name: "查看记录", exact: true }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expectNoHorizontalOverflow(page);
    await noErrors();
  });
