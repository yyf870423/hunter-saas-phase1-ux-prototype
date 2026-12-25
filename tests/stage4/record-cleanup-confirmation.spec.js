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

test("跟进记录可加附件、看编辑历史，删除后从回收站恢复", async ({ page }) => {
  await page.goto("#/candidates/candidate-linhao?tab=timeline");
  const rows = page.locator(".s4-timeline > li");
  await expect(rows).toHaveCount(3);
  // 邮件和资料更新来自真实消息，不能在这里改。
  await expect(page.locator(".s4-timeline").getByRole("button", { name: "编辑", exact: true })).toHaveCount(1);
  const preview = page.waitForEvent("popup");
  await rows.first().getByRole("button", { name: "预览 沟通要点.txt" }).click();
  await (await preview).close();
  const downloaded = page.waitForEvent("download");
  await rows.first().getByRole("button", { name: "下载 沟通要点.txt" }).click();
  expect((await downloaded).suggestedFilename()).toBe("沟通要点.txt");

  await rows.first().getByRole("button", { name: "编辑", exact: true }).click();
  const editor = page.getByRole("dialog", { name: "编辑跟进记录", exact: true });
  await editor.locator('input[type="file"]').setInputFiles({ name: "岗位说明.pdf", mimeType: "application/pdf", buffer: Buffer.from("demo") });
  await expect(editor.getByRole("button", { name: "预览 岗位说明.pdf" })).toBeVisible();
  await editor.getByLabel("内容").fill("候选人确认下周二沟通。");
  await editor.getByRole("button", { name: "保存修改" }).click();
  await page.reload();
  await expect(rows.first()).toContainText("候选人确认下周二沟通。");
  await expect(rows.first()).toContainText("岗位说明.pdf");

  await rows.first().getByRole("button", { name: "编辑", exact: true }).click();
  await editor.getByRole("button", { name: "编辑历史", exact: true }).click();
  const history = page.getByRole("dialog", { name: "编辑历史", exact: true });
  const revisions = history.locator(".s4-record-revision");
  await expect(revisions).toHaveCount(5);
  await expect(revisions.first()).toContainText("版本 5 · 编辑记录");
  const [before, after] = [0, 1].map((index) => revisions.first().locator(".s4-record-history-compare > section").nth(index));
  await expect(before).toContainText("候选人希望岗位有明确的数据闭环和真机落地资源。");
  await expect(after).toContainText("候选人确认下周二沟通。");
  await expect(after).toContainText("岗位说明.pdf");
  await expect(revisions.last()).toContainText("无此版本内容");
  await page.keyboard.press("Escape");
  await expect(history).toHaveCount(0);
  await expect(editor).toBeVisible();
  await editor.getByRole("button", { name: "取消" }).click();

  await rows.first().getByRole("button", { name: "删除", exact: true }).click();
  const deletion = page.getByRole("dialog", { name: "删除跟进记录" });
  await expect(deletion).toContainText("删除后移入回收站，30天内可恢复原记录、编辑历史和附件。");
  await deletion.getByRole("button", { name: "确认删除" }).click();
  await expect(rows).toHaveCount(2);
  await page.goto("#/recycle-bin");
  const bin = page.locator(".s4-recycle-table > article").filter({ hasText: "候选人确认下周二沟通。" });
  await bin.getByRole("button", { name: "编辑历史" }).click();
  await expect(revisions.first()).toContainText("版本 6 · 移入回收站");
  await page.keyboard.press("Escape");
  await bin.getByRole("button", { name: "恢复", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "确认恢复" }).click();
  await expect(bin).toHaveCount(0);
  await page.goto("#/candidates/candidate-linhao?tab=timeline");
  await expect(rows).toHaveCount(3);
  await expect(rows.first()).toContainText("岗位说明.pdf");
});

test("回收站按删除时间筛选，批量恢复，同名公司需单独处理", async ({ page }) => {
  await page.goto("#/recycle-bin");
  const rows = page.locator(".s4-recycle-table > article");
  await expect(rows).toHaveCount(7);
  let current = "全部时间";
  const range = async (label) => {
    await page.locator(".s4-filter-bar").getByRole("button", { name: current, exact: true }).click();
    await page.locator(".s4-select-options").getByRole("button", { name: label, exact: true }).click();
    current = label;
  };
  await range("近 24 小时");
  await expect(rows).toHaveCount(2);
  await range("近 7 天");
  await expect(rows).toHaveCount(5);
  await range("全部时间");
  await page.getByRole("checkbox", { name: "选择沈明哲" }).click();
  await page.getByRole("checkbox", { name: "选择极光机器人" }).click();
  const bar = page.locator(".s4-bulk-bar");
  await expect(bar).toContainText("已选 2 项");
  await bar.getByRole("button", { name: "恢复所选" }).click();
  await expect(page.getByText("已恢复 1 项。“极光机器人”未恢复：已有同名公司，请单独恢复并核对。")).toBeVisible();
  await expect(rows).toHaveCount(6);
  await expect(bar).toContainText("已选 1 项");
  await page.getByRole("checkbox", { name: "选择极光机器人" }).click();
  await expect(bar).toHaveCount(0);
  await page.getByRole("checkbox", { name: "选择机器人感知算法工程师" }).click();
  await bar.getByRole("button", { name: "恢复所选" }).click();
  await expect(page.getByText("已恢复 1 项资产", { exact: true })).toBeVisible();
  await expect(rows).toHaveCount(5);
});
