import {DemandEvidence, originOf} from './company-research/DemandEvidence';
import { ChevronDown, ChevronRight, Link2Off, Pencil, Replace, Scissors, Trash2, CircleStop } from "lucide-react";
import { CompanyComparison, PositionPicker, confirmedCompany, resemblesCompany } from "./company-research/PositionCompanyLink";
import { useCompanyContacts } from "./company-contact-store";
import { useEffect, useRef, useState } from "react";
import { PositionPreparation } from "./company-research/PositionPreparation";
import { useNavigate } from "react-router-dom";
import { Button, CustomCheckbox, DefinitionGrid, DetailTabs, FieldGroup, FormField,
  Modal, PostWriteMatchingOptions, RowActionMenu, StateBanner, StatusBadge, TextArea, TextInput, useToast } from "./asset-ui";
import { getOpportunityPermission, runOpportunityCommand, useOpportunityState } from "./opportunity-store";
import { OpportunityDirectionFields, OpportunityJdSource, PositionFields, positionFieldErrors, positionFromDirection, useOpportunityAction } from "./OpportunityComponents";
import { directionJdInfo, directionJdSource } from "./opportunity-jd";

export function OpportunityDirectionEditor({ opportunity, direction, split = false, close }) {
  const expectedVersion = useRef(opportunity.version).current;
  const [draft, setDraft] = useState({ name: direction?.name || "", requirement: direction?.requirement || "", missing: direction?.missing || "", jd: directionJdInfo(direction, opportunity).text });
  const [parts, setParts] = useState([{ name: "", requirement: "" }, { name: "", requirement: "" }]);
  const [keepSeparate, setKeepSeparate] = useState(false);
  const action = useOpportunityAction();
  const save = () => action.run(split ? "direction.split" : "direction.save", { opportunityId: opportunity.id, id: direction?.id,
    expectedVersion, patch: directionJdInfo(direction, opportunity).legacy && !draft.jd ? { name: draft.name, requirement: draft.requirement, missing: draft.missing } : draft, parts, keepSeparate }, {}, close);
  return <Modal open close={action.busy ? () => {} : close} size="lg" title={split ? "拆分招聘需求" : direction ? "编辑招聘需求" : "添加招聘需求"}
    footer={<><Button onClick={close} disabled={action.busy}>取消</Button><Button tone="primary" disabled={action.busy || getOpportunityPermission()} onClick={save}>{action.busy ? "保存中" : split ? "确认拆分" : "保存需求"}</Button></>}>
    <div className="s4-detail-stack">{split ? <>{parts.map((part, index) => <div className="s4-form-grid" key={index}>
      <FormField label={"需求 " + (index + 1)} required><TextInput value={part.name} onChange={(name) => setParts(parts.map((entry, at) => at === index ? { ...entry, name } : entry))} /></FormField>
      <FormField label="需求摘要"><TextInput value={part.requirement} onChange={(requirement) => setParts(parts.map((entry, at) => at === index ? { ...entry, requirement } : entry))} /></FormField>
      {parts.length > 2 ? <Button icon="trash" tone="danger-outline" size="sm" onClick={() => setParts(parts.filter((_, at) => at !== index))}>移除此需求</Button> : null}
    </div>)}<Button icon="plus" onClick={() => setParts([...parts, { name: "", requirement: "" }])}>添加一条需求</Button></> : <OpportunityDirectionFields value={draft} onChange={setDraft} />}{action.errorView}{action.error?.code === "DUPLICATE" ? <CustomCheckbox label="已核对，是同名的不同需求" checked={keepSeparate} onChange={setKeepSeparate} /> : null}</div>
  </Modal>;
}

const draftKey=(opportunity,direction)=>"cr-prepared:"+opportunity.id+":"+direction.id+":"+opportunity.version;
const readDraft=(opportunity,direction)=> JSON.parse(localStorage.getItem(draftKey(opportunity,direction))||"null");

function DraftAction({opportunity,direction,disabled,open}){
  const job=readDraft(opportunity,direction)?.prepared;
  const [now,tick]=useState(Date.now);
  useEffect(()=>{
    if(!job?.readyAt)return;
    const timer=setTimeout(()=>tick(Date.now()),Math.max(0,job.readyAt-Date.now()));
    return ()=>clearTimeout(timer);
  },[job?.readyAt]);
  return <Button size="sm" tone="primary" disabled={disabled} onClick={open}>
    {job?(job.readyAt>now?"查看整理进度":"继续编辑草稿"):"形成岗位"}
  </Button>
}

