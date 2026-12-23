import { mkdir } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import {
  expectNoHorizontalOverflow,
  trackConsoleErrors,
} from "../stage1/helpers";

const out =
  process.env.FEEDBACK_EVIDENCE_DIR || "artifacts/prototype-feedback-20261202";
test.beforeAll(() => mkdir(out, { recursive: true }));
test.beforeEach(async ({ page }) => {
  page.on("request", (request) => {
    if (!["GET", "HEAD"].includes(request.method()))
      throw new Error(`Unexpected network write: ${request.url()}`);
  });
});

for (const width of [1440, 871]) {
  test(`${width}px 匹配分数右置、无框、统一字体并分段配色`, async ({ page }) => {
    const noErrors = trackConsoleErrors(page);
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("#/positions/position-vla?tab=matching");
    await expect(page.locator(".s4-match-result-list > button")).toHaveCount(
      10,
    );
    await page.getByRole("button", { name: "每页条数", exact: true }).click();
    await page
      .locator(".s4-select-panel")
      .getByRole("button", { name: "每页 50 条", exact: true })
      .click();
    const colors = new Map();
    for (const next of [false, true]) {
      if (next)
        await page.getByRole("button", { name: "下一页", exact: true }).click();
      const scores = await page
        .locator(".s4-match-result-list > button")
        .evaluateAll((rows) =>
          rows.map((row) => {
            const copy = row.querySelector(".s4-match-person-copy");
            const score = row.querySelector(".s4-match-score");
            const a = copy.getBoundingClientRect(),
              b = score.getBoundingClientRect();
            return {
              value: Number.parseInt(score.textContent, 10),
              tone: score.className,
              font: Number.parseFloat(getComputedStyle(score).fontSize),
              color: getComputedStyle(score).color,
              family: getComputedStyle(score).fontFamily,
              copyFamily: getComputedStyle(copy).fontFamily,
              weight: getComputedStyle(score).fontWeight,
              border: getComputedStyle(score).borderWidth,
              background: getComputedStyle(score).backgroundColor,
              right: b.x >= a.right,
              inside: b.right <= row.getBoundingClientRect().right,
            };
          }),
        );
      for (const score of scores) {
        expect(score.right).toBeTruthy();
        expect(score.inside).toBeTruthy();
        expect(score.font).toBe(24);
        expect(score.family).toBe(score.copyFamily);
        expect(score.weight).toBe("500");
        expect(score.border).toBe("0px");
        expect(score.background).toBe("rgba(0, 0, 0, 0)");
        const tone =
          score.value >= 90
            ? "strong"
            : score.value >= 80
              ? "good"
              : score.value >= 70
                ? "watch"
                : "weak";
        expect(score.tone).toContain(`is-${tone}`);
        expect(score.color).toBe({
          strong: "rgb(26, 115, 232)",
          good: "rgb(21, 101, 192)",
          watch: "rgb(230, 126, 34)",
          weak: "rgb(136, 136, 136)",
        }[tone]);
        colors.set(tone, score.color);
      }
    }
    expect(colors.size).toBe(4);
    expect(new Set(colors.values()).size).toBe(4);
    const detailScore = page.locator(".s4-match-detail-head > .s4-match-score");
    await expect(detailScore).toHaveCSS("border-width", "0px");
    await expect(detailScore).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(detailScore).toHaveCSS("font-weight", "500");
    await expectNoHorizontalOverflow(page);
    await page.screenshot({
      path: `${out}/score-ranges-${width}.png`,
      fullPage: true,
      animations: "disabled",
    });
    await noErrors();
  });

  test(`${width}px 候选人概览及编辑移除信息状态，保留求职状态`, async ({ page }) => {
    const noErrors = trackConsoleErrors(page);
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("#/candidates/candidate-linhao");
    await expect(page.getByText("信息状态", { exact: true })).toHaveCount(0);
    await expect(page.getByText("求职状态", { exact: true })).toBeVisible();
    await expect(page.getByText("当前公司", { exact: true })).toBeVisible();
    await expect(page.getByText("当前职位", { exact: true })).toBeVisible();
    await page.screenshot({ path: `${out}/candidate-no-info-status-${width}.png`, fullPage: true, animations: "disabled" });
    await page.getByRole("button", { name: "编辑当前概览", exact: true }).click();
    const editor = page.getByRole("dialog", { name: "编辑当前概览", exact: true });
    await expect(editor.getByText("信息状态", { exact: true })).toHaveCount(0);
    await expect(editor.locator("input")).toHaveCount(5);
    await expect(editor.getByText("当前公司原文", { exact: true })).toBeVisible();
    await expect(editor.getByText("当前职位", { exact: true })).toBeVisible();
    await page.screenshot({ path: `${out}/candidate-editor-no-info-status-${width}.png`, animations: "disabled" });
    await editor.getByRole("button", { name: "取消", exact: true }).click();
    await expect(editor).toHaveCount(0);
    await expectNoHorizontalOverflow(page);
    await noErrors();
  });

  test(`${width}px 详情收藏与列表共用目录，每人只在一个收藏夹，新归属替换旧归属`, async ({
    page,
  }) => {
    const noErrors = trackConsoleErrors(page);
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("#/candidates/candidate-linhao");
    await page.getByRole("button", { name: "加入收藏夹", exact: true }).click();
    const picker = page.getByRole("dialog", {
      name: "加入收藏夹",
      exact: true,
    });
    await expect(
      picker.getByRole("button", { name: "确认加入", exact: true }),
    ).toBeDisabled();
    await expect(picker).toContainText("每位候选人只能放在一个收藏夹里。");
    await expect(picker).toContainText("原有收藏夹归属会被替换");
    await picker.getByRole("radio", { name: /长期观察/ }).click();
    await picker.getByRole("radio", { name: /客户项目/ }).click();
    await expect(picker.locator('[role="radio"][aria-checked="true"]')).toHaveCount(1);
    await picker.getByRole("button", { name: "确认加入", exact: true }).click();
    await expect(picker).toHaveCount(0);
    await expect(page.getByText("已将 1 位候选人加入 1 个收藏夹")).toBeVisible();
    await page.getByRole("button", { name: "加入收藏夹", exact: true }).click();
    await page.screenshot({ path: `${out}/detail-favorite-${width}.png`, animations: "disabled" });
    await picker.getByRole("button", { name: "取消", exact: true }).click();
    await page.getByRole("button", { name: "返回列表", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "将林昊加入收藏夹", exact: true }),
    ).toBeVisible();
    await page.locator(".s4-candidate-filter-toggle").click();
    await page.getByRole("button", { name: "收藏夹", exact: true }).click();
    // 原来在“重点候选人”，换到“客户项目”后就不再属于前者。
    const folders = page.locator(".s4-favorite-panel");
    await folders.getByRole("checkbox", { name: /重点候选人/ }).click();
    await expect(page.locator("tbody tr").filter({ hasText: "赵星羽" })).toHaveCount(1);
    await expect(page.locator("tbody tr").filter({ hasText: "林昊" })).toHaveCount(0);
    await folders.getByRole("checkbox", { name: /重点候选人/ }).click();
    await folders.getByRole("checkbox", { name: /客户项目/ }).click();
    await page.keyboard.press("Escape");
    await expect(
      page.locator("tbody tr").filter({ hasText: "林昊" }),
    ).toHaveCount(1);
    await page.getByRole("button", { name: "将林昊加入收藏夹", exact: true }).click();
    await picker.getByRole("radio", { name: /长期观察/ }).click();
    await picker.getByRole("button", { name: "确认加入", exact: true }).click();
    await expect(page.locator("tbody tr").filter({ hasText: "林昊" })).toHaveCount(0);
    await expectNoHorizontalOverflow(page);
    await noErrors();
  });

  test(`${width}px 沟通记录抽屉删除仅移除当前记录并关闭`, async ({ page }) => {
    const noErrors = trackConsoleErrors(page);
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("#/positions/position-vla?tab=interview");
    const records = page.locator(".s4-interview-record-list > button");
    await expect(records).toHaveCount(8);
    const survivor = await records.nth(1).innerText();
    await records.first().click();
    const drawer = page.getByRole("dialog", {
      name: "沟通记录详情",
      exact: true,
    });
    const title = await drawer.locator("h3").innerText();
    const remove = drawer.getByRole("button", { name: "删除", exact: true });
    await expect(remove).toHaveClass(/s1-button-danger-outline/);
    await expect(
      drawer.getByRole("button", { name: "编辑", exact: true }),
    ).toBeVisible();
    await page.screenshot({ path: `${out}/record-delete-${width}.png`, animations: "disabled" });
    await remove.click();
    await expect(drawer).toHaveCount(0);
    await expect(records).toHaveCount(7);
    await expect(records.filter({ hasText: title })).toHaveCount(0);
    await expect(records.first()).toHaveText(survivor, { useInnerText: true });
    await expect(
      page.getByText("沟通记录已删除", { exact: true }),
    ).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await noErrors();
  });

  test(`${width}px 改密找回为文字链接，两个新密码框均有占位符`, async ({
    page,
  }) => {
    const noErrors = trackConsoleErrors(page);
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("#/settings/profile");
    await page.getByRole("button", { name: "修改密码", exact: true }).click();
    const modal = page.getByRole("dialog", { name: "修改密码", exact: true });
    await expect(modal.getByLabel("新密码", { exact: true })).toHaveAttribute(
      "placeholder",
      /\S/,
    );
    await expect(
      modal.getByLabel("确认新密码", { exact: true }),
    ).toHaveAttribute("placeholder", "再次输入新密码");
    await expect(
      modal.getByRole("button", { name: "忘记当前密码？", exact: true }),
    ).toHaveCount(0);
    const link = modal.getByRole("link", {
      name: "忘记当前密码？",
      exact: true,
    });
    await expect(link).toHaveCSS("font-size", "13px");
    await expect(link).toHaveCSS("font-weight", "400");
    await expect(link).toHaveCSS("line-height", "20px");
    await expect(link).toHaveCSS("font-family", await modal.getByRole("button", { name: "取消", exact: true }).evaluate((el) => getComputedStyle(el).fontFamily));
    await expect(link).toHaveAttribute("href", /#\/forgot-password$/);
    await expectNoHorizontalOverflow(page);
    await page.screenshot({ path: `${out}/password-link-${width}.png`, animations: "disabled" });
    await link.click();
    await expect(page).toHaveURL(/#\/forgot-password$/);
    await expect(modal).toHaveCount(0);
    await noErrors();
  });
}
