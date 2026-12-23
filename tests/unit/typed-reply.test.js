import assert from "node:assert/strict";
import test from "node:test";
import { readEmailReply } from "../../src/stage2/email-dialogue.js";
import { executionApprovalCopy } from "../../src/stage2/execution-approval-copy.js";
import { periodicSchedule } from "../../src/stage2/periodic-draft.js";
import { adjustNames, approvalReply, choiceReply, nods, pendingReply, resumesDeclined, skipsQuestion } from "../../src/stage2/typed-reply.js";

const reads = (kind, texts, action = "reserve") => {
  for (const text of texts) assert.equal(approvalReply(text, action), kind, `${action}: ${text}`);
};

test("每种操作都能用平常说法或自己的按钮文字确认、拒绝", () => {
  for (const [action, copy] of Object.entries(executionApprovalCopy)) {
    reads("confirm", ["是", "好的", "可以", "确认", "确认吧", copy.approve, `${copy.approve}吧`], action);
    reads("decline", ["否", "不用了", "算了", copy.decline], action);
    reads("wait", ["等一下", "我想想", "先别"], action);
    reads(action === "followup-cancel" ? "unsure" : "decline", ["取消"], action);
    reads("question", ["可以？", "可以吗", "是哪个城市？"], action);
    for (const text of ["可以吗？", "不是", "帮我再找五个候选人"]) assert.notEqual(approvalReply(text, action), "confirm", `${action}: ${text}`);
  }
  reads("confirm", ["嗯", "没问题", "就这样", "那就这样吧", "好的，确认，谢谢", "嗯，可以"]);
});

test("发邮件要说清楚才算确认，别的卡片的按钮文字不算", () => {
  reads("unsure", ["嗯", "行", "没问题", "就这样"], "email");
  reads("confirm", ["确认发送", "发吧", "可以，发送"], "email");
  reads("decline", ["先不发", "先别发", "邮件先不发"], "email");
  reads("unsure", ["确认发送"], "import");
});

test("含糊的话要问清，说别的事不挡住", () => {
  reads("unsure", ["行吧，那就先这样", "不对", "是，但是先别执行"]);
  reads("other", ["顺便查一下行业情况", "看看银行背景的候选人", "这样吧，换个方向再找找", "是，另外帮我再找五个候选人"]);
  assert.equal(pendingReply("看看银行背景的候选人", "reserve"), "");
  assert.match(pendingReply("嗯", "email"), /邮件还没有发出/);
});

const options = [
  { value: "write", label: "仅写入", match: /(?:仅|只)写入/, matchNot: /匹配/ },
  { value: "all", label: "写入后匹配全部招聘中岗位", match: /(?:全部|所有).*岗位/ },
  { value: "one", label: "写入后匹配当前岗位", match: /这个岗位/ },
];
test("单选可以说选项、序号或平常说法，说不清不替用户选", () => {
  const pick = (text) => choiceReply(text, options)?.values[0];
  for (const text of ["第一个", "选1", "仅写入", "只写入，先不匹配"]) assert.equal(pick(text), "write", text);
  for (const text of ["第二个吧", "写入后匹配所有岗位"]) assert.equal(pick(text), "all", text);
  for (const text of ["最后一个", "就匹配这个岗位"]) assert.equal(pick(text), "one", text);
  for (const text of ["第五个", "随便", "匹配哪些岗位？", "都要", "第一个，第二个"]) assert.equal(choiceReply(text, options), null, text);
  assert.equal(choiceReply("第二个，另外把重复的人列出来", options).extra, true);
  for (const text of ["暂不回答", "跳过", "都不要", "算了"]) assert.equal(skipsQuestion(text), true, text);
  assert.equal(skipsQuestion("第一个"), false);
});

test("多选可以说几个、全部或几项名称", () => {
  const pick = (text) => choiceReply(text, options, "multiple")?.values;
  assert.deepEqual(pick("前两个"), ["write", "all"]);
  assert.deepEqual(pick("都要"), ["write", "all", "one"]);
  assert.deepEqual(pick("第一个和第三个"), ["write", "one"]);
});

test("名单可以直接说增减哪几位", () => {
  const known = ["林昊", "周明远", "陈楚宁", "赵星羽"].map((name) => ({ name }));
  const names = (text) => adjustNames(text, known.slice(0, 3), known)?.map((person) => person.name);
  assert.deepEqual(names("不要周明远"), ["林昊", "陈楚宁"]);
  assert.deepEqual(names("只要林昊"), ["林昊"]);
  assert.deepEqual(names("把赵星羽加上，去掉林昊"), ["周明远", "陈楚宁", "赵星羽"]);
  for (const text of ["为什么不要赵星羽", "林昊现在在哪家公司", "再找几个"]) assert.equal(adjustNames(text, known.slice(0, 3), known), null, text);
});

test("邮件草稿可以打字确认、放弃和修改，修改不等于发送", () => {
  const mail = { subject: "合作", body: "你好：\n\n正文\n\n沈岚", recipients: "a@x.com, b@x.com", people: [{ name: "林昊", email: "a@x.com" }, { name: "周明远", email: "b@x.com" }] };
  const read = (text) => readEmailReply(text, mail);
  assert.equal(read("确认发送").action, "confirm");
  assert.equal(read("先不发").action, "decline");
  assert.equal(read("主题改成“北京 VLA 负责人机会”").patch.subject, "北京 VLA 负责人机会");
  assert.equal(read("最后加一句：期待你的回复").patch.body, "你好：\n\n正文\n\n期待你的回复\n\n沈岚");
  assert.equal(read("不要发给周明远").patch.recipients, "a@x.com");
  for (const text of ["语气再客气一点", "嗯", "等一下", "他们都看过岗位吗？"]) assert.equal(read(text).action, "keep", text);
  assert.equal(read("顺便再找五个候选人"), null);
});

test("周期时间可以用平常说法", () => {
  assert.equal(periodicSchedule("改成每周三上午10点"), "每周三 10:00");
  assert.equal(periodicSchedule("每天下午3点半跑一次"), "每天 15:30");
  assert.equal(periodicSchedule("执行周期：每周三 10:00"), "每周三 10:00");
  assert.equal(periodicSchedule("换成每周五", "09:00"), "每周五 09:00");
});

test("after declining, only a clear reply brings the content back", () => {
  for (const text of ["好的", "嗯", "行", "可以", "没问题", "好的，谢谢", "ok"]) {
    assert.equal(nods(text), true, text);
    for (const action of Object.keys(executionApprovalCopy)) assert.equal(resumesDeclined(text, action), false, `${action} ${text}`);
  }
  for (const [action, copy] of Object.entries(executionApprovalCopy)) assert.equal(resumesDeclined(copy.approve, action), true, action);
  for (const text of ["继续吧", "继续核实联系人", "是"]) assert.equal(resumesDeclined(text, "research-contacts"), true, text);
  assert.equal(resumesDeclined("好的，入库吧", "opportunity"), true);
  for (const text of ["不用", "谢谢", "帮我再找五个候选人"]) assert.equal(resumesDeclined(text, "opportunity"), false, text);
});
