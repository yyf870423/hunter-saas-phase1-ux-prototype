import { expect, test } from "@playwright/test";

const go = (page, sample="jobs", extra="") =>
  page.goto("#/companies/new?mode=research&research=preview-"+sample+extra);
const btn = (page, name) => page.getByRole("button", { name, exact:true }).first();
const click = (page, name) => btn(page,name).click();
const pick = (page, name) => page.getByRole("checkbox",{name}).first().click();
const tab = (page,name) => page.getByRole("tab",{name}).click();
const dialog = page => page.getByRole("dialog");
const snapshot = async(page,key) => {
  await page.evaluate(()=>document.fonts.ready);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
  if(process.env.HB_FLOW_SHOTS) await page.screenshot({animations:"disabled",
    path:process.env.HB_FLOW_SHOTS+"/"+key+"-"+page.viewportSize().width+".png"});
};

const chainField = page => page.getByRole("textbox", {name:"产业链定位", exact:true});
const chainText = "定位：工业机器人整机与集成\n上游：伺服电机和视觉传感器\n下游：电子制造企业的装配产线";

for (const width of [1559, 820, 390]) test("产业链定位随调研保存，回退可编辑且不改变简介 "+width,async({page})=>{
  await page.setViewportSize({width,height:width===390?844:865});
  await go(page,"chain");
  const field=chainField(page);
  await expect(field).toHaveValue(/上游：.+\n下游：/);
  const intro=page.getByRole("textbox",{name:/^公司简介/});
  const original=await intro.inputValue();
  const section=page.locator(".s4-field-group").filter({hasText:"公司与业务"});
  await expect(section).toContainText(/公司简介.*产业链定位.*融资、上市与市值/s);
  await field.evaluate(el=>el.scrollIntoView({block:"center"}));
  await snapshot(page,"research-chain");
  expect(await field.evaluate(el=>el.scrollHeight <= el.clientHeight + 1)).toBe(true);
  await field.fill(chainText);
  await click(page,"保存公司并继续");
  await click(page,"上一步");
  await page.reload();
  await expect(field).toHaveValue(chainText);
  await expect(field).toBeEditable();
  await expect(intro).toHaveValue(original);
  await expect(section).toContainText("原调研：");
});

test("产业链定位可手动新建并单独修改，不改变其他资料",async({page})=>{
  await page.goto("#/companies/new");
  await page.getByRole("textbox",{name:/公司名称/}).fill("远澜机器人样例");
  await page.getByRole("textbox",{name:"公司简介"}).fill("柔性装配设备研发");
  await chainField(page).fill(chainText);
  await click(page,"创建公司");
  const section=page.locator(".s4-field-group").filter({hasText:"产业链定位"});
  await expect(section).toContainText("视觉传感器");
  await section.evaluate(el=>el.scrollIntoView({block:"center"}));
  await snapshot(page,"company-chain");
  await section.getByRole("button",{name:"编辑"}).click();
  await expect(dialog(page).getByRole("textbox")).toHaveValue(chainText);
  await snapshot(page,"edit-chain");
  await dialog(page).getByRole("textbox").fill(chainText.replace("电子制造","汽车零部件"));
  await click(page,"保存修改");
  await page.reload();
  await expect(section).toContainText("汽车零部件");
  await expect(page.getByText("柔性装配设备研发",{exact:true})).toBeVisible();
});

for (const width of [1559, 390]) test("付费潜力与合作风险紧跟 Base 地点与业务，仍可单独编辑 "+width,async({page})=>{
  await page.setViewportSize({width,height:width===390?844:865});
  await page.goto("#/companies/company-xinglan?tab=profile");
  const section=page.locator(".s4-field-group").filter({has:page.getByRole("heading",{name:"付费潜力与合作风险",exact:true})});
  await expect(section).toHaveCount(1);
  const titles=await page.locator(".s4-field-group > header h2").allTextContents();
  const index=titles.indexOf("Base 地点与业务");
  expect(titles.slice(index,index+3)).toEqual(["Base 地点与业务","付费潜力与合作风险","其他招聘要求"]);
  await section.evaluate(el=>el.scrollIntoView({block:"center"}));
  await snapshot(page,"assessment-position");
  await section.getByRole("button",{name:"编辑"}).click();
  await expect(dialog(page)).toContainText("编辑付费潜力与合作风险");
  await click(page,"取消");
  await expect(dialog(page)).toHaveCount(0);
});

test("档案中的产业链定位可留空，取消不覆盖原值",async({page})=>{
  await page.goto("#/companies/company-xinglan?tab=profile");
  const section=page.locator(".s4-field-group").filter({hasText:"产业链定位"});
  const edit=section.getByRole("button",{name:"编辑"});
  const input=dialog(page).getByRole("textbox");
  await edit.click();
  await expect(dialog(page).locator(".s4-form-field em")).toHaveCount(0);
  await expect(input).toHaveValue(/上游：/);
  const original=await input.inputValue();
  await input.clear();
  await click(page,"取消");
  await edit.click();
  await expect(input).toHaveValue(original);
  await input.clear();
  await click(page,"保存修改");
  await page.reload();
  await expect(section.locator(".s4-rich-company-copy")).toHaveText("—");
  await expect(page.getByText(/星澜机器人是一家具身智能创业公司/)).toBeVisible();
});

