import { test, expect } from "@playwright/test";

async function withoutAdditions(page,label,action) {
  const next=page.getByRole("button",{name:action,exact:true});
  await expect(next).toBeDisabled();
  await page.getByRole("checkbox",{name:"本次不添加"+label,exact:true}).click();
  await next.click();
}

async function selectGroup(page,name){
  await page.locator(".cr-job-browser").waitFor();
  const picker=page.locator(".cr-group-mobile");
  if(await picker.isVisible()){
    await picker.locator("button").first().click();
    await page.getByRole("button",{name:new RegExp("^"+name)}).last().click();
  }else{
    await page.locator(".s4-ai-review-fields").getByRole("button",{name:new RegExp(name)}).first().click();
  }
}

async function availableJobs(page){
  let total=0;
  const groups=["机器人学习","运动控制","感知与定位","数据平台","产品交付"];
  for(const title of groups){
    await selectGroup(page,title);
    total+=await page.getByRole("checkbox",{name:/^选择/}).count();
  }
  await selectGroup(page,groups[0]);
  return total;
}

const fixture = (page) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const click = (name) => page.getByRole("button", { name, exact: true }).click();
  const tab = (name) => page.getByRole("tab", { name }).click();
  const pick = (name) => page.getByRole("checkbox", { name }).click();
  const dialog = page.getByRole("dialog");
  const start = async (sample = "single", state = "") => {
    await page.goto("#/companies/new?mode=research&sample=" + sample + "&state=" + state);
    await expect(page.getByRole("button", { name: "开始调研" })).toBeVisible();
  };
  const capture = async (label) => {
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    const width = page.viewportSize().width;
    if (process.env.RESEARCH_SCREENSHOTS)
      await page.screenshot({
        path: process.env.RESEARCH_SCREENSHOTS + "/" + label + "-" + width + ".png",
        animations: "disabled",
      });
    expect(errors).toEqual([]);
  };
  return { click, tab, pick, start, dialog, capture };
};

async function checkResearchSpacing(page) {
  const banner = page.locator(".cr-entry > .s4-state-banner-info");
  await expect(banner).toBeVisible();
  const gaps = await banner.evaluate((el) => {
    const form = el.closest(".cr-entry");
    const { top, bottom } = el.getBoundingClientRect();
    return {
      above: top - form.querySelector(".s4-form-grid").getBoundingClientRect().bottom,
      below: form.querySelector("footer").getBoundingClientRect().top - bottom,
    };
  });
  expect(gaps).toEqual({ above: 22, below: 22 });
}

test("待归档线索从未建档单位改选已有档案后，历史显示实际归档公司", async ({ page }) => {
  const { start, click, tab, pick, dialog } = fixture(page);
  await start("group");
  await click("开始调研");
  await click("保存公司并继续");
  await page.getByRole("button", { name: /^需求范围/ }).or(page.getByRole("button", { name: "全部需求", exact: true })).first().click();
  await click("待归档");
  await expect(page.locator(".cr-review .cr-row")).toHaveCount(2);
  const lead = page.locator(".cr-row").filter({ hasText: "PLC 工程师" });
  await pick("选择PLC 工程师");
  await click("选择归档公司");
  await dialog.getByText("选择公司", { exact: true }).click();
  await click("星澜科技集团");
  await click("确认选择");
  await click("保存所选需求");
  await expect(dialog).toContainText("星澜科技集团 · 新建");
  await click("返回核对");
  await lead.getByRole("button", { name: "更改归档" }).click();
  await dialog.getByText("星澜科技集团", { exact: true }).click();
  await click("星澜智造（未建档）");
  await click("确认选择");
  await click("保存所选需求");
  await expect(dialog.getByRole("button", { name: "保存并继续" })).toBeDisabled();
  await dialog.getByText("选择所属公司").click();
  const option = page.getByRole("button", { name: /^使用已有档案：/ }).first();
  const company = (await option.innerText()).replace("使用已有档案：", "").trim();
  await option.click();
  await expect(dialog).toContainText(company + " · 新建");
  await click("保存并继续");
  await withoutAdditions(page,"联系人","确认并继续");
  await click("确认并完成");
  await expect(page).toHaveURL(/tab=history/);
  await page.reload();
  await click("查看调研结果");
  await tab("招聘需求");
  await selectGroup(page,"电机与自动化招聘.*"+company);
  await expect(page.locator(".cr-job-heading")).toContainText(company);
  await expect(lead).toContainText("已保存");
});

