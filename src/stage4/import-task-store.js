import { useSyncExternalStore } from "react";
import { createImportDetailSamples, createPublicationImportTask, importTaskSummary, replaceImportItem } from "./import-task-details";
import { answerTwin, completeTitle, finishPublicationItems, importedFrom } from "./publication-import";
import { addImports, collectedLibrary, publicationState } from "./publication-store";

let tasks = createImportDetailSamples();
const listeners = new Set();
const subscribe = listener => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const snapshot = () => tasks;

export function setImportTasks(update) {
  tasks = typeof update === "function" ? update(tasks) : update;
  listeners.forEach(listener => listener());
}

export function addImportTask(task) {
  setImportTasks(current => current.some(item => item.id === task.id) ? current : [task, ...current]);
}

export function useImportTasks() {
  return [useSyncExternalStore(subscribe, snapshot, snapshot), setImportTasks];
}

// 论文、专利导入：结果同时写进导入记录和“我导入的”。
function settle(taskId, change) {
  const task = tasks.find(item => item.id === taskId);
  if (!task) return;
  const next = change(task);
  setImportTasks(current => current.map(item => item.id === taskId ? next : item));
  addImports(task.publication, importedFrom(next.items.filter((item, index) => item !== task.items[index])));
}

export function finishPublicationImport(taskId) {
  settle(taskId, task => importTaskSummary({
    ...task,
    updatedAt: "刚刚",
    items: finishPublicationItems(task.publication, task.items, collectedLibrary(publicationState()),
      publicationState().imports.map(item => item.workId), publicationState().privateWorks),
  }));
}

export function startPublicationImport(kind, entries, file) {
  const task = createPublicationImportTask(kind, entries, file);
  addImportTask(task);
  window.setTimeout(() => finishPublicationImport(task.id), 1500);
  return task;
}

export const completeImportTitle = (task, item, title) =>
  settle(task.id, current => replaceImportItem(current, completeTitle(task.publication, item, title, collectedLibrary(publicationState()), publicationState().privateWorks)));

export const answerImportTwin = (task, item, same) =>
  settle(task.id, current => replaceImportItem(current, answerTwin(task.publication, item, same)));
