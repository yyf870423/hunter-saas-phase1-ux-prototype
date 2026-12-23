import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  AssetPageHeader,
  Button,
  CustomCheckbox,
  StepProgress,
  DetailTabs,
  EntitySelect,
  FieldGroup,
  FormField,
  Modal,
  SelectMenu,
  StateBanner,
  TextArea,
  TextInput,
  useToast,
} from "../asset-ui";
import { IndustryCascade } from "../CandidateFilters";
import { useCompanyContacts } from "../company-contact-store";
import { useOpportunityState } from "../opportunity-store";
import { samples, sampleReport, liveCompanies, companyByName, normalize } from "./samples";
import {
  stamp,
  historyOf,
  planGroups,
  writeResearch,
  existingJob,
  matchContact,
  ownerId,
} from "./adoption";
import { ResearchContacts, ResearchSelections } from "./ResearchSelections";
import { RelationSuggestions } from "./ResearchPeople";
import { enqueue,runRoute,rememberStep } from "./researchRuns";
import "./company-research.css";

const targets = { "xinglan.example": samples.group.name, "chengchuan.example": samples.single.name };
const fmt = (value) => (Array.isArray(value) ? value.join("、") : value || "未填写");

export function CompanyResearch({ company, close, draft, setDraft }) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const state = useCompanyContacts();
  const records = liveCompanies(state);
  const scenario = params.get("state");
  const [text, setText] = useState(company?.name || draft?.name || "");
  const [focus, setFocus] = useState(draft?.focus || params.get("focus") || "");
  const [error, setError] = useState("");
  const host = text
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\/(www\.)?/, "")
    .split("/")[0];
  const name = targets[host] || text.trim();
  const existing = !company && companyByName(records, name);
  const ambiguous = !company && name === "星澜";
  const start = () => {
    setError("");
    setDraft?.({ name: text, focus });
    try {
      const report=sampleReport(name,focus,company,records,scenario);
      enqueue(report,company?.id,scenario);
      navigate(runRoute({id:report.id,companyId:company?.id})+(scenario?"&state="+scenario:""));
    } catch(e) { setError(e.message) }
  };
  const form = (
    <>
      <header>
        <h2>{company ? "更新调研" : "AI 调研"}</h2>
        <p>从公开资料了解公司、招聘需求和招聘联系人。</p>
      </header>
      <div className="s4-form-grid">
        <FormField label={company ? "公司名称" : "公司名称或官网"} required span={2}>
          <TextInput
            ariaLabel="公司名称或官网"
            value={text}
            onChange={setText}
            disabled={Boolean(company)}
            placeholder="例如：澄川机器人"
          />
        </FormField>
        <FormField label="调研要求" span={2}>
          <TextArea
            rows={5}
            value={focus}
            onChange={setFocus}
            placeholder="例如：重点看近一个月上海运动控制团队的在招岗位、用人经理和招聘渠道。"
          />
        </FormField>
      </div>
      {ambiguous && (
        <FieldGroup title="请确认调研对象">
          {[samples.group.name, "星澜机器人"].map((n) => (
            <div className="cr-row" key={n}>
              <strong className="cr-copy">{n}</strong>
              <Button onClick={() => setText(n)}>选择</Button>
            </div>
          ))}
        </FieldGroup>
      )}
      {existing && (
        <StateBanner
          title={existing.name + " 已在公司库中"}
          action={<Button onClick={() => navigate("/companies/" + existing.id)}>查看公司</Button>}
        />
      )}
      {error && <StateBanner title={error} tone="warning" />}
      <footer>
            {company && <Button onClick={close}>取消</Button>}
            <Button
              tone="primary"
              icon="sparkles"
              disabled={!name || ambiguous || ["limited", "permission-limited"].includes(scenario)}
              onClick={
                existing
                  ? () =>
                      navigate(
                        "/companies/" +
                          existing.id +
                          "?research=new&focus=" +
                          encodeURIComponent(focus),
                      )
                  : start
              }
            >
              {existing ? "更新调研" : error ? "重试" : "开始调研"}
            </Button>
      </footer>
    </>
  );
  return company ? (
    <div className="s4-create-page cr-update-page">
      <AssetPageHeader
        eyebrow="公司"
        title={company.name}
        actions={<Button onClick={close}>返回公司</Button>}
      />
      <section className="s4-create-workspace cr-entry">{form}</section>
    </div>
  ) : (
    form
  );
}

