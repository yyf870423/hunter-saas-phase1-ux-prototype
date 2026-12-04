import { useEffect } from "react";
import { StatusBadge } from "../stage1/ui";
import { saveTaskPresentation, useTaskPresentation } from "./task-presentation-store";

export function useTaskInputReminder(taskId, needsInput) {
  const presentation = useTaskPresentation();
  useEffect(() => {
    if (taskId && presentation[taskId]?.needsInput !== needsInput)
      saveTaskPresentation(taskId, { needsInput });
  }, [taskId, needsInput, presentation]);
}

export function TaskInputBadge({ needsInput, compact = false }) {
  return needsInput ? <span className={`s2-task-input-badge${compact ? " is-compact" : ""}`}>
    <StatusBadge tone="warning" dot={false}>需要用户输入</StatusBadge>
  </span> : null;
}