export function OpportunityPositionConversion({ opportunity, direction, close }) {
  const expectedVersion = useRef(opportunity.version).current;
  const state = useOpportunityState();
  const navigate = useNavigate();
  const [mode, setMode] = useState("create");
  const [key]=useState(()=>draftKey(opportunity,direction));
  const [cache]=useState(()=>readDraft(opportunity,direction));
  const [draft, setDraft] = useState(() => cache?.draft || positionFromDirection(opportunity, direction));
  const [prepared,setPrepared] = useState(cache?.prepared||null);
  const waiting=Boolean(prepared?.readyAt);
  const [editingRequest,setEditingRequest] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [positionId, setPositionId] = useState("");
  const [match, setMatch] = useState(cache?.match??true);
  const [result, setResult] = useState(null);
  useEffect(()=>{
    if(result||!prepared)localStorage.removeItem(key);
    else localStorage.setItem(key,JSON.stringify({draft,prepared,match}));
  },[draft,prepared,match,result,key]);
  useEffect(()=>{
    if(!waiting||result)return;
    const timer=setTimeout(()=>{
      setDraft(prev=>prev.jd===prepared.before.jd?{...prev,jd:prepared.generated}:prev);
      setPrepared({...prepared,readyAt:null});
    },Math.max(0,prepared.readyAt-Date.now()));
    return ()=>clearTimeout(timer);
  },[waiting,prepared,result]);
  const action = useOpportunityAction();
  const selected = state.positions.find((position) => position.id === positionId);
  const owner = state.opportunities.find((entry) => entry.directions.some((item) => !item.archived && item.positionId === positionId));
  const companies = useCompanyContacts();
  const company = companies.companies.find(c => c.id === opportunity.companyId);
  const needsEmployer = originOf(companies,opportunity,direction)?.job.needsOwner;
  const [confirmedEmployer,setConfirmedEmployer]=useState(false);
  const positions = state.positions.filter(p => !p.deletedAt && p.status !== "已关闭" &&
    (!p.companyId || p.companyId === opportunity.companyId));
  const suggested = positions.filter(p => (p.companyId || resemblesCompany(p, company)) &&
    p.name.trim() === direction.name.trim() &&
    !state.opportunities.some(o => o.directions.some(d => !d.archived && d.positionId === p.id)));
  const companyLink = confirmedCompany(selected, opportunity.companyId);
  const save = () => {
    if (needsEmployer && !confirmedEmployer) return;
    if (mode !== "existing") {
      setSubmitted(true);
      if (Object.keys(positionFieldErrors(draft, {}, true)).length) return;
    }
    convert();
  };
  const convert = () => action.run("position.convert", { opportunityId: opportunity.id, directionId: direction.id, expectedVersion,
    mode: mode === "existing" ? "existing" : "new", positionId, companyLink: mode === "existing" ? companyLink : undefined, patch: draft, sources: mode === "existing" ? [] : [prepared ? {
      id:"source-jd-"+crypto.randomUUID(),kind:"signal",label:"AI 整理岗位 · 用户确认",
      content:prepared.source+"\n\n整理依据：\n"+prepared.context+"\n\n确认稿：\n"+draft.jd
    }:directionJdSource(direction, opportunity, draft.jd)] }, {}, (output) => {
      setResult(output);
      if (match && output.created) {
        try { runOpportunityCommand("position.match", { id: output.positionId, phase: "start" }); }
        catch (error) { action.setError(error); }
      }
    });
  const actual = result ? state.positions.find((position) => position.id === result.positionId) : null;
  return <Modal open close={action.busy ? () => {} : close} size="xl" title={result ? (result.created ? "岗位已形成" : "岗位已关联") : "将“" + direction.name + "”形成岗位"}
    footer={result ? <><Button onClick={close}>返回招聘需求</Button><Button tone="primary" onClick={() => navigate("/positions/" + result.positionId + (match && result.created ? "?tab=matching" : ""))}>查看岗位详情</Button></> : <>
      <Button onClick={close} disabled={action.busy}>{mode==="create"&&prepared?"稍后继续":"取消"}</Button>
      <Button tone="primary" onClick={save} disabled={action.busy || getOpportunityPermission() || (needsEmployer && !confirmedEmployer) ||
        (mode === "existing" ? !selected || !!owner : editingRequest || waiting)}>
        {action.busy ? "保存中" : mode === "existing" ? (companyLink ? "确认关联公司和岗位" : "确认关联岗位") : "确认创建并关联"}
      </Button></>}>
    {actual ? <div className="s4-detail-stack"><DefinitionGrid items={[["正式岗位", actual.name], ["招聘公司", actual.company], ["来源机会", opportunity.title], ["岗位状态", actual.status], ...(result.created ? [["招聘任务", "尚未开始"], ["人岗匹配", match ? "已在后台开始" : "尚未开始"]] : [])]} />
      {action.errorView}</div> : <div className="s4-direction-convert-workspace">
      <DetailTabs variant="inset" value={mode} onChange={value => { setMode(value); action.setError(null); }} tabs={[{ value: "create", label: "创建新岗位" }, { value: "existing", label: "关联已有岗位" }]} />
      {needsEmployer && <StateBanner tone="warning" title="调研来源未明确实际用人单位"
        description={<CustomCheckbox label={"我已核实，招聘公司是"+company.name}
          checked={confirmedEmployer} onChange={()=>setConfirmedEmployer(!confirmedEmployer)}/>} />}
      {mode === "create" && !selected && suggested.length > 0 && !editingRequest && !waiting && <StateBanner
        title={"发现 " + suggested.length + " 个同名岗位"}
        description={suggested.map(p => [p.company, p.location, p.companyId ? "已关联公司" : "未关联公司"].filter(Boolean).join(" · ")).join("；")}
        action={<Button size="sm" onClick={() => { setMode("existing"); setPositionId(suggested[0].id); action.setError(null); }}>核对已有岗位</Button>} />}
      {mode === "create" && waiting?<StateBanner title="正在整理岗位草稿" description="可关闭窗口，稍后从这条需求继续。尚未创建岗位。"/>:mode === "create" ? <div className="s4-detail-stack"><PositionPreparation open={editingRequest} setOpen={setEditingRequest} opportunity={opportunity} direction={direction} draft={draft} change={setDraft} prepared={prepared} setPrepared={setPrepared} disabled={action.busy || getOpportunityPermission()}/>
        <OpportunityJdSource direction={direction} opportunity={opportunity} value={prepared?undefined:draft.jd} />
        <PositionFields value={draft} onChange={(next) => { setDraft(next); action.setError(null); }} fixedCompany errors={action.error?.details?.fields} showAllErrors={submitted} disabled={action.busy} />
        <PostWriteMatchingOptions entityType="position" enabled={match} onEnabledChange={setMatch} disabled={action.busy || getOpportunityPermission()} />
      </div> : <div className="s4-detail-stack">
        <PositionPicker positions={positions} company={company} value={positionId} onChange={id => { setPositionId(id); action.setError(null); }} />
        {selected ? <>{companyLink ? <CompanyComparison position={selected} company={company} withOpportunity /> :
          <DefinitionGrid columns={2} items={[["招聘公司", selected.company], ["岗位状态", selected.status], ["工作地点", selected.location || "待确认"], ["当前主归属", owner?.title || "尚未关联"]]} />}
          {selected.status === "已暂停" ? <StateBanner tone="warning" title="该岗位已暂停，关联不会恢复招聘" /> : null}
          {owner ? <StateBanner tone="warning" title="该岗位已有机会主归属" action={<Button size="sm" onClick={() => navigate("/opportunities/" + owner.id + "?tab=directions")}>查看原关系</Button>} /> : null}
          <p className="s4-long-copy">{selected.jd}</p></> : null}
      </div>}{action.errorView}
    </div>}
  </Modal>;
}

