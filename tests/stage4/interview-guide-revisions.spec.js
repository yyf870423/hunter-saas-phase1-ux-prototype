import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow, trackConsoleErrors } from "../stage1/helpers";

const records = "#/positions/position-vla?tab=interview";
const guide = records + "&section=guide";
const files = "#/candidates/candidate-linhao?tab=files";
const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const dialog = (page, name) => page.getByRole("dialog", { name, exact: true });
const view = page => dialog(page, "在线查看面试指南");
// The prototype checks selection and storage only, not document parsing.
const sample = (name, content) => ({ name, mimeType: /\.txt$/i.test(name) ? "text/plain" : "application/octet-stream", buffer: Buffer.from(content) });
const choose = (scope, incoming) => scope.locator('input[type="file"]').setInputFiles(incoming);
const paper = page => view(page).getByRole("article", { name: "候选人版正文" });

test.beforeEach(async ({ page }) => {
  const writes = [];
  page.on("request", req => {
    if (!["GET", "HEAD"].includes(req.method())) writes.push(req.method());
  });
  const clean = trackConsoleErrors(page);
  page.checkLocal = async () => {
    expect(writes).toEqual([]);
    await clean();
  };
});
test.afterEach(async ({ page }) => page.checkLocal());

async function capture(page, info, name) {
  await page.evaluate(() => document.fonts.ready);
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: info.outputPath(name + ".png"), animations: "disabled" });
}

async function revise(page, text, version) {
  const modal = view(page);
  await modal.locator("textarea").fill(text);
  await button(modal, "按意见修改").click();
  await expect(modal.getByRole("button", { name: "查看版本" })).toHaveText(version + "（最新）");
}

async function download(page, scope) {
  const event = page.waitForEvent("download");
  await button(scope, "下载").click();
  const file = await event;
  return { name: file.suggestedFilename(), content: await readFile(await file.path(), "utf8") };
}

