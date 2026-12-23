import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow, trackConsoleErrors } from "../stage1/helpers";
import { createOpportunitySeed } from "../../src/stage4/opportunity-seed.js";

const matching = "#/candidates/candidate-linhao?tab=matching";
const title = "具身智能 VLA 算法负责人";
const card = page => page.locator(".s4-match-list article");
const pipeline = page => page.getByRole("button", { name: "查看推进", exact: true });
const tiers = page => page.getByRole("tablist", { name: "岗位匹配分类" });
const many = "./?sample=match-grid#/candidates/candidate-chenchuning?tab=matching";

test("评分与独立推进按容器宽度分列，长短理由、无进度同排对齐，单卡铺满", async ({ page }) => {
  await page.goto(many);
  const groups = page.locator(".s4-match-list, .s4-pipeline-relations");
  await expect(card(page)).toHaveCount(6);
  await expect(groups.last().locator("article")).toHaveCount(3);
  await page.evaluate(() => document.fonts.ready);
  // 以实际列表宽度定位临界点，不依赖导航栏或页边距的固定值。
  await page.setViewportSize({ width: 1440, height: 900 });
  const gutter = 1440 - await groups.first().evaluate(el => el.clientWidth);
  for (const [width, columns] of [[320, 1], [390, 1], [891, 1], [999 + gutter, 1],
    [1000 + gutter, 2], [1599 + gutter, 2], [1600 + gutter, 3], [2560, 3]]) {
    await page.setViewportSize({ width, height: 900 });
    // 手机和桌面互切时工作区会随导航栏过渡，等容器实际到达目标宽度再量。
    await page.evaluate(() => Promise.allSettled(document.getAnimations()
      .filter(animation => animation instanceof CSSTransition).map(animation => animation.finished)));
    if (width >= 999 + gutter && width <= 1600 + gutter) {
      await expect.poll(() => groups.evaluateAll(els => els.map(el => el.clientWidth)))
        .toEqual([width - gutter, width - gutter]);
    }
    await expectNoHorizontalOverflow(page);
    for (const group of await groups.all()) {
      const cards = await group.locator("article").evaluateAll(elements => elements.map(el => {
        const { x, y, bottom } = el.getBoundingClientRect();
        return { x, y, bottom, title: el.querySelector("b").getBoundingClientRect().top,
          footer: el.querySelector("footer")?.getBoundingClientRect().top, fits: el.scrollWidth <= el.clientWidth };
      }));
      expect(new Set(cards.map(c => c.x)).size, `窗口 ${width}px`).toBe(columns);
      for (let i = 0; i < cards.length; i += columns) {
        const row = cards.slice(i, i + columns);
        expect(row.every(c => c.fits && c.y === row[0].y && c.bottom === row[0].bottom && c.title === row[0].title)).toBe(true);
        expect(new Set(row.map(c => c.footer).filter(Number.isFinite)).size).toBeLessThanOrEqual(1);
      }
    }
  }
  await page.setViewportSize({ width: 1840, height: 900 });
  const columns = () => groups.first().evaluate(el => new Set([...el.children].map(card => card.offsetLeft)).size);
  await expect.poll(columns).toBe(3);
  await page.getByRole("button", { name: "展开导航" }).click();
  await expect.poll(columns).toBe(2);
  await page.getByRole("button", { name: "收起导航" }).click();
  await expect.poll(columns).toBe(3);
  await page.goto("./#/candidates/candidate-liangchen?tab=matching");
  await expect(groups).toHaveCount(2);
  for (const group of await groups.all()) {
    await expect(group.locator("article")).toHaveCount(1);
    expect(await group.evaluate(el => el.clientWidth === el.firstElementChild.offsetWidth)).toBe(true);
  }
});

test("多岗位案例按分降序，切档不混入未评分岗位，详情和推进使用同岗数据", async ({ page }) => {
  const check = trackConsoleErrors(page);
  await page.goto(many);
  const scores = card(page).locator("strong");
  await expect(scores).toHaveText(["96", "93", "91", "87", "85", "80"]);
  await expect(card(page).last().locator("footer")).toHaveCount(0);
  await tiers(page).getByRole("tab", { name: /^可考虑/ }).click();
  await expect(scores).toHaveText(["74", "71", "67"]);
  const other = page.locator(".s4-pipeline-relations");
  await expect(other.locator("strong")).toHaveCount(0);
  await expect(other.locator("article")).toHaveCount(3);
  await tiers(page).getByRole("tab", { name: /^匹配/ }).click();
  const job = card(page).nth(2);
  await job.getByRole("link").click();
  await expect(page.locator(".s4-match-detail-head")).toContainText("91 分");
  await expect(page.locator(".s4-match-detail-head")).toContainText("二面");
  await page.goBack();
  await job.getByRole("button", { name: "查看推进" }).click();
  await expect(page.locator(".s4-kanban .s4-match-score")).toHaveText("91 分");
  await page.goBack();
  await other.getByRole("button", { name: "查看推进" }).first().click();
  await expect(page.locator(".s4-kanban .s4-match-score")).toHaveText("未匹配");
  await page.goBack();
  const untracked = card(page).last();
  await untracked.getByRole("link").click();
  await page.getByRole("button", { name: "加入岗位储备" }).click();
  await expect(page.locator(".s4-match-detail-head")).toContainText("储备");
  await page.goBack();
  await expect(untracked.locator(".s1-status")).toHaveText("储备");
  await untracked.getByRole("button", { name: "查看推进" }).click();
  await expect(page.locator(".s4-kanban .s4-match-score")).toHaveText("80 分");
  await check();
});

