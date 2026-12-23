import { approvalReply } from "../stage2/typed-reply.js";

// Labels of the asset cards also count here, whichever asset the draft belongs to.
const confirmLabels = /^(?:是，)?(?:确认)?(?:入库|写入|修改|更新|创建)$/;
export function singleAssetDecision(value, action = "") {
  const reply = approvalReply(value, action);
  if (["confirm", "decline"].includes(reply)) return reply;
  return confirmLabels.test(String(value || "").trim().replace(/[。.!！]+$/, "")) ? "confirm" : "suggest";
}

export function draftFailureText(error) {
  const fields = Object.values(error.details?.fields || {}).filter(Boolean);
  return ["尚未写入：" + error.message, ...fields.map((message) => "- " + message)].join("\n\n");
}

export function displayDraftConfirmation(task, message) {
  return message.content;
}
