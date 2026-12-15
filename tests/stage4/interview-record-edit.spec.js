import { mkdir } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import {
  expectNoHorizontalOverflow,
  trackConsoleErrors,
} from "../stage1/helpers";

const output =
  process.env.R04_EVIDENCE_DIR || "artifacts/stage4-interview-edit";
const route = "#/positions/position-vla?tab=interview";
const recordButtons = (page) =>
  page.locator(".s4-interview-record-list > button");
const detail = (page) =>
  page.getByRole("dialog", { name: "沟通记录详情", exact: true });
const editor = (page) =>
  page.getByRole("dialog", { name: "编辑沟通记录", exact: true });

test.beforeAll(async () => {
  await mkdir(output, { recursive: true });
});

for (const width of [1440, 871]) {
  test(`${width}px 详情抽屉打开编辑弹窗，保存更新同一条记录`, async ({
    page,
  }) => {
    const assertNoErrors = trackConsoleErrors(page);
    const writes = [];
    page.on("request", (request) => {
      if (!["GET", "HEAD"].includes(request.method()))
        writes.push(request.url());
    });
    await page.setViewportSize({ width, height: 1000 });
    await page.goto(route);
    await expect(recordButtons(page)).toHaveCount(8);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: `${output}/after-list-${width}.png`,
      fullPage: true,
      animations: "disabled",
    });
    await recordButtons(page).first().click();
    await expect(
      detail(page).getByRole("button", { name: "编辑", exact: true }),
    ).toBeVisible();
    await page.screenshot({
      path: `${output}/after-drawer-${width}.png`,
      animations: "disabled",
    });
    const original = await detail(page).locator("section p").textContent();
    await detail(page)
      .getByRole("button", { name: "编辑", exact: true })
      .click();
    const form = editor(page);
    await expect(form).toBeVisible();
    await expect(detail(page)).toBeVisible();
    await expect(form.locator("textarea")).toHaveValue(original);
    await expect(
      form.getByRole("button", { name: "流程阶段", exact: true }),
    ).toHaveText("二面");
    await expect(
      form.getByRole("button", { name: "关联候选人", exact: true }),
    ).toHaveText("林昊");
    await expect(form.getByRole("textbox", { name: "信息来源" })).toHaveValue(
      "候选人推进记录 · 面试后回访",
    );
    await expect(form).toContainText("林昊-技术二面回访.md");
    await expectNoHorizontalOverflow(page);
    await page.screenshot({
      path: `${output}/editor-prefilled-${width}.png`,
      animations: "disabled",
    });

    await form
      .locator("textarea")
      .fill("已核对的项目复盘。保留个人职责与团队贡献的区分。");
    await form
      .getByRole("textbox", { name: "信息来源" })
      .fill("客户回访 · 人工修正");
    await form.getByRole("button", { name: "流程阶段", exact: true }).click();
    await page
      .locator(".s4-select-panel")
      .getByRole("button", { name: "谈薪", exact: true })
      .click();
    await form.getByRole("button", { name: "关联候选人", exact: true }).click();
    await page
      .locator(".s4-select-panel")
      .getByRole("button", { name: "陈楚宁", exact: true })
      .click();
    await form.getByRole("button", { name: "保存记录", exact: true }).click();
    await expect(form).toHaveCount(0);
    await expect(detail(page)).toContainText("已核对的项目复盘");
    await expect(detail(page)).toContainText("客户回访 · 人工修正");
    await expect(detail(page)).toContainText("陈楚宁");
    await expect(detail(page)).toContainText("谈薪 · 2026-08-29");
    await expect(detail(page)).toContainText("仍适用");
    await expect(detail(page)).toContainText("林昊-技术二面回访.md");
    await expect(recordButtons(page)).toHaveCount(8);
    await page.screenshot({
      path: `${output}/saved-drawer-${width}.png`,
      animations: "disabled",
    });
    await detail(page)
      .getByRole("button", { name: "关闭", exact: true })
      .click();
    await expect(recordButtons(page).first()).toContainText("已核对的项目复盘");
    await recordButtons(page).first().click();
    await detail(page)
      .getByRole("button", { name: "编辑", exact: true })
      .click();
    await expect(editor(page).locator("textarea")).toHaveValue(
      "已核对的项目复盘。保留个人职责与团队贡献的区分。",
    );
    expect(writes).toEqual([]);
    await assertNoErrors();
  });

  test(`${width}px 取消、关闭和Escape只退出编辑，不修改或关闭原记录`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto(route);
    await recordButtons(page).first().click();
    const original = await detail(page).locator("section p").textContent();
    for (const action of ["取消", "关闭", "Escape"]) {
      await detail(page)
        .getByRole("button", { name: "编辑", exact: true })
        .click();
      await editor(page).locator("textarea").fill("未保存的修改不应写入原记录");
      if (action === "Escape") await page.keyboard.press("Escape");
      else
        await editor(page)
          .getByRole("button", { name: action, exact: true })
          .click();
      await expect(editor(page)).toHaveCount(0);
      await expect(detail(page)).toBeVisible();
      await expect(detail(page).locator("section p")).toHaveText(original);
      await expect(recordButtons(page)).toHaveCount(8);
    }
  });
}

