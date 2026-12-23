import { useEffect, useRef, useState } from "react";
import {
  Button,
  CustomRadio,
  DefinitionGrid,
  Modal,
  ProgressBar,
  StateBanner,
  StatusBadge,
  Tabs,
} from "./asset-ui";
import {
  decideResumeBatch,
  resolveResumeItem,
  resumeBatchStates,
  saveResumeBatch,
} from "./resume-batch-demo";
import { BatchMatchingSummary } from "./AutoMatching";
import { resumeBatchPeople } from "./auto-matching-demo";
import "./resume-batch-workflow.css";

const comparisonFields = [
  ["name", "姓名"],
  ["company", "当前公司"],
  ["title", "当前职位"],
  ["phone", "手机"],
  ["email", "邮箱"],
];

export function ResumeBatchWorkflow({ initialBatch, onBatchChange, onContinue, onAbandon }) {
  const [batch, setBatch] = useState(initialBatch);
  const [filter, setFilter] = useState("all");
  const [reviewId, setReviewId] = useState(null);
  const [resultId, setResultId] = useState(null);
  const [targetId, setTargetId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const timer = useRef(null);
  const review = batch.items.find((row) => row.id === reviewId);
  const result = batch.items.find((row) => row.id === resultId);
  const target = review?.matches.find((row) => row.id === targetId);
  const awaiting = batch.items.some((row) => row.status === "awaiting");
  const active = batch.items.filter((row) =>
    ["awaiting", "queued", "processing"].includes(row.status),
  ).length;
  const pending = batch.items.filter((row) => row.status === "pending").length;
  const failed = batch.items.filter((row) => row.status === "failed").length;
  const saved = batch.items.filter(
    (row) => row.status === "created" || row.status === "merged",
  ).length;
  useEffect(() => {
    saveResumeBatch(batch);
    onBatchChange(batch);
  }, [batch, onBatchChange]);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    const current =
      batch.items.find((row) => row.status === "processing") ||
      batch.items.find((row) => row.status === "queued");
    if (!current) return undefined;
    const step = window.setTimeout(
      () =>
        setBatch((value) => ({
          ...value,
          items: value.items.map((row) =>
            row.id !== current.id
              ? row
              : row.status === "queued"
                ? { ...row, status: "processing" }
                  : resolveResumeItem(row, value.items),
          ),
        })),
      650,
    );
    return () => window.clearTimeout(step);
  }, [batch]);
  const rows = batch.items.filter(
    (row) =>
      filter === "all" ||
      (filter === "saved"
        ? ["created", "merged"].includes(row.status)
        : row.status === filter),
  );
  const openReview = (row) => {
    setReviewId(row.id);
    setTargetId(row.matches[0]?.id || "");
    setError("");
  };
  const decide = (choice) => {
    if (busy || !review || (choice === "merge" && !target)) return;
    setBusy(true);
    setError("");
    timer.current = window.setTimeout(() => {
      try {
        setBatch((value) =>
          decideResumeBatch(value, review.id, choice, targetId),
        );
        setReviewId(null);
      } catch (failure) {
        setError(failure.message);
      } finally {
        setBusy(false);
      }
    }, 450);
  };
  return (
    <div className="s4-resume-batch-workflow">
      <header className="s4-resume-batch-heading">
        <div>
          <h2>简历导入结果</h2>
          <p>
            {active
              ? `正在处理 ${active} 份文件`
              : pending
                ? `有 ${pending} 份简历需要判断是否重复`
                : failed
                  ? `${failed} 份处理失败，成功项已保留`
                  : "本批文件已处理"}
          </p>
        </div>
        <Button
          icon="upload"
          disabled={Boolean(active)}
          onClick={onContinue}
        >
          继续上传
        </Button>
      </header>
      {awaiting ? (
        <StateBanner
          tone="warning"
          title="这一批还有文件没传上来"
          description="放弃后可以重新选择文件。这一批留在导入记录里，已接收的文件不会被删除。"
          action={
            <div className="s4-field-actions">
              <Button disabled={busy} onClick={() => onAbandon(batch)}>
                放弃这一批
              </Button>
            </div>
          }
        />
      ) : null}
      <p className="s4-import-prototype-note">
        【原型说明，正式实现不展示】以下为虚构资料和模拟处理结果，不读取所选文件正文、不调用模型或写入真实资产。刷新可继续本批演示。
      </p>
      <section className="s4-resume-batch-progress" aria-label="本批处理结果">
        <ProgressBar
          value={(100 * (batch.items.length - active)) / batch.items.length}
          label={`已处理 ${batch.items.length - active} / ${batch.items.length} 份`}
        />
        <p>
          已保存 {saved} · 待判断 {pending} · 失败 {failed}
        </p>
      </section>
      {pending ? (
        <StateBanner
          tone="warning"
          title="疑似重复项等待你判断"
          description="确认前不新增重复档案，也不修改已有候选人；其他文件继续处理。"
        />
      ) : null}
      {batch.matching?.enabled ? (
        <BatchMatchingSummary
          batchId={batch.id}
          matching={batch.matching}
          people={resumeBatchPeople(batch)}
          writing={Boolean(active)}
          pending={pending}
          onChange={(next) => setBatch((value) => ({ ...value, matching: next }))}
        />
      ) : null}
      <Tabs
        label="简历导入结果"
        value={filter}
        onChange={setFilter}
        items={[
          { value: "all", label: "全部", count: batch.items.length },
          { value: "saved", label: "已保存", count: saved },
          { value: "pending", label: "待判断", count: pending },
          { value: "failed", label: "失败", count: failed },
        ]}
      />
      {rows.length ? (
        <div className="s4-resume-batch-scroll">
          <table className="s4-data-table s4-resume-batch-table">
            <thead>
              <tr>
                <th>简历文件</th>
                <th>候选人</th>
                <th>状态</th>
                <th>处理结果</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td data-label="简历文件">{row.filename}</td>
                  <td data-label="候选人">
                    {["awaiting", "queued", "processing", "failed"].includes(row.status)
                      ? "—"
                      : row.incoming.name}
                  </td>
                  <td data-label="状态">
                    <StatusBadge tone={resumeBatchStates[row.status].tone}>
                      {resumeBatchStates[row.status].label}
                    </StatusBadge>
                  </td>
                  <td data-label="处理结果">
                    {row.status === "awaiting"
                      ? "文件还没有传上来"
                      : row.status === "queued"
                      ? "等待处理"
                      : row.status === "processing"
                        ? "正在读取简历并检查重复"
                        : row.reason}
                  </td>
                  <td data-label="操作">
                    {row.status === "pending" ? (
                      <Button
                        size="sm"
                        icon="users"
                        onClick={() => openReview(row)}
                      >
                        查看并判断
                      </Button>
                    ) : row.status === "failed" ? (
                      <Button
                        size="sm"
                        icon="refresh"
                        onClick={() =>
                          setBatch((value) => ({
                            ...value,
                            items: value.items.map((item) =>
                              item.id === row.id
                                ? { ...item, status: "queued" }
                                : item,
                            ),
                          }))
                        }
                      >
                        重试此文件
                      </Button>
                    ) : row.result ? (
                      <Button
                        size="sm"
                      icon="file"
                        onClick={() => setResultId(row.id)}
                      >
                        查看保存结果
                      </Button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <StateBanner title="没有符合条件的文件" />
      )}
      <Modal
        open={Boolean(review)}
        close={() => {
          if (!busy) setReviewId(null);
        }}
        closeDisabled={busy}
        size="xl"
        title="判断是否为同一候选人"
        description={review?.filename}
        footer={
          <>
            <Button disabled={busy} onClick={() => setReviewId(null)}>
              稍后处理
            </Button>
            <Button disabled={busy} onClick={() => decide("create")}>
              不是同一人，新增
            </Button>
            <Button
              tone="primary"
              loading={busy}
              disabled={!target}
              onClick={() => decide("merge")}
            >
              确认同一人并合并
            </Button>
          </>
        }
      >
        {review ? (
          <div className="s4-resume-identity-review">
            {review.matches.length > 1 ? (
              <div
                className="s4-resume-match-options"
                role="radiogroup"
                aria-label="选择已有候选人"
              >
                {review.matches.map((match) => (
                  <CustomRadio
                    key={match.id}
                    checked={match.id === targetId}
                    onChange={() => setTargetId(match.id)}
                    label={`${match.name} · ${match.company}`}
                  />
                ))}
              </div>
            ) : null}
            <StateBanner
              tone="warning"
              title={target?.evidence || "请先选择已有候选人"}
            />
            <div className="s4-resume-batch-scroll">
              <table className="s4-data-table s4-resume-compare-table">
                <thead>
                  <tr>
                    <th>资料</th>
                    <th>已有候选人</th>
                    <th>本次简历</th>
                  </tr>
                </thead>
                <tbody>
                  {comparisonFields.map(([key, label]) => (
                    <tr key={key}>
                      <th scope="row">{label}</th>
                      <td data-label="已有候选人">{target?.[key] || "—"}</td>
                      <td data-label="本次简历">
                        {review.incoming[key] || "—"}
                      </td>
                    </tr>
                  ))}
                  <tr>
                    <th scope="row">工作经历</th>
                    <td data-label="已有候选人">
                      <ul>
                        {target?.experiences.map((text) => (
                          <li key={text}>{text}</li>
                        ))}
                      </ul>
                    </td>
                    <td data-label="本次简历">
                      <ul>
                        {review.incoming.experiences.map((text) => (
                          <li key={text}>{text}</li>
                        ))}
                      </ul>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="s4-resume-merge-note">
              合并后保留已有候选人，补充新内容；保留人工维护的信息，不因新简历缺项清空旧资料。跟进与沟通等其他资料不变。
            </p>
            {error ? (
              <StateBanner
                tone="danger"
                title="本次处理未完成"
                description={error}
              />
            ) : null}
          </div>
        ) : null}
      </Modal>
      <Modal
        open={Boolean(result)}
        close={() => setResultId(null)}
        size="lg"
        title={result ? `${result.result.name} · 保存结果` : "保存结果"}
        description={result?.filename}
        footer={<Button onClick={() => setResultId(null)}>关闭</Button>}
      >
        {result ? (
          <div className="s4-resume-saved-result">
            <StatusBadge tone="success">
              {resumeBatchStates[result.status].label}
            </StatusBadge>
            <DefinitionGrid
              items={comparisonFields.map(([key, label]) => [
                label,
                result.result[key] || "—",
              ])}
              columns={2}
            />
            <h3>工作经历</h3>
            <ul>
              {result.result.experiences.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
