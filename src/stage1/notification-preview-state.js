// Prototype display state only. Production retention must use the server's first-read timestamp.
export const notificationPreviewKey = "hunter-prototype-notification-read-v1";
export function loadNotificationPreview() {
  try {
    const value = JSON.parse(
      localStorage.getItem(notificationPreviewKey) || "{}",
    );
    return value && typeof value === "object" && !Array.isArray(value)
      ? value
      : {};
  } catch {
    return {};
  }
}
export function visibleNotificationPreview(items, reads, now = Date.now()) {
  return items
    .map((item) => (reads[item.id]?.read ? { ...item, unread: false } : item))
    .filter((item) => {
      const at = reads[item.id]?.firstReadAt;
      return item.unread || !Number.isFinite(at) || now - at < 30 * 86_400_000;
    });
}
export function recordNotificationReads(
  previous,
  next,
  reads,
  now = Date.now(),
) {
  const result = { ...reads };
  for (const item of next) {
    if (item.unread || !previous.find((old) => old.id === item.id)?.unread)
      continue;
    result[item.id] = {
      read: true,
      firstReadAt: reads[item.id]?.firstReadAt ?? now,
    };
  }
  return result;
}
