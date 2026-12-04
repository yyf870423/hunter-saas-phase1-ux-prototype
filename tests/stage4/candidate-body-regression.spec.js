import { expect, test } from "@playwright/test";
import { trackConsoleErrors } from "../stage1/helpers";

// The original assets case still fails at the unapproved attention-layout assertion.
// This separate scope retains body actions without approving that layout or old path UX.
const facts = page => page.evaluate(() => JSON.parse(sessionStorage.getItem("hunter-prototype-resume-update-jobs-v1")).canonical["candidate-linhao"]);
test.beforeEach(async ({ page }) => {
  await page.route("**/*", route => {
    const request = route.request(), url = new URL(request.url());
    return ["localhost", "127.0.0.1"].includes(url.hostname) && ["GET", "HEAD"].includes(request.method()) ? route.continue() : route.abort();
  });
});

test("详情主体回归（不含未审提醒布局）：分区取消、文件变化阅读和跟进编辑不改简历事实", async ({ page }, info) => {
  const check = trackConsoleErrors(page);
  await page.goto("#/candidates/candidate-linhao?tab=profile");
  await page.getByRole("button", { name: "编辑当前概览", exact: true }).click();
  const before = await facts(page);
  const current = page.getByRole("dialog", { name: "编辑当前概览", exact: true });
  await expect(current).toBeVisible(); await current.getByRole("button", { name: "取消", exact: true }).click();
  await page.goto("#/candidates/candidate-linhao?tab=files");
  await page.getByRole("button", { name: "查看简历变化", exact: true }).click();
  const changes = page.getByRole("dialog", { name: "查看简历变化", exact: true });
  await expect(changes.getByText("论文成果", { exact: true })).toBeVisible();
  await expect(changes.getByText("专利成果", { exact: true })).toBeVisible();
  await changes.locator("footer").getByRole("button", { name: "关闭", exact: true }).click();
  await page.goto("#/candidates/candidate-linhao?tab=timeline");
  await page.locator(".s4-timeline").getByRole("button", { name: "编辑", exact: true }).first().click();
  const editor = page.getByRole("dialog", { name: "编辑跟进记录", exact: true });
  const raw = "  仅供原型主体回归\n候选人确认下周可以电话沟通。  ";
  await editor.getByLabel("内容").fill(raw);
  await editor.getByRole("button", { name: "保存修改", exact: true }).click();
  await expect(page.getByText("跟进记录已更新", { exact: true })).toBeVisible();
  const row = page.locator(".s4-timeline > li").filter({ hasText: "仅供原型主体回归" });
  await expect(row).toHaveCount(1);
  await row.getByRole("button", { name: "编辑", exact: true }).click();
  await expect(editor.getByLabel("内容")).toHaveValue(raw);
  await editor.getByRole("button", { name: "取消", exact: true }).click();
  await row.getByRole("button", { name: "删除", exact: true }).click();
  const deletion = page.getByRole("dialog", { name: "删除跟进记录", exact: true });
  await expect(deletion).toBeVisible(); await deletion.getByRole("button", { name: "取消", exact: true }).click();
  await expect(row).toHaveCount(1);
  expect(await facts(page)).toEqual(before);
  await page.screenshot({ path: info.outputPath("timeline-body-only.png") }); await check();
});

test("详情主体回归（不含未审提醒布局）：匹配操作与原有学术、合作人阅读", async ({ page }, info) => {
  const check = trackConsoleErrors(page);
  await page.goto("#/candidates/candidate-linhao?tab=matching");
  await expect(page.getByText("1 条匹配结果需要更新", { exact: true })).toBeVisible();
  const before = await facts(page);
  await page.getByRole("button", { name: "重新匹配", exact: true }).click();
  const rematch = page.getByRole("dialog", { name: "重新匹配过期结果", exact: true });
  await expect(rematch).toBeVisible(); await rematch.getByRole("button", { name: "取消", exact: true }).click();
  await page.getByRole("button", { name: "匹配岗位", exact: true }).click();
  const matching = page.getByRole("dialog", { name: "匹配岗位", exact: true });
  await matching.getByRole("button", { name: "开始匹配", exact: true }).click();
  await expect(matching.getByText("岗位匹配完成", { exact: true })).toBeVisible();
  await page.goto("#/candidates/candidate-linhao?tab=relations");
  await page.getByRole("tab", { name: /学术成果/ }).click();
  const academic = page.getByRole("tabpanel", { name: "学术成果", exact: true });
  await expect(academic.getByRole("columnheader", { name: "论文或专利名称", exact: true })).toBeVisible();
  await expect(academic.locator("tbody > tr").first()).toBeVisible();
  await page.getByRole("tab", { name: /合作人/ }).click();
  const collaborators = page.getByRole("tabpanel", { name: "合作人", exact: true });
  for (const name of ["合作类型", "合作论文或专利"]) await expect(collaborators.getByRole("columnheader", { name, exact: true })).toBeVisible();
  await expect(collaborators.getByText(/论文共同作者/).first()).toBeVisible();
  await expect(collaborators.locator("tbody > tr").first()).toBeVisible();
  // The global evidence/history sections were explicitly hidden; do not restore the old assertion.
  await expect(page.getByRole("button", { name: "查看全部证据", exact: true })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "AI 处理记录", exact: true })).toHaveCount(0);
  expect(await facts(page)).toEqual(before);
  await page.screenshot({ path: info.outputPath("relations-body-only.png") }); await check();
});