for (const width of [1440, 1180, 390]) {
  test("公司调研与历史补选、整理岗位 " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    const { click, tab, pick, start, dialog, capture } = fixture(page);
    await start();
    await capture("setup");
    await click("开始调研");
    await checkResearchSpacing(page);
    await expect(page.getByText("澄川机器人 · 调研结果")).toBeVisible();
    await capture("profile");
    await click("保存公司并继续");
    await expect(page.locator(".cr-job-row").first()).toBeVisible();
    expect(await availableJobs(page)).toBe(20);
    await pick("选择VLA");
    await pick("选择机器人学习研究员");
    await selectGroup(page,"运动控制");
    await pick("选择全身控制");
    await expect(page.locator(".cr-bar")).toContainText("3 条需求 · 2 条机会");
    await expect(page.getByRole("button", { name: "保存所选需求" })).toBeInViewport({ ratio: 0.95 });
    if (width === 390)
      expect(
        (await page.locator(".cr-bar").boundingBox()).y +
          (await page.locator(".cr-bar").boundingBox()).height,
      ).toBeLessThanOrEqual(779);
    await capture("selection");
    await click("保存所选需求");
    await expect(dialog).toContainText("3 条需求 · 2 条机会");
    await expect(dialog).not.toContainText("1 位联系人");
    await capture("confirm");
    await click("保存并继续");
    await pick("选择安语桐");
    await capture("contacts");
    await expect(page.locator(".cr-bar")).toContainText("1 位联系人");
    await click("保存联系人并完成");
    await expect(page.getByText("2 条跟进中")).toBeVisible();
    await page.reload();
    await tab("调研与记录");
    await expect(page.getByText(/20 条招聘需求，已采纳 3 条/)).toBeVisible();
    await capture("history");
    await click("查看调研结果");
    await page.reload();
    await tab("招聘需求");
    await click("补选未采纳需求");
    expect(await availableJobs(page)).toBe(17);
    await pick("选择强化学习工程师");
    await click("保存所选需求");
    await expect(dialog).toContainText("补入：机器人学习团队招聘");
    await click("确认保存");
    await click("返回公司");
    await tab("招聘业务");
    await expect(page.getByText("2 条跟进中")).toBeVisible();
    await tab("调研与记录");
    await expect(page.getByText(/已采纳 4 条/)).toBeVisible();
    await tab("招聘业务");
    await page.getByText("机器人学习团队招聘", { exact: true }).first().click();
    await tab("招聘需求");
    const form = page.getByRole("button", { name: "形成岗位", exact: true });
    await expect(form).toHaveCount(3);
    await form.first().click();
    await click("AI 整理岗位");
    const note = dialog.locator(".s4-opportunity-fields textarea").last();
    await note.fill("保留原备注");
    await dialog.getByPlaceholder(/突出团队协作/).fill("突出项目交付");
    await expect(dialog.getByRole("button", { name: "确认创建并关联" })).toBeDisabled();
    await capture("instructions");
    await click("整理岗位草稿");
    await expect(dialog.locator(".s4-opportunity-fields textarea").first()).toHaveValue(/交付效果/);
    await expect(note).toHaveValue("保留原备注");
    await capture("draft");
    await click("撤回整理");
    await expect(dialog.locator(".s4-opportunity-fields textarea").first()).not.toHaveValue(/建议补充/);
    await click("取消");
    await expect(form).toHaveCount(3);
    await form.first().click();
    await click("AI 整理岗位");
    await click("整理岗位草稿");
    await click("确认创建并关联");
    await expect(dialog.getByText("岗位已形成")).toBeVisible();
    await capture("position");
    await click("返回招聘需求");
    await expect(form).toHaveCount(2);
    expect(
      await page.evaluate(
        () => JSON.parse(localStorage.getItem("hunter-opportunity-lifecycle-v1")).tasks.length,
      ),
    ).toBe(0);
  });

  test("集团线索选择归档公司 " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    const { click, tab, pick, start, dialog, capture } = fixture(page);
    await start("group");
    await click("开始调研");
    await click("保存公司并继续");
    const lead = page.locator(".cr-row").filter({ hasText: "电机工程师" });
    await expect(lead).toHaveCount(1);
    await expect(page.locator(".cr-bar")).not.toContainText("条需求");
    await expect(page.getByRole("checkbox",{checked:true})).toHaveCount(0);
    await capture("unassigned");
    await lead.getByRole("button", { name: "查看依据" }).click();
    await expect(dialog).toContainText("未注明用人单位");
    await dialog.locator("footer").getByRole("button", { name: "关闭" }).click();
    await pick("选择电机工程师");
    await expect(page.locator(".cr-bar")).toContainText("1 条待归档");
    await expect(page.getByRole("button",{name:"保存所选需求"})).toHaveCount(0);
    await click("选择归档公司");
    await expect(dialog.getByRole("button", { name: "确认选择" })).toBeDisabled();
    await expect(dialog).toContainText("实际用人单位仍待确认");
    await capture("assign-owner");
    await click("取消");
    await expect(page.locator(".cr-summary")).toContainText("已保存 0 条");
    await click("选择归档公司");
    await dialog.getByText("选择公司", { exact: true }).click();
    await click("星澜机器人");
    await click("确认选择");
    await expect(page.locator(".cr-bar")).toContainText("1 条需求 · 1 条机会");
    await lead.getByRole("button", { name: "更改归档" }).click();
    await dialog.getByText("星澜机器人", { exact: true }).click();
    await click("灵跃科技");
    await click("确认选择");
    await click("保存所选需求");
    await expect(dialog).toContainText("灵跃科技 · 新建");
    await expect(dialog).not.toContainText("PLC 工程师");
    await capture("assigned-summary");
    await click("保存并继续");
    await withoutAdditions(page,"联系人","确认并继续");
    await click("确认并完成");
    await expect(page).toHaveURL(/tab=history/);
    await page.reload();
    await click("查看调研结果");
    await tab("招聘需求");
    await selectGroup(page,"电机与自动化招聘.*灵跃科技");
    await expect(lead).toContainText("查看已有机会");
    await expect(page.locator(".cr-job-heading")).toContainText("灵跃科技");
    await expect(lead.getByRole("button", { name: "更改归档" })).toHaveCount(0);
    await click("补选未采纳需求");
    await expect(page.getByRole("checkbox", { name: "选择PLC 工程师" })).toHaveCount(1);
  });

  test("集团关联与实际归属 " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    const { click, tab, pick, start, dialog, capture } = fixture(page);
    await start("group");
    await click("开始调研");
    await expect(page.locator(".cr-review .s4-step-progress")).toBeVisible();
    const peopleEntry=page.getByRole("button",{name:"库内任职人才"});
    await expect(peopleEntry).toHaveCount(0);
    await pick("确认是同一家公司");
    await click("保存公司并继续");
    await withoutAdditions(page,"招聘需求","确认并继续");
    await withoutAdditions(page,"联系人","确认并继续");
    await pick("关联星澜机器人");
    await pick("关联灵跃科技");
    await page.getByText("星澜智造 · 未建档").scrollIntoViewIfNeeded();
    await capture("relations");
    await expect(peopleEntry).toHaveCount(0);
    await click("保存关联并完成");
    await tab("任职人才");
    await expect(page.getByText("样例人才 D")).toHaveCount(1);
    await expect(page.getByText("样例人才 F")).toBeVisible();
    await capture("people");
    await tab("调研与记录");
    await click("查看调研结果");
    await tab("招聘需求");
    await click("补选未采纳需求");
    await selectGroup(page,"产品交付");
    await pick("选择机器人产品经理");
    await click("保存所选需求");
    await expect(dialog.getByRole("button", { name: "确认保存" })).toBeDisabled();
    await page.getByText("选择所属公司").click();
    await page.getByText("独立新建：星澜智造").click();
    await expect(dialog.getByRole("checkbox",{name:/同时确认/})).toHaveCount(0);
    await capture("assign");
    await click("确认保存");
    await tab("关联企业");
    await expect(page.locator(".cr-row").filter({hasText:"星澜智造"})).toContainText("未关联");
    await expect(page.getByRole("button",{name:"补选未采纳需求"})).toHaveCount(0);
    await click("返回公司");
    await tab("关联企业");
    await click("管理关联");
    await dialog.getByRole("checkbox",{name:"关联星澜智造"}).click();
    await click("保存关联");
    await tab("招聘业务");
    if(!page.url().includes("scope=related")){
      await click("仅本公司");
      await click("包含关联企业");
    }
    await expect(page).toHaveURL(/scope=related/);
    await expect(page.getByText("产品交付团队招聘", { exact: true })).toBeVisible();
    await expect(page.getByText(/星澜智造 · 跟进中/)).toBeVisible();
    await capture("scope");
    await click("包含关联企业");
    await click("仅本公司");
    await expect(page.getByText("产品交付团队招聘")).toHaveCount(0);
    await tab("关联企业");
    await click("管理关联");
    await dialog.getByRole("checkbox", { name: "关联灵跃科技" }).click();
    await click("保存关联");
    await expect(page.locator(".cr-row").filter({hasText:"灵跃科技"}).getByRole("button",{name:"查看公司"})).toHaveCount(0);
    await expect(page.locator(".cr-row").filter({hasText:"灵跃科技"})).toContainText("尚未计入集团数据");
    await page
      .locator(".cr-row")
      .filter({ hasText: "星澜机器人" })
      .getByRole("button", { name: "查看公司" })
      .click();
    await tab("任职人才");
    await expect(page.getByText("样例人才 C")).toHaveCount(0);
    await expect(page.getByText("样例人才 E")).toBeVisible();
  });
}

