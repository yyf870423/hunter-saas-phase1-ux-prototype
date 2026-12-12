import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { AssetPageHeader, Button, FormField, PostWriteMatchingOptions, StateBanner, TextArea } from "./asset-ui";
import { useCompanyContacts } from "./company-contact-store";
import { PositionFields, positionFieldErrors, positionFromDirection, useOpportunityAction } from "./OpportunityComponents";
import { getOpportunityPermission, runOpportunityCommand } from "./opportunity-store";
import { JdDraftPanel, useJdDraft } from "./JdDraftPanel";
import { usePostWriteMatching } from "./usePostWriteMatching";
import { JD_EXAMPLES, JD_SOURCE_LABEL, readJdInput, resetJdDemo } from "./position-jd-draft";

const UNRECOGNIZED = "没看出是什么岗位，请写明岗位方向，例如：视觉算法负责人";

const HINT_LABELS = { location: "工作地点", salary: "年薪范围", experience: "最低工作年限", education: "学历要求" };

function jdError(text) {
  const value = text.trim();
  if (!value) return "请粘贴岗位 JD，或写几句已知的要求";
  if (/^https?:\/\/\S+$/i.test(value)) return "暂时不能读取链接，请粘贴 JD 正文，或写几句已知的要求";
  return /\p{L}{2}/u.test(value) ? "" : UNRECOGNIZED;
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
  const [lastParsed, setLastParsed] = useState({});
  // 解析校验没填入的字段说明；用户改了该字段就不再显示。
  const [hints, setHints] = useState({});
  const changeDraft = (next) => {
    setHints((current) => Object.fromEntries(Object.entries(current).filter(([key]) => next[key] === draft[key])));
    setDraft(next);
  };
  const matching = usePostWriteMatching("position", params);
  const [parsing, setParsing] = useState(false);
  const [unrecognized, setUnrecognized] = useState("");
  // 补写 JD：字段先填好，JD 随后写好自动填入；只改 JD 和用户采用的字段。
  const jdDraft = useJdDraft(setDraft);
  const action = useOpportunityAction();
  const readOnly = Boolean(getOpportunityPermission());
  const save = () => {
    if (jdDraft.busy) return;
    setSubmitted(true);
    if (Object.keys(positionFieldErrors(draft, context)).length) return revealFirstError();
    const sources = jdDraft.source ? [{ id: "source-" + crypto.randomUUID(), kind: "manual", label: JD_SOURCE_LABEL, content: jdDraft.source }] : [];
    action.run("position.create", { patch: draft, sources }, {}, (result) => {
      if (matching.enabled) {
        try { runOpportunityCommand("position.match", { id: result.positionId, phase: "start" }); }
        catch (error) { action.setError(error); }
      }
      navigate("/positions/" + result.positionId + (matching.enabled ? "?tab=matching" : ""));
    });
  };
  // AI 解析 JD：不创建任务，整理结果直接填进“手动新建”的岗位表单，用户核对后再创建。
  const parse = () => {
    setJdTouched(true);
    if (parsing || jdError(jd)) return;
    setParsing(true); action.setError(null);
    window.setTimeout(() => {
      const parsed = readJdInput(jd, context.companies);
      if (!parsed.recognized) { setParsing(false); setUnrecognized(jd); return; }
      // 换一份内容再解析时，清掉上一份带进来的值；用户自己填的保留。
      const blank = positionFromDirection();
      setDraft((current) => ({ ...Object.fromEntries(Object.entries(current).map(([key, value]) => [key, key in lastParsed && value === lastParsed[key] ? blank[key] : value])), ...parsed.draft }));
      setLastParsed(parsed.draft);
      setHints(parsed.hints);
      jdDraft.begin(jd.trim(), parsed.mode);
      setParsing(false);
      setParsedFromJd(true);
      setSubmitted(true);
      setMode("manual");
      revealFirstError();
    }, 900);
  };
  const jdMessage = (jdTouched ? jdError(jd) : "") || (unrecognized && unrecognized === jd ? UNRECOGNIZED : "");
  const fillExample = (source) => { resetJdDemo(); setUnrecognized(""); setJdTouched(false); setJd(source); };
  return <div className="s4-create-page"><AssetPageHeader title="新建岗位" actions={<Button onClick={() => navigate("/positions")}>取消</Button>} />
    <div className="s4-create-layout"><aside className="s4-create-modes">{[["manual", "edit", "手动新建"], ["agent", "sparkles", "AI 解析 JD"]].map(([id, icon, label]) =>
      <button type="button" key={id} className={mode === id ? "is-active" : ""} disabled={parsing} onClick={() => setMode(id)}><Icon name={icon} /><span><b>{label}</b></span></button>)}</aside>
      <section className="s4-create-workspace"><header><h2>{mode === "manual" ? "岗位资料" : "整理岗位资料"}</h2></header>
        {mode === "manual" ? <>
          {parsedFromJd ? <StateBanner icon="sparkles" tone={Object.keys(hints).length ? "warning" : "info"} title="AI 已按你写的内容填好岗位资料"
            description={[jdDraft.status === "writing" ? "岗位 JD 正在补写，写好后自动填入下方。" : jdDraft.waiting(draft) ? `岗位 JD 已写好，下方有 ${jdDraft.waiting(draft)} 处想和你确认。` : "",
              Object.keys(hints).length ? `${Object.keys(hints).map((key) => HINT_LABELS[key]).join("、")}没有通过校验，未填入，请按字段下方说明确认。其余各项也请核对后再创建岗位。` : "请核对每一项，标红的字段需要修改，留空的字段可补充后再创建岗位。"].join("")} /> : null}
          <PositionFields value={draft} onChange={changeDraft} errors={action.error?.details?.fields} showAllErrors={submitted} hints={hints} disabled={action.busy || readOnly}
            jdBusy={jdDraft.busy} jdFooter={<JdDraftPanel jdDraft={jdDraft} draft={draft} disabled={action.busy || readOnly} />} />
          <PostWriteMatchingOptions {...matching.optionProps} disabled={action.busy || readOnly} /><footer><Button tone="primary" disabled={action.busy || readOnly || jdDraft.busy} onClick={save}>{action.busy ? "保存中" : "创建岗位"}</Button></footer></> :
          <><FormField label="岗位 JD 或已知要求" required span={2} error={jdMessage} onBlur={() => setJdTouched(true)}>
            <TextArea value={jd} onChange={setJd} rows={14} disabled={parsing || readOnly} placeholder="粘贴岗位 JD，或写几句已知的要求，例如：视觉算法负责人，上海，做机器人，最好带过团队" /></FormField>
            <footer><Button tone="primary" disabled={parsing || readOnly} onClick={parse}>{parsing ? "解析中" : "确认"}</Button></footer>
            <div className="s4-prototype-examples"><p>【原型说明，正式实现不展示】点一下填入示例，再点“确认”。自己写的内容会套用通用模板，正式产品由 AI 按内容来写。</p>
              <span>{JD_EXAMPLES.map((item) => <Button size="sm" key={item.label} disabled={parsing || readOnly} onClick={() => fillExample(item.source)}>{item.label}</Button>)}</span></div></>}
        {action.errorView}{parsing ? <StateBanner icon="refresh" title="AI 正在整理岗位资料" /> : null}
      </section>
    </div>
  </div>;
}
