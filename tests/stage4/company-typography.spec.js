import { test, expect } from "@playwright/test";

const preview = "#/companies/new?mode=research&research=preview-";
const company = "#/companies/company-xinglan?tab=";
const button = (page, name) => page.getByRole("button", { name, exact: true }).first();

async function typography(locator, size, line, weight) {
  await expect(locator).toBeVisible();
  const actual = await locator.evaluate(el => {
    const style = getComputedStyle(el);
    return {
      uiFont: style.fontFamily === getComputedStyle(document.documentElement).fontFamily,
      size: style.fontSize,
      line: style.lineHeight,
      weight: style.fontWeight,
    };
  });
  expect.soft(actual, String(locator)).toMatchObject({
    uiFont: true,
    size: size + "px",
    ...(line ? { line: line + "px" } : {}),
    ...(weight ? { weight: String(weight) } : {}),
  });
}

for (const width of [1559, 1040, 390]) {
  test("调研来源收在标题旁，查看不丢草稿 " + width, async ({page}) => {
    await page.setViewportSize({width, height: width===390?740:780});
    await page.goto(preview+"jobs");
    const group = page.getByRole("group", {name:"产业链定位及操作", exact:true});
    const open = group.getByRole("button", {name:"查看依据（5）"});
    await expect(open).toBeVisible({timeout:3000});
    await expect(group.locator(".cr-field-value a")).toHaveCount(0);
    const field = group.locator("textarea");
    await field.fill("我的修改，不能被原文覆盖");
    await open.scrollIntoViewIfNeeded();
    const before = await field.evaluate(el=>el.getBoundingClientRect().top);
    await open.click();
    const dialog = page.getByRole("dialog",{name:/产业链定位/});
    await expect(dialog.locator("article")).toHaveCount(5);
    await expect(dialog).not.toContainText("我的修改");
    await expect(dialog).toContainText("检索摘要");
    await expect(dialog).toContainText("已读正文");
    await expect.poll(()=>dialog.evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight)).toBe(true);
    await dialog.locator("article").last().scrollIntoViewIfNeeded();
    if (process.env.HB_FLOW_SHOTS) await page.screenshot({path:process.env.HB_FLOW_SHOTS+"/sources-"+width+".png"});
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(field).toHaveValue("我的修改，不能被原文覆盖");
    await expect(open).toBeFocused();
    expect(Math.abs(await field.evaluate(el=>el.getBoundingClientRect().top)-before)).toBeLessThan(2);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1)).toBeTruthy();
  });

  test("公司调研与招聘需求使用工作台字体和控件字号 " + width, async ({ page }) => {
    await page.setViewportSize({width, height:width===390?844:866});
    const shot = async name => {
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBeTruthy();
      if (process.env.HB_FLOW_SHOTS) await page.screenshot({
        animations:"disabled", path:process.env.HB_FLOW_SHOTS + "/type-" + name + "-" + width + ".png",
      });
    };
    const modal = page.getByRole("dialog");
    const click = name => button(page, name).click();
    await page.goto("#/companies/new?mode=research");
    await typography(page.locator(".cr-entry textarea"),13,20);
    await page.locator(".cr-entry textarea").fill("机器人团队 AI / VLA 研发岗位 2026");
    await shot("entry");
    await page.goto(company+"history&research=preview-update&section=jobs");
    await typography(page.getByRole("link",{name:"查看已有机会"}).first(),12,18.6,500);
    await page.goto(preview+"duplicate");
    await typography(page.locator(".cr-profile-review textarea").first(),13,20);
    await click("核对已有公司");
    await typography(modal.getByText(/^官网：/).first(),13,22);
    await shot("duplicate");
    await click("使用已有公司");
    await typography(page.getByText(/^资料变化/),14,null,600);
    await click("保存调研记录并继续");
    const receipt=page.getByRole("link",{name:"查看已有机会"}).first();
    await expect(receipt).toBeVisible();
    const styles=await receipt.evaluate(link=>Array.from(link.parentElement.children,el=>{
      const s=getComputedStyle(el);
      return [s.fontFamily,s.fontSize,s.fontWeight,s.lineHeight,s.textDecorationLine];
    }));
    expect.soft(styles).toHaveLength(3);
    expect.soft(styles[1]).toEqual(styles[0]);
    expect.soft(styles[1]).toEqual(styles[2]);
    await expect(receipt).toHaveAttribute("target","_blank");
    await shot("receipt");
    await click("上一步");
    const name = page.getByLabel("公司名称", {exact:true}).first();
    const site = page.getByLabel("官网", {exact:true}).first();
    await expect(name).toBeVisible();
    const origin = page.locator(".cr-profile-review .s4-form-field").first().locator(".cr-origin").last();
    const top = locator => locator.evaluate(el=>el.getBoundingClientRect().top);
    expect(await top(origin)).toBeLessThan(await top(name));
    if (width > 760) {
      expect(await top(name)).toBe(await top(site));
      const labels = page.locator(".cr-profile-review .s4-form-field > span:first-child");
      expect(await top(labels.nth(0))).toBe(await top(labels.nth(1)));
    }
    await shot("aligned");
    await page.goto(preview+"jobs");
    await click("保存公司并继续");
    await expect(page.locator(".cr-job-browser")).toBeVisible();
    await typography(page.locator(".cr-review h1"),24,32,600);
    if(width>760) await typography(page.locator(".cr-job-browser header small").first(),12);
    await shot("jobs");
    await page.getByRole("checkbox",{name:/选择VLA/}).click();
    await click("上一步");
    await typography(modal.getByText("已保存的内容不会改变。",{exact:true}),13,22);
    await click("继续编辑");
    await click("保存所选需求");
    await typography(modal.getByText(/^累计已选/),13,22);
    await shot("confirm");
    await click("返回核对");
    await page.goto(company+"history");
    await typography(page.locator(".s4-ai-process-history time").first(),12);
    await page.goto("#/opportunities/opportunity-xinglan?tab=directions&sample=links");
    await page.getByRole("button",{name:/展开需求详情/}).first().click();
    await typography(button(page,"查看依据"),13,20,400);
    await click("形成岗位");
    await click("AI 整理岗位");
    await typography(modal.locator(".cr-prepare textarea"),13,20);
    await typography(modal.locator(".s4-post-write-matching-summary small").first(),12);
    await shot("position");
  });
}
