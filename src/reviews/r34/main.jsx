import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import {
  HashRouter,
  Route,
  Routes,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import "@fontsource-variable/noto-sans-sc";
import "@fontsource-variable/familjen-grotesk";
import "../../stage1/stage1.css";
import "../../stage2/stage2.css";
import "../../stage3/stage3.css";
import "../../stage4/stage4.css";
import "../../stage5/stage5.css";
import "../../stage6/stage6.css";
import "../../components/components.css";
import "../../theme/origin-theme.css";
import { Stage1Shell } from "../../stage1/Stage1Shell";
import { ToastProvider, useToast } from "../../stage1/ui";
import { Icon } from "../../components/Icon";
import {
  Button,
  DefinitionGrid,
  Tabs,
} from "../../stage4/asset-ui";
import { MultiSuggestionReview } from "../../stage4/AssetAiEnrichment";
import { CandidateAiStartModal } from "../../stage4/CandidatePages";
import { draftKey, suggestions } from "./fixtures";
import "./states.css";

function loadDemo() {
  try {
    return JSON.parse(localStorage.getItem(draftKey)) || {};
  } catch {
    return {};
  }
}

function useDemoState() {
  const [demo, setDemo] = useState(loadDemo);
  const write = (patch) =>
    setDemo((current) => {
      const next = {
        ...current,
        ...(typeof patch === "function" ? patch(current) : patch),
      };
      try {
        localStorage.setItem(draftKey, JSON.stringify(next));
      } catch {
        /* The preview remains usable without persistence. */
      }
      return next;
    });
  return [demo, write];
}

function PrototypeTools() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const view = params.get("view") || "mixed";
  const choices = [
    ["fresh", "首次补全"],
    ["mixed", "有未处理建议"],
    ["leads", "暂无更新"],
  ];
  return (
    <aside className="r33-prototype-tools" aria-label="原型状态切换">
      <p>
        【原型说明，正式实现不展示】r34：用户 2026-12-11
        决定的补全交互调整（随时可重新补全、状态条显示开始时间且处理完后消失、确认弹窗通用文案、启动弹窗使用提示）。虚构数据，不连接业务接口。
      </p>
      <nav>
        {choices.map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-current={view === key ? "page" : undefined}
            onClick={() => navigate(`/candidates/r34-demo?view=${key}`)}
          >
            {label}
          </button>
        ))}
      </nav>
      <Button
        size="sm"
        icon="refresh"
        onClick={() => {
          localStorage.removeItem(draftKey);
          window.location.reload();
        }}
      >
        重置演示
      </Button>
    </aside>
  );
}

const clock = (date) => {
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
};
const RUN_SECONDS = 6;
const alternativeIds = suggestions.flatMap((group) => group.alternatives.map((item) => item.id));
const initialRun = {
  fresh: null,
  mixed: { state: "finished", startedAt: "2026-12-10 18:00:12", elapsed: "1分10秒", pending: true },
  leads: { state: "finished", startedAt: "2026-12-10 18:00:12", elapsed: "1分10秒", pending: false },
};

// 状态条：执行中显示开始时间与累计用时；结束后保留到本次建议全部处理完，处理完即消失。
function EnrichmentStatus({ run, seconds, onResult, onStop }) {
  if (!run || run.state === "settled") return null;
  const running = run.state === "running";
  return (
    <section className="r33-compact" aria-label="信息补全状态">
      <Icon name={running ? "activity" : "info"} />
      <div>
        <b>{running ? "正在补全资料" : "本轮查阅已结束"}</b>
        <small>
          开始时间：{run.startedAt} · 累计用时：
          {running ? `${seconds}秒` : run.elapsed}
        </small>
      </div>
      {running ? (
        <Button size="sm" onClick={onStop}>
          停止
        </Button>
      ) : (
        <Button tone="primary" size="sm" onClick={onResult}>
          查看补全结果
        </Button>
      )}
    </section>
  );
}

