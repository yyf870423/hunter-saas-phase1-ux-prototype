import { mkdir } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import {
  expectNoHorizontalOverflow,
  trackConsoleErrors,
} from "../stage1/helpers";

const out =
  process.env.DECISION_EVIDENCE_DIR || "artifacts/product-decisions-20261202";
const matchRoute = "#/positions/position-vla?tab=matching";
const recordRoute = "#/positions/position-vla?tab=interview";
const choose = async (page, trigger, option) => {
  await trigger.click();
  await page
    .locator(".s4-select-panel")
    .getByRole("button", { name: option, exact: true })
    .click();
};
test.beforeAll(() => mkdir(out, { recursive: true }));
test.beforeEach(async ({ page }) => {
  page.on("request", (request) => {
    if (!["GET", "HEAD"].includes(request.method()))
      throw new Error(`Unexpected network write: ${request.url()}`);
  });
});

for (const width of [1440, 871]) {
  test(`${width}px 推荐分类、分页默认详情、空态与不合适恢复`, async ({
    page,
  }) => {
    const noErrors = trackConsoleErrors(page);
    await page.setViewportSize({ width, height: 1000 });
    await page.goto(matchRoute);
    const list = page.locator(".s4-match-result-list > button");
    const heading = page.locator(".s4-match-detail-head h2");
    const firstName = (
      await list.first().locator("b").first().innerText()
    ).trim();
    await expect(heading).toHaveText(firstName);
    await expect(list).toHaveCount(10);
    await expect(
      page.getByRole("tab", { name: /硬门槛拒绝|未完成匹配/ }),
    ).toHaveCount(0);
    await choose(
      page,
      page.getByRole("button", { name: "每页条数", exact: true }),
      "每页 20 条",
    );
    await expect(list).toHaveCount(20);
    await page.getByRole("button", { name: "下一页", exact: true }).click();
    await expect(heading).toHaveText(
      (await list.first().locator("b").first().innerText()).trim(),
    );
    await list.nth(3).click();
    await page
      .getByPlaceholder("搜索姓名、公司或职位")
      .fill("不存在的测试人选");
    await expect(list).toHaveCount(0);
    await expect(heading).toHaveCount(0);
    await expect(page.getByText("暂无候选人结果")).toBeVisible();
    await page.getByPlaceholder("搜索姓名、公司或职位").fill("");
    await expect(heading).toHaveText(firstName);
    await page.getByRole("button", { name: "不合适", exact: true }).click();
    await expect(heading).not.toHaveText(firstName);
    await page.reload();
    await expect(heading).not.toHaveText(firstName);
    await page.goto("#/positions/position-hand?tab=matching");
    await expect(heading).toHaveText(firstName);
    await page.goto(matchRoute);
    await page.getByRole("tab", { name: /不合适/ }).click();
    await list.filter({ hasText: firstName }).click();
    await expect(page.getByText("用户标记：当前岗位不合适")).toBeVisible();
    await page.getByRole("button", { name: "恢复到结果", exact: true }).click();
    await expect(heading).toHaveText(firstName);
    await expect(page.getByText("用户标记：当前岗位不合适")).toHaveCount(0);
    await page.getByRole("tab", { name: /可考虑/ }).click();
    await expect(page.locator(".s4-match-gate b")).toHaveText("可考虑");
    await expectNoHorizontalOverflow(page);
    await page.screenshot({
      path: `${out}/matching-${width}.png`,
      fullPage: true,
    });
    await noErrors();
  });

  test(`${width}px 岗位阶段配置与沟通记录同源，旧阶段保留`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("#/positions/position-vla?tab=pipeline");
    await expect(page.getByRole("tab", { name: /人才梳理/ })).toHaveCount(0);
    await page.getByRole("button", { name: "配置阶段", exact: true }).click();
    const config = page.getByRole("dialog", { name: "配置岗位推进阶段" });
    await config.locator("input").nth(1).fill("客户沟通");
    await config.getByRole("button", { name: "保存配置", exact: true }).click();
    await page.goto(recordRoute);
    await page.getByRole("button", { name: "新增记录", exact: true }).click();
    const editor = page.getByRole("dialog", { name: "新增沟通记录" });
    await editor.getByRole("button", { name: "流程阶段", exact: true }).click();
    const options = page.locator(".s4-select-panel");
    for (const name of [
      "储备",
      "客户沟通",
      "一面",
      "二面",
      "谈薪",
      "已入职",
      "已落选",
      "候选人放弃",
      "候选人不合适",
    ])
      await expect(
        options.getByRole("button", { name, exact: true }),
      ).toBeVisible();
    await expect(
      options.getByRole("button", { name: "综合记录", exact: true }),
    ).toHaveCount(0);
    await options
      .getByRole("button", { name: "客户沟通", exact: true })
      .click();
    await editor.locator("textarea").fill("测试沟通记录，仅分类，不推进人选。");
    await editor.getByRole("button", { name: "保存记录", exact: true }).click();
    await expect(
      page.locator(".s4-interview-record-list > button").first(),
    ).toContainText("客户沟通");
    await expect(
      page.getByText("原阶段：终面", { exact: false }).first(),
    ).toBeVisible();
    await page.screenshot({
      path: `${out}/record-stages-${width}.png`,
      fullPage: true,
    });
    await page.goto("#/positions/position-vla?tab=talent-map");
    await expect(
      page.getByRole("heading", { name: "重点人才", exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("tab", { name: "岗位资料", exact: true }),
    ).toHaveAttribute("aria-selected", "true");
  });

  test(`${width}px 手工链接来源与校验，不抹掉已核验系统链接`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("#/candidates/candidate-linhao");
    await page.getByRole("button", { name: "编辑链接", exact: true }).click();
    const editor = page.getByRole("dialog", { name: "编辑公开资料链接" });
    await editor
      .getByRole("textbox", { name: "新增链接" })
      .fill("javascript:alert(1)");
    await editor.getByRole("button", { name: "保存修改", exact: true }).click();
    await expect(editor.getByText(/请输入不含账号密码/)).toBeVisible();
    await editor
      .getByRole("textbox", { name: "新增链接" })
      .fill("https://github.com/haolin-robotics");
    await editor.getByRole("button", { name: "保存修改", exact: true }).click();
    await expect(editor.getByText("这个公开链接已经存在")).toBeVisible();
    await editor
      .getByRole("textbox", { name: "新增链接" })
      .fill("https://github.com/prototype-source-example");
    await editor.getByRole("button", { name: "保存修改", exact: true }).click();
    const links = page.locator(".s4-link-list");
    await expect(links.getByText("用户提供", { exact: true })).toHaveCount(1);
    await expect(links.getByText("已验证", { exact: true })).toHaveCount(2);
    await page.reload();
    await expect(links.getByText("用户提供", { exact: true })).toHaveCount(1);
    await page.screenshot({
      path: `${out}/public-link-${width}.png`,
      fullPage: true,
    });
    await expectNoHorizontalOverflow(page);
  });

  test(`${width}px 图谱关联已有资产按类型筛选并保留类型区分`, async ({
    page,
  }) => {
    const noErrors = trackConsoleErrors(page);
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("#/mappings/mapping-embodied");
    await page
      .getByRole("button", { name: "添加节点", exact: true })
      .first()
      .click();
    await page.getByRole("button", { name: "选择资产", exact: true }).click();
    const picker = page.getByRole("dialog", {
      name: "关联已有资产",
      exact: true,
    });
    for (const type of [
      "招聘机会",
      "公司联系人",
      "岗位",
      "候选人",
      "公司",
    ]) {
      await choose(
        page,
        picker.getByRole("button", { name: "资产类型", exact: true }),
        type,
      );
      const items = picker.locator(".tg-asset-picker-list > button");
      expect(await items.count()).toBeGreaterThan(0);
      for (const meta of await items.locator("small").allInnerTexts())
        expect(meta.startsWith(`${type} · `)).toBeTruthy();
    }
    await choose(page, picker.getByRole("button", { name: "资产类型", exact: true }), "全部类型");
    await picker.getByRole("button", { name: "资产类型", exact: true }).click();
    for (const type of ["论文", "专利"])
      await expect(page.locator(".s4-select-panel").getByRole("button", { name: type, exact: true })).toHaveCount(0);
    await page.keyboard.press("Escape");
    for (const meta of await picker.locator(".tg-asset-picker-list small").allInnerTexts())
      expect(meta).not.toMatch(/^(论文|专利) · /);
    expect(new Set((await picker.locator(".tg-asset-picker-list small").allInnerTexts()).map((text) => text.split(" · ")[0])).size).toBeGreaterThan(1);
    await picker
      .getByRole("textbox", { name: "搜索已有资产" })
      .fill("不存在的资产");
    await expect(
      picker.getByText("未找到已有资产", { exact: true }),
    ).toBeVisible();
    await picker.getByRole("textbox", { name: "搜索已有资产" }).fill("");
    await expectNoHorizontalOverflow(page);
    await page.screenshot({ path: `${out}/asset-picker-${width}.png` });
    await noErrors();
  });

  test(`${width}px 改密当前密码验证、可见性、成功后重新登录`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("#/settings/profile");
    await page.getByRole("button", { name: "修改密码", exact: true }).click();
    const modal = page.getByRole("dialog", { name: "修改密码", exact: true });
    await modal.getByLabel("当前密码", { exact: true }).fill("wrong-password");
    await modal
      .getByLabel("新密码", { exact: true })
      .fill("NewDemoPassword2026!");
    await modal.getByLabel("确认新密码", { exact: true }).fill("different");
    await modal.getByRole("button", { name: "确认修改", exact: true }).click();
    await expect(modal.getByText("当前密码不正确，请重试")).toBeVisible();
    await expect(modal.getByText("两次输入的新密码不一致")).toBeVisible();
    await modal.getByLabel("当前密码", { exact: true }).fill("HunterDemo2026!");
    await modal
      .getByLabel("确认新密码", { exact: true })
      .fill("NewDemoPassword2026!");
    await modal
      .getByRole("button", { name: "显示新密码", exact: true })
      .click();
    await expect(modal.getByLabel("新密码", { exact: true })).toHaveAttribute(
      "type",
      "text",
    );
    await page.screenshot({ path: `${out}/password-change-${width}.png` });
    await modal.getByRole("button", { name: "确认修改", exact: true }).click();
    await expect(page).toHaveURL(/#\/login\?method=email&password=changed/);
    await expect(page.getByRole("status")).toContainText("所有设备需重新登录");
    await page.getByLabel("邮箱", { exact: true }).fill("demo@example.com");
    await page.getByLabel("密码", { exact: true }).fill("NewDemoPassword2026!");
    await page.getByRole("button", { name: "登录", exact: true }).click();
    await expect(page).toHaveURL(/#\/home$/);
    await page.goto("#/settings/profile?state=phone-only");
    await expect(
      page.getByRole("button", { name: "修改密码", exact: true }),
    ).toHaveCount(0);
  });

  test(`${width}px 邮箱找回正常/错误路径，不自动登录，不泄露邮箱存在性`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("#/login?method=email");
    await page.getByRole("button", { name: "忘记密码？", exact: true }).click();
    await page
      .getByLabel("登录邮箱", { exact: true })
      .fill("unknown@example.com");
    await page
      .getByRole("button", { name: "获取邮箱验证码", exact: true })
      .click();
    const neutral =
      "如果该邮箱可用于找回，我们会向它发送验证码。请查看收件箱或垃圾邮件。";
    await expect(page.getByText(neutral, { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "更换邮箱", exact: true }).click();
    await page.getByLabel("登录邮箱", { exact: true }).fill("demo@example.com");
    await page
      .getByRole("button", { name: "获取邮箱验证码", exact: true })
      .click();
    await expect(page.getByText(neutral, { exact: true })).toBeVisible();
    await page.getByLabel("邮箱验证码", { exact: true }).fill("000000");
    await page.getByRole("button", { name: "验证并继续", exact: true }).click();
    await expect(
      page.getByText("验证码无效或已过期，请检查后重试"),
    ).toBeVisible();
    await page.getByLabel("邮箱验证码", { exact: true }).fill("246810");
    await page.getByRole("button", { name: "验证并继续", exact: true }).click();
    await page.getByLabel("新密码", { exact: true }).fill("short");
    await page.getByLabel("确认新密码", { exact: true }).fill("different");
    await page.getByRole("button", { name: "重置密码", exact: true }).click();
    await expect(page.getByText("密码需为 8–128 个字符")).toBeVisible();
    await page
      .getByLabel("新密码", { exact: true })
      .fill("ResetDemoPassword2026!");
    await page
      .getByLabel("确认新密码", { exact: true })
      .fill("ResetDemoPassword2026!");
    await page.screenshot({
      path: `${out}/password-reset-${width}.png`,
      fullPage: true,
    });
    await page.getByRole("button", { name: "重置密码", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "密码已重置", exact: true }),
    ).toBeVisible();
    await expect(page).toHaveURL(/#\/forgot-password/);
    await expectNoHorizontalOverflow(page);
    await page
      .getByRole("button", { name: "返回登录", exact: true })
      .last()
      .click();
    await expect(page).toHaveURL(/#\/login\?method=email/);
    await page.getByLabel("邮箱", { exact: true }).fill("demo@example.com");
    await page
      .getByLabel("密码", { exact: true })
      .fill("ResetDemoPassword2026!");
    await page.getByRole("button", { name: "登录", exact: true }).click();
    await expect(page).toHaveURL(/#\/home$/);
  });
}

test("找回验证码过期与尝试次数上限", async ({ page }) => {
  await page.clock.install();
  await page.goto("#/forgot-password");
  await page.getByLabel("登录邮箱", { exact: true }).fill("demo@example.com");
  await page
    .getByRole("button", { name: "获取邮箱验证码", exact: true })
    .click();
  await page.clock.fastForward(301_000);
  await page.getByLabel("邮箱验证码", { exact: true }).fill("246810");
  await page.getByRole("button", { name: "验证并继续", exact: true }).click();
  await expect(page.getByText("验证码已过期，请重新获取")).toBeVisible();
  await page.getByRole("button", { name: "重新获取", exact: true }).click();
  await page.getByLabel("邮箱验证码", { exact: true }).fill("000000");
  for (let i = 0; i < 6; i++)
    await page.getByRole("button", { name: "验证并继续", exact: true }).click();
  await expect(page.getByText("尝试次数过多，请重新获取验证码")).toBeVisible();
});

test("候选人流程列沿用泳道危险色，列表收藏入口保留", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("#/positions/position-vla?tab=pipeline");
  await expect(
    page
      .locator(".s4-kanban > section")
      .filter({ has: page.locator("header > b", { hasText: "候选人放弃" }) }),
  ).toHaveClass(/s4-kanban-danger/);
  await page.goto("#/candidates");
  await page.getByRole("button", { name: "设置显示列", exact: true }).click();
  const panel = page.locator(".s4-column-panel");
  for (const label of [
    "公司",
    "职位",
    "学历",
    "技能",
    "行业",
    "年限",
    "年龄",
    "地点",
  ])
    await panel.getByRole("checkbox", { name: label, exact: true }).uncheck();
  await panel.getByRole("checkbox", { name: "流程", exact: true }).check();
  await page.getByRole("button", { name: "设置显示列", exact: true }).click();
  const row = page.getByRole("row", { name: /王奕/ });
  await expect(row.locator(".s4-pipeline-stage-tag")).toHaveText("候选人放弃");
  await expect(row.locator(".s4-pipeline-stage-tag")).toHaveClass(/is-danger/);
  await page.screenshot({
    path: `${out}/candidate-stage-colors.png`,
    fullPage: true,
  });
});

test("通知首次已读与到期呈现跨刷新保留，仅演示不清理业务资料", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("#/home");
  await page.getByRole("button", { name: "打开通知", exact: true }).click();
  const unread = await page
    .locator(".s1-notification-list > button.is-unread")
    .allInnerTexts();
  expect(unread.length).toBeGreaterThan(0);
  await page.getByRole("button", { name: "全部已读", exact: true }).click();
  await page.keyboard.press("Escape");
  await page.reload();
  await expect(
    page.getByRole("button", { name: "打开通知", exact: true }).locator("em"),
  ).toHaveCount(0);
  const readTime = await page.evaluate(() => Date.now());
  await page.clock.setSystemTime(new Date(readTime + 31 * 86400000));
  await page.reload();
  await page.getByRole("button", { name: "打开通知", exact: true }).click();
  const after = await page
    .locator(".s1-notification-list > button")
    .allInnerTexts();
  for (const text of unread) expect(after).not.toContain(text);
});
