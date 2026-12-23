import { useEffect, useRef, useState } from "react";
import { EmptyState, IconButton, SearchField } from "../stage1/ui";
import {
  Button,
  CustomCheckbox,
  CustomRadio,
  Drawer,
  Modal,
  Pagination,
  StateBanner,
  StatusBadge,
  Tabs,
} from "./asset-ui";
import { useDialogFocus } from "../stage1/useDialogFocus";
import {
  dedupDecision,
  defaultDedupDraft,
  groupRecords,
  pendingDedupIds,
  recordNumber,
  stageDedupSelection,
  undoDedupCluster,
} from "./candidate-dedup-demo";

export function DedupConfirm({
  open,
  title,
  children,
  onClose,
  onConfirm,
  confirmLabel,
  cancelLabel = "取消",
  busy = false,
}) {
  const content = useRef(null);
  useDialogFocus(content, open, () => {
    if (!busy) onClose();
  });
  return (
    <Modal
      open={open}
      title={title}
      close={onClose}
      closeDisabled={busy}
      isolateEscape
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>
            {cancelLabel}
          </Button>
          <Button tone="primary" loading={busy} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div ref={content} className="s4-dedup-confirm">
        {children}
      </div>
    </Modal>
  );
}

function DedupInspection({ state, group, view, onClose }) {
  const content = useRef(null);
  useDialogFocus(content, Boolean(view), onClose);
  const records =
    view?.ids
      ?.map((id) => state.records.find((row) => row.id === id))
      .filter(Boolean) || [];
  const fields = [
    ["company", "当前公司"],
    ["title", "当前职位"],
    ["phone", "手机"],
    ["email", "邮箱"],
    ["education", "教育经历"],
    ["work", "工作经历"],
    ...(records.some((row) => row.conflicts?.length)
      ? [["conflicts", "不同来源信息 · 待核"]]
      : []),
  ];
  return (
    <Drawer
      open={Boolean(view)}
      close={onClose}
      title={
        view?.evidence
          ? "疑似重复依据"
          : records.length > 1
            ? `对比 ${records.length} 份档案`
            : "档案资料"
      }
      className="s4-dedup-inspector"
    >
      <div ref={content}>
        {view?.evidence ? (
          <>
            <p className="s4-dedup-muted">关联线索不代表整组属于同一人。</p>
            <div className="s4-dedup-evidence-list">
              {group.edges.map((edge) => (
                <div key={edge.ids.join("-")}>
                  <strong>档案 {edge.ids.map(recordNumber).join(" / ")}</strong>
                  <span>{edge.match}</span>
                  <span>{edge.conflict}</span>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="s4-dedup-detail-scroll">
            <table className="s4-dedup-detail-table">
              <thead>
                <tr>
                  <th>资料</th>
                  {records.map((row) => (
                    <th key={row.id}>
                      {row.name}
                      <small>
                        档案 {recordNumber(row.id)} · {row.source}
                      </small>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {fields.map(([key, label]) => (
                  <tr key={key}>
                    <th>{label}</th>
                    {records.map((row) => (
                      <td key={row.id}>
                        {Array.isArray(row[key]) ? (
                          row[key].length ? (
                            <ul>
                              {row[key].map((line) => (
                                <li key={line}>{line}</li>
                              ))}
                            </ul>
                          ) : (
                            "—"
                          )
                        ) : (
                          row[key] || "—"
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr>
                  <th>关联资料</th>
                  {records.map((row) => (
                    <td key={row.id}>
                      简历及附件 {row.files} 份<br />
                      跟进记录 {row.notes} 条
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Drawer>
  );
}

export function DedupPlanSummary({ plan, state }) {
  const reduction = plan.parts.reduce(
    (sum, part) => sum + part.ids.length - 1,
    0,
  );
  return (
    <>
      <p>
        {plan.kind === "different"
          ? "所有档案分别保留，不合并。相同线索不再重复提醒。"
          : `${plan.parts.reduce((sum, part) => sum + part.ids.length, 0)} 份档案将整理为 ${plan.parts.length} 人，减少 ${reduction} 份重复档案。`}
      </p>
      <ul className="s4-dedup-plan-list">
        {plan.parts.map((part) => {
          const primary = state.records.find((row) => row.id === part.primary);
          return (
            <li key={primary.id}>
              <strong>
                {primary.name} · {primary.company}
              </strong>
              <span>
                保留：{primary.source}（档案 {recordNumber(primary.id)}）
              </span>
              <span>
                {part.ids.length > 1
                  ? `并入：${part.ids
                      .filter((id) => id !== part.primary)
                      .map(
                        (id) =>
                          state.records.find((row) => row.id === id).source,
                      )
                      .join("、")}`
                  : "单独保留，不合并"}
              </span>
            </li>
          );
        })}
      </ul>
      {plan.kind !== "different" && (
        <p className="s4-dedup-muted">
          保留档案的人工维护内容优先；经历、原简历、附件及跟进关系保留，缺项不清旧资料，冲突信息待核。
        </p>
      )}
    </>
  );
}

function MergePlan({ records, draft, onDraft, blocked, onInspect, onStage }) {
  const [expanded, setExpanded] = useState(null);
  const get = (id) => records.find((row) => row.id === id);
  return (
    <aside className="s4-dedup-plan-pane" aria-label="合并方案">
      <header>
        <h2>
          合并方案 <span>{draft.clusters.length} 组</span>
        </h2>
        <span>单独保留 {draft.independent.length} 份</span>
      </header>
      <div className="s4-dedup-plan-body">
        {!draft.clusters.length && !draft.independent.length && (
          <EmptyState
            compact
            icon="users"
            title="尚未分组"
            description="选中的同人档案会在这里组成一组。"
          />
        )}
        {draft.clusters.map((cluster, index) => (
          <section key={cluster.id} className="s4-dedup-person-group">
            <div className="s4-dedup-person-heading">
              <Button
                tone="ghost"
                icon={expanded === cluster.id ? "chevronUp" : "chevronDown"}
                onClick={() =>
                  setExpanded(expanded === cluster.id ? null : cluster.id)
                }
              >
                {get(cluster.primary).name} · {get(cluster.primary).company}
              </Button>
              {draft.selected.length > 0 && (
                <Button
                  size="sm"
                  disabled={blocked}
                  onClick={() => {
                    onStage("append", cluster.id);
                    setExpanded(cluster.id);
                  }}
                >
                  加入这组
                </Button>
              )}
            </div>
            <p className="s4-dedup-muted">
              {cluster.ids.length} 份合并 · 保留：{get(cluster.primary).source}
            </p>
            {expanded === cluster.id && (
              <>
                <div
                  className="s4-dedup-member-list"
                  role="radiogroup"
                  aria-label={`第${index + 1}组合并后保留的档案`}
                >
                  {cluster.ids.map((id) => (
                    <div className="s4-dedup-member" key={id}>
                      <CustomRadio
                        checked={cluster.primary === id}
                        disabled={blocked}
                        label={get(id).source}
                        description={
                          cluster.primary === id
                            ? "保留这份档案"
                            : get(id).company
                        }
                        onChange={() =>
                          onDraft({
                            ...draft,
                            clusters: draft.clusters.map((item) =>
                              item.id === cluster.id
                                ? { ...item, primary: id }
                                : item,
                            ),
                          })
                        }
                      />
                    </div>
                  ))}
                </div>
                <div className="s4-dedup-group-tools">
                  <Button size="sm" onClick={() => onInspect(cluster.ids)}>
                    对比资料
                  </Button>
                  <Button
                    size="sm"
                    disabled={blocked}
                    onClick={() => onDraft(undoDedupCluster(draft, cluster.id))}
                  >
                    重新分组
                  </Button>
                </div>
              </>
            )}
          </section>
        ))}
        {draft.independent.length > 0 && (
          <details className="s4-dedup-independent">
            <summary>单独保留 {draft.independent.length} 份</summary>
            {draft.independent.map((id) => (
              <div key={id}>
                <span>
                  {get(id).name}
                  <small>{get(id).source}</small>
                </span>
                <IconButton
                  icon="undo"
                  label={`重新判断档案${recordNumber(id)}`}
                  disabled={blocked}
                  onClick={() =>
                    onDraft({
                      ...draft,
                      independent: draft.independent.filter(
                        (item) => item !== id,
                      ),
                    })
                  }
                />
              </div>
            ))}
          </details>
        )}
      </div>
    </aside>
  );
}

export function CandidateDuplicateGroupReview({
  state,
  group,
  setState,
  onBack,
}) {
  const draft = state.drafts[group.id]?.clusters
    ? state.drafts[group.id]
    : defaultDedupDraft();
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [mobileView, setMobileView] = useState("records");
  const [inspection, setInspection] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [issue, setIssue] = useState("");
  const records = groupRecords(state, group);
  const pending = pendingDedupIds(group, draft);
  const blocked = Boolean(state.operation);
  const plan = dedupDecision(group, draft);
  const operation =
    state.operation?.plan.groupId === group.id ? state.operation : null;
  const onDraft = (value) =>
    setState((current) => ({
      ...current,
      drafts: { ...current.drafts, [group.id]: value },
    }));
  const filtered = records.filter(
    (row) =>
      pending.includes(row.id) &&
      [row.name, row.company, row.title, row.phone, row.email, row.source]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const actualPage = Math.min(page, pages);
  const rows = filtered.slice(
    (actualPage - 1) * pageSize,
    actualPage * pageSize,
  );
  useEffect(() => setPage(1), [query, pageSize]);
  useEffect(() => {
    if (!pending.length) setMobileView("plan");
  }, [pending.length]);
  const stage = (action, targetId) => {
    if (blocked) return;
    const next = stageDedupSelection(group, draft, action, targetId);
    if (next === draft) return;
    onDraft(next);
  };
  const select = (ids, checked) =>
    onDraft({
      ...draft,
      selected: checked
        ? [...new Set([...draft.selected, ...ids])]
        : draft.selected.filter((id) => !ids.includes(id)),
    });
  const submit = () => {
    if (blocked) return;
    if (state.scenario === "保存冲突") {
      setIssue("conflict");
      setConfirm(null);
      return;
    }
    setState((current) => ({
      ...current,
      operation: {
        id: `demo-${Date.now()}`,
        status: "submitting",
        startedAt: Date.now(),
        uncertain: current.scenario === "回执待确认",
        plan: confirm,
      },
    }));
    setConfirm(null);
  };
  const mergeCount = draft.clusters.reduce(
    (sum, cluster) => sum + cluster.ids.length - 1,
    0,
  );
  return (
    <>
      <Button icon="chevronLeft" tone="ghost" onClick={onBack}>
        返回疑似重复组
      </Button>
      <header className="s4-dedup-detail-header">
        <div>
          <h1>{group.title}</h1>
          <p>
            {group.status === "resolved"
              ? `${records.length} 份档案已整理`
              : `${records.length} 份档案 · 待判断 ${pending.length} 份`}
          </p>
        </div>
        <div>
          <Button icon="info" onClick={() => setInspection({ evidence: true })}>
            重复依据
          </Button>
          <StatusBadge
            tone={group.status === "resolved" ? "success" : "warning"}
          >
            {group.status === "resolved" ? "已处理" : "待处理"}
          </StatusBadge>
        </div>
      </header>
      {operation?.status === "uncertain" && (
        <StateBanner
          tone="warning"
          title="处理结果尚未确认"
          description="选择与方案已保留，请先核对本次操作，不要重复合并。"
          action={
            <Button
              onClick={() =>
                setState((current) => ({
                  ...current,
                  operation: {
                    ...current.operation,
                    status: "reconcile",
                    startedAt: Date.now(),
                  },
                }))
              }
            >
              核对本次处理结果
            </Button>
          }
        />
      )}
      {issue && (
        <StateBanner
          tone="warning"
          title="有档案在核对期间发生变化"
          description="尚未合并，分组方案已保留。请重新核对后再确认。"
          action={
            <Button
              onClick={() => {
                setIssue("");
                setState((current) => ({ ...current, scenario: "正常处理" }));
              }}
            >
              重新核对资料
            </Button>
          }
        />
      )}
      {group.status === "pending" ? (
        <>
          <div className="s4-dedup-mobile-views">
            <Tabs
              label="分组工作区"
              value={mobileView}
              onChange={setMobileView}
              items={[
                { value: "records", label: "待判断", count: pending.length },
                {
                  value: "plan",
                  label: "合并方案",
                  count: draft.clusters.length,
                },
              ]}
            />
          </div>
          <div className={`s4-dedup-builder shows-${mobileView}`}>
            <section className="s4-dedup-records-pane" aria-label="待判断档案">
              <header>
                <h2>
                  待判断 <span>{pending.length} 份</span>
                </h2>
                <SearchField
                  value={query}
                  onChange={setQuery}
                  placeholder="搜索姓名、公司、手机或文件"
                />
              </header>
              <div className="s4-dedup-selection-bar">
                <span>
                  已选 {draft.selected.length} 份
                  {draft.selected.some(
                    (id) => !rows.some((row) => row.id === id),
                  )
                    ? "（含其他页或搜索外）"
                    : ""}
                </span>
                <div>
                  <Button
                    size="sm"
                    tone="primary"
                    disabled={draft.selected.length < 2 || blocked}
                    onClick={() => stage("merge")}
                  >
                    归为同一人
                  </Button>
                  <Button
                    size="sm"
                    disabled={!draft.selected.length || blocked}
                    onClick={() => stage("independent")}
                  >
                    分别保留
                  </Button>
                  <Button
                    size="sm"
                    disabled={!draft.selected.length}
                    onClick={() => setInspection({ ids: draft.selected })}
                  >
                    对比
                  </Button>
                  {draft.selected.length > 0 && (
                    <Button
                      size="sm"
                      tone="ghost"
                      disabled={blocked}
                      onClick={() => onDraft({ ...draft, selected: [] })}
                    >
                      清空选择
                    </Button>
                  )}
                </div>
              </div>
              <div className="s4-dedup-record-table-scroll">
                {rows.length ? (
                  <table className="s4-dedup-record-table">
                    <thead>
                      <tr>
                        <th>
                          <CustomCheckbox
                            checked={rows.every((row) =>
                              draft.selected.includes(row.id),
                            )}
                            disabled={blocked}
                            ariaLabel="选择当前页档案"
                            onChange={(checked) =>
                              select(
                                rows.map((row) => row.id),
                                checked,
                              )
                            }
                          />
                        </th>
                        <th>姓名 / 来源</th>
                        <th>公司 / 职位</th>
                        <th>联系方式</th>
                        <th>
                          <span className="s4-dedup-muted">资料</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => (
                        <tr
                          key={row.id}
                          className={
                            draft.selected.includes(row.id) ? "is-selected" : ""
                          }
                        >
                          <td>
                            <CustomCheckbox
                              checked={draft.selected.includes(row.id)}
                              disabled={blocked}
                              ariaLabel={`选择档案${recordNumber(row.id)} ${row.source}`}
                              onChange={(checked) => select([row.id], checked)}
                            />
                          </td>
                          <td>
                            <strong>{row.name}</strong>
                            <small>{row.source}</small>
                          </td>
                          <td>
                            {row.company}
                            <small>{row.title}</small>
                          </td>
                          <td>
                            {row.phone}
                            <small>{row.email}</small>
                          </td>
                          <td>
                            <IconButton
                              icon="file"
                              label={`查看档案${recordNumber(row.id)}资料`}
                              onClick={() => setInspection({ ids: [row.id] })}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <EmptyState
                    compact
                    title={pending.length ? "没有匹配的档案" : "全部档案已归好"}
                    description={
                      pending.length
                        ? "换个关键词查找，已选档案不会丢失。"
                        : "核对合并方案后，即可确认并保存。"
                    }
                  />
                )}
              </div>
              <Pagination
                page={actualPage}
                pages={pages}
                pageSize={pageSize}
                total={filtered.length}
                onChange={setPage}
                pageSizeOptions={[10, 20, 50]}
                onPageSizeChange={setPageSize}
              />
              {pending.length > 0 && (
                <div className="s4-dedup-remaining">
                  <Button
                    tone="ghost"
                    size="sm"
                    disabled={blocked}
                    onClick={() => {
                      onDraft({
                        ...draft,
                        independent: [...draft.independent, ...pending],
                        selected: [],
                      });
                    }}
                  >
                    剩余 {pending.length} 份分别保留
                  </Button>
                </div>
              )}
            </section>
            <MergePlan
              records={records}
              draft={draft}
              onDraft={onDraft}
              blocked={blocked}
              onInspect={(ids) => setInspection({ ids })}
              onStage={stage}
            />
          </div>
          <footer className="s4-dedup-review-actions">
            <span>
              {pending.length
                ? `还有 ${pending.length} 份待判断`
                : `${group.ids.length} 份档案 → ${draft.clusters.length + draft.independent.length} 人，减少 ${mergeCount} 份重复档案`}
            </span>
            <div>
              <Button onClick={onBack}>稍后继续</Button>
              <Button
                tone="primary"
                icon="check"
                disabled={!plan || blocked}
                onClick={() => setConfirm(plan)}
              >
                核对并保存
                {draft.clusters.length ? `（${draft.clusters.length}组）` : ""}
              </Button>
            </div>
          </footer>
        </>
      ) : (
        <section className="s4-dedup-decisions">
          <h2>处理结果</h2>
          {group.history.map((event, index) => (
            <div key={index}>
              <p className="s4-dedup-muted">
                {event.results.length} 人已分别保留
              </p>
              <ul>
                {event.results.map((result) => (
                  <li key={result.id}>
                    <div>
                      <strong>{result.name}</strong>
                      <span>
                        {result.sources
                          .map((source) => source.source)
                          .join("、")}
                      </span>
                      <small>
                        简历及附件 {result.files} 份 · 跟进记录 {result.notes}{" "}
                        条
                      </small>
                    </div>
                    <Button
                      size="sm"
                      onClick={() => setInspection({ ids: [result.id] })}
                    >
                      查看合并后资料
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}
      <DedupInspection
        state={state}
        group={group}
        view={inspection}
        onClose={() => setInspection(null)}
      />
      <DedupConfirm
        open={Boolean(confirm) && !operation}
        title="确认整理结果"
        onClose={() => setConfirm(null)}
        onConfirm={submit}
        confirmLabel="确认并保存"
      >
        {confirm && <DedupPlanSummary plan={confirm} state={state} />}
      </DedupConfirm>
      {operation && operation.status !== "uncertain" && (
        <p role="status" className="s4-dedup-muted">
          正在{operation.status === "reconcile" ? "核对处理结果" : "保存决定"}
          ，请勿重复提交。
        </p>
      )}
    </>
  );
}
