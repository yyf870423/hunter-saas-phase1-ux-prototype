import { useSyncExternalStore } from "react";

const key = "hunter-task-presentation-v1";
function read() {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "{}");
    return value.version === 1 && value.items && typeof value.items === "object" && !Array.isArray(value.items) ? value.items : {};
  } catch { return {}; }
}
let snapshot = read();
const listeners = new Set();
const subscribe = callback => { listeners.add(callback); return () => listeners.delete(callback); };
const getSnapshot = () => snapshot;
const empty = {};
export function useTaskPresentation() { return useSyncExternalStore(subscribe, getSnapshot, () => empty); }
export function saveTaskPresentation(id, patch) {
  if (!id || typeof id !== "string" || id.length > 200) return false;
  if (Object.keys(patch).some(field => !["title", "archived", "deleted", "needsInput", "viewedResultKey"].includes(field))) return false;
  if ("title" in patch && (typeof patch.title !== "string" || !patch.title.trim() || Array.from(patch.title.trim()).length > 300)) return false;
  if (["archived", "deleted", "needsInput"].some(field => field in patch && typeof patch[field] !== "boolean")) return false;
  if ("viewedResultKey" in patch && (typeof patch.viewedResultKey !== "string" || patch.viewedResultKey.length > 200)) return false;
  const items = read();
  const next = { ...items, [id]: { ...items[id], ...patch, ...("title" in patch ? { title: patch.title.trim() } : {}) } };
  try { localStorage.setItem(key, JSON.stringify({ version: 1, items: next })); } catch { return false; }
  snapshot = next; listeners.forEach(callback => callback()); return true;
}
export function applyTaskPresentation(items, overrides) {
  return items.filter(item => !overrides[item.id]?.deleted).map(item => ({ ...item, ...overrides[item.id] }));
}
if (typeof window !== "undefined") window.addEventListener("storage", event => {
  if (event.key !== key && event.key !== null) return;
  snapshot = read(); listeners.forEach(callback => callback());
});
