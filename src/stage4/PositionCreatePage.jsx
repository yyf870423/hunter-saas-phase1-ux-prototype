import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { AssetPageHeader, Button, FormField, PostWriteMatchingOptions, StateBanner, TextArea } from "./asset-ui";
import { useCompanyContacts } from "./company-contact-store";
import { PositionFields, positionFieldErrors, positionFromDirection, useOpportunityAction } from "./OpportunityComponents";
import { getOpportunityPermission, runOpportunityCommand } from "./opportunity-store";
import { draftFromJd } from "./position-jd-parse";

const JD_MIN_LENGTH = 20;

function jdError(text) {
  const value = text.trim();
  if (!value) return "请粘贴岗位 JD";
  return value.length < JD_MIN_LENGTH ? "岗位 JD 内容太少，请粘贴完整的岗位职责和任职要求" : "";
}

// 出现错误后把第一个标红的字段滚到视野中间。
function revealFirstError() {
  requestAnimationFrame(() => document.querySelector(".s4-create-workspace .s4-form-field.has-error")?.scrollIntoView({ block: "center", behavior: "smooth" }));
}

export function PositionCreatePage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const context = useCompanyContacts();
  const [mode, setMode] = useState("manual");
  const [draft, setDraft] = useState(() => positionFromDirection());
  const [submitted, setSubmitted] = useState(false);
  const [jd, setJd] = useState("");
  const [jdTouched, setJdTouched] = useState(false);
  const [parsedFromJd, setParsedFromJd] = useState(false);
  const [match, setMatch] = useState(params.get("match") === "all");
  const [parsing, setParsing] = useState(false);
  const action = useOpportunityAction();
  const readOnly = Boolean(getOpportunityPermission());
  const save = () => {
    setSubmitted(true);
    if (Object.keys(positionFieldErrors(draft, context)).length) return revealFirstError();
    action.run("position.create", { patch: draft }, {}, (result) => {
      if (match) {
        try { runOpportunityCommand("position.match", { id: result.positionId, phase: "start" }); }
        catch (error) { action.setError(error); }
      }
      navigate("/positions/" + result.positionId);
    });
  };
  // AI 解析 JD：不创建任务，整理结果直接填进“手动新建”的岗位表单，用户核对后再创建。
  const parse = () => {
    setJdTouched(true);
    if (parsing || jdError(jd)) return;
    setParsing(true); action.setError(null);
    window.setTimeout(() => {
      setDraft((current) => ({ ...current, ...draftFromJd(jd, context.companies) }));
      setParsing(false);
      setParsedFromJd(true);
      setSubmitted(true);
      setMode("manual");
      revealFirstError();
    }, 900);
  };
  const jdMessage = jdTouched ? jdError(jd) : "";
  return <div className="s4-create-page"><AssetPageHeader title="新建岗位" actions={<Button onClick={() => navigate("/positions")}>取消</Button>} />
    <div className="s4-create-layout"><aside className="s4-create-modes">{[["manual", "edit", "手动新建"], ["agent", "sparkles", "AI 解析 JD"]].map(([id, icon, label]) =>
      <button type="button" key={id} className={mode === id ? "is-active" : ""} disabled={parsing} onClick={() => setMode(id)}><Icon name={icon} /><span><b>{label}</b></span></button>)}</aside>
      <section className="s4-create-workspace"><header><h2>{mode === "manual" ? "岗位资料" : "整理岗位资料"}</h2></header>
        {mode === "manual" ? <>
          {parsedFromJd ? <StateBanner icon="sparkles" title="AI 已按 JD 填好岗位资料" description="请核对每一项，标红的字段需要修改，留空的字段可补充后再创建岗位。" /> : null}
          <PositionFields value={draft} onChange={setDraft} errors={action.error?.details?.fields} showAllErrors={submitted} disabled={action.busy || readOnly} />
          <PostWriteMatchingOptions entityType="position" enabled={match} onEnabledChange={setMatch} disabled={action.busy || readOnly} /><footer><Button tone="primary" disabled={action.busy || readOnly} onClick={save}>{action.busy ? "保存中" : "创建岗位"}</Button></footer></> :
          <><FormField label="岗位 JD" required span={2} error={jdMessage} onBlur={() => setJdTouched(true)}>
            <TextArea value={jd} onChange={setJd} rows={14} disabled={parsing || readOnly} placeholder="粘贴完整岗位 JD，可包含岗位名称、公司、地点、薪资、职责与要求" /></FormField>
            <footer><Button tone="primary" disabled={parsing || readOnly} onClick={parse}>{parsing ? "解析中" : "确认"}</Button></footer></>}
        {action.errorView}{parsing ? <StateBanner icon="refresh" title="AI 正在整理岗位资料" /> : null}
      </section>
    </div>
  </div>;
}