export function ResearchHistory({ company, open }) {
  const history = historyOf(company);
  if (!history.length) return null;
  return (
    <FieldGroup title="公司调研" className="cr-history">
      {history.map((r) => {
        const saved = r.jobs.filter((j) => r.receipts[j.id]).length;
        return (
          <div key={r.id} className="cr-row">
            <div className="cr-copy">
              <strong>
                {stamp(r.at)} · {r.focus || "综合调研"}
              </strong>
              <small>
                {r.jobs.length} 条招聘需求，已采纳 {saved} 条 · {r.contacts.length} 位招聘联系人，已采纳{" "}
                {r.contacts.filter((c) => r.receipts[c.id]).length} 位
              </small>
            </div>
            <Button onClick={() => open(r)}>查看调研结果</Button>
          </div>
        );
      })}
    </FieldGroup>
  );
}

const profileGroups = [
  ["公司基本资料", [["name","公司名称"],["website","官网"],["location","总部与主要地点"],["industries","行业"],["aliases","同主体别名"]]],
  ["公司与业务", [["intro","公司简介"],["valueChain","产业链定位"],["financing","融资、上市与市值"],["bases","基地与业务"]]],
  ["招聘与人才吸引", [["advantages","公司优势与人才吸引点"],["benefits","一般薪资与福利"],["interview","一般面试流程"],["requirements","其他招聘要求"]]],
];
function CompanyMatch({match, fields, canUse, close, correct, useCompany}) {
  const sameName=normalize(match.name)===normalize(fields.name);
  const alias=match.aliases?.some(a=>normalize(a)===normalize(fields.name));
  const reason=sameName?"公司库里已有同名公司":alias?"这个名称是已有公司的别名":"这个名称与已有公司的官网相同";
  return <Modal open title="核对已有公司" close={close}
    description={reason+(canUse?"，请核对是否为同一家公司。":"，请使用不同的公司名称。")}
    footer={<>
      <Button tone={canUse?"secondary":"primary"} onClick={correct}>{canUse?"不是同一家，修改名称":"修改名称"}</Button>
      {canUse && <Button tone="primary" onClick={useCompany}>使用已有公司</Button>}
    </>}>
    <div className="s4-detail-stack">
      {[[match,"已有公司"],[fields,"本次填写"]].map(([item,label])=>
        <div className="cr-copy" key={label}>
          <small>{label}</small>
          <strong>{item.name}</strong>
          <span className="s1-modal-copy">官网：{fmt(item.website)} · 所在地：{fmt(item.location)}</span>
          {item===match && alias && <small>已确认别名：{fields.name}</small>}
        </div>)}
      <p className="cr-note">{canUse?"使用已有公司后，保留本次调研，下一步由你选择要更新的资料。":
        "本次调研已归入其他公司，不能通过改名合并档案。"}</p>
    </div>
  </Modal>;
}

