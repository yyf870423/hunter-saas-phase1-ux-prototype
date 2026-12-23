import { DraftRecords, newRun, Progress, putRun, useRuns } from "./position-analysis/runs";
import { analysisSample, sampleJD } from "./position-analysis/samples";
import { Report } from "./position-analysis/Report";
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import {
  AssetPageHeader,
  Button,
  DetailTabs,
  FieldGroup,
  FormField,
  PostWriteMatchingOptions,
  StateBanner,
  TextArea,
} from "./asset-ui";
import { useCompanyContacts } from "./company-contact-store";
import {
  PositionFields,
  positionFieldErrors,
  positionFromDirection,
  useOpportunityAction,
} from "./OpportunityComponents";
import { getOpportunityPermission, runOpportunityCommand } from "./opportunity-store";
import { JdDraftPanel, useJdDraft } from "./JdDraftPanel";
import { usePostWriteMatching } from "./usePostWriteMatching";
import { JD_EXAMPLES, JD_SOURCE_LABEL, readJdInput, resetJdDemo, writeJd } from "./position-jd-draft";

const UNRECOGNIZED = "没看出是什么岗位，请写明岗位方向，例如：视觉算法负责人";

const HINT_LABELS = {
  location: "工作地点",
  salary: "年薪范围",
  experience: "最低工作年限",
  education: "学历要求",
};

function jdError(text) {
  const value = text.trim();
  if (!value) return "请粘贴岗位 JD，或写几句已知的要求";
  if (/^https?:\/\/\S+$/i.test(value)) return "暂时不能读取链接，请粘贴 JD 正文，或写几句已知的要求";
  return /\p{L}{2}/u.test(value) ? "" : UNRECOGNIZED;
}

// 出现错误后把第一个标红的字段滚到视野中间。
function revealFirstError() {
  requestAnimationFrame(() =>
    document
      .querySelector(".s4-create-workspace .s4-form-field.has-error")
      ?.scrollIntoView({ block: "center", behavior: "smooth" }),
  );
}

const failedSource = sampleJD.replace("澄川机器人", "方舟机器人");
export function PositionCreatePage() {
  const [params] = useSearchParams();
  const runs = useRuns().filter((r) => !r.position);
  const id = params.get("draft");
  const run = runs.find((r) => r.id === id);
  const navigate = useNavigate();
  if (id && !run)
    return (
      <StateBanner
        title="这份草稿已经处理或不存在"
        action={<Button onClick={() => navigate("/positions")}>返回岗位列表</Button>}
      />
    );
  return (
    <PositionForm
      key={id || params.get("edit") || "new"}
      run={run}
      initial={runs.find((r) => r.id === params.get("edit"))?.source}
    />
  );
}