function EnrichmentResult({ view }) {
  const [demo, write] = useDemoState();
  const saved = demo[view] || {};
  const run = saved.run === undefined ? initialRun[view] : saved.run;
  const applied = saved.applied || [];
  const declined = saved.declined || [];
  const selected = saved.selected || [];
  const homepage = saved.homepage || false;
  const [reportOpen, setReportOpen] = useState(view !== "fresh");
  const [starting, setStarting] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const notify = useToast();
  // 合并到最新演示状态，避免审核组件后续回调用旧状态覆盖“已处理完”。
  const save = (patch) =>
    write((current) => ({ [view]: { ...(current[view] || {}), ...patch } }));
  const unhandled = Boolean(
    run?.state === "finished" &&
      run.pending &&
      alternativeIds.some((id) => ![...applied, ...declined].includes(id)),
  );
  React.useEffect(() => {
    if (run?.state !== "running") return undefined;
    const begin = Date.now();
    const tick = window.setInterval(() => {
      const value = Math.floor((Date.now() - begin) / 1000);
      setSeconds(value);
      if (value >= RUN_SECONDS) {
        window.clearInterval(tick);
        save({ run: { ...run, state: "finished", elapsed: `${RUN_SECONDS}秒`, pending: true } });
        notify("补全建议已整理，等待逐项审核", "info");
      }
    }, 1000);
    return () => window.clearInterval(tick);
  }, [run?.state, run?.startedAt]);
  const start = () => {
    // 新补全开始后，上一次未处理的建议全部作废；已采用的内容保持不变。
    setStarting(false);
    setReportOpen(false);
    setSeconds(0);
    save({
      run: { state: "running", startedAt: clock(new Date()), pending: false },
      applied: [],
      declined: [],
      selected: [],
    });
  };
  const settleIfDone = (nextApplied, nextDeclined) => {
    if (alternativeIds.every((id) => [...nextApplied, ...nextDeclined].includes(id))) {
      setReportOpen(false);
      return { ...run, state: "settled" };
    }
    return run;
  };
  const running = run?.state === "running";
  return (
    <div className="s4-detail-page r33-state">
      <PrototypeTools />
      <header className="r33-candidate-header">
        <div className="r33-person">
          <span className="s4-asset-avatar">
            <Icon name="users" />
          </span>
          <div>
            <h1>张同学</h1>
            <p>深圳大学 · 硕士在读</p>
          </div>
        </div>
        <Button icon="sparkles" onClick={() => (running ? setReportOpen(false) : setStarting(true))}>
          {running ? "正在补全" : "信息补全"}
        </Button>
      </header>
      <EnrichmentStatus
        run={run}
        seconds={seconds}
        onResult={() => setReportOpen(true)}
        onStop={() => {
          save({ run: { ...run, state: "finished", elapsed: `${seconds}秒`, pending: false } });
          notify("本次补全已停止，未写入任何资料", "info");
        }}
      />
      <Tabs
        label="候选人详情"
        value="profile"
        items={[
          { value: "profile", label: "候选人资料" },
          { value: "experience", label: "工作与教育" },
          { value: "files", label: "简历与文件" },
        ]}
        onChange={() => setReportOpen(false)}
      />
      {reportOpen && run?.state === "finished" ? (
        <section className="r33-result" aria-label="本次补全结果">
          <header className="r33-result-heading">
            <div className="s4-ai-review-heading">
              <div>
                <button type="button" onClick={() => setReportOpen(false)}>
                  <Icon name="chevronLeft" />
                  返回候选人资料
                </button>
                <h2>本次补全结果</h2>
                <p>累计用时：{run.elapsed}</p>
              </div>
            </div>
            <Button icon="sparkles" onClick={() => setStarting(true)}>
              重新补全
            </Button>
          </header>
          <p className="r33-result-conclusion">
            {!run.pending
              ? "本次没有可审核的更新建议。已读来源尚不足以确认相关资料归属，现有资料未修改。"
              : "本轮形成1条更新建议。未经采用，现有资料不变。"}
          </p>
          {run.pending ? (
            <div className="r33-existing-workspace">
              <MultiSuggestionReview
                assetLabel="候选人资料"
                currentVersion="v1"
                title="待审核更新"
                suggestions={suggestions}
                run={{ selected, applied, declined }}
                onBack={() => setReportOpen(false)}
                onDraft={(ids) => save({ selected: ids })}
                onApply={(ids) => {
                  const nextApplied = [...new Set([...applied, ...ids])];
                  save({ applied: nextApplied, selected: [], homepage: true, run: settleIfDone(nextApplied, declined) });
                  notify(`已采用${ids.length}条建议，其余资料保持不变`, "success");
                }}
                onDecline={(ids) => {
                  const nextDeclined = [...new Set([...declined, ...ids])];
                  save({ declined: nextDeclined, selected: selected.filter((id) => !ids.includes(id)), run: settleIfDone(applied, nextDeclined) });
                }}
              />
            </div>
          ) : null}
        </section>
      ) : (
        <section className="s4-field-group r33-profile">
          <header>
            <h2>基本资料</h2>
          </header>
          <DefinitionGrid
            items={[
              ["姓名", "张同学"],
              ["学校", "深圳大学"],
              ["教育状态", "硕士在读"],
              ["个人主页", homepage ? "https://example.org/profile" : "未提供"],
            ]}
          />
        </section>
      )}
      <CandidateAiStartModal
        open={starting}
        close={() => setStarting(false)}
        candidate={{ name: "张同学" }}
        replacing={unhandled}
        onStart={start}
      />
    </div>
  );
}

function StatePage() {
  const [params] = useSearchParams();
  const view = params.get("view") || "mixed";
  return <EnrichmentResult key={view} view={initialRun[view] === undefined ? "mixed" : view} />;
}

createRoot(document.getElementById("root")).render(
  <HashRouter>
    <ToastProvider>
      <Routes>
        <Route element={<Stage1Shell />}>
          <Route path="*" element={<StatePage />} />
        </Route>
      </Routes>
    </ToastProvider>
  </HashRouter>,
);
