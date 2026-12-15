import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import JSZip from "jszip";

const matches = "#/positions/position-vla?tab=matching";
const person = "candidate-zhaoxingyu";
const source = matches + "&candidate=" + person;
const saved = matches + "&report=linhao";
const button = (page, name) => page.getByRole("button", { name, exact: true });
const paper = page => page.getByRole("article", { name: "报告正文" });
const capture = (page, info, name) => page.screenshot({ path: info.outputPath(name + ".png"), animations: "disabled" });

for (const width of [1440, 1180, 390]) {
  test(width + "：未推进也能生成，改稿、看旧版、返回、刷新不跨人", async ({ page }, info) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await page.goto(source);
    const open = button(page, "生成推荐报告");
    await expect(button(page, "加入岗位储备")).toBeVisible();
    await open.scrollIntoViewIfNeeded();
    await capture(page, info, "entry");
    await open.click();
    await expect(page.getByRole("dialog")).toContainText("生成推荐报告");
    await page.getByLabel("报告要求").fill("给 HR 看，精简为两句话。");
    await capture(page, info, "requirements");
    await button(page, "取消").click();
    await expect(page.locator(".d2-report-entry")).toContainText("尚未生成");
    await open.click();
    await expect(page.getByLabel("报告要求")).toHaveValue("给 HR 看，精简为两句话。");
    await button(page, "生成报告").click();
    await expect(paper(page)).toContainText("最早到岗时间");
    await expect(page.locator(".s2-composer, .s2-task-workspace")).toHaveCount(0);
    const first = await paper(page).innerText();
    await page.getByLabel("修改要求").fill("改给业务负责人，分点突出团队管理经验。");
    await button(page, "按要求修改").click();
    await expect(paper(page)).toContainText("团队与交付经验");
    await expect(paper(page)).not.toContainText("改给业务负责人");
    await expect(button(page, "报告版本")).toContainText("第 2 版");
    await capture(page, info, "new-version");
    const download = button(page, "下载");
    const formats = page.getByRole("menu", { name: "下载格式" });
    await expect(download).toHaveCount(1);
    await download.click();
    await expect(formats.getByRole("menuitem")).toHaveText(["Word", "PDF"]);
    await capture(page, info, "version-formats");
    await page.keyboard.press("Escape");
    await expect(formats).toHaveCount(0);
    await expect(download).toBeFocused();
    await button(page, "报告版本").click();
    await button(page, "第 1 版").click();
    await expect.poll(() => paper(page).innerText()).toBe(first);
    await expect(page.locator(".d2-paper")).not.toContainText(/hunter|candidate-|position-|匹配分|修改说明|报告版本|第 1 版/i);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await button(page, "返回匹配结果").click();
    await expect(page).toHaveURL(new RegExp("candidate=" + person));
    await expect(page.locator(".d2-report-entry")).toContainText("第 2 版");
    await expect(button(page, "加入岗位储备")).toBeVisible();
    await download.click();
    await expect(formats.getByRole("menuitem")).toHaveText(["Word", "PDF"]);
    await capture(page, info, "entry-formats");
    const box = await formats.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect(box.y + box.height).toBeLessThanOrEqual(await page.evaluate(() => innerHeight));
    await page.locator(".d2-report-entry b").click();
    await expect(formats).toHaveCount(0);
    await page.reload();
    await button(page, "查看与修改").click();
    await expect(paper(page)).toContainText("团队与交付经验");
    await page.goto(matches + "&candidate=candidate-chenchuning");
    await expect(page.locator(".d2-report-entry")).toContainText("尚未生成");
    await expect(button(page, "生成推荐报告")).toBeVisible();
    const unavailable = "#/positions/position-hand?tab=matching";
    await page.goto(unavailable + "&candidate=" + person);
    await expect(page.getByText("该候选人当前不在可查看的匹配结果中")).toBeVisible();
    await expect(page.locator(".d2-report-entry")).toHaveCount(0);
    await page.goto(unavailable + "&report=" + person);
    await expect(page.getByText("当前没有可用的匹配结果")).toBeVisible();
    await expect(paper(page)).toHaveCount(0);
  });
}

test("同一个人匹配两个岗位，分别生成，返回只看到对应岗位的报告", async ({ page }) => {
  const job = index => "#/positions/position-screen-" + index + "?tab=matching&candidate=screen-team-001";
  for (const [index, name] of [[1, "算法负责人"], [2, "技术总监"]]) {
    await page.goto(job(index));
    await expect(page.locator(".d2-report-entry")).toContainText("尚未生成");
    await button(page, "生成推荐报告").click();
    await button(page, "生成报告").click();
    await expect(paper(page)).toContainText("研发样本 001");
    await expect(paper(page)).toContainText("推荐岗位：" + name);
    await expect(button(page, "报告版本")).toContainText("第 1 版");
    await button(page, "返回匹配结果").click();
    await expect(page.locator(".d2-report-entry")).toContainText("第 1 版");
  }
  await page.goto(job(1));
  await button(page, "查看与修改").click();
  await expect(paper(page)).toContainText("推荐岗位：算法负责人");
  await expect(paper(page)).not.toContainText("技术总监");
});

