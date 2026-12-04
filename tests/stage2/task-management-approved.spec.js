import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page, baseURL }) => {
  const origin = new URL(baseURL).origin;
  await page.route("**/*", route => {
    const request = route.request(), url = new URL(request.url());
    return ["data:", "blob:"].includes(url.protocol) ||
      (url.origin === origin && ["GET", "HEAD"].includes(request.method()))
      ? route.continue() : route.abort();
  });
});

for (const width of [1559, 1030, 390]) {
  test(`task groups and reminders at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 865 });
    await page.goto("#/tasks/task-interview-summary");
    await expect(page.locator(".s2-detail-header .s1-status")).toHaveCount(0);
    if (width === 390) await page.getByRole("button", { name: "打开任务列表", exact: true }).click();
    const list = page.locator(".s2-history-list").filter({ visible: true });
    await expect(list.locator(".s2-history-group-title")).toHaveText(["置顶", "最近"]);
    const input = list.locator('[data-task-id="mapping-embodied"]');
    const result = list.locator('[data-task-id="client-xinglan"]');
    await expect(input.getByText("需要用户输入", { exact: true })).toBeVisible();
    await expect(result.getByRole("img", { name: "有新结果待查看" })).toBeVisible();
    if (width !== 390) {
      await input.hover();
      await expect(input.getByText("需要用户输入", { exact: true })).toBeHidden();
      await expect(input.getByRole("button", { name: /更多操作/ })).toBeVisible();
      await result.hover();
      await expect(result.getByRole("img", { name: "有新结果待查看" })).toBeHidden();
      await page.mouse.move(width - 20, 800);
      await expect(input.getByText("需要用户输入", { exact: true })).toBeVisible();
      await expect(result.getByRole("img", { name: "有新结果待查看" })).toBeVisible();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: test.info().outputPath(`task-groups-${width}.png`), animations: "disabled" });
  });
}

test("rename, pin groups and archive preserve task content", async ({ page }) => {
  await page.setViewportSize({ width: 1559, height: 865 });
  await page.goto("#/tasks/task-interview-summary");
  const list = page.locator(".s2-history-list").filter({ visible: true });
  const row = id => list.locator(`[data-task-id="${id}"]`);
  const draft = page.locator(".s2-composer textarea");
  await draft.fill("保留未发送的要求");
  for (const id of ["position-vla", "client-xinglan"]) {
    await row(id).hover();
    await row(id).getByRole("button", { name: /取消置顶：/ }).click();
  }
  await expect(list.locator(".s2-history-group-title")).toHaveText(["最近"]);
  await row("task-interview-summary").hover();
  await row("task-interview-summary").getByRole("button", { name: /置顶任务：/ }).click();
  await expect(list.getByRole("region", { name: "置顶", exact: true }).locator("[data-task-id]")).toHaveCount(1);
  await expect(draft).toHaveValue("保留未发送的要求");
  await row("task-interview-summary").hover();
  await row("task-interview-summary").getByRole("button", { name: /更多操作：/ }).click();
  await page.getByRole("menuitem", { name: "重命名", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "重命名任务", exact: true });
  await dialog.getByRole("textbox").fill("整理面试反馈与待确认事项");
  await dialog.getByRole("button", { name: "保存", exact: true }).click();
  await expect(page.locator(".s2-detail-header h1")).toHaveText("整理面试反馈与待确认事项");
  await expect(draft).toHaveValue("保留未发送的要求");
  await page.reload();
  await expect(page.locator(".s2-detail-header h1")).toHaveText("整理面试反馈与待确认事项");
  await row("task-interview-summary").hover();
  await row("task-interview-summary").getByRole("button", { name: /更多操作：/ }).click();
  await page.getByRole("menuitem", { name: "归档任务", exact: true }).click();
  await expect(row("task-interview-summary")).toHaveCount(0);
  await page.getByRole("button", { name: "查看已归档任务", exact: true }).filter({ visible: true }).click();
  await expect(list.locator(".s2-history-group-title")).toHaveText(["已归档"]);
  await row("task-interview-summary").hover();
  await row("task-interview-summary").getByRole("button", { name: /更多操作：/ }).click();
  await page.getByRole("menuitem", { name: "取消归档", exact: true }).click();
  await page.getByRole("button", { name: "查看最近任务", exact: true }).filter({ visible: true }).click();
  await expect(row("task-interview-summary")).toBeVisible();
});

test("periodic history stays scoped to the selected task", async ({ page }) => {
  await page.setViewportSize({ width: 1559, height: 865 });
  await page.goto("#/tasks/periodic?selected=periodic-startups");
  await expect(page.locator(".s2-periodic-view-tabs")).toHaveCount(0);
  await page.locator(".s2-periodic-actions").getByRole("button", { name: /运行记录/ }).click();
  await expect(page.locator(".s2-task-run-history")).toBeVisible();
  await expect(page.locator(".s2-periodic-list")).toBeVisible();
});