for (const width of [1440, 1180, 390]) {
  test(width + "px 删除沟通记录必须确认，取消及退出不改记录或附件", async ({ page }, info) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 930 });
    await page.goto(records);
    const rows = page.locator(".s4-interview-record-list > button");
    const detail = dialog(page, "沟通记录详情");
    const confirm = dialog(page, "删除沟通记录");
    const counts = page.locator(".s4-interview-summary dd");
    await rows.first().click();
    const note = await detail.locator("section p").textContent();
    for (const action of ["取消", "关闭", "Escape", "遮罩"]) {
      await button(detail, "删除").click();
      await expect(confirm).toContainText(note);
      await expect(confirm).toContainText("1 份附件");
      if (action === "取消") await capture(page, info, "delete-record");
      if (action === "Escape") await page.keyboard.press("Escape");
      else if (action === "遮罩") await page.mouse.click(5, 5);
      else await button(confirm, action).click();
      await expect(confirm).toHaveCount(0);
      await expect(detail).toBeVisible();
      await expect(detail.locator(".ax-files article")).toHaveCount(1);
      await expect(counts).toHaveText(["6", "2", "3"]);
    }
    await button(detail, "删除").click();
    await button(confirm, "确认删除").click();
    await expect(rows).toHaveCount(7);
    await page.reload();
    await expect(rows).toHaveCount(7);
    await expect(counts).toHaveText(["5", "1", "3"]);
    await expect(rows.filter({ hasText: note })).toHaveCount(0);
    await rows.first().click();
    await button(detail, "删除").click();
    await expect(confirm).not.toContainText("份附件");
    await button(confirm, "取消").click();
  });

  test(width + "px 连续两轮修改，从历史另起，复制、下载始终取所看版本", async ({ page, context }, info) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.setViewportSize({ width, height: width === 390 ? 844 : 930 });
    await page.goto(guide);
    await button(page, "查看与修改").waitFor();
    await capture(page, info, "overview");
    await button(page, "查看与修改").click();
    const modal = view(page);
    await expect(paper(page)).toContainText("岗位的核心挑战");
    await expect(modal.getByText(/定稿|查看整理依据|收起整理依据/)).toHaveCount(0);
    await capture(page, info, "review");
    const initial = await download(page, modal);
    expect(initial.name).toMatch(/-v3\.md$/);
    expect(initial.content).not.toMatch(/v3|内部|修改意见|条沟通记录|HunterBuddy|\.md/);
    await modal.locator("textarea").fill("突出现场故障定位");
    await modal.locator("textarea").scrollIntoViewIfNeeded();
    await capture(page, info, "editor");
    await revise(page, "突出现场故障定位", "v4");
    await expect(paper(page)).toContainText("故障定位：");
    await revise(page, "增加两个反问", "v5");
    await expect(paper(page)).toContainText("故障定位：");
    await expect(paper(page)).toContainText("谁负责最终验收");
    await button(modal, "查看版本").click();
    await button(page.locator(".s4-select-panel"), "v3").click();
    await expect(paper(page)).not.toContainText("故障定位：");
    await button(modal, "复制文案").click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toEqual(initial.content);
    expect(await download(page, modal)).toEqual(initial);
    await revise(page, "强调个人贡献", "v6");
    await expect(modal).toContainText("由 v3 修改");
    await expect(paper(page)).toContainText("个人贡献：");
    await expect(paper(page)).not.toContainText("谁负责最终验收");
    await page.reload();
    await button(page, "历史版本").click();
    const history = dialog(page, "面试指南历史版本");
    await expect(history.locator(".s4-interview-history-list button")).toHaveCount(6);
    await history.getByText(/-v3\.md/).click();
    expect(await download(page, modal)).toEqual(initial);
  });

  test(width + "px 普通文件多选部分成功、刷新、新标签页预览并下载删除", async ({ page, context }, info) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 930 });
    await page.goto(files);
    await button(page, "添加文件").click();
    const create = dialog(page, "添加文件");
    await expect(create).toContainText("XLS、XLSX");
    await capture(page, info, "upload");
    await choose(create, [sample("作品集.txt", "仅用于本地演示"), sample("演示.zip", "不支持"), sample("补充资料.txt", "有效")]);
    await button(create, "上传").click();
    await expect(create).toContainText("已保存 2 份");
    await expect(create.locator(".s4-uploaded-files b")).toHaveText("演示.zip");
    await expect(create).toContainText("不支持");
    await button(create, "取消").click();
    await page.reload();
    const item = page.locator(".ax-files article").filter({ hasText: "作品集.txt" });
    await expect(item).toHaveCount(1);
    await expect(page.locator(".ax-files")).toContainText("补充资料.txt");
    await item.scrollIntoViewIfNeeded();
    await capture(page, info, "saved");
    const preview = context.waitForEvent("page");
    await button(item, "预览").click();
    const tab = await preview;
    await expect(tab.locator("pre")).toHaveText("仅用于本地演示");
    await tab.close();
    expect(await download(page, item)).toEqual({ name: "作品集.txt", content: "仅用于本地演示" });
    await button(item, "删除").click();
    await button(dialog(page, "删除文件"), "确认删除").click();
    await expect(item).toHaveCount(0);
    await page.reload();
    await expect(item).toHaveCount(0);
  });
}

test("手机端长历史可到首版，弹窗无依据入口，下载不含内部资料", async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(guide + "&example=long");
  await button(page, "历史版本").click();
  const drawer = dialog(page, "面试指南历史版本");
  await expect(drawer.locator(".s4-interview-history-list button")).toHaveCount(24);
  await drawer.getByText(/-v1\.md/).scrollIntoViewIfNeeded();
  await capture(page, info, "history");
  await drawer.getByText(/-v1\.md/).click();
  await expect(paper(page)).toBeVisible();
  await expect(view(page)).not.toContainText("整理依据");
  await expect(button(view(page), "查看版本")).toHaveText("v1");
  await capture(page, info, "first-version");
  const exported = await download(page, view(page));
  expect(exported.name).toMatch(/-v1\.md$/);
  expect(exported.content).not.toMatch(/2026-08-29|面试后回访|整理依据/);
});