export function OpportunityStatusAction({ opportunity }) {
  const [status, setStatus] = useState("");
  const [reason, setReason] = useState("");
  const action = useOpportunityAction();
  const notify = useToast();
  const choose = (value) => { setStatus(value); setReason(""); action.setError(null); };
  return <><div className="s4-command-actions">{opportunity.status === "跟进中" ? <>
    <Button size="sm" icon="check" disabled={getOpportunityPermission()} onClick={() => choose("已完成")}>完成机会</Button>
    <Button size="sm" icon="close" disabled={getOpportunityPermission()} onClick={() => choose("已关闭")}>关闭机会</Button>
  </> : <Button icon="refresh" size="sm" disabled={getOpportunityPermission()} onClick={() => choose("跟进中")}>重新打开</Button>}</div>
    <Modal open={Boolean(status)} close={() => setStatus("")} title={status === "跟进中" ? "重新打开招聘机会" : status === "已完成" ? "完成招聘机会" : "关闭招聘机会"}
      footer={<><Button onClick={() => setStatus("")} disabled={action.busy}>取消</Button><Button tone="primary" disabled={action.busy || getOpportunityPermission()}
        onClick={() => action.run("opportunity.transition", { id: opportunity.id, status, reason, expectedVersion: opportunity.version }, {}, () => { notify("机会状态已更新"); setStatus(""); })}>{action.busy ? "保存中" : "确认"}</Button></>}>
      {status === "已完成" ? <StateBanner title="确认本轮需求交接完成" description="未处理需求需先形成岗位或停止推进。机会自己的未来跟进安排将取消，岗位招聘和已有任务保持不变。" /> :
        <FormField label={status === "跟进中" ? "重新打开原因" : "关闭原因"} required><TextArea value={reason} onChange={setReason} rows={4} /></FormField>}
      {action.errorView}
    </Modal>
  </>;
}