test("更新公司按次保留变化，不直接改人工资料", async ({ page }) => {
  const { click, tab, start, pick, capture } = fixture(page);
  await start("single", "partial");
  await click("开始调研");
  await expect(page.getByText(/一条行业报道未能读取/)).toBeVisible();
  await click("保存公司并继续");
  await withoutAdditions(page,"招聘需求","确认并继续");
  await withoutAdditions(page,"联系人","确认并完成");
  await click("更新调研");
  await page.getByPlaceholder(/重点看近一个月/).fill("苏州");
  await click("开始调研");
  await checkResearchSpacing(page);
  await expect(page.getByText("资料变化 · 1")).toBeVisible();
  await capture("changes");
  await click("确认资料并继续");
  await expect(page.getByRole("checkbox", { name: /^选择/ })).toHaveCount(4);
  await withoutAdditions(page,"招聘需求","确认并继续");
  await withoutAdditions(page,"联系人","确认并完成");
  await tab("公司资料");
  await expect(page.getByText(/已完成 A 轮融资/)).toBeVisible();
  await tab("调研与记录");
  await expect(page.getByText("查看调研结果")).toHaveCount(2);
  await page.getByText("查看调研结果").first().click();
  await expect(page.getByRole("tab",{name:"公司资料"})).toHaveAttribute("aria-selected","true");
  await expect(page.getByRole("button",{name:/补充采纳|补选未采纳需求/})).toHaveCount(0);
  await expect(page.locator(".cr-profile-review")).toContainText("近期完成 B 轮融资");
  await click("返回公司");
  await tab("公司资料");
  await expect(page.getByText(/已完成 A 轮融资/)).toBeVisible();
  await click("更新调研");
  await click("开始调研");
  await click("确认资料并继续");
  await click("上一步");
  await pick("更新融资");
  await click("保存资料并继续");
  await withoutAdditions(page,"招聘需求","确认并继续");
  await withoutAdditions(page,"联系人","确认并完成");
  await tab("公司资料");
  await expect(page.getByText(/近期完成 B 轮融资/)).toBeVisible();
});