test("仅 JD 可以整理，补录后有新安排，后续失效不影响历史", async ({ page }) => {
  await page.goto(guide + "&example=jd");
  const latest = page.locator(".s4-interview-guide-file b");
  const arrange = async version => {
    await button(page, "整理与更新").click();
    await button(page, "开始整理").click();
    await expect(latest).toContainText(version + ".md");
    await button(page, "查看与修改").click();
  };
  await arrange("v1");
  await expect(page.locator(".s4-interview-guide-outline")).toContainText("仅依据岗位 JD");
  await expect(paper(page)).not.toContainText("面试流程参考");
  await page.keyboard.press("Escape");
  await page.getByRole("tab", { name: /沟通记录/ }).click();
  await button(page, "新增记录").click();
  const create = dialog(page, "新增沟通记录");
  await create.locator("textarea").fill("技术二面为线上 45 分钟");
  await choose(create, sample("演示资料.docx", "仅可内部查看"));
  await button(create, "保存记录").click();
  await expect(create).toHaveCount(0);
  await page.getByRole("tab", { name: "面试指南" }).click();
  await expect(latest).toContainText("v1.md");
  await arrange("v2");
  await expect(paper(page)).toContainText("预计 45 分钟");
  await expect(paper(page)).not.toContainText("仅可内部查看");
  await page.keyboard.press("Escape");
  await page.getByRole("tab", { name: /沟通记录/ }).click();
  await page.locator(".s4-interview-record-list button").first().click();
  await button(page, "标记为已失效").click();
  await page.keyboard.press("Escape");
  await expect(page.locator(".s4-interview-summary dd")).toHaveText(["0", "0", "2"]);
  await expect(page.getByRole("tab", { name: /沟通记录/ })).toContainText("0");
  await page.getByRole("tab", { name: "面试指南" }).click();
  await button(page, "整理与更新").click();
  const setup = dialog(page, "整理面试指南");
  await expect(setup).toContainText("仅依据岗位 JD");
  await button(setup, "取消").click();
  await button(page, "查看与修改").click();
  await expect(paper(page)).toContainText("预计 45 分钟");
  await revise(page, "强调个人贡献", "v3");
  await expect(paper(page)).not.toContainText("预计 45 分钟");
  await page.keyboard.press("Escape");
  await page.getByRole("tab", { name: /沟通记录/ }).click();
  await page.locator(".s4-interview-record-list button").first().click();
  await button(page, "恢复为仍适用").click();
  await expect(page.locator(".s4-interview-summary dd")).toHaveText(["1", "1", "3"]);
});

test("仅文件可保存，禁止删空；编辑时附件即时生效，备注取消不写入", async ({ page }, info) => {
  await page.goto(records + "&example=jd");
  await button(page, "新增记录").click();
  const form = dialog(page, "新增沟通记录");
  await button(form, "保存记录").click();
  await expect(form).toContainText("或添加文件");
  await choose(form, sample("二面安排.docx", "虚构通知"));
  await button(form, "保存记录").click();
  const first = page.locator(".s4-interview-record-list button").first();
  await expect(first).toContainText("二面安排.docx");
  await page.reload();
  await first.click();
  const detail = dialog(page, "沟通记录详情");
  await button(detail, "编辑").click();
  const edit = dialog(page, "编辑沟通记录");
  await expect(edit.locator("textarea")).toHaveValue("");
  await expect(button(edit, "删除")).toBeDisabled();
  await capture(page, info, "only-file");
  await choose(edit, sample("补充.pdf", "新增"));
  await expect(edit).toContainText("补充.pdf");
  await edit.locator("textarea").fill("未保存的草稿");
  await button(edit, "取消").click();
  await expect(detail).not.toContainText("未保存的草稿");
  await expect(detail).toContainText("补充.pdf");
});

for (const width of [1440, 1180, 390]) {
  test(width + "px 整理要求作用于本次，后续改稿不串用，原版可读", async ({ page }, info) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 930 });
    await page.goto(guide);
    await button(page, "整理与更新").click();
    const setup = dialog(page, "整理面试指南");
    const input = setup.getByRole("textbox", { name: /整理要求/ });
    await expect(input).toHaveValue("");
    await expect(setup).not.toContainText(/直接生成最新版本|客户保密信息|原型说明/);
    await input.fill("突出现场故障定位，增加两个反问。内部标记仅供演示");
    await capture(page, info, "requirements");
    await button(setup, "开始整理").click();
    await expect(setup).toHaveCount(0);
    await button(page, "查看与修改").click();
    await expect(paper(page)).toContainText("故障定位：");
    await expect(paper(page)).toContainText("谁负责最终验收");
    await expect(view(page).locator("textarea")).toHaveValue("");
    await expect(view(page)).not.toContainText("整理依据");
    const saved = await download(page, view(page));
    expect(saved.content).not.toContain("内部标记");
    await button(view(page), "查看版本").click();
    await button(page.locator(".s4-select-panel"), "v3").click();
    await expect(paper(page)).not.toContainText("故障定位：");
    await page.keyboard.press("Escape");
    await button(page, "整理与更新").click();
    await expect(input).toHaveValue("");
  });
}