function DemandRow({ opportunity, direction, position, disabled, companyAvailable, edit, convert, manage }) {
  const origin=originOf(useCompanyContacts(),opportunity,direction);
  const [expanded, setExpanded] = useState(false);
  const navigate = useNavigate();
  const linked = Boolean(direction.positionId);
  const pending = !linked && direction.status === "待处理";
  const actions = [{ label: "编辑需求", icon: <Pencil />, action: () => edit({ direction }) }];
  if (linked) {
    actions.push(
      { label: "更换关联岗位", icon: <Replace />, disabled: !companyAvailable, action: () => manage(direction, "replace") },
      { label: "解除关联", icon: <Link2Off />, action: () => manage(direction, "unlink") },
    );
  } else if (pending) {
    actions.push({ label: "拆分需求", icon: <Scissors />, action: () => edit({ direction, split: true }) });
  }
  if (linked || pending) {
    actions.push({ label: "不再推进", icon: <CircleStop />, action: () => manage(direction, "stop") });
  }
  actions.push({ label: "删除需求", icon: <Trash2 />, danger: true, action: () => manage(direction, "delete") });

  return <article className="cr-demand">
    <div className="s4-direction-copy">
      <button type="button" className="s4-inline-link cr-demand-title" aria-expanded={expanded}
        title={expanded ? "收起需求详情" : "展开需求详情与来源"}
        aria-label={(expanded ? "收起需求详情：" : "展开需求详情：") + direction.name}
        onClick={() => setExpanded(value => !value)}>
        {expanded ? <ChevronDown /> : <ChevronRight />}<b>{direction.name}</b>
      </button>
      <p>{direction.requirement || "需求摘要待补充"}</p>
    </div>
    <StatusBadge tone={linked ? "success" : pending ? "warning" : "neutral"}>
      {linked ? "已关联" : pending && origin?.job.needsOwner ? "用人单位待确认" : direction.status}
    </StatusBadge>
    <div className="s4-command-actions">
      {linked ? <Button size="sm" disabled={!position} title={position?.name} onClick={() => navigate("/positions/" + position.id)}>
        {position ? "查看岗位" : "岗位已删除"}
      </Button> : pending ?
        <DraftAction opportunity={opportunity} direction={direction} disabled={disabled || !companyAvailable} open={() => convert(direction)} /> :
        <Button size="sm" disabled={disabled} onClick={() => manage(direction, "reopen")}>重新打开需求</Button>}
      {!disabled && <RowActionMenu label={"更多操作：" + direction.name} items={actions} />}
    </div>
    {expanded && <div className="s4-direction-copy cr-demand-detail">
      {position && <p>关联岗位：{position.name}</p>}
      {direction.missing && <p>待确认：{direction.missing}</p>}
      {direction.closeReason && <p>不再推进原因：{direction.closeReason}</p>}
      <DemandEvidence direction={direction} opportunity={opportunity} />
      <OpportunityJdSource direction={direction} opportunity={opportunity} />
    </div>}
  </article>;
}