test("手工修订的公司和地点用于显示与保存，原文可追溯",async({page})=>{
  await go(page);
  await page.getByRole("textbox",{name:"公司名称",exact:true}).fill("澄川机器人（杭州）");
  await page.getByRole("textbox",{name:"总部与主要地点"}).fill("杭州");
  await click(page,"保存公司并继续");
  await click(page,"上一步");
  const profile=page.locator(".cr-profile-review");
  await expect(profile.getByRole("textbox",{name:"总部与主要地点"})).toHaveValue("杭州");
  await expect(profile).toContainText("原调研：上海、苏州");
  await profile.getByRole("textbox",{name:"总部与主要地点"}).fill("杭州、南京");
  await profile.getByRole("textbox",{name:"公司名称",exact:true}).fill("澄川机器人（华东）");
  await snapshot(page,"revised");
  await click(page,"保存资料并继续");
  await click(page,"上一步");
  await page.reload();
  await expect(profile.getByRole("textbox",{name:"总部与主要地点"})).toHaveValue("杭州、南京");
  await click(page,"确认资料并继续");
  await pick(page,"选择VLA");
  await click(page,"保存所选需求");
  await expect(dialog(page)).toContainText("澄川机器人（华东） · 新建");
  await click(page,"返回核对");
  await click(page,"稍后继续");
  await expect(page.locator(".cr-inbox")).toContainText("澄川机器人（华东）");
  await click(page,"调研记录");
  await expect(dialog(page)).toContainText("澄川机器人（华东）");
});

test("同组改名后分批保存、回看和补选不另建机会",async({page})=>{
  await go(page);
  await click(page,"保存公司并继续");
  await click(page,"修改机会名称");
  await page.getByRole("textbox",{name:"机会名称",exact:true}).fill("专项招聘");
  await click(page,"确认");
  await pick(page,"选择VLA");
  await click(page,"保存所选需求");
  await click(page,"保存并留在本步");
  await page.reload();
  await pick(page,"选择强化学习");
  await click(page,"保存所选需求");
  await expect(dialog(page)).toContainText("补入：专项招聘");
  await click(page,"保存并继续");
  await pick(page,"本次不添加联系人");
  await click(page,"确认并完成");
  await expect(page.getByText("1 条跟进中",{exact:true})).toBeVisible();
  await tab(page,"调研与记录");
  await click(page,"查看调研结果");
  await tab(page,"招聘需求");
  await expect(page.locator(".cr-bar")).toHaveCount(0);
  await click(page,"返回公司");
  await click(page,"返回列表");
  await click(page,"调研记录");
  await expect(dialog(page)).toContainText("已处理");
  await expect(dialog(page)).not.toContainText("继续处理");
  await click(page,"查看结果");
  await tab(page,"招聘需求");
  await click(page,"补选未采纳需求");
  await expect(page.locator(".cr-job-row").filter({hasText:"已保存"})).toHaveCount(0);
  await pick(page,"选择SLAM");
  await click(page,"保存所选需求");
  await expect(dialog(page)).toContainText("补入：专项招聘");
  await click(page,"确认保存");
  await expect(page.locator(".cr-summary")).toContainText("已保存 3 条");
  await expect(btn(page,"补选未采纳需求")).toBeVisible();
  await click(page,"返回公司");
  await tab(page,"招聘业务");
  await expect(page.getByText("1 条跟进中",{exact:true})).toBeVisible();
});

test("招聘需求只处理用人单位，关联企业独立确认",async({page})=>{
  await go(page,"group");
  await click(page,"保存公司并继续");
  await page.locator(".s4-ai-review-fields").getByRole("button",{name:/机器人学习/}).click();
  await pick(page,"选择VLA");
  await click(page,"保存所选需求");
  await expect(dialog(page).getByRole("checkbox")).toHaveCount(0);
  await click(page,"返回核对");
  await pick(page,"选择VLA");
  await expect(btn(page,"保存所选需求")).toHaveCount(0);
  await pick(page,"选择VLA");
  await click(page,"保存所选需求");
  await click(page,"保存并继续");
  await pick(page,"本次不添加联系人");
  await click(page,"确认并继续");
  await expect(page.getByRole("checkbox",{name:"关联星澜机器人"})).not.toBeChecked();
  await pick(page,"关联星澜机器人");
  await click(page,"保存关联并完成");
  await expect(page).toHaveURL(/scope=related/);
});

