import { useEffect, useMemo, useState } from "react";
import { Icon } from "../components/Icon";
import { IconButton, SearchField } from "../stage1/ui";
import {
  Button,
  CustomCheckbox,
  CustomRadio,
  DefinitionGrid,
  Drawer,
  Modal,
  Pagination,
  SelectMenu,
  StateBanner,
  StatusBadge,
} from "./asset-ui";
import "./asset-ai-enrichment.css";

const clockText = (ms) => {
  const date = new Date(ms);
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
};

export function enrichmentDuration(seconds) {
  const value = Math.max(0, Math.floor(seconds));
  if (value >= 3600) return `${Math.floor(value / 3600)}小时${Math.floor(value / 60) % 60}分${value % 60}秒`;
  return value >= 60 ? `${Math.floor(value / 60)}分${value % 60}秒` : `${value}秒`;
}

function useEnrichmentElapsed(startedAt, endedAt) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!startedAt || endedAt) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [startedAt, endedAt]);
  return startedAt ? enrichmentDuration(((endedAt || now) - startedAt) / 1000) : null;
}

const enrichmentStatusLabels = {
  running: "正在补全资料",
  stopping: "正在停止",
  ended: "本轮查阅已结束",
  interrupted: "补全中断",
  stopped: "已停止",
};

// 候选人详情的补全状态条：r33 已审批样式；2026-12-11 用户决定加开始时间，本次建议全部处理完后不再显示（由页面控制）。
export function EnrichmentStatusBar({ state, startedAt, endedAt, onResult, onStop }) {
  const active = state === "running" || state === "stopping";
  const elapsed = useEnrichmentElapsed(startedAt, active ? null : endedAt || startedAt);
  const timeLine = [
    startedAt ? `开始时间：${clockText(startedAt)}` : null,
    elapsed ? `累计用时：${elapsed}` : null,
  ].filter(Boolean).join(" · ");
  return (
    <article className="s4-ai-process-banner is-compact" aria-label="信息补全状态">
      <i>
        <Icon name={state === "interrupted" ? "warning" : state === "ended" ? "info" : "sparkles"} />
      </i>
      <div>
        <header>
          <b>{enrichmentStatusLabels[state]}</b>
        </header>
        {timeLine ? <small>{timeLine}</small> : null}
      </div>
      <footer>
        {!active && onResult ? (
          <Button size="sm" tone="primary" onClick={onResult}>
            查看补全结果
          </Button>
        ) : null}
        {active && onStop ? (
          <Button size="sm" disabled={state === "stopping"} onClick={onStop}>
            停止
          </Button>
        ) : null}
      </footer>
    </article>
  );
}

// 本次补全结果：标题、累计用时、重新补全与结论，下面放审核工作区（与正式产品一致）。
export function EnrichmentResultPanel({ startedAt, endedAt, message, onBack, onRestart, children }) {
  const elapsed = startedAt ? enrichmentDuration(((endedAt || startedAt) - startedAt) / 1000) : null;
  return (
    <section className="s4-enrichment-result" aria-label="本次补全结果">
      <header className="s4-enrichment-result-heading">
        <div className="s4-ai-review-heading">
          <div>
            <button type="button" onClick={onBack}>
              <Icon name="chevronLeft" />
              返回候选人资料
            </button>
            <h2>本次补全结果</h2>
            {elapsed ? <p>累计用时：{elapsed}</p> : null}
          </div>
        </div>
        {onRestart ? (
          <Button icon="sparkles" onClick={onRestart}>
            重新补全
          </Button>
        ) : null}
      </header>
      <p className="s4-enrichment-result-message">{message}</p>
      {children}
    </section>
  );
}

const flatten = (groups) =>
  groups.flatMap((group) =>
    group.alternatives.map((item) => ({ ...item, group })),
  );

function groupedSources(sources) {
  const groups = [];
  for (const source of sources) {
    const group = source.url && groups.find((item) => item.source === source.source && item.url === source.url);
    if (group) group.items.push(source);
    else groups.push({ ...source, items: [source] });
  }
  return groups;
}