test("同一岗位只列一次，切换评分档不重复，评分与推进可各自进入", async ({ page }) => {
  const check = trackConsoleErrors(page);
  await page.goto(matching);
  await expect(page.getByText(title, { exact: true })).toHaveCount(1);
  await expect(card(page)).toContainText("一面");
  await expect(card(page)).toContainText("确认技术面时间");
  await expect(page.locator(".s4-pipeline-relations")).toHaveCount(0);
  await expect(tiers(page).getByRole("tab")).toHaveText([/^匹配\s*1$/, /^可考虑\s*1$/]);
  await tiers(page).getByRole("tab", { name: /^可考虑/ }).click();
  await expect(card(page)).toContainText("需更新");
  await expect(pipeline(page)).toHaveCount(0);
  await tiers(page).getByRole("tab", { name: /^匹配/ }).click();
  await card(page).getByRole("link").press("Enter");
  await expect(page).toHaveURL(/position-vla\?tab=matching&candidate=candidate-linhao/);
  await expect(page.locator(".s4-match-detail-head")).toContainText("96 分");
  await page.goBack();
  await pipeline(page).press("Enter");
  await expect(page).toHaveURL(/position-vla\?tab=pipeline$/);
  await expect(page.locator(".s4-kanban")).toBeVisible();
  await check();
});

test("从卡片打开看板，移动阶段后回到原卡片能读到最新说明", async ({ page }) => {
  await page.setViewportSize({ width: 1559, height: 865 });
  await page.goto(matching);
  await pipeline(page).click();
  const lane = name => page.locator(".s4-kanban > section").filter({ has: page.getByText(name, { exact: true }) });
  await lane("一面").locator("article").filter({ hasText: "技术面时间待确认" }).dragTo(lane("二面"));
  await page.getByLabel("本次操作备注").fill("周三上午确认技术复试");
  await page.getByRole("button", { name: "确认移动" }).click();
  await expect(page.getByText(/已进入“二面”/)).toBeVisible();
  await page.goBack();
  await expect(card(page).locator(".s1-status")).toHaveText("二面");
  await expect(card(page)).toContainText("周三上午确认技术复试");
  await expect(card(page)).not.toContainText("下一步：确认技术面时间");
  await expect(pipeline(page)).toHaveCount(1);
});

test("仅有推进的岗位不进评分、不丢失；不可匹配时仍可查看推进", async ({ page }) => {
  await page.goto("#/candidates/candidate-liangchen?tab=matching");
  const other = page.locator(".s4-pipeline-relations article");
  await expect(tiers(page).getByRole("tab")).toHaveText([/^匹配\s*0$/, /^可考虑\s*1$/]);
  await expect(card(page)).toContainText("机器人数据平台负责人");
  await expect(card(page).locator("footer")).toHaveCount(0);
  await expect(other).toContainText(title);
  await expect(other).toContainText("二面");
  await expect(other.locator("strong")).toHaveCount(0);
  await page.getByRole("button", { name: "看资料不足" }).click();
  await expect(page.getByText("资料不足，暂时不能匹配")).toBeVisible();
  await pipeline(page).click();
  await expect(page).toHaveURL(/position-vla\?tab=pipeline$/);
});

test("同名不同岗不串阶段，窄屏长阶段和备注可换行", async ({ page }) => {
  const state = createOpportunitySeed();
  const second = state.positions.find(position => position.id === "position-hand");
  second.name = title;
  const stage = "现场技术方案交流及交付负责人复试";
  second.stages.push({ id: "onsite", name: stage, tone: "active" });
  second.pipeline = [{ candidateId: "candidate-linhao", stage: "onsite", history: [
    { stage: "recommended" }, { stage: "onsite", from: "recommended", note: "安排技术交流，确认交付计划和时间。" },
  ] }];
  await page.addInitScript(seed => localStorage.setItem("hunter-opportunity-lifecycle-v1", JSON.stringify(seed)), state);
  await page.goto(matching);
  const other = page.locator(".s4-pipeline-relations article");
  await expect(card(page).locator(".s1-status")).toHaveText("一面");
  await expect(other.locator(".s1-status")).toHaveText(stage);
  await expect(other.locator("b")).toHaveText(title);
  for (const width of [1559, 891, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await expectNoHorizontalOverflow(page);
    expect(await page.locator(".s4-match-progress-row").evaluateAll(rows =>
      rows.every(row => row.scrollWidth <= row.clientWidth))).toBe(true);
  }
  await other.getByRole("button", { name: "查看推进" }).click();
  await expect(page).toHaveURL(/position-hand\?tab=pipeline$/);
});