for (const width of [1559,390]) {
  test("筛选内数量与所有分组累计分别展示 "+width,async({page})=>{
    await page.setViewportSize({width,height:width===390?844:866});
    await go(page);
    await click(page,"保存公司并继续");
    await pick(page,"选择VLA");
    await pick(page,"选择强化学习");
    const search=page.getByRole("textbox",{name:"搜索招聘需求"});
    await search.fill("SLAM");
    await expect(page.locator(".cr-job-heading")).toContainText("筛出 1 条");
    await expect(page.locator(".cr-bar")).toContainText("累计已选 2 条需求");
    await snapshot(page,"filter");
    await click(page,"查看全部已选");
    await expect(page.locator(".cr-job-row")).toHaveCount(2);
    await expect(page.locator(".cr-job-row").getByRole("checkbox",{checked:true})).toHaveCount(2);
    await snapshot(page,"selected");
    await click(page,"返回筛选");
    await expect(search).toHaveValue("SLAM");
    await expect(page.locator(".cr-job-row")).toHaveCount(1);
  });

  test("历史可看可主动补充，只读可以浏览所有标签且不能保存 "+width,async({page})=>{
    await page.setViewportSize({width,height:width===390?844:866});
    await page.goto("#/companies/company-xinglan?tab=history&research=preview-update");
    await expect(page.getByText("补充采纳")).toHaveCount(0);
    for(const name of ["公司资料","招聘联系人"]){
      await tab(page,name);
      await expect(btn(page,"补选未采纳需求")).toHaveCount(0);
    }
    await tab(page,"招聘需求");
    await expect(page.locator(".cr-filters").getByRole("button",{name:"补选未采纳需求"})).toBeVisible();
    await expect(page.locator(".cr-job-row").getByRole("checkbox")).toHaveCount(0);
    await snapshot(page,"history");
    await click(page,"补选未采纳需求");
    await expect(page.locator(".cr-job-row").getByRole("checkbox").first()).toBeVisible();
    await snapshot(page,"supplement");
    await click(page,"取消");
    await expect(btn(page,"补选未采纳需求")).toBeVisible();
    await go(page,"group","&state=limited");
    for(const name of ["招聘联系人","关联企业","公司资料","招聘需求"]){
      await tab(page,name);
      await expect(page.locator(".cr-review").getByRole("checkbox")).toHaveCount(0);
      await expect(btn(page,"补选未采纳需求")).toHaveCount(0);
      await expect(page.locator(".cr-bar")).toHaveCount(0);
    }
    await snapshot(page,"read-only");
    await click(page,"查看依据");
    await expect(dialog(page)).toBeVisible();
  });
}

for(const width of [1559,390]){
  test("重名核对支持保留输入改名，或复用已有公司并选择性更新 "+width,async({page})=>{
    await page.setViewportSize({width,height:width===390?844:866});
    await go(page,"duplicate");
    const field=name=>page.getByRole("textbox",{name,exact:true});
    await field("总部与主要地点").fill("杭州滨江");
    await click(page,"核对已有公司");
    await expect(dialog(page)).toContainText("星澜机器人");
    await snapshot(page,"duplicate");
    await click(page,"不是同一家，修改名称");
    await expect(field("公司名称")).toBeFocused();
    await expect(field("总部与主要地点")).toHaveValue("杭州滨江");
    await field("公司名称").fill("星澜机器人（滨江）");
    await expect(btn(page,"保存公司并继续")).toBeEnabled();
    await field("公司名称").fill("星澜机器人");
    await click(page,"核对已有公司");
    await click(page,"使用已有公司");
    await expect(field("总部与主要地点")).toHaveValue("杭州滨江");
    const proposed=await chainField(page).inputValue();
    await expect(page.getByRole("checkbox",{checked:true})).toHaveCount(0);
    await snapshot(page,"compare-existing");
    await pick(page,"更新总部与主要地点");
    await click(page,"保存资料并继续");
    await expect(page).toHaveURL(/companies\/company-xinglan\?.*section=jobs/);
    await expect(page.locator(".cr-job-browser")).toBeVisible();
    await click(page,"上一步");
    await expect(field("总部与主要地点")).toHaveValue("杭州滨江");
    await expect(page.getByRole("checkbox",{name:"更新产业链定位"})).not.toBeChecked();
    await expect(chainField(page)).toHaveValue(proposed);
    await expect(page.locator(".cr-profile-review")).toContainText("当前：工业机器人");
    await expect(page.locator(".cr-profile-review")).toContainText("原调研：上海、苏州");
  });
}

test("改名不能将已建档的公司重新挂到同名档案",async({page})=>{
  await go(page);
  await click(page,"保存公司并继续");
  await click(page,"上一步");
  const field=page.getByRole("textbox",{name:"公司名称",exact:true});
  await field.fill("星澜机器人");
  await click(page,"核对已有公司");
  await expect(dialog(page).getByRole("button",{name:"使用已有公司"})).toHaveCount(0);
  await click(page,"修改名称");
  await field.fill("澄川机器人");
  await click(page,"确认资料并继续");
  await expect(page.locator(".cr-job-browser")).toBeVisible();
});