test("另一轮调研：同一条明确关联，同名的新一轮能独立建机会", async ({ page }) => {
  const { start, pick, tab, click, dialog, capture } = fixture(page);
  await start();
  await click("开始调研");
  await click("保存公司并继续");
  await pick("选择VLA");
  await pick("选择强化学习");
  await click("保存所选需求");
  await click("保存并继续");
  await pick("选择安语桐");
  await click("保存联系人并完成");
  await tab("公司资料");
  await click("更新调研");
  await click("开始调研");
  await click("确认资料并继续");
  await page.getByRole("button", { name: "比对已有记录" }).first().click();
  await capture("compare");
  await click("关联已有记录");
  await click("比对已有记录");
  await click("另建机会");
  await expect(page.locator(".cr-bar")).toContainText("累计已选 2 条需求 · 2 条机会");
  await click("保存所选需求");
  await expect(dialog).toContainText("关联已有 1 项");
  await click("保存并继续");
  await click("比对已有记录");
  await click("关联已有记录");
  await expect(page.locator(".cr-bar")).toContainText("关联已有 1 项");
  await click("保存联系人并完成");
  await expect(page.getByText("2 条跟进中")).toBeVisible();
  await tab("联系人");
  await expect(page.locator(".s4-relation-table button").filter({ hasText: "安语桐" })).toHaveCount(1);
  await tab("调研与记录");
  await expect(page.getByText(/已采纳 2 条/)).toHaveCount(2);
});
test("停止、失败重试、保存回执只核对一次", async ({ page }) => {
  const { click, start } = fixture(page);
  await start("single", "error");
  await click("开始调研");
  await click("停止调研");
  await click("开始调研");
  await click("重试");
  await expect(page.getByRole("button",{name:"保存公司并继续",exact:true})).toBeVisible();
  await page.goto("#/companies/new?mode=research&sample=single&state=unknown");
  await page.reload();
  await click("开始调研");
  await click("保存公司并继续");
  await expect(page.getByRole("button", { name: "保存公司" })).toHaveCount(0);
  await click("核对本次保存");
  await withoutAdditions(page,"招聘需求","确认并继续");
  await withoutAdditions(page,"联系人","确认并完成");
  await expect(page.getByText("更新调研")).toBeVisible();
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("hunter-company-contacts-v1")).companies.filter(
          (c) => c.name === "澄川机器人",
        ).length,
    ),
  ).toBe(1);
});

