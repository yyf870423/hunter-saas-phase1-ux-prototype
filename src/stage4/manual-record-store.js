import { useSyncExternalStore } from "react";

// 仅供原型演示：跟进记录、附件和编辑历史保存在本次会话里，删除后进入回收站。
const storageKey = "hunter-manual-records-v1";
const operator = "沈岚";

const snapshot = (record) => ({
  time: record.time,
  source: "人工记录",
  content: record.content,
  attachments: (record.attachments || []).map(({ name, size }) => ({ name, size })),
});

function sampleHistory(record) {
  const first = { ...snapshot(record), content: "候选人希望了解岗位的落地资源。", attachments: [] };
  const second = { ...snapshot(record), attachments: [] };
  return [
    { revision: 1, operation: "创建记录", at: "今天 10:36", before: null, after: first },
    { revision: 2, operation: "编辑记录", at: "今天 10:41", before: first, after: second },
    { revision: 3, operation: "添加附件", at: "今天 10:42", before: second, after: snapshot(record) },
  ];
}

function seedTimeline(candidate) {
  return candidate.timeline.map(([time, type, content, source], index) => {
    const record = {
      id: `${candidate.id}-record-${index + 1}`,
      time,
      type,
      content,
      source,
      editable: type === "人工备注",
      attachments: [],
      history: [],
    };
    if (!record.editable) return record;
    record.attachments = [{ key: "sample-note", name: "沟通要点.txt", size: "1 KB" }];
    record.history = sampleHistory(record);
    return record;
  });
}

// 回收站里两条示例记录的编辑历史。
export const recycledRecordHistories = {
  "communication-recycle-demo": {
    kind: "candidate",
    history: [
      {
        revision: 1,
        operation: "创建记录",
        at: "昨天 18:05",
        before: null,
        after: {
          time: "昨天 18:00",
          source: "人工记录",
          content: "沟通后确认下周继续了解岗位，保留本次交流要点。",
          attachments: [],
        },
      },
    ],
  },
  "interview-recycle-demo": {
    kind: "interview",
    history: [
      {
        revision: 1,
        operation: "创建记录",
        at: "昨天 15:20",
        before: null,
        after: {
          candidate: "林昊",
          round: "技术面",
          source: "客户反馈",
          valid: "有效",
          learnedAt: "2026-08-20",
          content: "技术面反馈：系统设计符合要求。",
          attachments: [],
        },
      },
      {
        revision: 2,
        operation: "编辑记录",
        at: "昨天 15:42",
        before: {
          candidate: "林昊",
          round: "技术面",
          source: "客户反馈",
          valid: "有效",
          learnedAt: "2026-08-20",
          content: "技术面反馈：系统设计符合要求。",
          attachments: [],
        },
        after: {
          candidate: "林昊",
          round: "技术面",
          source: "客户反馈",
          valid: "有效",
          learnedAt: "2026-08-20",
          content: "技术面反馈：系统设计符合要求，待补充下一轮时间。",
          attachments: [],
        },
      },
    ],
  },
};

function read() {
  try {
    const value = JSON.parse(sessionStorage.getItem(storageKey));
    if (value?.timelines && Array.isArray(value.deleted)) return value;
  } catch {
    // 存储内容不可用时从示例重新开始。
  }
  return { timelines: {}, deleted: [] };
}

let state = read();
const listeners = new Set();
const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

function commit(next) {
  sessionStorage.setItem(storageKey, JSON.stringify(next));
  state = next;
  listeners.forEach((listener) => listener());
}

export function useManualRecords() {
  return useSyncExternalStore(subscribe, () => state, () => state);
}

export function candidateTimeline(records, candidate) {
  return records.timelines[candidate.id] || seedTimeline(candidate);
}

function saveTimeline(candidate, update) {
  commit({
    ...state,
    timelines: { ...state.timelines, [candidate.id]: update(candidateTimeline(state, candidate)) },
  });
}

export function addRecord(candidate, { time, content }) {
  const record = {
    id: crypto.randomUUID(),
    time,
    type: "人工备注",
    content,
    source: operator,
    editable: true,
    attachments: [],
  };
  record.history = [
    { revision: 1, operation: "创建记录", at: "刚刚", before: null, after: snapshot(record) },
  ];
  saveTimeline(candidate, (items) => [record, ...items]);
}

export function changeRecord(candidate, id, operation, patch) {
  saveTimeline(candidate, (items) =>
    items.map((item) => {
      if (item.id !== id) return item;
      const next = { ...item, ...patch };
      const history = [
        ...item.history,
        {
          revision: item.history.length + 1,
          operation,
          at: "刚刚",
          before: snapshot(item),
          after: snapshot(next),
        },
      ];
      return { ...next, history };
    }),
  );
}

export function deleteRecord(candidate, id) {
  const items = candidateTimeline(state, candidate);
  const index = items.findIndex((item) => item.id === id);
  const record = items[index];
  commit({
    timelines: { ...state.timelines, [candidate.id]: items.filter((item) => item.id !== id) },
    deleted: [
      {
        ...record,
        index,
        candidateId: candidate.id,
        candidateName: candidate.name,
        history: [
          ...record.history,
          {
            revision: record.history.length + 1,
            operation: "移入回收站",
            at: "刚刚",
            before: snapshot(record),
            after: snapshot(record),
          },
        ],
      },
      ...state.deleted,
    ],
  });
}

export function restoreRecord(id) {
  const { index, candidateId, candidateName: _, ...record } = state.deleted.find((item) => item.id === id);
  const items = [...state.timelines[candidateId]];
  items.splice(index, 0, {
    ...record,
    history: [
      ...record.history,
      {
        revision: record.history.length + 1,
        operation: "恢复记录",
        at: "刚刚",
        before: snapshot(record),
        after: snapshot(record),
      },
    ],
  });
  commit({
    timelines: { ...state.timelines, [candidateId]: items },
    deleted: state.deleted.filter((item) => item.id !== id),
  });
}

export function purgeRecord(id) {
  const record = state.deleted.find((item) => item.id === id);
  commit({ ...state, deleted: state.deleted.filter((item) => item.id !== id) });
  return record.attachments;
}