test("整理失败保留原要求和版本，明确重试成功才清空", async ({ page }) => {
  await page.goto(guide + "&example=error");
  await button(page, "整理与更新").click();
  const setup = dialog(page, "整理面试指南");
  const input = setup.getByRole("textbox", { name: /整理要求/ });
  await input.fill("强调个人贡献");
  await button(setup, "开始整理").click();
  await expect(setup).toContainText("未生成新版本");
  await expect(input).toHaveValue("强调个人贡献");
  await expect(page.locator(".s4-interview-guide-file b")).toContainText("v3.md");
  await button(setup, "开始整理").click();
  await expect(page.locator(".s4-interview-guide-file b")).toContainText("v4.md");
  await button(page, "查看与修改").click();
  await expect(paper(page)).toContainText("个人贡献：");
});

for (const width of [1440, 1180, 390]) {
  test(width + "px 面试资料接受 DOCX、PDF、Excel、TXT 和 MD，混合拖入不影响已有选择或已存文件", async ({ page }, info) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 930 });
    await page.goto(records + "&example=jd");
    await button(page, "新增记录").click();
    const create = dialog(page, "新增沟通记录");
    const edit = dialog(page, "编辑沟通记录");
    async function drop(form, filenames) {
      const zone = form.locator(".s4-file-drop");
      await expect(form.locator('input[type="file"]')).toHaveAttribute("accept", ".docx,.pdf,.xls,.xlsx,.txt,.md");
      await expect(zone).toContainText("支持 DOCX、PDF、Excel（XLS、XLSX）、TXT、MD");
      await zone.scrollIntoViewIfNeeded();
      await zone.evaluate((target, names) => {
        const dataTransfer = new DataTransfer();
        for (const name of names) {
          dataTransfer.items.add(new File(["sample"], name));
        }
        target.dispatchEvent(new DragEvent("drop", { dataTransfer, bubbles: true, cancelable: true }));
      }, filenames);
    }
    async function dropMixed(form) {
      await drop(form, ["可选.pdf", "旧格式.doc", "表格.xlsx", "图片.png", "记录.txt", "未支持.csv"]);
      await expect(form.locator(".s4-file-error")).toHaveText("面试资料仅支持 DOCX、PDF、Excel（XLS、XLSX）、TXT、MD 文件。");
    }
    await create.locator(".s4-file-drop").scrollIntoViewIfNeeded();
    await capture(page, info, "formats");
    await choose(create, sample("安排.DOCX", "虚构安排"));
    await dropMixed(create);
    await expect(create.locator(".s4-uploaded-files b")).toHaveText(["安排.DOCX"]);
    await choose(create, sample("补充.PDF", "虚构说明"));
    await expect(create.locator(".s4-file-error")).toHaveCount(0);
    await drop(create, ["轮次.xls", "回访.txt", "要点.MD"]);
    await expect(create.locator(".s4-uploaded-files b")).toHaveText(["安排.DOCX", "补充.PDF", "轮次.xls", "回访.txt", "要点.MD"]);
    await button(create, "保存记录").click();
    await page.locator(".s4-interview-record-list button").first().click();
    await button(dialog(page, "沟通记录详情"), "编辑").click();
    await dropMixed(edit);
    await expect(edit.locator(".ax-files article b")).toHaveText(["安排.DOCX", "补充.PDF", "轮次.xls", "回访.txt", "要点.MD"]);
    await edit.locator(".s4-file-error").scrollIntoViewIfNeeded();
    await capture(page, info, "formats-rejected");
    await drop(edit, ["补充.XLSX", "安排.TXT", "说明.md"]);
    await expect(edit.locator(".s4-file-error")).toHaveCount(0);
    await expect(edit.locator(".ax-files article b")).toHaveText(["安排.DOCX", "补充.PDF", "轮次.xls", "回访.txt", "要点.MD", "补充.XLSX", "安排.TXT", "说明.md"]);
    await button(edit, "取消").click();
    await expect(page.locator(".s4-interview-summary dd")).toHaveText(["1", "8", "0"]);
  });
}

