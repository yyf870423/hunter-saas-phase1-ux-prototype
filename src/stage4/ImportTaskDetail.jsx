import { Fragment, useEffect, useId, useRef, useState } from "react";
import { Icon } from "../components/Icon";
import { EmptyState, SearchField } from "../stage1/ui";
import {
  Button,
  FormField,
  Modal,
  Pagination,
  ProgressBar,
  StateBanner,
  StatusBadge,
  Tabs,
  TextInput,
  useToast,
} from "./asset-ui";
import {
  filterImportItems,
  importCounts,
  importFailureCsv,
  importItemStates,
} from "./import-task-details";
import { BatchMatchingSummary } from "./AutoMatching";
import { importedPeople, importedPositions } from "./auto-matching-demo";
import { publicationOutcome } from "./publication-import";
import "./import-task-detail.css";

const completionText = {
  name: { label: "姓名", description: "仅保存此条，其它已导入候选人不会重复创建。", save: "保存候选人", placeholder: "填写此条候选人的姓名", kept: "原始内容已保留，待姓名补齐后一并处理。其它资料均可缺失。" },
  title: { label: "标题", description: "补上后会先和库里比对，没有才单独保存。", save: "保存", placeholder: "填写论文或专利的标题" },
};

function TextCompletion({ item, field, close, save }) {
  const text = completionText[field];
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const submit = (event) => {
    event?.preventDefault();
    if (busy || !name.trim()) return;
    setBusy(true);
    setFailed(false);
    timer.current = window.setTimeout(() => {
      setBusy(false);
      if (name.trim() === "保存失败") return setFailed(true);
      save(name);
    }, 450);
  };
  return (
    <Modal
      open
      close={close}
      closeDisabled={busy}
      title={busy ? "正在处理" : `补充${text.label}`}
      description={text.description}
      footer={
        <>
          <Button disabled={busy} onClick={close}>
            取消
          </Button>
          <Button tone="primary" loading={busy} disabled={!name.trim()} onClick={submit}>
            {failed ? "重试保存" : text.save}
          </Button>
        </>
      }
    >
      <form className="s4-import-name-form" onSubmit={submit}>
        {failed ? (
          <StateBanner
            tone="danger"
            title="保存失败"
            description="本次保存未成功，输入已保留，可以重试保存。"
          />
        ) : null}
        <FormField label={text.label} required>
          <TextInput
            value={name}
            onChange={setName}
            ariaLabel={text.label}
            disabled={busy}
            placeholder={text.placeholder}
          />
        </FormField>
        <dl>
          <dt>原始位置</dt>
          <dd>{item.source}</dd>
          <dt>已有内容</dt>
          <dd>{text.kept || item.raw}</dd>
        </dl>
        <p className="s4-import-prototype-note">
          【原型说明，正式实现不展示】{text.label}填“保存失败”可查看失败与重试。
        </p>
      </form>
    </Modal>
  );
}