function Profile({ report, company, fields, edit, changed, select, disabled, revisit, candidate }) {
  const visible = report.fields;
  const diffs = visible.filter(
    (f) => f.key!=="name" && fmt(company?.[f.key]) !== fmt(candidate?.[f.key] ?? f.value) && !report.receipts[f.key],
  );
  const [changesOnly, setChangesOnly] = useState(false);
  const [proof, setProof] = useState(null);
  const trigger = useRef(null);
  const closeProof = () => {
    setProof(null);
    trigger.current?.focus({preventScroll:true});
  };
  const filtered = company && changesOnly && diffs.length>0;
  return <div className="s4-detail-stack cr-profile-review">
    {company && !disabled && diffs.length > 0 && <div className="cr-line">
      <strong>资料变化 · {diffs.length}</strong>
      <CustomCheckbox label="只看变化" checked={filtered} onChange={()=>setChangesOnly(!changesOnly)} />
    </div>}
    {profileGroups.map(([title, columns])=>{
      const shown = filtered ? columns.filter(([key])=>diffs.some(f=>f.key===key)) : columns;
      if (!shown.length) return null;
      return <FieldGroup title={title} key={title}>
        <div className="s4-form-grid">
        {shown.map(([key,label]) => {
          const row=visible.find(f=>f.key===key);
          if (!row?.value?.length && !(row && revisit)) {
            const prior=company?.[key];
            return <FormField key={key} label={label}>
              {prior?.length ? <><p className="s4-long-copy">{fmt(prior)}</p>
                <small className="cr-origin">{key==="name"?"当前档案":"当前档案 · 本次未取得新依据"}</small></>
                : <small className="cr-note">本次未查到</small>}
            </FormField>;
          }
          const { value, source, date } = row;
          const receipt=report.receipts[key];
          const adopted=receipt && (Object.hasOwn(receipt,"value") ? receipt.value : company?.[key]);
          const archived=receipt || (company && key==="name");
          const display=receipt ? adopted : archived ? company[key] : value;
          const long = !["name", "location", "industries", "website"].includes(key);
          const compare=!!company && diffs.includes(row);
          const enabled = (!company || revisit || compare) && !disabled;
          const status = receipt && !changed.includes(key) ? "已采纳" :
            archived && !enabled ? "当前档案" : disabled && compare ? "未采纳" : "";
          const evidence = report.empty || !source ? [] : row.evidence ?? [{source,date,excerpt:fmt(value)}];
          const action = <span className="cr-line cr-origin">
            {status && <span>{status}</span>}
            {evidence.length ? <button type="button" className="s4-inline-link is-control is-compact"
              aria-haspopup="dialog" onClick={event=>{
                trigger.current=event.currentTarget;
                setProof({label,evidence});
              }}>查看依据（{evidence.length}）</button> : report.empty ? "本次输入" : null}
          </span>;
          return (
            <FormField key={key} label={label} action={action} required={key === "name"} span={long ? 2 : 1}>
              {!disabled && !company && key === "aliases" && (
                <CustomCheckbox
                  label="确认是同一家公司"
                  checked={changed.includes(key)}
                  onChange={() => select(key)}
                />
              )}
              {compare && enabled && (
                <div className="cr-line cr-before">
                  <CustomCheckbox
                    checked={changed.includes(key)}
                    onChange={() => select(key)}
                    label={"更新" + label}
                  />
                  <small>当前：{fmt(company[key])}</small>
                </div>
              )}
              <div className="cr-field-value" data-field={key}>
                {!enabled ? (
                  <>
                    <p className="s4-long-copy">{fmt(display)}</p>
                    {company && fmt(company[key])!==fmt(display) && <small className="cr-origin">当前档案：{fmt(company[key])}</small>}
                    {archived && fmt(display)!==fmt(value) && <small className="cr-origin">原调研：{fmt(value)}</small>}
                  </>
                ) : key === "aliases" ? (
                  <SelectMenu
                    label="确认同主体别名"
                    value={fields[key]}
                    options={value}
                    multiple
                    searchable
                    creatable
                    onChange={(v) => edit(key, v)}
                  />
                ) : key === "industries" ? (
                  <IndustryCascade value={fields[key]} onChange={(v) => edit(key, v)} />
                ) : long ? (
                  <TextArea ariaLabel={label} value={fields[key]} onChange={(v) => edit(key, v)} rows={key === "valueChain" ? 5 : 3} />
                ) : (
                  <TextInput ariaLabel={label} value={fields[key]} onChange={(v) => edit(key, v)} />
                )}
                {enabled && fmt(fields[key])!==fmt(value) && <small className="cr-origin">原调研：{fmt(value)}</small>}
              </div>
            </FormField>
          );
        })}
        </div>
      </FieldGroup>;
    })}
    {proof && <Modal open title={proof.label+" · 调研依据（"+proof.evidence.length+"）"}
      close={closeProof} isolateEscape>
      <div className="cr-profile-evidence" tabIndex={0} ref={el=>el?.focus({preventScroll:true})}>
        {proof.evidence.map((entry,i)=>
          <article key={i} className="cr-row">
            <div className="cr-copy">
              <strong>{entry.source}</strong>
              <small>{entry.date || "日期不明"} · {entry.summary ? "检索摘要" : "已读正文"}</small>
              <p className="s1-modal-copy">{entry.excerpt}</p>
            </div>
          </article>)}
      </div>
    </Modal>}
  </div>;
}