test("没有附件时空白内容不能保存，修正输入后保留原记录数量", async ({ page }) => {
  await page.goto(route);
  await recordButtons(page).nth(1).click();
  await expect(detail(page).locator(".ax-files")).toHaveCount(0);
  const original = await detail(page).locator("section p").textContent();
  await detail(page).getByRole("button", { name: "编辑", exact: true }).click();
  await editor(page).locator("textarea").fill("   ");
  await editor(page)
    .getByRole("button", { name: "保存记录", exact: true })
    .click();
  await expect(editor(page)).toContainText("请填写需要保存的沟通内容");
  await expect(detail(page).locator("section p")).toHaveText(original);
  await expect(recordButtons(page)).toHaveCount(8);
  await editor(page).locator("textarea").fill("补充完整的沟通内容后可以保存。");
  await editor(page)
    .getByRole("button", { name: "保存记录", exact: true })
    .click();
  await expect(editor(page)).toHaveCount(0);
  await expect(detail(page)).toContainText("补充完整的沟通内容后可以保存");
  await expect(recordButtons(page)).toHaveCount(8);
});

test("编辑不同记录不串草稿，附件和两种有效状态不被默认值覆盖", async ({
  page,
}) => {
  await page.goto(route);
  for (const title of [
    "系统设计题更关注取舍依据",
    "原三轮技术面安排已停止使用",
    "英文交流比例可能随面试官变化",
  ]) {
    await recordButtons(page).filter({ hasText: title }).click();
    const original = await detail(page).locator("section p").textContent();
    const badge = await detail(page).locator("header .s1-status").textContent();
    await detail(page)
      .getByRole("button", { name: "编辑", exact: true })
      .click();
    await expect(editor(page).locator("textarea")).toHaveValue(original);
    if (title === "系统设计题更关注取舍依据") {
      await expect(
        editor(page).getByRole("button", { name: "关联候选人", exact: true }),
      ).toHaveText("周明远");
      await expect(editor(page)).toContainText("系统设计题回忆.pdf");
    }
    await editor(page)
      .getByRole("button", { name: "保存记录", exact: true })
      .click();
    await expect(detail(page).locator("header .s1-status")).toHaveText(badge);
    await expect(detail(page).locator("section p")).toHaveText(original);
    await detail(page)
      .getByRole("button", { name: "关闭", exact: true })
      .click();
  }
  await expect(recordButtons(page)).toHaveCount(8);
});

test("编辑时Escape先关闭下拉菜单，再退出编辑，最后才关闭详情", async ({
  page,
}) => {
  await page.goto(route);
  await recordButtons(page).first().click();
  await detail(page).getByRole("button", { name: "编辑", exact: true }).click();
  await editor(page)
    .getByRole("button", { name: "流程阶段", exact: true })
    .click();
  await expect(page.locator(".s4-select-panel")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".s4-select-panel")).toHaveCount(0);
  await expect(editor(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(editor(page)).toHaveCount(0);
  await expect(detail(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(detail(page)).toHaveCount(0);
});

test("取消编辑后新增仍从空表单开始，新增只增加一条且不改原记录", async ({
  page,
}) => {
  await page.goto(route);
  await recordButtons(page).first().click();
  await detail(page).getByRole("button", { name: "编辑", exact: true }).click();
  await editor(page).locator("textarea").fill("这份编辑草稿不能带入新增记录");
  await editor(page).getByRole("button", { name: "取消", exact: true }).click();
  await detail(page).getByRole("button", { name: "关闭", exact: true }).click();
  await page.getByRole("button", { name: "新增记录", exact: true }).click();
  const create = page.getByRole("dialog", {
    name: "新增沟通记录",
    exact: true,
  });
  await expect(create.locator("textarea")).toHaveValue("");
  await expect(create.locator(".s4-uploaded-files")).toHaveCount(0);
  await create.locator("textarea").fill("新增一次客户回访记录。");
  await create.getByRole("button", { name: "保存记录", exact: true }).click();
  await expect(recordButtons(page)).toHaveCount(9);
  await expect(recordButtons(page).first()).toContainText(
    "新增一次客户回访记录",
  );
  await expect(recordButtons(page).nth(1)).toContainText(
    "技术二面重点追问真机数据闭环",
  );
});