function PositionForm({ run, initial }) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const view = params.get("view") === "analysis" ? "analysis" : "information";
  const switchView = (value) => setParams({ draft: run.id, view: value }, { replace: true });
  const context = useCompanyContacts();
  const [mode, setMode] = useState(params.get("mode") === "agent" ? "agent" : "manual");
  const [draft, setDraft] = useState(() => run?.form || positionFromDirection());
  const [submitted, setSubmitted] = useState(Boolean(run));
  const [jd, setJd] = useState(initial || "");
  const [jdTouched, setJdTouched] = useState(false);
  const [hints, setHints] = useState(run?.hints || {});
  const changeDraft = (next) => {
    setHints((current) =>
      Object.fromEntries(Object.entries(current).filter(([key]) => next[key] === draft[key])),
    );
    setDraft(next);
  };
  const matching = usePostWriteMatching(
    "position",
    run?.match ? new URLSearchParams({ match: run.match }) : params,
  );

  const [unrecognized, setUnrecognized] = useState("");
  // 补写 JD：字段先填好，JD 随后写好自动填入；只改 JD 和用户采用的字段。
  const jdDraft = useJdDraft(setDraft, run?.jdState);
  const action = useOpportunityAction();
  const readOnly = Boolean(getOpportunityPermission());
  const save = () => {
    if (jdDraft.busy) return;
    setSubmitted(true);
    if (Object.keys(positionFieldErrors(draft, context)).length) {
      if (run) switchView("information");
      return revealFirstError();
    }
    const sources = jdDraft.source
      ? [
          {
            id: "source-" + crypto.randomUUID(),
            kind: "manual",
            label: JD_SOURCE_LABEL,
            content: jdDraft.source,
          },
        ]
      : [];
    action.run(
      "position.create",
      {
        patch: draft,
        sources,
        analysis: run ? { value: analysis, source: run.original, revision: 1 } : null,
      },
      run ? { commandId: run.id } : {},
      (result) => {
        if (run) putRun(run.id, null);
        if (matching.enabled) {
          try {
            runOpportunityCommand("position.match", { id: result.positionId, phase: "start" });
          } catch (error) {
            action.setError(error);
          }
        }
        navigate("/positions/" + result.positionId + (matching.enabled ? "?tab=matching" : ""));
      },
    );
  };
  const parse = () => {
    setJdTouched(true);
    if (readOnly || jdError(jd)) return;
    const source = jd.trim();
    const parsed = readJdInput(source, context.companies);
    if (!parsed.recognized) return setUnrecognized(jd);
    const form = { ...draft, ...parsed.draft };
    if (source === sampleJD) form.skills = ["机器人学习", "模仿学习", "真机部署"];
    let written = { mode: "tidy", jd: form.jd };
    let failure = false;
    if (parsed.mode !== "tidy") {
      try {
        written = writeJd(source);
      } catch {
        failure = "jd";
        written = writeJd(source);
      }
    }
    form.jd = written.jd;
    const id = newRun({
      form,
      source,
      hints: parsed.hints,
      name: form.name,
      company: form.company,
      failure: failure || source === failedSource,
      original: { jd: source },
      analysis: analysisSample(form),
      match: params.get("match"),
      jdState: {
        status: "done",
        mode: written.mode,
        source,
        sourceJd: source,
        aiJd: written.jd,
        questions: written.questions || [],
        note: written.note || "",
      },
    });
    navigate(id);
  };
  const jdMessage =
    (jdTouched ? jdError(jd) : "") || (unrecognized && unrecognized === jd ? UNRECOGNIZED : "");
  const fillExample = (source) => {
    resetJdDemo();
    setUnrecognized("");
    setJdTouched(false);
    setJd(source);
  };
  const fields = (
    <>
      {Object.keys(hints).length > 0 && (
        <StateBanner
          title={
            Object.keys(hints)
              .map((k) => HINT_LABELS[k])
              .join("、") + "待核对"
          }
          tone="warning"
        />
      )}
      <PositionFields
        value={draft}
        onChange={changeDraft}
        errors={action.error?.details?.fields}
        showAllErrors={submitted}
        hints={hints}
        disabled={action.busy || readOnly}
        jdBusy={jdDraft.busy}
        jdFooter={<JdDraftPanel jdDraft={jdDraft} draft={draft} disabled={action.busy || readOnly} />}
      />
      {!run && <PostWriteMatchingOptions {...matching.optionProps} disabled={action.busy || readOnly} />}
    </>
  );
  const submit = (
    <Button tone="primary" disabled={action.busy || readOnly || jdDraft.busy} onClick={save}>
      {action.busy ? "保存中" : "创建岗位"}
    </Button>
  );
  const isReview = run?.status === "待创建";
  const [analysis, setAnalysis] = useState(run?.analysis);
  const snapshot = jdDraft.snapshot;
  useEffect(() => {
    if (!isReview || readOnly || jdDraft.busy || action.busy) return;
    putRun(run.id, {
      form: draft,
      name: draft.name,
      company: draft.company,
      analysis,
      hints,
      jdState: snapshot,
      match: matching.enabled ? "all" : matching.optionProps.unavailable ? "unavailable" : "none",
    });
  }, [draft, analysis, hints, snapshot, matching.enabled, isReview, readOnly]);
  const back = () => navigate("/positions");
  if (run)
    return (
      <div className="s4-detail-page pa-draft">
        <AssetPageHeader
          eyebrow="新建岗位"
          title={isReview ? "核对岗位资料" : "AI 解析 JD"}
          actions={(isReview || run.status !== "分析中") && <Button onClick={back}>返回岗位列表</Button>}
        />
        {!isReview ? (
          <>
            <Progress run={run} back={run.status === "分析中" ? back : null} />
            {run.status !== "分析中" && (
              <FieldGroup
                title="原始 JD"
                action={
                  <Button
                    disabled={readOnly}
                    onClick={() => navigate("/positions/new?mode=agent&edit=" + run.id)}
                  >
                    重新编辑
                  </Button>
                }
              >
                <p className="s4-long-copy">{run.source}</p>
              </FieldGroup>
            )}
          </>
        ) : (
          <>
            <DetailTabs
              tabs={[
                { value: "information", label: "岗位信息" },
                { value: "analysis", label: "招聘分析" },
              ]}
              value={view}
              onChange={switchView}
            />
            {view === "analysis" ? (
              <Report value={analysis} source={run.original} save={setAnalysis} />
            ) : (
              <FieldGroup title="岗位基本资料">
                <div className="s4-create-workspace">{fields}</div>
              </FieldGroup>
            )}
            {action.errorView}
            <footer className="pa-tools">
              <PostWriteMatchingOptions {...matching.optionProps} disabled={action.busy || readOnly} />
              {submit}
            </footer>
          </>
        )}
      </div>
    );
  return (
    <div className="s4-create-page">
      <AssetPageHeader title="新建岗位" actions={<Button onClick={back}>取消</Button>} />
      <div className="s4-create-layout">
        <aside className="s4-create-modes">
          {[
            ["manual", "edit", "手动新建"],
            ["agent", "sparkles", "AI 解析 JD"],
          ].map(([id, icon, label]) => (
            <button
              type="button"
              key={id}
              className={mode === id ? "is-active" : ""}
              onClick={() => setMode(id)}
            >
              <Icon name={icon} />
              <span>
                <b>{label}</b>
              </span>
            </button>
          ))}
        </aside>
        <section className="s4-create-workspace">
          {mode === "manual" ? (
            <>
              <header>
                <h2>岗位资料</h2>
              </header>
              {fields}
              <footer>{submit}</footer>
            </>
          ) : (
            <>
              <header className="pa-title">
                <h2>AI 解析 JD</h2>
                <DraftRecords />
              </header>
              <FormField
                label="岗位 JD 或已知要求"
                required
                span={2}
                error={jdMessage}
                onBlur={() => setJdTouched(true)}
              >
                <TextArea
                  value={jd}
                  onChange={setJd}
                  rows={14}
                  disabled={readOnly}
                  placeholder="粘贴岗位 JD，或写几句已知的要求，例如：视觉算法负责人，上海，做机器人，最好带过团队"
                />
              </FormField>
              <footer>
                <Button icon="sparkles" tone="primary" disabled={readOnly} onClick={parse}>
                  开始解析
                </Button>
              </footer>
              <div className="s4-prototype-examples">
                <p>
                  【原型说明，正式实现不展示】使用虚构资料模拟解析和调研，草稿仅保存在本机浏览器。请勿输入真实资料。
                </p>
                <span>
                  {[
                    { label: "机器人操作负责人", source: sampleJD },
                    ...JD_EXAMPLES,
                    { label: "调研失败", source: failedSource },
                  ].map((item) => (
                    <Button
                      size="sm"
                      key={item.label}
                      disabled={readOnly}
                      onClick={() => fillExample(item.source)}
                    >
                      {item.label}
                    </Button>
                  ))}
                </span>
              </div>
            </>
          )}
          {action.errorView}
        </section>
      </div>
    </div>
  );
}