test("从候选人链接进来，搜索另一人生成报告，返回保留筛选和最后选择", async ({ page }) => {
  await page.goto("#/positions/position-screen-1?tab=matching&candidate=screen-team-001");
  const search = page.getByPlaceholder("搜索姓名、公司或职位");
  await search.fill("002");
  await button(page, "生成推荐报告").click();
  await button(page, "生成报告").click();
  await expect(paper(page)).toContainText("研发样本 002");
  await button(page, "返回匹配结果").click();
  await expect(search).toHaveValue("002");
  await expect(page.locator(".d2-report-entry")).toContainText("研发样本 002");
  await expect(page).toHaveURL(/candidate=screen-team-002/);
});

test("只提供当前版本的 Word、PDF，复制不夹带内部信息", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(saved);
  await button(page, "报告版本").click();
  await button(page, "第 1 版").click();
  await expect(paper(page)).toContainText("最早到岗时间");
  await expect(page.getByRole("button", { name: /下载/ })).toHaveCount(1);
  await expect(page.getByRole("menuitem")).toHaveCount(0);
  const lines = await paper(page).locator(":scope > *").allTextContents();
  await button(page, "复制正文").click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toEqual(lines.join("\n\n"));
  for (const [label, ext] of [["Word", "docx"], ["PDF", "pdf"]]) {
    await button(page, "下载").click();
    const menu = page.getByRole("menu", { name: "下载格式" });
    await expect(menu.getByRole("menuitem")).toHaveText(["Word", "PDF"]);
    const start = page.waitForEvent("download");
    await menu.getByRole("menuitem", { name: label, exact: true }).click();
    await expect(menu).toHaveCount(0);
    const file = await start;
    expect(file.suggestedFilename()).toEqual("候选人推荐报告." + ext);
    const data = await readFile(await file.path());
    if (ext === "docx") {
      const zip = await JSZip.loadAsync(data);
      const xml = await zip.file("word/document.xml").async("string");
      lines.forEach(line => expect(xml).toContain(line));
      expect(xml).not.toMatch(/Hunter|版本|操作号|评分|candidate-|position-|第 1 版|相关经历/);
    } else {
      expect(data.subarray(0, 5).toString()).toBe("%PDF-");
      expect(data.toString("latin1")).not.toMatch(/hunterbuddy|position-vla|candidate-|localhost/i);
    }
  }
});

test("从旧版返回匹配详情，键盘选格式只下载最新版", async ({ page }) => {
  const downloads = [];
  page.on("download", file => downloads.push(file));
  await page.goto(saved);
  const latest = await paper(page).locator(":scope > *").allTextContents();
  await button(page, "报告版本").click();
  await button(page, "第 1 版").click();
  await expect(paper(page)).toContainText("最早到岗时间");
  await button(page, "返回匹配结果").click();
  const entry = page.locator(".d2-report-entry");
  await expect(entry).toContainText("第 2 版");
  const trigger = entry.getByRole("button", { name: "下载", exact: true });
  await trigger.press("Enter");
  const item = name => page.getByRole("menuitem", { name, exact: true });
  await expect(item("Word")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(item("PDF")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  expect(downloads).toHaveLength(0);
  await trigger.press("Enter");
  await expect(item("Word")).toBeFocused();
  const start = page.waitForEvent("download");
  await page.keyboard.press("Enter");
  const file = await start;
  expect(downloads).toHaveLength(1);
  expect(file.suggestedFilename()).toBe("候选人推荐报告.docx");
  const zip = await JSZip.loadAsync(await readFile(await file.path()));
  const xml = await zip.file("word/document.xml").async("string");
  latest.forEach(line => expect(xml).toContain(line));
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
});

test("修改失败保留原稿和修改要求，不新增空版本；重试保存后不改旧版", async ({ page }) => {
  await page.goto(saved + "&reportState=error");
  const original = await paper(page).innerText();
  const instruction = "为 HR 精简成两句话";
  await page.getByLabel("修改要求").fill(instruction);
  await button(page, "按要求修改").click();
  await expect(page.getByRole("alert")).toContainText("原报告已保留");
  await expect.poll(() => paper(page).innerText()).toBe(original);
  await expect(page.getByLabel("修改要求")).toHaveValue(instruction);
  await expect(button(page, "报告版本")).toContainText("第 2 版");
  await button(page, "按要求修改").click();
  await expect(button(page, "报告版本")).toContainText("第 3 版");
  await button(page, "报告版本").click();
  await button(page, "第 2 版").click();
  await expect.poll(() => paper(page).innerText()).toBe(original);
});

test("不可用链接不回退到同岗位其他人的报告", async ({ page }) => {
  await page.goto(matches + "&report=invalid");
  await expect(page.getByText("当前没有可用的匹配结果")).toBeVisible();
  await expect(paper(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: /下载|生成报告/ })).toHaveCount(0);
});