export function OpportunityDirections({ opportunity,companyAvailable=true }) {
  const state = useOpportunityState();
  const [editor, setEditor] = useState(null);
  const [convert, setConvert] = useState(null);
  const [manage, setManage] = useState(null);
  const [reason, setReason] = useState("");
  const action = useOpportunityAction();
  const following = opportunity.status === "跟进中";
  const disabled = !following || getOpportunityPermission();
  const directions = opportunity.directions.filter((direction) => !direction.archived);
  const [replacement,setReplacement]=useState("");
  const company = useCompanyContacts().companies.find(c => c.id === opportunity.companyId);
  const available=state.positions.filter(p=>!p.deletedAt && p.status!=="已关闭" && (!p.companyId || p.companyId===opportunity.companyId) &&
    !state.opportunities.some(o=>o.directions.some(d=>!d.archived&&d.positionId===p.id)));
  const nextRole = available.find(p => p.id === replacement);
  const newCompanyLink = confirmedCompany(nextRole, opportunity.companyId);
  const linked=state.positions.find(p=>p.id===manage?.item.positionId);
  const openManage = (item, type) => { setManage({ item, type, version:opportunity.version }); setReplacement(""); setReason(""); action.setError(null); };
  const confirmManage = () => {
    const command = manage.item.positionId ? "position.unlink" : manage.type === "delete" ? "direction.remove" : "direction.status";
    action.run(command, { opportunityId: opportunity.id, id: manage.item.id, directionId: manage.item.id,
      companyLink: newCompanyLink,
      expectedVersion: manage.version, expectedPositionId:manage.item.positionId, after:manage.type, positionId:replacement, status: manage.type === "reopen" ? "待处理" : "不再推进", reason }, {}, () => setManage(null));
  };
  return <div className="s4-detail-stack"><FieldGroup title="招聘需求" action={<Button icon="plus" size="sm" disabled={disabled} onClick={() => setEditor({})}>添加需求</Button>}>
    {!following&&<StateBanner title={"机会"+opportunity.status+"，重新打开后可继续处理需求。"}/>}
    {!directions.length ? <StateBanner title="尚未添加招聘需求" /> : <div className="s4-direction-list">{directions.map((direction) => {
      const position = state.positions.find((item) => item.id === direction.positionId && !item.deletedAt);
      return <DemandRow key={direction.id} opportunity={opportunity} direction={direction} position={position}
        disabled={disabled} companyAvailable={companyAvailable} edit={setEditor} convert={setConvert} manage={openManage} />;
    })}</div>}
  </FieldGroup>
    {editor ? <OpportunityDirectionEditor opportunity={opportunity} {...editor} close={() => setEditor(null)} /> : null}
    {convert ? <OpportunityPositionConversion opportunity={opportunity} direction={convert} close={() => setConvert(null)} /> : null}
    {manage && <Modal open close={action.busy?()=>{}:()=>setManage(null)}
      title={{replace:"更换关联岗位",unlink:"解除岗位关联",delete:"删除需求",stop:"不再推进",reopen:"重新打开需求"}[manage.type]}
      footer={<><Button disabled={action.busy} onClick={()=>setManage(null)}>取消</Button>
        <Button tone={["reopen","replace"].includes(manage.type)?"primary":"danger"}
          disabled={action.busy||disabled||(manage.type==="replace"&&!replacement)||(manage.type==="stop"&&!reason.trim())}
          onClick={confirmManage}>{{unlink:"确认解除",delete:"确认删除",stop:"确认不再推进",replace:newCompanyLink ? "确认关联公司并更换" : "确认更换",reopen:"确认重新打开"}[manage.type]}</Button></>}>
      <div className="s4-detail-stack">
        <div className="cr-copy"><strong>{manage.item.name}</strong>
          {manage.item.positionId&&<small>当前岗位：{linked?.name||"岗位已不可用"}</small>}
        </div>
          {manage.type==="replace" && <>
            <PositionPicker label="新的关联岗位" positions={available} company={company} value={replacement} onChange={setReplacement} />
            {newCompanyLink && <CompanyComparison position={nextRole} company={company} withOpportunity />}
          </>}
          {manage.type==="stop" && <FormField label="不再推进原因" required><TextArea value={reason} onChange={setReason} rows={4}/></FormField>}
          <p className="s1-modal-copy">{{replace:"原岗位与本条需求解除关联，岗位和进度保留。",unlink:"解除后需求回到待处理，原岗位和招聘进度不变。",
            delete:manage.item.positionId?"同时解除关联，不会删除原岗位，也不影响候选人的推进。":"将从这条机会中移除该需求。",
            stop:manage.item.positionId?"同时解除关联。原岗位继续保留。":"需求保留，可重新打开。",reopen:"需求将恢复为待处理。"}[manage.type]}</p>
        {action.errorView}
      </div>
    </Modal>}
  </div>;
}