test("官网识别、歧义确认、无结果和冲突保护", async ({ page }) => {
  const { start, click, dialog } = fixture(page);
  await start("single", "empty");
  await click("开始调研");
  await expect(page.getByText(/未取得可用的公开资料/)).toBeVisible();
  await click("返回修改");
  const field = page.getByRole("textbox", { name: "公司名称或官网" });
  await field.fill("星澜");
  await expect(page.getByText("请确认调研对象")).toBeVisible();
  await expect(page.getByRole("button", { name: "开始调研" })).toBeDisabled();
  await page.goto("#/companies/new?mode=research&sample=group&state=conflict");
  await page.reload();
  await field.fill("https://chengchuan.example/careers");
  await click("开始调研");
  await expect(page.getByText("澄川机器人 · 调研结果")).toBeVisible();
  await click("保存公司并继续");
  await expect(page.locator(".cr-review")).toContainText("公司已在其他页面更新");
  expect(await page.evaluate(() => localStorage.getItem("hunter-company-contacts-v1"))).toBeNull();
});

test("公司文件入口隐藏，保留手动、历史筛选和导出", async ({ page }) => {
  const { click } = fixture(page);
  await page.goto("#/companies/new");
  await expect(page.getByRole("button", { name: /手动新建/ })).toBeVisible();
  await expect(page.getByText(/文件解析/)).toHaveCount(0);
  await page.goto("#/data/imports");
  await click("新建导入");
  const modal = page.getByRole("dialog");
  await modal.locator(".s4-select > button").first().click();
  const options = page.locator(".s4-select-option-label");
  await expect(options).toHaveText(["候选人", "岗位", "知识图谱", "论文", "专利"]);
  await options.filter({ hasText: "岗位" }).click();
  await modal.getByRole("button", { name: "取消" }).click();
  await page.locator("main .s4-select > button").first().click();
  await expect(options.filter({ hasText: /^公司$/ })).toBeVisible();
  await options.filter({ hasText: /^公司$/ }).click();
  await page.getByRole("tab", { name: "数据导出" }).click();
  await click("新建导出");
  await modal.locator(".s4-select > button").first().click();
  await expect(options.filter({ hasText: /^公司$/ })).toBeVisible();
});