export function ResearchReview({report: input, company: initial, section, inProgress, close,
  mode, limited, onTab, onResume, onEdit, onCancel}) {
  const browsing=mode==="browse";
  const supplement=mode==="supplement";
  const state = useCompanyContacts();
  const { opportunities: ops } = useOpportunityState();
  const navigate = useNavigate();
  const notify = useToast();
  const [params] = useSearchParams();
  const {state:entry}=useLocation();
  // Freeze the version being reviewed until this step receives its save receipt.
  const [existing] = useState(initial);
  const [linkChoice,setLinkChoice]=useState(null);
  const [reviewMatch,setReviewMatch]=useState(false);
  const company=existing || linkChoice?.company;
  const revisit=!!existing && mode==="flow" && inProgress;
  const [raw] = useState(input);
  const savedJobs = raw.jobs.filter(j=>raw.receipts[j.id]).length;
  const savedContacts = raw.contacts.filter(c=>raw.receipts[c.id]).length;
  const steps = [
    {value:"profile",label:"公司资料",detail:company?"已建档":"待建档"},
    ...(raw.jobs.length ? [{value:"jobs",label:"招聘需求",
      detail:savedJobs ? "已保存 "+savedJobs+" / "+raw.jobs.length+" 条" : raw.jobs.length+" 条"}] : []),
    ...(raw.contacts.length || raw.channel ? [{value:"contacts",label:"招聘联系人",
      detail:savedContacts ? "已保存 "+savedContacts+" / "+raw.contacts.length+" 位" : raw.contacts.length+" 位"}] : []),
    ...(raw.relations.length ? [{value:"units",label:"关联企业",detail:raw.relations.length+" 家"}] : []),
  ];
  const [tab]=useState(()=>steps.find(s=>s.value===section)?.value || "profile");
  const index=steps.findIndex(s=>s.value===tab);
  const next=!supplement && steps[index+1];
  const [declined,setDeclined]=useState(false);
  const [switchTo,setSwitchTo]=useState(null);
  const draftKey=(supplement?"cr-extra:":"cr-step:")+raw.id+":"+tab;
  const pendingKey=supplement?draftKey+":pending":"cr-pending:"+raw.id;
  const [savedChoice] = useState(()=>{
    if(browsing)return {};
    const draft=JSON.parse(sessionStorage.getItem(draftKey)||"{}");
    return draft.version===existing?.updatedAt ? draft : {};
  });
  useEffect(() => {
    const target=tab==="jobs"&&params.get("job")&&document.getElementById("cr-job-"+params.get("job"));
    if(target)target.scrollIntoView({block:"center"});
    else window.scrollTo(0, 0);
  }, [tab,params]);
  const [chosen, setChosen] = useState(savedChoice.chosen ?? []);
  const [decisions, setDecisions] = useState(savedChoice.decisions ?? {});
  const decide = (id, decision) => {
    setDecisions({ ...decisions, [id]: decision });
    setChosen((prev) =>
      decision === "different" ? [...new Set([...prev, id])] : prev.filter((item) => item !== id),
    );
  };
  const [links, setLinks] = useState(savedChoice.links ?? company?.relatedIds ?? []);
  const [fields, setFields] = useState(() =>
    savedChoice.fields ?? Object.fromEntries(raw.fields.map(({key,value}) => [
      key, revisit && (raw.receipts[key] || key==="name") ? (company[key] ?? value) : value,
    ])),
  );
  const [changed, setChanged] = useState(
    savedChoice.changed ?? (browsing || company || tab!=="profile" ? [] : Object.keys(fields).filter((k) => k !== "aliases")),
  );
  const [names, setNames] = useState(savedChoice.names ?? {});
  const [targets, setTargets] = useState(savedChoice.targets ?? {});
  const [moves, setMoves] = useState(savedChoice.moves ?? {});
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState("");
  const [unknown, setUnknown] = useState(()=>!browsing && JSON.parse(sessionStorage.getItem(pendingKey)||"null"));
  const [binding, setBinding] = useState(savedChoice.binding ?? "");
  const [assignments, setAssignments] = useState(savedChoice.assignments ?? {});
  const [assignment, setAssignment] = useState(null);
  useEffect(()=>{
    if(browsing)return;
    // Reloading an unconfirmed match returns to the new-company draft, never a silent merge.
    const draft=linkChoice ? {fields:{...fields,name:linkChoice.fields.name},changed:linkChoice.changed} :
      {version:existing?.updatedAt,tab,chosen,decisions,links,fields,changed,names,targets,moves,binding,assignments};
    sessionStorage.setItem(draftKey,JSON.stringify(draft));
  },[draftKey,tab,chosen,decisions,links,fields,changed,names,targets,moves,binding,assignments,linkChoice,browsing]);
  const records = liveCompanies(state);
  const conflict=tab==="profile" && !browsing && !linkChoice && (!existing || changed.includes("name")) &&
    fields.name?.trim() && companyByName(records.filter(r=>r.id!==existing?.id),fields.name);
  function focusName(){
    setReviewMatch(false);
    requestAnimationFrame(()=>{
      const input=document.querySelector('.cr-profile-review input[aria-label="公司名称"]');
      input?.scrollIntoView({block:"center"});
      input?.focus();
      input?.select();
    });
  }
  function useMatch(){
    setLinkChoice({company:conflict,fields,changed});
    setFields({...fields,name:conflict.name});
    setChanged([]);
    setReviewMatch(false);
    setError("");
    window.scrollTo(0,0);
  }
  function undoMatch(){
    setFields({...fields,name:linkChoice.fields.name});
    setChanged(linkChoice.changed);
    setLinkChoice(null);
    setError("");
    focusName();
  }
  const jobs = raw.jobs.map((job) => {
    const receipt = raw.receipts[job.id];
    if(receipt?.team)job={...job,team:receipt.team};
    if (!job.needsOwner) return job;
    if(receipt && receipt.companyId===company?.id)return {...job,owner:raw.name};
    const owner = receipt
      ? records.find((r) => r.id === receipt.companyId)?.name || "原公司不可用"
      : assignments[job.id] || "";
    return { ...job, owner };
  });
  const owners = new Set(
    [...jobs, ...raw.contacts].filter((j) => chosen.includes(j.id)).map((j) => j.owner),
  );
  const units = raw.relations.map((r) => ({ ...r, id: r.id || companyByName(records, r.name)?.id }));
  const unbound = units.find((r) => !r.id && owners.has(r.name));
  const report = { ...raw, jobs, relations: units.map((r) => (r === unbound ? { ...r, id: binding } : r)) };
  const assignOwner = (batch, owner) => {
    if (disabled || batch.some(j=>!j.needsOwner || report.receipts[j.id])) return;
    const ids = new Set(batch.map(j=>j.id));
    const accepted = owner ? batch.filter(j=>!existingJob(j, ownerId(report,owner,company),ops)) : [];
    const change = value=>Object.fromEntries(batch.map(j=>[j.id,value]));
    setAssignments({ ...assignments, ...change(owner) });
    setDecisions({ ...decisions, ...change(null) });
    setMoves({ ...moves, ...change("") });
    setChosen(prev=>[...prev.filter(id=>!ids.has(id)),...accepted.map(j=>j.id)]);
    if (owner && accepted.length<batch.length) notify("相似需求未自动选中，请先比对已有记录。");
  };
  const writing = useRef(false);
  const scenario = params.get("state");
  const disabled = browsing || limited || !!unknown;
  const primaryName=company?.name || fields.name || raw.name;
  const reuse = [...report.jobs, ...report.contacts]
    .filter((row) => decisions[row.id] === "same")
    .map((row) => {
      const id = ownerId(report, row.owner, company);
      const existing = row.title ? existingJob(row, id, ops) : matchContact(row, id, state.contacts);
      return { row, id: existing?.id, label: existing?.title || existing?.name };
    });
  const grouped = {
    ...report,
    jobs: report.jobs.map((j) =>
      decisions[j.id] === "different"
        ? { ...j, team: j.title + " · 新一轮招聘" }
        : moves[j.id]
          ? { ...j, team: moves[j.id] }
          : j,
    ),
  };
  const groups = planGroups(grouped, chosen, names, targets, ops, company);
  const selected = groups.filter((g) => g.selected.length);
  const reusedJobs=reuse.filter(({row})=>row.title);
  const totals=new Set([
    ...selected.map(g=>g.into==="new"?g.key:g.into),
    ...reusedJobs.map(item=>item.id),
  ]).size;
  const jobCount=report.jobs.filter(j=>chosen.includes(j.id)).length + reusedJobs.length;
  const pickContacts = report.contacts.filter((c) => chosen.includes(c.id));
  const dirtyLinks = tab==="units" && [...links].sort().join() !== [...(company?.relatedIds || [])].sort().join();
  const dirty = Boolean(linkChoice || changed.length || dirtyLinks || chosen.length || reuse.length);
  const toggle = (setter, key) =>
    setter((prev) => (prev.includes(key) ? prev.filter((id) => id !== key) : [...prev, key]));
  const writingStep=tab==="jobs"?"需求":tab==="contacts"?"联系人":tab==="units"?"关联":company?"资料":"公司";
  const emptyOption=tab==="jobs" && !savedJobs ? "本次不添加招聘需求" :
    tab==="contacts" && raw.contacts.length && !savedContacts ? "本次不添加联系人" : "";
  useEffect(()=>{if(dirty)setDeclined(false);},[dirty]);
  const openStep=(target,record=company)=>{
    if(!record)return;
    const query=new URLSearchParams(params);
    query.set("section",target);
    query.delete("job");
    query.delete("mode");
    query.set("tab","history");
    navigate("/companies/"+record.id+"?"+query,{replace:true,state:entry});
  };
  function previous(){
    if(index===0||disabled)return;
    if(dirty)setSwitchTo(steps[index-1].value);
    else finish(company,raw,null,steps[index-1].value);
  }
  function confirmUnchanged(){
    if(disabled||dirty||!company||(emptyOption&&!declined))return;
    finish(company,raw,null,next?.value||null);
  }
  function leave(){
    rememberStep(raw,company?.id,tab);
    navigate("/companies");
  }
  const finish = (saved,report,error,target) => {
    const step=error?tab:target;
    rememberStep(report,saved.id,step);
    if(error)notify("部分资料已保存："+error,"error");
    if(step) {
      openStep(step,saved);
      return;
    }
    const applied=report.jobs.map(j=>report.receipts[j.id]).filter(Boolean);
    const linked=report.relations.some(r=>r.id && saved.relatedIds?.includes(r.id));
    const outside=applied.some(r=>r.companyId!==saved.id&&!saved.relatedIds?.includes(r.companyId));
    const destination=outside?"history":applied.length?"recruiting":
      report.contacts.some(c=>report.receipts[c.id])?"contacts":tab==="units"?"units":"profile";
    navigate("/companies/"+saved.id+"?tab="+destination+(linked?"&scope=related":""),{replace:true});
    window.scrollTo(0,0);
  };
  function received({saved,error,target}){
    const updated=historyOf(saved).find(item=>item.id===raw.id);
    sessionStorage.removeItem(draftKey);
    sessionStorage.removeItem(pendingKey);
    if(supplement){
      rememberStep(updated,saved.id,null);
      if(error)notify("部分资料已保存："+error,"error");
      else notify(writingStep+"已保存");
      onCancel();
      return;
    }
    if(!error && !target)notify(company?writingStep+"已保存":"公司已创建");
    finish(saved,updated,error,target);
  }
  const save = (target) => {
    if (writing.current || disabled || !dirty) return;
    writing.current = true;
    try {
      if (scenario === "conflict") throw Error("公司已在其他页面更新，请重新核对公司资料。");
      const result = writeResearch({
        company,report,fields,changed,chosen,groups,reuse,decisions,
        links: tab==="units" ? links : undefined,
        contacts: state.contacts,
      });
      setConfirm(false);
      const receipt={...result,target};
      if (scenario === "unknown"){
        sessionStorage.setItem(pendingKey,JSON.stringify(receipt));
        setUnknown(receipt);
      } else received(receipt);
    } catch (e) {
      setError(e.message);
      writing.current = false;
    }
  };
  const common = {
    report,
    company,
    chosen,
    decide,
    decisions,
    toggle: (key) => toggle(setChosen, key),
    disabled,
    readOnly:browsing,
    primaryName,
  };

  const pending=jobs.filter(j=>!j.owner).length;
  const unfiled=jobs.filter(j=>!j.owner && !raw.receipts[j.id] && chosen.includes(j.id));

  const counts={jobs:jobs.length,contacts:raw.contacts.length,units:units.length};
  const summary = [
    jobCount ? "累计已选 "+jobCount+" 条需求 · "+totals+" 条机会" : "",
    pickContacts.length ? pickContacts.length+" 位联系人" : "",
    reuse.length ? "关联已有 "+reuse.length+" 项" : "",
    dirtyLinks ? "更新企业关联" : ""
  ].filter(Boolean).join(" · ");
  return (
    <div className={"s4-detail-page cr-review"+(tab==="jobs"?" cr-job-review":"")}>
      <AssetPageHeader
        eyebrow={supplement ? "补选招聘需求" : company ? "公司调研记录" : "新建公司"}
        title={primaryName + " · 调研结果"}
        description={stamp(report.at) + "  " + (report.focus || "综合调研")}
        actions={!supplement && <div className="cr-line">
          {entry?.fromOpportunity && <Button disabled={!!unknown} onClick={()=>navigate("/opportunities/"+entry.fromOpportunity)}>返回招聘需求</Button>}
          {browsing && onResume && <Button tone="primary" onClick={onResume}>继续处理</Button>}
          {!browsing && inProgress ? <Button disabled={!!unknown} onClick={leave}>稍后继续</Button> :
            existing ? <Button disabled={!!unknown} onClick={()=>close(raw)}>返回公司</Button> :
            browsing ? <Button onClick={()=>navigate("/companies")}>返回公司列表</Button> :
            <Button disabled={!!unknown} onClick={()=>close(raw)}>返回修改</Button>}
        </div>}
      />
      <div className="cr-summary">
        <div className="cr-copy"><strong>{jobs.length ? "发现 "+jobs.length+" 条招聘线索" : "未找到公开招聘需求"}</strong>
          <small>已保存 {savedJobs} 条{pending>0?" · 待归档 "+pending+" 条":""} · 找到 {raw.contacts.length} 位招聘联系人</small>
        </div>
      </div>
      {company && report.at.slice(0, 10) !== new Date().toISOString().slice(0, 10) && (
        <StateBanner title="以下为当时的公开调研结果，当前招聘状态需重新确认。" />
      )}
      {report.partial && (
        <StateBanner tone="warning" title="一条行业报道未能读取，以下结果来自其他公开来源。" />
      )}
      {report.empty && <StateBanner tone="warning" title="未取得可用的公开资料，请核对名称或官网。" />}
      {limited && <StateBanner title="仅可查看本次调研" />}
      {browsing ? <DetailTabs tabs={steps.map(({value,label})=>({value,label,count:counts[value]}))} value={tab} onChange={onTab}/> :
        !supplement && <StepProgress label="调研结果处理进度" steps={steps} value={tab}/>}
      {switchTo && <Modal open title="本步有未保存的内容" close={()=>setSwitchTo(null)}
        footer={<>
          <Button onClick={()=>setSwitchTo(null)}>继续编辑</Button>
          <Button onClick={()=>{sessionStorage.removeItem(draftKey);finish(company,raw,null,switchTo);}}>放弃本步并返回</Button>
        </>}>
        <p className="s1-modal-copy">已保存的内容不会改变。</p>
      </Modal>}
      {tab === "profile" && (
        <>
          {linkChoice && <StateBanner title={"使用已有公司："+company.name}
            description="只更新勾选的资料，其他字段保留原值。"
            action={<Button disabled={!!unknown} size="sm" onClick={undoMatch}>重新核对</Button>}/>}
          <Profile
            key={company?.id||"new"}
            revisit={revisit}
            candidate={linkChoice?.fields}
            report={report}
            company={company}
            fields={fields}
            disabled={disabled}
            changed={changed}
            select={(key) => toggle(setChanged, key)}
            edit={(key, value) => {
              setFields({ ...fields, [key]: value });
              if(company){
                setChanged(prev=>fmt(company[key])===fmt(value) ? prev.filter(k=>k!==key) :
                  prev.includes(key)?prev:[...prev,key]);
              }
              if(key==="name")setError("");
            }}
          />
        </>
      )}
      {tab==="units" && units.length > 0 && (
            <RelationSuggestions
              relations={units}
              links={links}
              setLinks={setLinks}
              readOnly={browsing}
              disabled={disabled}
            />
      )}
      {tab === "jobs" && (
        <ResearchSelections
          {...common}
          groups={groups}
          onAddJobs={browsing?onEdit:null}
          supplement={supplement}
          ops={ops}
          assignOwner={assignOwner}
          assignment={assignment}
          setAssignment={setAssignment}
          selectBatch={(ids,check)=>setChosen(prev=>[...prev.filter(id=>!ids.includes(id)),...(check?ids:[])])}
          setGroupName={(key, value) => setNames({ ...names, [key]: value })}
          setTarget={(key, id) => setTargets({ ...targets, [key]: id })}
          move={(id, team) => setMoves({ ...moves, [id]: team })}
        />
      )}
      {tab === "contacts" && <ResearchContacts {...common} contacts={state.contacts} />}
      {reviewMatch && conflict && <CompanyMatch match={conflict} fields={fields} canUse={!existing}
        close={()=>setReviewMatch(false)} correct={focusName} useCompany={useMatch}/>}
      {error && !confirm && <StateBanner title={error} tone="danger"/>}
      {(!disabled||unknown) && <div className="cr-bar">
        {unknown ? <>
          <strong>保存结果待核对</strong>
          <Button tone="primary" onClick={() => received(unknown)}>核对本次保存</Button>
        </> : <>
          <div className="cr-copy">
            {!supplement && !dirty && emptyOption ?
              <CustomCheckbox checked={declined} label={emptyOption} onChange={()=>setDeclined(!declined)}/> :
            <strong>{conflict?"公司库中已有「"+conflict.name+"」" : !company?"待保存公司资料":
              unfiled.length ? "已选 "+jobCount+" 条 · "+unfiled.length+" 条待归档" :
              summary || (changed.length ? "更新 "+changed.length+" 项资料" :
              tab==="profile" ? "保留当前资料" : tab==="jobs" ? "已保存 " + savedJobs + " 条需求" :
              tab==="contacts" ? "已保存 " + savedContacts + " 位联系人" : "未更改关联")}</strong>}
            {next && !conflict && !unfiled.length && <small>下一步：{next.label}</small>}
          </div>
          <div className="cr-line">
            {supplement ? <Button onClick={()=>{sessionStorage.removeItem(draftKey);onCancel();}}>取消</Button> :
              index>0 && <Button onClick={previous}>上一步</Button>}
            {conflict ? <Button tone="primary" onClick={()=>setReviewMatch(true)}>核对已有公司</Button> :
              unfiled.length ? <Button tone="primary" onClick={()=>setAssignment({batch:unfiled,owner:""})}>选择归档公司</Button> :
              dirty || supplement ? <Button tone="primary" disabled={!dirty||(tab==="profile"&&!fields.name.trim())} onClick={()=>{
                setError("");
                if(tab==="jobs" || unbound) setConfirm(true);
                else save(next?.value||null);
              }}>
              {tab==="jobs"?"保存所选需求":"保存"+(linkChoice&&!changed.length?"调研记录":writingStep)+(next?"并继续":index?"并完成":"")}
            </Button> : <Button tone="primary" disabled={!!emptyOption&&!declined} onClick={confirmUnchanged}>
              {tab==="profile" && next ? "确认资料并继续" : next?"确认并继续":"确认并完成"}
            </Button>}
          </div>
        </>}
      </div>}
      {confirm && (
        <Modal
          title={tab==="jobs"?"确认保存招聘需求":"确认联系人归属"}
          open
          close={() => setConfirm(false)}
          footer={
            <>
              <Button onClick={() => setConfirm(false)}>返回核对</Button>
              {!supplement && tab==="jobs" && <Button disabled={Boolean(unbound && !binding)} onClick={()=>save(tab)}>
                保存并留在本步
              </Button>}
              <Button tone="primary" onClick={()=>save(next?.value||null)} disabled={Boolean(unbound && !binding)}>
                {supplement?"确认保存":next?"保存并继续":"保存并完成"}
              </Button>
            </>
          }
        >
          <div className="s4-detail-stack">
            {unbound && (
              <FormField label={unbound.name + " · 尚未建档，请确认归属"} required>
                <EntitySelect
                  label="选择所属公司"
                  value={binding}
                  searchable
                  options={[
                    { label: "独立新建：" + unbound.name, value: "new" },
                    ...records
                      .filter((c) => c.id !== company?.id && !units.some((r) => r.id === c.id))
                      .map((c) => ({ label: "使用已有档案：" + c.name, value: c.id })),
                  ]}
                  onChange={setBinding}
                />
              </FormField>
            )}
            <p className="s1-modal-copy">{summary}</p>
            {selected.map((g) => (
              <div className="cr-copy" key={g.key}>
                <strong>
                  {unbound?.name === g.owner && binding && binding !== "new"
                    ? records.find((c) => c.id === binding)?.name
                    : g.owner === report.name
                      ? primaryName
                      : g.owner}{" "}
                  ·{" "}
                  {g.into === "new"
                    ? "新建：" + g.title
                    : "补入：" + g.options.find((o) => o.id === g.into)?.title}
                </strong>
                <small>{g.selected.map((j) => j.title).join("、")}</small>
                {g.selected.some(j=>j.needsOwner) && <small>其中 {g.selected.filter(j=>j.needsOwner).length} 条实际用人单位待确认</small>}
              </div>
            ))}
            {reuse.map(({ row, label }) => (
              <div className="s1-modal-copy" key={row.id}>
                关联已有：{row.title || row.name} · {label || "记录不可用"}
              </div>
            ))}
            {pickContacts.map((c) => (
              <div className="s1-modal-copy" key={c.id}>
                {c.owner===raw.name?primaryName:c.owner} · {c.name} · {c.role}
              </div>
            ))}

            {error && <StateBanner title={error} tone="danger" />}
          </div>
        </Modal>
      )}
    </div>
  );
}