function FieldPending({ item }) {
  return (
    <section className="s4-import-field-issue" aria-label="未写入字段待核">
      <h3>字段待核（{item.fieldPending.length}）</h3>
      {item.fieldPending.map((field) => (
        <dl key={field.field}>
          {[
            ["字段", field.field],
            ["原表值", field.raw],
            ["状态", "此字段未写入，其他合法资料已保存。"],
            ["待核原因", field.reason],
            ["来源原文", field.quote],
            ["来源", `${item.source} · ${field.column}`],
          ].map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      ))}
    </section>
  );
}

function ItemDetail({ item, kind, onComplete, onAnswerTwin, onAnswerFile }) {
  return (
    <div className="s4-import-item-detail">
      <dl>
        <div>
          <dt>原始位置</dt>
          <dd>{item.source}</dd>
        </div>
        <div>
          <dt>
            {item.status === "failed"
              ? "失败原因"
              : item.status === "processing" || item.status === "queued"
                ? "当前步骤"
                : "处理说明"}
          </dt>
          <dd>{item.reason}</dd>
        </div>
        {item.needsName || item.fieldPending ? (
          <div>
            <dt>已保存内容</dt>
            <dd>
              {item.needsName
                ? "尚未创建候选人；已保留原始条目。"
                : "其他合法资料已保存；未提供的资料留空，待核字段未写入。"}
            </dd>
          </div>
        ) : null}
        <div>
          <dt>下一步</dt>
          <dd>{item.suggestion}</dd>
        </div>
        <div>
          <dt>最近更新</dt>
          <dd>{item.updatedAt}</dd>
        </div>
      </dl>
      {item.fieldPending ? <FieldPending item={item} /> : null}
      {item.needsName ? (
        <div className="s4-import-item-actions">
          <Button tone="primary" icon="edit" onClick={() => onComplete(item)}>
            补充姓名
          </Button>
        </div>
      ) : null}
      {item.needsTitle ? (
        <div className="s4-import-item-actions">
          <Button tone="primary" icon="edit" onClick={() => onComplete(item)}>
            补充标题
          </Button>
        </div>
      ) : null}
      {item.notWork ? (
        <div className="s4-import-item-actions">
          <Button onClick={() => onAnswerFile(item, true)}>仍然保存</Button>
          <Button tone="primary" onClick={() => onAnswerFile(item, false)}>不保存</Button>
        </div>
      ) : null}
      {item.twinId ? (
        <>
          <div className="s4-duplicate-compare">
            <article>
              <small>你导入的</small>
              <b>{item.name}</b>
              <p>{item.raw.replace(item.name, "").trim() || item.source}</p>
            </article>
            <Icon name="refresh" />
            <article>
              <small>库里的</small>
              <b>{item.twin.title}</b>
              <p>{item.twin.number} · {item.twin.year} 年</p>
            </article>
          </div>
          <div className="s4-import-item-actions">
            <Button onClick={() => onAnswerTwin(item, false)}>不是，单独保存</Button>
            <Button tone="primary" onClick={() => onAnswerTwin(item, true)}>
              是同一{kind === "patents" ? "件" : "篇"}
            </Button>
          </div>
        </>
      ) : null}
      {item.asset ? (
        <a
          className="s4-import-asset-link"
          href={`${import.meta.env.BASE_URL}#${item.asset.path}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          {kind ? `查看${kind === "papers" ? "论文" : "专利"}` : "查看资产"}：{item.asset.label}
          <Icon name="external" />
        </a>
      ) : null}
    </div>
  );
}

/** 同一种待确认有好几份时，可以一次处理完。补标题只能逐份来。 */
function PendingTogether({ task, onAnswerTwin, onAnswerFile }) {
  const notify = useToast();
  const waiting = (outcome) => task.items.filter((item) => item.status === "pending" && publicationOutcome(item) === outcome);
  const unit = task.publication === "patents" ? "件" : "篇";
  return [
    ["twin", `标题和库里的一样、编号不同`, `都算同一${unit}`, (item) => onAnswerTwin(task, item, true)],
    ["not-work", `内容不像${task.type}`, "都不保存", (item) => onAnswerFile(task, item, false)],
  ].map(([outcome, text, action, answer]) => {
    const items = waiting(outcome);
    return items.length > 1 ? (
      <p key={outcome}>
        {items.length} 份{text}。
        <button type="button" className="s4-inline-link is-control is-compact" onClick={() => { items.forEach(answer); notify(`${items.length} 份已处理`); }}>{action}</button>
      </p>
    ) : null;
  });
}

export function ImportTaskDetail({
  task,
  taskId,
  close,
  onRefresh,
  onRetry,
  onOpenTask,
  onMatchingChange,
  onCompleteName,
  onCompleteTitle,
  onAnswerTwin,
  onAnswerFile,
  onOpenImported,
  view = "ready",
}) {
  const [status, setStatus] = useState("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState(null);
  const [readState, setReadState] = useState(
    ["loading", "error", "restricted"].includes(view) ? view : "ready",
  );
  const [retryConfirm, setRetryConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [naming, setNaming] = useState(null);
  const notify = useToast();
  const regionId = useId();
  useEffect(() => {
    if (readState !== "loading") return undefined;
    const timer = window.setTimeout(() => setReadState("ready"), 600);
    return () => window.clearTimeout(timer);
  }, [readState]);
  useEffect(() => {
    setPage(1);
    setExpanded(null);
  }, [query, status]);
  const counts = task ? importCounts(task) : null;
  const filtered = task ? filterImportItems(task.items, status, query) : [];
  const pages = Math.max(1, Math.ceil(filtered.length / 10));
  const currentPage = Math.min(page, pages);
  const rows = filtered.slice((currentPage - 1) * 10, currentPage * 10);
  const retryable =
    task?.items.filter((item) => item.status === "failed" && item.retryable)
      .length || 0;
  const download = () => {
    const url = URL.createObjectURL(
      new Blob([importFailureCsv(task)], { type: "text/csv;charset=utf-8" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${task.id}-失败报告.csv`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const refresh = () => {
    setBusy(true);
    window.setTimeout(() => {
      onRefresh(task);
      setBusy(false);
    }, 450);
  };
  const accessible = readState === "ready" && Boolean(task);
  const summary = accessible && task.matching?.enabled && counts.all ? (
    <BatchMatchingSummary
      batchId={task.id}
      matching={task.matching}
      people={task.type === "候选人" ? importedPeople(task) : undefined}
      positionItems={task.type === "岗位" ? importedPositions(task) : undefined}
      writing={Boolean(counts.active)}
      pending={counts.pending}
      onChange={(next) => onMatchingChange(task, next)}
    />
  ) : null;
  return (
    <Modal
      open
      close={close}
      size="xl"
      title={accessible ? task.name : "导入任务详情"}
      description={accessible ? task.file : undefined}
      footer={<Button onClick={close}>关闭</Button>}
    >
      <div className="s4-import-task-detail">
        {readState === "loading" ? (
          <div className="s4-import-read-state" role="status">
            <span className="s1-spinner" />
            <p>正在读取导入明细…</p>
          </div>
        ) : readState === "error" ? (
          <StateBanner
            tone="danger"
            icon="warning"
            title="导入明细读取失败"
            description="暂时无法获取状态。任务不会因此停止，请稍后重新加载。"
            action={
              <Button icon="refresh" onClick={() => setReadState("loading")}>
                重新加载
              </Button>
            }
          />
        ) : readState === "restricted" ? (
          <StateBanner
            tone="warning"
            icon="lock"
            title="无权查看此导入任务"
            description="请联系工作空间管理员确认访问权限。"
          />
        ) : !task ? (
          <StateBanner
            tone="warning"
            title="找不到导入任务"
            description={`此任务不存在或已不可访问（${taskId}）。请返回导入记录选择其他任务。`}
          />
        ) : (
          <>
            <p className="s4-import-prototype-note">
              【原型说明，正式实现不展示】本地虚构数据；刷新模拟进度，不上传文件或写入业务库。
            </p>
            <div className="s4-import-task-meta">
              <StatusBadge
              tone={
                task.fileError ? "danger" : counts.active
                    ? "info"
                    : counts.failed || counts.pending || task.fileError
                      ? "warning"
                      : "success"
                }
              >
                {task.status}
              </StatusBadge>
              <span>
                {task.type} · 按{task.unit}计数
              </span>
              <span>创建：{task.createdAt}</span>
              <span>更新：{task.updatedAt}</span>
            </div>
            {task.parentId ? (
              <p className="s4-import-task-parent">
                本任务只重试可恢复的失败项。
                <Button size="sm" onClick={() => onOpenTask(task.parentId)}>
                  查看原任务
                </Button>
              </p>
            ) : null}
            {task.fileError ? (
              <>
                <StateBanner
                  tone="danger"
                  icon="warning"
                  title={task.fileError.reason}
                  description={`${task.fileError.location}；${task.fileError.suggestion}`}
                />
                <p className="s4-import-muted">
                  校验未通过，未进入逐项导入；总条目数尚未确认，没有可展示的逐项处理结果。
                </p>
                <Button icon="download" onClick={download}>
                  下载失败报告
                </Button>
              </>
            ) : (
              <>
                <section
                  className="s4-import-task-progress"
                  aria-label="任务处理进度"
                >
                  <ProgressBar
                    value={task.progress}
                    label={`已处理 ${counts.handled} / ${counts.all} ${task.unit}`}
                  />
                  <p>
                    {counts.processing} 项正在处理 · {counts.queued} 项排队 ·
                    成功 {counts.success} · 失败 {counts.failed} · 待确认{" "}
                    {counts.pending} · 已跳过 {counts.skipped}
                  </p>
                  {task.publication && counts.success ? (
                    <p>
                      成功 {counts.success}：库里已有 {counts.library}，单独保存 {counts.private}。
                      <button type="button" className="s4-inline-link is-control is-compact" onClick={() => onOpenImported(task.publication)}>
                        查看我导入的{task.type}
                      </button>
                    </p>
                  ) : null}
                  {task.publication ? <PendingTogether task={task} onAnswerTwin={onAnswerTwin} onAnswerFile={onAnswerFile} /> : null}
                  {counts.fieldPending ? (
                    <p>
                      成功 {counts.success}，其中 {counts.fieldPending} 条含字段待核（已计入成功，不额外增加人数）。
                    </p>
                  ) : null}
                  {counts.needsName ? (
                    <p>
                      {counts.success} 条已保存；{counts.needsName} 条待补姓名，尚未创建。其它资料均可缺失。
                    </p>
                  ) : null}
                </section>
                {summary || (task.matching ? (
                  <p className="s4-import-muted">这次导入没有选择人岗匹配，可以在候选人或岗位详情里单独匹配。</p>
                ) : null)}
                <div className="s4-import-items-toolbar">
                  <SearchField
                    value={query}
                    onChange={setQuery}
                    placeholder="搜索名称、文件名、行号或原因"
                  />
                  <div className="s4-import-items-actions">
                    <Button
                      icon="refresh"
                      size="sm"
                      loading={busy}
                      onClick={refresh}
                    >
                      刷新状态
                    </Button>
                    {counts.failed ? (
                      <Button icon="download" size="sm" onClick={download}>
                        下载失败报告
                      </Button>
                    ) : null}
                    {retryable && !task.retryTaskId ? (
                      <Button
                        icon="refresh"
                        size="sm"
                        onClick={() => setRetryConfirm(true)}
                      >
                        重试可恢复项（{retryable}）
                      </Button>
                    ) : null}
                  </div>
                </div>
                {retryConfirm && !task.retryTaskId ? (
                  <StateBanner
                    tone="warning"
                    title={`仅重试 ${retryable} 项临时错误？`}
                    description="生成新任务，保留本次结果。需修正原文件的失败项、成功项和待确认项不会被重复导入。"
                    action={
                      <div className="s4-import-items-actions">
                        <Button
                          size="sm"
                          onClick={() => setRetryConfirm(false)}
                        >
                          取消
                        </Button>
                        <Button
                          size="sm"
                          tone="primary"
                          onClick={() => {
                            onRetry(task);
                            setRetryConfirm(false);
                          }}
                        >
                          确认重试
                        </Button>
                      </div>
                    }
                  />
                ) : null}
                {task.retryTaskId ? (
                  <StateBanner
                    title="已创建失败项重试任务"
                    description="原失败记录保留，请在新任务中查看重试进度。"
                    action={
                      <Button
                        size="sm"
                        onClick={() => onOpenTask(task.retryTaskId)}
                      >
                        查看重试任务
                      </Button>
                    }
                  />
                ) : null}
                <div className="s4-import-status-tabs">
                  <Tabs
                    label="导入明细状态"
                    value={status}
                    onChange={setStatus}
                    items={[
                      { value: "all", label: "全部", count: counts.all },
                      {
                        value: "active",
                        label: "处理中",
                        count: counts.active,
                      },
                      {
                        value: "success",
                        label: "成功",
                        count: counts.success,
                      },
                      { value: "failed", label: "失败", count: counts.failed },
                      {
                        value: "pending",
                        label: "待确认",
                        count: counts.pending,
                      },
                      {
                        value: "skipped",
                        label: "已跳过",
                        count: counts.skipped,
                      },
                    ]}
                  />
                </div>
                {rows.length ? (
                  <div className="s4-import-items-scroll">
                    <table className="s4-data-table s4-import-items-table">
                      <thead>
                        <tr>
                          <th scope="col">导入条目</th>
                          <th scope="col">原始位置</th>
                          <th scope="col">状态</th>
                          <th scope="col">当前步骤 / 处理结果</th>
                          <th scope="col">操作</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((item) => {
                          const state = importItemStates[item.status];
                          const isOpen = expanded === item.id;
                          return (
                            <Fragment key={item.id}>
                              <tr
                                data-import-item={item.id}
                                className={isOpen ? "is-expanded" : ""}
                              >
                                <td data-label="导入条目">
                                  <strong>{item.name}</strong>
                                </td>
                                <td data-label="原始位置">{item.source}</td>
                                <td data-label="状态">
                                  <StatusBadge tone={state.tone}>
                                    {item.needsName ? "待补姓名" : item.needsTitle ? "待补标题" : state.label}
                                  </StatusBadge>
                                  {item.fieldPending ? <small>含字段待核</small> : null}
                                </td>
                                <td data-label="当前步骤 / 处理结果">
                                  <span>{item.reason}</span>
                                  {item.retryable ? (
                                    <small>可直接重试</small>
                                  ) : null}
                                </td>
                                <td data-label="操作">
                                  <Button
                                    size="sm"
                                    icon={isOpen ? "chevronUp" : "chevronDown"}
                                    aria-label={`${isOpen ? "收起" : "查看"}${item.name}的明细`}
                                    aria-expanded={isOpen}
                                    aria-controls={`${regionId}-${item.id}`}
                                    onClick={() =>
                                      setExpanded(isOpen ? null : item.id)
                                    }
                                  >
                                    详情
                                  </Button>
                                </td>
                              </tr>
                              {isOpen ? (
                                <tr className="s4-import-expanded-row">
                                  <td colSpan={5}>
                                    <section
                                      id={`${regionId}-${item.id}`}
                                      aria-label={`${item.name}的处理明细`}
                                    >
                                      <ItemDetail item={item} kind={task.publication} onComplete={setNaming} onAnswerTwin={(row, same) => {
                                        onAnswerTwin(task, row, same);
                                        notify(same ? "已换成库里的" : "已单独保存");
                                      }} onAnswerFile={(row, keep) => {
                                        onAnswerFile(task, row, keep);
                                        notify(keep ? "已继续保存" : "没有保存这份文件");
                                      }} />
                                    </section>
                                  </td>
                                </tr>
                              ) : null}
                            </Fragment>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <EmptyState
                    icon="search"
                    title="没有符合条件的导入条目"
                    description="调整状态或搜索词后再试。"
                    action={
                      <Button
                        onClick={() => {
                          setQuery("");
                          setStatus("all");
                        }}
                      >
                        清除筛选
                      </Button>
                    }
                  />
                )}
                <Pagination
                  page={currentPage}
                  pages={pages}
                  pageSize={10}
                  total={filtered.length}
                  onChange={(next) => {
                    setPage(next);
                    setExpanded(null);
                  }}
                />
              </>
            )}
          </>
        )}
      </div>
      {naming ? (
        <TextCompletion
          item={naming}
          field={naming.needsTitle ? "title" : "name"}
          close={() => setNaming(null)}
          save={(value) => {
            if (naming.needsTitle) onCompleteTitle(task, naming, value);
            else onCompleteName(task, naming.id, value);
            setNaming(null);
            notify(naming.needsTitle ? "标题已补上。" : "候选人已保存。");
          }}
        />
      ) : null}
    </Modal>
  );
}