test("Excel 和 TXT 在新增和编辑均可一次多选，再追加不会覆盖；失效后附件均不再计入", async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(records + "&example=jd");
  const newFiles = [sample("面试安排.XLSX", "线上"), sample("面试重点.txt", "项目")];
  const summary = page.locator(".s4-interview-summary dd");
  await button(page, "新增记录").click();
  const create = dialog(page, "新增沟通记录");
  await expect(create.locator('input[type="file"]')).toHaveJSProperty("multiple", true);
  await choose(create, newFiles);
  await choose(create, sample("补充.pdf", "复盘"));
  await expect(create.locator(".s4-uploaded-files b")).toHaveText(["面试安排.XLSX", "面试重点.txt", "补充.pdf"]);
  await create.locator(".s4-uploaded-files").scrollIntoViewIfNeeded();
  await capture(page, info, "multi-pending");
  await button(create, "保存记录").click();
  await expect(summary).toHaveText(["1", "3", "0"]);
  await page.locator(".s4-interview-record-list button").first().click();
  const detail = dialog(page, "沟通记录详情");
  await button(detail, "编辑").click();
  const edit = dialog(page, "编辑沟通记录");
  await expect(edit.locator('input[type="file"]')).toHaveJSProperty("multiple", true);
  await choose(edit, [sample("补充二.xls", "新增"), sample("补充三.TXT", "新增"), sample("补充四.docx", "新增")]);
  await expect(edit.locator(".ax-files article")).toHaveCount(6);
  await button(edit, "取消").click();
  await page.reload();
  await expect(summary).toHaveText(["1", "6", "0"]);
  await page.locator(".s4-interview-record-list button").first().click();
  await expect(detail.locator(".ax-files article b")).toHaveText(["面试安排.XLSX", "面试重点.txt", "补充.pdf", "补充二.xls", "补充三.TXT", "补充四.docx"]);
  await button(detail, "标记为已失效").click();
  await expect(summary).toHaveText(["0", "0", "0"]);
  await expect(detail.locator(".ax-files article")).toHaveCount(6);
});

test("从旧版修改，过期的准备建议不能随底稿带回新版", async ({ page }) => {
  await page.goto(records);
  const list = page.locator(".s4-interview-record-list > button");
  await list.nth(2).click();
  await button(page, "标记为已失效").click();
  await page.keyboard.press("Escape");
  await page.getByRole("tab", { name: "面试指南" }).click();
  await button(page, "查看与修改").click();
  await expect(paper(page)).toContainText("团队培养：");
  await revise(page, "强调个人贡献", "v4");
  await expect(paper(page)).not.toContainText("团队培养：");
  await button(view(page), "查看版本").click();
  await button(page.locator(".s4-select-panel"), "v3").click();
  await expect(paper(page)).toContainText("团队培养：");
});

test("缺 JD 或只读时仍能看历史，不能生成或改稿", async ({ page }) => {
  for (const scenario of ["missing", "readonly"]) {
    await page.goto(guide + "&example=" + scenario);
    if (scenario === "missing") {
      await expect(page.getByText("请先补充岗位 JD")).toBeVisible();
      await expect(button(page, "整理与更新")).toBeDisabled();
    } else await expect(button(page, "整理与更新")).toHaveCount(0);
    await button(page, "在线查看").click();
    await expect(paper(page)).toBeVisible();
    await expect(view(page).locator("textarea")).toHaveCount(0);
    await page.keyboard.press("Escape");
  }
});

test("部分未读先提示；仅用可读资料继续，缺口不进正文", async ({ page }) => {
  await page.goto(guide + "&example=partial");
  await button(page, "整理与更新").click();
  await expect(page.locator(".s4-interview-summary dd")).toHaveText(["6", "3", "3"]);
  await expect(dialog(page, "整理面试指南")).toContainText("2 份可读附件");
  await expect(dialog(page, "整理面试指南")).toContainText("面试安排扫描件.pdf");
  await button(page, "仅用可读资料整理").click();
  await expect(page.locator(".s4-interview-guide-file b")).toContainText("v4.md");
  await button(page, "查看与修改").click();
  await expect(view(page)).toContainText("未读取：面试安排扫描件.pdf");
  await expect(paper(page)).not.toContainText("面试安排扫描件.pdf");
});

test("确定失败保留输入，不增加版本", async ({ page }) => {
  await page.goto(guide + "&example=error");
  await button(page, "查看与修改").click();
  await view(page).locator("textarea").fill("增加反问");
  await button(page, "按意见修改").click();
  await expect(view(page)).toContainText("未生成新版本");
  await expect(view(page).locator("textarea")).toHaveValue("增加反问");
  await expect(button(page, "查看版本")).toHaveText("v3（最新）");
  await revise(page, "增加反问", "v4");
});

test("响应未知时刷新仍只能核对该次操作，原结果只出现一版", async ({ page }) => {
  await page.goto(guide + "&example=unknown");
  await button(page, "整理与更新").click();
  await button(page, "开始整理").click();
  await expect(button(page, "核对本次结果")).toBeVisible();
  await page.reload();
  await expect(button(page, "整理与更新")).toBeDisabled();
  await button(page, "核对本次结果").click();
  await button(page, "历史版本").click();
  await expect(dialog(page, "面试指南历史版本").locator(".s4-interview-history-list button")).toHaveCount(4);
});
