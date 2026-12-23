import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { EmptyState, SearchField } from "../stage1/ui";
import {
  Button,
  ProgressBar,
  SelectMenu,
  StateBanner,
  StatusBadge,
  Tabs,
} from "./asset-ui";
import {
  CandidateDuplicateGroupReview,
  DedupConfirm,
} from "./CandidateDuplicateGroupReview";
import {
  advanceDedupScan,
  applyDedupDecision,
  dedupScenarios,
  dedupStorageKey,
  inSingleScan,
  newDedupDemo,
  readDedupDemo,
  resumeDedupScan,
  startDedupScan,
} from "./candidate-dedup-demo";
import { candidates } from "./data";
import "./candidate-dedup.css";

export function GlobalCandidateDedupePage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [state, setState] = useState(() =>
    readDedupDemo(window.sessionStorage),
  );
  const [dialog, setDialog] = useState("");
  const [storageError, setStorageError] = useState(false);
  useEffect(() => {
    if (state.version !== 2 || state.demoSeed !== "36-12")
      setState(readDedupDemo(window.sessionStorage));
  }, [state.version, state.demoSeed]);
  const pageStart = useRef(null);
  const group = state.groups.find((item) => item.id === params.get("group"));
  // 从候选人详情进来时只看这个人的检查，进度与全部扫描分开。
  const person = candidates.find((item) => item.id === params.get("candidate"));
  const single = person ? { id: person.id, name: person.name } : null;
  const scan = single
    ? state.single?.id === single.id
      ? state.single
      : { status: "idle" }
    : state.scan;
  const groups = single
    ? state.groups.filter((item) => scan.checked >= 5 && inSingleScan(item, single.name))
    : state.groups;
  const filter = params.get("status") === "resolved" ? "resolved" : "pending";
  const query = params.get("q") || "";
  const pending = groups.filter(
    (item) => item.status === "pending",
  ).length;
  const resolved = groups.length - pending;
  const groupId = params.get("group");
  useEffect(() => {
    pageStart.current?.scrollIntoView({ block: "start" });
  }, [groupId]);
  const updateQuery = (key, value) =>
    setParams((current) => {
      const next = new URLSearchParams(current);
      value ? next.set(key, value) : next.delete(key);
      return next;
    });
  useEffect(() => {
    try {
      window.sessionStorage.setItem(dedupStorageKey, JSON.stringify(state));
    } catch {
      setStorageError(true);
    }
  }, [state]);
  useEffect(() => {
    if (scan.status !== "running") return undefined;
    const tick = window.setInterval(
      () => setState((current) => advanceDedupScan(current, Date.now(), single)),
      220,
    );
    return () => window.clearInterval(tick);
  }, [scan.status, single?.id]);
  useEffect(() => {
    const operation = state.operation;
    if (!operation || !["submitting", "reconcile"].includes(operation.status))
      return undefined;
    const timer = window.setTimeout(
      () =>
        setState((current) => {
          if (current.operation?.id !== operation.id) return current;
          if (operation.uncertain && operation.status === "submitting")
            return {
              ...current,
              operation: { ...operation, status: "uncertain" },
            };
          return applyDedupDecision(current, operation.plan);
        }),
      Math.max(0, operation.startedAt + 500 - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [state.operation]);
  const beginScan = () => {
    setState((current) => startDedupScan(current, Date.now(), single));
    setDialog("");
  };
  const continueScan = () => {
    setState((current) => resumeDedupScan(current, Date.now(), single));
    setDialog("");
  };
  const backToGroups = () =>
    setParams((current) => {
      const next = new URLSearchParams(current);
      next.delete("group");
      return next;
    });
  const visible = groups.filter(
    (item) =>
      item.status === filter &&
      `${item.title} ${item.hint}`.toLowerCase().includes(query.toLowerCase()),
  );
  const denied = state.scenario === "无查看权限";
  if (state.version !== 2 || state.demoSeed !== "36-12") return null;
  return (
    <div className="s4-page s4-dedup-page" ref={pageStart}>
      <section className="s4-dedup-demo-tools" aria-label="原型演示设置">
        <p>
          【原型说明，正式实现不展示】54份虚构档案，包含36份待分多组的案例；仅本地演示，不调用模型或修改真实资料。
        </p>
        <div>
          <SelectMenu
            ariaLabel="原型演示场景"
            value={state.scenario}
            options={dedupScenarios}
            onChange={(scenario) =>
              setState((current) => ({ ...current, scenario }))
            }
            disabled={Boolean(state.operation)}
          />
          <Button
            size="sm"
            onClick={() => setDialog("reset")}
            disabled={
              scan.status === "running" || Boolean(state.operation)
            }
          >
            重置演示
          </Button>
        </div>
      </section>
      {storageError && (
        <StateBanner
          tone="warning"
          title="演示状态未能保存"
          description="当前仍可操作，但刷新或离开后可能需要重新演示。"
        />
      )}
      {!denied &&
        group &&
        state.operation &&
        state.operation.plan.groupId !== group.id && (
          <StateBanner
            tone="warning"
            title="另一组的处理结果尚待核对"
            description="先核对原操作，再提交新的合并决定；当前草稿保留。"
            action={
              <Button
                onClick={() =>
                  updateQuery("group", state.operation.plan.groupId)
                }
              >
                查看本次操作
              </Button>
            }
          />
        )}
      {denied ? (
        <>
          <Button
            tone="ghost"
            icon="chevronLeft"
            onClick={() => navigate("/candidates")}
          >
            返回候选人列表
          </Button>
          <EmptyState
            icon="lock"
            title="无法查看重复检查"
            description="当前没有查看此范围档案的权限。请联系工作空间管理员。"
          />
        </>
      ) : group ? (
        <CandidateDuplicateGroupReview
          key={group.id}
          state={state}
          group={group}
          setState={setState}
          onBack={backToGroups}
        />
      ) : params.has("group") ? (
        <EmptyState
          title="这组档案已不可用"
          description="它可能已被处理或不在当前可见范围，请返回列表重新查看。"
          action={<Button onClick={backToGroups}>返回疑似重复组</Button>}
        />
      ) : (
        <>
          <Button
            tone="ghost"
            icon="chevronLeft"
            onClick={() => navigate("/candidates")}
          >
            返回候选人列表
          </Button>
          <header className="s4-dedup-header">
            <div>
              <h1>{single ? "当前候选人的重复检查" : "重复候选人"}</h1>
              <p>
                {single
                  ? "以当前候选人为起点，核对有权查看的档案中的重复线索。"
                  : "扫描已有档案，集中核对哪些属于同一个人。"}
              </p>
            </div>
            <Button
              tone="primary"
              icon="search"
              disabled={
                scan.status === "running" || Boolean(state.operation)
              }
              onClick={() => setDialog("scan")}
            >
              {single
                ? "重新检查当前候选人"
                : scan.status === "idle"
                  ? "扫描全部候选人"
                  : "重新扫描全部候选人"}
            </Button>
          </header>
          <section className="s4-dedup-scan" aria-label="扫描状态">
            <div className="s4-dedup-scan-heading">
              <h2>
                {scan.status === "running"
                  ? "正在检查候选人"
                  : scan.status === "complete"
                    ? "本次扫描已完成"
                    : scan.status === "interrupted"
                      ? "本次扫描尚未完成"
                      : "还没有扫描记录"}
              </h2>
              <span>
                当前工作空间 ·{" "}
                {single ? `${single.name}与有权档案` : `本人可查看 ${state.total} 份档案`}
              </span>
            </div>
            {scan.status !== "idle" && (
              <ProgressBar
                value={Math.round(
                  (scan.checked * 100) / scan.total,
                )}
                label={`已检查 ${scan.checked} / ${scan.total} 份`}
              />
            )}
            <p>
              {scan.status === "idle"
                ? "仅检查有权查看的有效候选人，不跨工作空间。扫描只产生疑似重复建议，不自动合并。"
                : scan.status === "running"
                  ? "可以离开此页，返回或刷新后继续查看同次扫描。已发现的组可以先核对。"
                  : scan.status === "complete"
                    ? `当前共有 ${groups.length} 组疑似重复；其中 ${pending} 组待处理。已判不同人的相同线索不再重复提醒。`
                    : scan.budget
                      ? "本次未能完成全部检查，已检查的结果已保留。"
                      : "连接中断，已检查的范围与已发现的组均已保留，不能据此判定其余档案没有重复。"}
            </p>
            {scan.status === "interrupted" && (
              <Button
                icon="refresh"
                onClick={() => (scan.budget ? setDialog("budget") : continueScan())}
              >
                继续本次扫描
              </Button>
            )}
          </section>
          {state.operation && (
            <StateBanner
              tone="warning"
              title="有一项合并决定待核对"
              description="先查看原操作结果，避免重复合并。"
              action={
                <Button
                  onClick={() =>
                    updateQuery("group", state.operation.plan.groupId)
                  }
                >
                  查看本次操作
                </Button>
              }
            />
          )}
          <section className="s4-dedup-group-list">
            <Tabs
              label="重复组处理状态"
              value={filter}
              onChange={(value) => updateQuery("status", value)}
              items={[
                { value: "pending", label: "待处理", count: pending },
                { value: "resolved", label: "已处理", count: resolved },
              ]}
            />
            <SearchField
              value={query}
              onChange={(value) => updateQuery("q", value)}
              placeholder="搜索姓名或重复线索"
            />
            {visible.length ? (
              <div className="s4-dedup-group-rows">
                {visible.map((item) => (
                  <article className="s4-dedup-group-row" key={item.id}>
                    <div>
                      <h2>{item.title}</h2>
                      <p>
                        {item.ids.length} 份
                        {item.status === "resolved" ? "保留档案" : "待核对档案"}{" "}
                        · {item.hint}
                      </p>
                      {item.history.length > 0 && (
                        <span className="s4-dedup-muted">
                          已保存 {item.history.length} 次决定
                          {item.status === "pending" ? "，剩余关系待判断" : ""}
                        </span>
                      )}
                    </div>
                    <StatusBadge
                      tone={item.status === "resolved" ? "success" : "warning"}
                    >
                      {item.status === "resolved" ? "已处理" : "待处理"}
                    </StatusBadge>
                    <Button onClick={() => updateQuery("group", item.id)}>
                      {item.status === "resolved"
                        ? "查看处理结果"
                        : "查看并处理"}
                    </Button>
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState
                compact
                icon="users"
                title={
                  query
                    ? "没有找到匹配的组"
                    : filter === "resolved"
                      ? "暂无已处理的组"
                      : scan.status === "complete"
                        ? "当前没有待处理的疑似重复"
                        : "等待扫描结果"
                }
                description={
                  query
                    ? "试试其他姓名或清空搜索。"
                    : filter === "resolved"
                      ? "保存的合并或分别保留决定会出现在这里。"
                      : scan.status === "complete"
                        ? "本次扫描覆盖范围已检查完毕，没有需要你判断的组。"
                        : "完成扫描后，疑似重复的档案会按组出现在这里。"
                }
              />
            )}
          </section>
        </>
      )}
      <DedupConfirm
        open={dialog === "scan"}
        title={single ? "重新检查当前候选人？" : "扫描全部候选人？"}
        onClose={() => setDialog("")}
        onConfirm={beginScan}
        confirmLabel={single ? "开始检查" : "开始扫描"}
      >
        <p>
          {single
            ? "以当前候选人为起点，与当前工作空间内有权查看的有效档案核对。"
            : `检查当前工作空间内你有权查看的全部 ${state.total} 份有效档案。`}
          扫描只生成疑似重复组，不自动合并或修改资料。
        </p>
        <p className="s4-dedup-muted">
          已保存的判断保留；相同线索不会重复提醒。扫描中可以离开此页。
        </p>
      </DedupConfirm>
      <DedupConfirm
        open={dialog === "budget"}
        title="继续核对剩余档案？"
        onClose={() => setDialog("")}
        onConfirm={continueScan}
        confirmLabel="继续核对"
        cancelLabel="暂不继续"
      >
        <p>本次已用完模型核对额度，扫描尚未完成。已检查范围和已发现的疑似组会保留。</p>
        <p className="s4-dedup-muted">
          继续后最多增加40次模型核对，按实际调用计费；用完后再次暂停，不会自动追加。
        </p>
      </DedupConfirm>
      <DedupConfirm
        open={dialog === "reset"}
        title="重置本地原型演示？"
        onClose={() => setDialog("")}
        onConfirm={() => {
          setState(newDedupDemo());
          setParams({});
          setDialog("");
        }}
        confirmLabel="重置演示"
      >
        <p>
          仅重置新版虚构分组与选择，恢复54份示例档案。不会影响真实数据或旧版演示记录。
        </p>
      </DedupConfirm>
    </div>
  );
}
