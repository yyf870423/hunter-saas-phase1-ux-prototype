// Explicit local prototype data, never a product scheduler or an HTTP fallback.
export function resumePreviewDemo(task, scenario = "normal") {
  const noMissed = scenario === "no-missed" || task.id !== "periodic-candidate-change";
  return {
    task_id: task.id,
    schedule_revision: 1,
    paused_at: noMissed ? "2026-09-03T15:58:00Z" : scenario === "more" ? "2026-08-01T02:00:00Z" : "2026-08-31T02:00:00Z",
    scope: task.prompt,
    missed_from: noMissed ? null : scenario === "more" ? "2026-08-03T01:00:00Z" : "2026-09-02T01:00:00Z",
    missed_through: "2026-09-03T15:59:59Z",
    missed_times: noMissed ? [] : scenario === "more" ? ["2026-08-03T01:00:00Z", "2026-08-05T01:00:00Z"] : ["2026-09-02T01:00:00Z"],
    more_missed: scenario === "more",
    requires_choice: !noMissed || scenario === "more",
  };
}
