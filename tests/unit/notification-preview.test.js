import assert from "node:assert/strict";
import test from "node:test";
import {
  recordNotificationReads,
  visibleNotificationPreview,
} from "../../src/stage1/notification-preview-state.js";

test("首次已读满30天不显示，不重置首次时间，不删未读或未知时间", () => {
  const items = [
    { id: "first", unread: true },
    { id: "unread", unread: true },
    { id: "old-unknown", unread: false },
  ];
  const time = Date.UTC(2026, 11, 2);
  const reads = recordNotificationReads(
    items,
    items.map((item) =>
      item.id === "first" ? { ...item, unread: false } : item,
    ),
    {},
    time,
  );
  assert.equal(reads.first.firstReadAt, time);
  assert.equal(
    recordNotificationReads(
      items,
      [{ id: "first", unread: false }],
      reads,
      time + 10,
    ).first.firstReadAt,
    time,
  );
  assert.equal(
    visibleNotificationPreview(items, reads, time + 30 * 86400000 - 1).length,
    3,
  );
  assert.deepEqual(
    visibleNotificationPreview(items, reads, time + 30 * 86400000).map(
      (item) => item.id,
    ),
    ["unread", "old-unknown"],
  );
  assert.equal(items.length, 3);
});
