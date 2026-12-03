// Current scope only: retain the deferred modules/data without exposing their entry points.
export const assetRelatedTasksVisible = false;
export const candidateRelationEvidenceVisible = false;
export const candidateAiHistoryVisible = false;

export function isAssetVersionBadge(label) {
  return /^(?:资料版本|[\p{Script=Han}]*资料)\s*v\d+(?:\.\d+)*$/iu.test(label);
}

export function isAssetDetailTabVisible(id, historyIsActivity = false) {
  return !["work", "tasks", "records", "talent-map"].includes(id) && (id !== "history" || historyIsActivity);
}
