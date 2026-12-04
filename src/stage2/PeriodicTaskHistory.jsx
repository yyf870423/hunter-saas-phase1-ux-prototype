import { Button, EmptyState, SearchField, Skeleton, StatusBadge } from "../stage1/ui";
import { DatePicker, SelectMenu, StateBanner } from "../stage4/asset-ui";
import { Icon } from "../components/Icon";

export function PeriodicTaskHistory({ task, runs, total, filters, onFiltersChange, onBack, onOpen, state = "normal", onRetry }) {
  const reset = () => onFiltersChange({ query: "", status: "", timeRange: "全部时间" });
  return <aside className="s2-periodic-detail s2-task-run-history">
    <header>
      <div>
        <Button tone="ghost" size="sm" icon="chevronLeft" onClick={onBack}>返回任务详情</Button>
        <h2>{task.title}</h2>
        <small>运行记录 · {total} 条</small>
      </div>
    </header>
    <div className="s2-task-history-tools s4-filter-scope">
      <SearchField value={filters.query} onChange={query => onFiltersChange({ query })} placeholder="搜索本任务的运行结果" />
      <div className="s2-periodic-run-filters">
        <SelectMenu label="运行状态" value={filters.status} options={filters.statusOptions}
          onChange={status => onFiltersChange({ status: status === "全部状态" ? "" : status })} />
        <SelectMenu label="时间范围" value={filters.timeRange} options={filters.timeOptions}
          onChange={timeRange => onFiltersChange({ timeRange })} />
      </div>
      {filters.timeRange === "自定义" ? <div className="s2-periodic-custom-range">
        <DatePicker label="开始日期" value={filters.start} onChange={start => onFiltersChange({ start })} initialYear={2026} />
        <DatePicker label="结束日期" value={filters.end} onChange={end => onFiltersChange({ end })} initialYear={2026} />
      </div> : null}
    </div>
    <div className="s2-task-history-results">
      {state === "loading" ? <div className="s2-task-history-loading" aria-label="正在读取本任务的运行记录">{[1, 2, 3].map(id => <Skeleton key={id} className="s1-sk-row" />)}</div>
        : state === "error" ? <StateBanner tone="danger" title="暂时无法读取本任务的运行记录" action={<Button size="sm" icon="refresh" onClick={onRetry}>重新读取</Button>} />
        : state === "forbidden" ? <StateBanner tone="warning" title="当前没有查看本任务运行记录的权限" />
        : !runs.length ? <EmptyState icon="clock" title={total ? "没有符合条件的运行记录" : "本任务尚无运行记录"}
          action={total ? <Button size="sm" onClick={reset}>清空筛选</Button> : null} />
        : <div className="s2-periodic-recent-runs s2-task-history-rows">
          {runs.map(run => <button type="button" key={run.id} onClick={() => onOpen(run)}>
            <span><b>{run.startedAt} · {run.duration}</b><small>{run.summary}</small></span>
            <StatusBadge tone={run.tone}>{run.status}</StatusBadge><Icon name="chevronRight" />
          </button>)}
        </div>}
    </div>
  </aside>;
}