export function MultiSuggestionReview({
  assetLabel,
  currentVersion,
  title,
  suggestions: groups,
  run,
  onBack,
  onApply,
  onDraft,
  onDecline,
  onReadCurrent,
  embedded = false,
}) {
  const [activeId, setActiveId] = useState(groups[0]?.id);
  const [selected, setSelected] = useState(run?.selected || []);
  const [evidence, setEvidence] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const all = flatten(groups);
  const applied = new Set(run?.applied || []),
    declined = new Set(run?.declined || []);
  const settled = (item) => applied.has(item.id) || declined.has(item.id);
  const group = groups.find((item) => item.id === activeId) || groups[0];
  const chosen = all.filter(
    (item) => selected.includes(item.id) && !settled(item),
  );
  const affected = new Set(chosen.map((item) => item.group.id));
  const pending = all.filter((item) => !settled(item)).length;
  const choose = (item, checked) => {
    let next = selected.filter((id) => id !== item.id);
    if (checked) {
      if (group.mode === "single")
        next = next.filter(
          (id) => !group.alternatives.some((value) => value.id === id),
        );
      else if (item.conflictGroup)
        next = next.filter(
          (id) =>
            !group.alternatives.some(
              (value) =>
                value.id === id && value.conflictGroup === item.conflictGroup,
            ),
        );
      next.push(item.id);
    }
    setSelected(next);
    try {
      onDraft?.(next);
    } catch (failure) {
      setError(failure.message);
    }
  };
  const apply = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onApply(chosen.map((item) => item.id));
      setSelected([]);
      setConfirm(false);
      setError("");
    } catch (failure) {
      setConfirm(false);
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  };
  if (!group) return null;
  return (
    <section
      className="s4-ai-review-workspace s4-enrichment-review"
      aria-label={title}
    >
      {!embedded ? <header className="s4-ai-review-heading">
        <div>
          <button type="button" onClick={onBack}>
            <Icon name="chevronLeft" />
            返回{assetLabel}
          </button>
          <h2>{title}</h2>
          <p>
            {groups.length}项资料 · {all.length}条备选建议
          </p>
        </div>
        <span>
          <StatusBadge tone="warning">{pending}条未处理</StatusBadge>
          <small>当前资料 {currentVersion}</small>
        </span>
      </header> : null}
      {error ? (
        <StateBanner
          tone="warning"
          title={error}
          action={
            <Button
              size="sm"
              onClick={() => {
                try {
                  onReadCurrent?.();
                  setError("");
                } catch (failure) {
                  setError(failure.message);
                }
              }}
            >
              读取最新资料
            </Button>
          }
        />
      ) : null}
      <div className="s4-ai-review-body">
        <div className="s4-ai-review-summary">
          <Icon name="info" />
          <span>
            {chosen.length ? `已选择${chosen.length}条建议，涉及${affected.size}项资料。` : "尚未选择待处理建议。"}
          </span>
          {applied.size ? <small>本次补全已有{applied.size}条写入资料</small> : null}
        </div>
        <div className="s4-ai-review-layout">
          <nav className="s4-ai-review-fields" aria-label="待审核字段">
            <header>
              <b>资料目录</b>
              <small>{groups.length}项</small>
            </header>
            <div>
              {groups.map((item) => (
                <article
                  key={item.id}
                  className={group.id === item.id ? "is-active" : ""}
                >
                  <button
                    type="button"
                    aria-current={group.id === item.id ? "true" : undefined}
                    onClick={() => {
                      setActiveId(item.id);
                    }}
                  >
                    <span>
                      <b>{item.label}</b>
                      <small>
                        {item.alternatives.length}条建议 ·{" "}
                        {item.alternatives.every(settled)
                          ? "已处理"
                          : `${item.alternatives.filter((value) => selected.includes(value.id)).length}条已选`}
                      </small>
                    </span>
                    <Icon name="chevronRight" />
                  </button>
                </article>
              ))}
            </div>
          </nav>
          <section className="s4-ai-review-detail">
            <header>
              <span>
                <small>正在审核</small>
                <h3>{group.label}</h3>
              </span>
              <StatusBadge tone="neutral">
                {group.mode === "single" ? "互斥建议，最多一项" : "可逐条采用"}
              </StatusBadge>
            </header>
            <div className="s4-ai-review-panels">
              <div
                className="s4-enrichment-alternatives"
                role={group.mode === "single" ? "radiogroup" : "group"}
                aria-label={`${group.label}的备选建议`}
              >
                {group.alternatives.map((item) => (
                  <article
                    key={item.id}
                    className={`${selected.includes(item.id) ? "is-selected" : ""} ${item.disabled ? "is-blocked" : ""}`}
                  >
                    <header>
                      <div>
                        {settled(item) ? <span>{item.title}</span> : group.mode === "single" || item.conflictGroup ? (
                          <CustomRadio
                            checked={selected.includes(item.id)}
                            disabled={item.disabled || settled(item)}
                            label={item.title}
                            onChange={() => choose(item, true)}
                          />
                        ) : (
                          <CustomCheckbox
                            checked={selected.includes(item.id)}
                            disabled={item.disabled || settled(item)}
                            label={item.title}
                            ariaLabel={`采用${item.title}`}
                            onChange={(checked) => choose(item, checked)}
                          />
                        )}
                      </div>
                      <StatusBadge
                        tone={
                          applied.has(item.id)
                            ? "success"
                            : item.disabled
                              ? "warning"
                              : "neutral"
                        }
                      >
                        {applied.has(item.id)
                          ? "已写入资料"
                          : declined.has(item.id)
                            ? "已跳过"
                            : item.disabled
                              ? "待核实 · 不可采用"
                              : `可信度：${item.confidence}`}
                      </StatusBadge>
                    </header>
                    <p>{item.text}</p>
                    <div className="s4-enrichment-option-meta">
                      <span>{item.risk}</span>
                      {item.conflictGroup ? <span>同组互斥</span> : null}
                    </div>
                    <p className="s4-enrichment-option-reason">{item.reason}</p>
                    <div className="s4-enrichment-evidence-links">
                      {groupedSources(item.evidence).map((source, index) => (
                        <button
                          type="button"
                          key={`${source.source}-${index}`}
                          onClick={() => setEvidence(source)}
                        >
                          <Icon name="link" />
                          {source.source}
                          <span>查看证据</span>
                        </button>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            </div>
            <footer className="s4-ai-review-field-nav">
              <Button
                size="sm"
                icon="chevronLeft"
                disabled={groups.indexOf(group) === 0}
                onClick={() =>
                  setActiveId(groups[groups.indexOf(group) - 1].id)
                }
              >
                上一项
              </Button>
              <span>
                {groups.indexOf(group) + 1} / {groups.length}
              </span>
              <Button
                size="sm"
                disabled={group.alternatives.every(settled)}
                onClick={() => {
                  const ids = group.alternatives
                    .filter((item) => !settled(item))
                    .map((item) => item.id);
                  try {
                    onDecline?.(ids);
                    const next = selected.filter((id) => !ids.includes(id));
                    setSelected(next);
                    onDraft?.(next);
                  } catch (failure) {
                    setError(failure.message);
                  }
                }}
              >
                跳过本项
              </Button>
              <Button
                size="sm"
                disabled={groups.indexOf(group) === groups.length - 1}
                onClick={() =>
                  setActiveId(groups[groups.indexOf(group) + 1].id)
                }
              >
                下一项
              </Button>
            </footer>
          </section>
          <footer className="s4-ai-review-actions">
            <span>
              {chosen.length
                ? `将更新${affected.size}项资料`
                : applied.size
                  ? `已有${applied.size}条写入资料，其余待处理建议可继续选择`
                  : "尚未选择任何建议"}
            </span>
            <div>
              <Button onClick={onBack}>稍后处理</Button>
              <Button
                tone="primary"
                disabled={!chosen.length || Boolean(error)}
                onClick={() => setConfirm(true)}
              >
                确认所选{chosen.length}条
              </Button>
            </div>
          </footer>
        </div>
      </div>
      <Modal
        open={confirm}
        close={() => !busy && setConfirm(false)}
        title="确认采用所选建议"
        footer={
          <>
            <Button disabled={busy} onClick={() => setConfirm(false)}>
              继续核对
            </Button>
            <Button tone="primary" loading={busy} onClick={apply}>
              确认更新
            </Button>
          </>
        }
      >
        {/* 用户决定 2026-12-11：确认弹窗只用一句通用文案，不逐条列出建议。 */}
        <p className="s4-enrichment-scope-intro">确认后，所选建议将写入候选人资料，其余内容保持不变。</p>
      </Modal>
      <Modal
        open={Boolean(evidence)}
        close={() => setEvidence(null)}
        size="lg"
        title="来源证据"
        description={evidence?.title}
        footer={<Button onClick={() => setEvidence(null)}>关闭</Button>}
      >
        {evidence ? (
          <div className="s4-enrichment-evidence-detail">
            <DefinitionGrid
              columns={2}
              items={[
                ["数据来源", evidence.source],
                ["读取时间", evidence.observedAt],
                ["事实时间", evidence.factAt],
                ["本人归属", evidence.identity],
              ]}
            />
            <section>
              <h4>已保存的原文片段</h4>
              {[...new Set(evidence.items.map((item) => item.quote))].map((quote) => <blockquote key={quote}>{quote}</blockquote>)}
            </section>
            <section>
              <h4>来源地址</h4>
              <p>{evidence.url}</p>
              <small>
                【原型说明，正式实现不展示】演示地址，不请求外部网页。
              </small>
            </section>
          </div>
        ) : null}
      </Modal>
    </section>
  );
}

const eventStatus = {
  complete: ["已完成", "success"],
  warning: ["受限", "warning"],
  skipped: ["已跳过", "neutral"],
};
const runStatus = {
  running: ["运行中", "info"],
  review: ["等待审核", "warning"],
  complete: ["已完成", "success"],
  failed: ["处理失败", "danger"],
  unknown: ["结果未确认", "warning"],
  cancelled: ["已停止", "neutral"],
};

export function AgentProcessDetails({
  open,
  close,
  record,
  onPrimary,
  primaryLabel,
  onRefresh,
}) {
  const [query, setQuery] = useState("");
  const [phase, setPhase] = useState("全部阶段");
  const [source, setSource] = useState("全部来源");
  const [status, setStatus] = useState("全部状态");
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState(null);
  const [visibleCount, setVisibleCount] = useState(record.events.length);
  useEffect(() => {
    if (open) setVisibleCount(record.events.length);
  }, [open, record.events.length]);
  const visible = record.events.slice(
    0,
    Math.min(visibleCount, record.events.length),
  );
  const filtered = useMemo(
    () =>
      visible
        .filter(
          (item) =>
            (phase === "全部阶段" || item.phase === phase) &&
            (source === "全部来源" || item.source === source) &&
            (status === "全部状态" || eventStatus[item.status][0] === status) &&
            `${item.number} ${item.title} ${item.detail}`
              .toLowerCase()
              .includes(query.toLowerCase()),
        )
        .reverse(),
    [record.events, visibleCount, phase, source, status, query],
  );
  const pages = Math.max(1, Math.ceil(filtered.length / 20)),
    current = Math.min(page, pages);
  const rows = filtered.slice((current - 1) * 20, current * 20);
  const meta = runStatus[record.state] || runStatus.complete;
  const filter = (setter) => (value) => {
    setter(value);
    setPage(1);
    setExpanded(null);
  };
  return (
    <Drawer
      open={open}
      close={close}
      title="AI 处理详情"
      className="s4-ai-process-drawer s4-enrichment-process"
    >
      <div className="s4-enrichment-process-body">
        <header>
          <div>
            <h3>{record.title}</h3>
            <p>{record.summary}</p>
          </div>
          <StatusBadge tone={meta[1]}>{meta[0]}</StatusBadge>
        </header>
        <p className="s4-enrichment-prototype-note">
          【原型说明，正式实现不展示】全部过程为本地虚构记录，未发出搜索或模型请求。
        </p>
        <DefinitionGrid
          columns={2}
          items={[
            ["处理对象", record.target],
            ["处理范围", "全部支持范围"],
            ["耗时", record.elapsed],
            [
              "累计记录",
              `${record.events.length}条${record.state === "running" ? " · 总数未定" : ""}`,
            ],
          ]}
        />
        {record.state === "unknown" ? (
          <StateBanner
            tone="warning"
            title="请求结果未确认，后续外调已停止"
            description="当前记录已保留，重新读取不会再次执行。"
            action={
              <Button
                size="sm"
                icon="refresh"
                onClick={() => setVisibleCount(record.events.length)}
              >
                重新读取状态
              </Button>
            }
          />
        ) : null}
        <section>
          <div className="s4-enrichment-log-heading">
            <h4>处理步骤与记录</h4>
            <div className="s4-enrichment-log-actions">
              <span>{filtered.length}条匹配</span>
              <IconButton
                icon="refresh"
                label="刷新处理记录"
                title="刷新处理记录"
                onClick={() => {
                  onRefresh?.();
                  setVisibleCount(record.events.length);
                }}
              />
            </div>
          </div>
          <div className="s4-enrichment-log-filters">
            <SearchField
              placeholder="搜索步骤、来源或记录"
              value={query}
              onChange={filter(setQuery)}
            />
            <SelectMenu
              label="阶段"
              value={phase}
              options={[
                "全部阶段",
                "读取资料",
                "跨源检索",
                "证据核验",
                "形成建议",
              ]}
              onChange={filter(setPhase)}
            />
            <SelectMenu
              label="来源"
              value={source}
              options={["全部来源", ...record.sources.map((item) => item.name)]}
              onChange={filter(setSource)}
            />
            <SelectMenu
              label="状态"
              value={status}
              options={["全部状态", "已完成", "受限", "已跳过"]}
              onChange={filter(setStatus)}
            />
          </div>
          <div className="s4-enrichment-log" aria-label="处理记录列表">
            {rows.length ? (
              rows.map((item) => (
                <article key={item.id}>
                  <button
                    type="button"
                    aria-expanded={expanded === item.id}
                    aria-label={`步骤${item.number} ${item.title}`}
                    onClick={() =>
                      setExpanded(expanded === item.id ? null : item.id)
                    }
                  >
                    <span className="s4-enrichment-log-time">
                      <b>#{item.number}</b>
                      <time>{item.time}</time>
                    </span>
                    <span>
                      <b>{item.title}</b>
                      <small>
                        {item.phase} · {item.source}
                      </small>
                    </span>
                    <StatusBadge tone={eventStatus[item.status][1]}>
                      {eventStatus[item.status][0]}
                    </StatusBadge>
                    <Icon
                      name={expanded === item.id ? "chevronUp" : "chevronDown"}
                    />
                  </button>
                  {expanded === item.id ? (
                    <div className="s4-enrichment-log-detail">
                      <p>{item.detail}</p>
                      <b>处理结果</b>
                      <p>{item.result}</p>
                      <small>记录ID：{item.id}</small>
                    </div>
                  ) : null}
                </article>
              ))
            ) : (
              <div className="s4-enrichment-log-empty">没有匹配的处理记录</div>
            )}
          </div>
          <Pagination
            page={current}
            pages={pages}
            pageSize={20}
            total={filtered.length}
            onChange={setPage}
          />
        </section>
        <footer>
          <Button onClick={close}>关闭</Button>
          {primaryLabel ? (
            <Button tone="primary" onClick={onPrimary}>
              {primaryLabel}
            </Button>
          ) : null}
        </footer>
      </div>
    </Drawer>
  );
}
