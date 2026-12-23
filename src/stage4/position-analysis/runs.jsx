import { useEffect, useState, useSyncExternalStore } from "react";
import { useNavigate } from "react-router-dom";
import { Button, FieldGroup, Modal, StateBanner, StatusBadge, StepProgress } from "../asset-ui";
import { getOpportunityPermission } from "../opportunity-store";
import "./analysis.css";

// A simulated run derives its phase from the submission time, even after navigation.
const phases = ["提取岗位资料", "联网调研", "分析岗位", "制定寻访策略"].map((label, value) => ({
  label,
  value,
}));
const storage = "hunter-prototype:position-analysis:1";
const signal = "position-drafts";
const read = () => localStorage.getItem(storage) || "{}";
function listen(refresh) {
  window.addEventListener("storage", refresh);
  window.addEventListener(signal, refresh);
  return () => {
    window.removeEventListener("storage", refresh);
    window.removeEventListener(signal, refresh);
  };
}
export function putRun(id, changes) {
  const all = JSON.parse(read());
  if (!changes) delete all[id];
  else all[id] = { ...all[id], ...changes, id };
  localStorage.setItem(storage, JSON.stringify(all));
  window.dispatchEvent(new Event(signal));
}
function withStatus(run) {
  const seconds = Math.floor((Date.now() - run.started) / 1000);
  const step = Math.min(3, Math.floor((Date.now() - run.started) / 1500));
  const status = run.stopped
    ? "已停止"
    : run.failure && seconds >= 2
      ? "失败"
      : seconds >= 6
        ? run.position
          ? "待审核"
          : "待创建"
        : "分析中";
  return { ...run, seconds, step, status };
}
export function useRuns() {
  const raw = useSyncExternalStore(listen, read);
  const [, tick] = useState(0);
  const runs = Object.values(JSON.parse(raw))
    .map(withStatus)
    .sort((a, b) => b.started - a.started);
  const busy = runs.some((r) => r.status === "分析中");
  useEffect(() => {
    if (!busy) return;
    const timer = setInterval(() => tick((n) => n + 1), 400);
    return () => clearInterval(timer);
  }, [busy]);
  return runs;
}
export function newRun(data) {
  const id = crypto.randomUUID();
  putRun(id, { ...data, started: Date.now() });
  return "/positions/new?draft=" + id;
}
export function Progress({ run, back, compact = false }) {
  const [confirm, setConfirm] = useState(false);
  const limited = getOpportunityPermission();
  const failed = run.status === "失败";
  const stopped = run.status === "已停止";
  const retry = () => putRun(run.id, { started: Date.now(), stopped: false, failure: false });
  return (
    <>
      <FieldGroup
        title={run.name || "岗位分析"}
        description={run.company}
        action={<StatusBadge tone={failed ? "danger" : stopped ? "muted" : "info"}>{run.status}</StatusBadge>}
      >
        <div className="pa-progress">
          {!stopped && (
            <StepProgress
              steps={phases}
              value={failed ? (run.failure === "jd" ? 0 : 1) : run.step}
              label="岗位分析进度"
            />
          )}
          {stopped || failed ? (
            <StateBanner
              title={stopped ? "已停止解析" : run.failure === "jd" ? "岗位 JD 补写失败" : "公开资料读取失败"}
              description={compact ? "原分析未更改。" : "已保留输入，尚未创建岗位。"}
              tone={failed ? "danger" : "info"}
            />
          ) : (
            <p role="status">
              正在{phases[run.step].label} · 已用时 {run.seconds} 秒
            </p>
          )}
          <div className="s4-command-actions">
            {stopped || failed ? (
              <Button icon="refresh" onClick={retry} disabled={limited} tone="primary">
                {failed ? "重试" : "重新解析"}
              </Button>
            ) : (
              <Button disabled={limited} onClick={() => setConfirm(true)}>
                停止解析
              </Button>
            )}
            {back && <Button onClick={back}>{compact ? "返回原分析" : "返回岗位列表"}</Button>}
          </div>
        </div>
      </FieldGroup>
      <Modal
        open={confirm}
        title="停止本次解析？"
        close={() => setConfirm(false)}
        footer={
          <>
            <Button onClick={() => setConfirm(false)}>取消</Button>
            <Button
              tone="danger"
              onClick={() => {
                putRun(run.id, { stopped: true });
                setConfirm(false);
              }}
            >
              确认停止
            </Button>
          </>
        }
      >
        {compact ? "保留岗位现有内容和本次要求。" : "保留已输入的 JD，不会创建岗位。"}
      </Modal>
    </>
  );
}

export function DraftRecords({ inList = false }) {
  const runs = useRuns().filter((r) => !r.position);
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const pending = runs.filter((r) => r.status === "待创建" && !r.hidden);
  const active = runs.filter((r) => r.status === "分析中");
  if (!runs.length || (inList && !open && !active.length && !pending.length)) return null;
  const button = (
    <Button size="sm" onClick={() => setOpen(true)}>
      解析记录
    </Button>
  );
  return (
    <>
      {inList ? (
        <div className="pa-inbox">
          <b>AI 解析 JD</b>
          {!!active.length && <StatusBadge tone="info">分析中 {active.length}</StatusBadge>}
          {!!pending.length && <StatusBadge tone="success">待创建 {pending.length}</StatusBadge>}
          {button}
        </div>
      ) : (
        button
      )}
      <Modal open={open} title="解析记录" size="lg" close={() => setOpen(false)}>
        <div className="pa-records">
          {runs.map((r) => (
            <div key={r.id} className="pa-record">
              <div>
                <b>{r.name || "未命名岗位"}</b>
                <p>
                  {r.company || "公司待补充"} · {new Date(r.started).toLocaleString("zh-CN")}
                </p>
              </div>
              <StatusBadge tone={r.status === "失败" ? "danger" : r.status === "待创建" ? "success" : "info"}>
                {r.status}
              </StatusBadge>
              <div className="s4-command-actions">
                {r.status === "待创建" && !r.hidden && (
                  <Button
                    size="sm"
                    disabled={getOpportunityPermission()}
                    onClick={() => putRun(r.id, { hidden: true })}
                  >
                    暂时收起
                  </Button>
                )}
                <Button
                  size="sm"
                  onClick={() => {
                    setOpen(false);
                    navigate("/positions/new?draft=" + r.id);
                  }}
                >
                  {
                    { 待创建: "继续创建", 分析中: "查看进度", 已停止: "重新编辑", 失败: "查看失败原因" }[
                      r.status
                    ]
                  }
                </Button>
              </div>
            </div>
          ))}
        </div>
      </Modal>
    </>
  );
}
