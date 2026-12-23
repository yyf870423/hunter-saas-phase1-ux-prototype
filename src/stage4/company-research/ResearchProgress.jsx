import {useState,useEffect,useMemo} from "react";
import {useLocation,useNavigate,useSearchParams} from "react-router-dom";
import {Button,Modal,StateBanner,StatusBadge} from "../asset-ui";
import {previewResearch, sampleReport, liveCompanies, samples} from "./samples";
import {useCompanyContacts} from "../company-contact-store";
import {useRuns,runRoute,patchRun,restartRun,stopRun} from "./researchRuns";
import {stamp} from "./adoption";
import {ResearchReview} from "./CompanyResearch";

function Phase({row}){
  const [now,tick]=useState(Date.now);
  useEffect(()=>{const timer=setInterval(()=>tick(Date.now()),500);return ()=>clearInterval(timer)},[]);
  const elapsed=Math.max(0,now-row.start);
  return <>{elapsed<1500?"检索官网和招聘页":elapsed<3000?"查阅公开资料":"整理招聘线索"} · 已用时 {Math.floor(elapsed/1000)} 秒</>
}

export function ResearchInbox({companyId,runningOnly}){
  const runs=useRuns();
  const companies=useCompanyContacts();
  const navigate=useNavigate();
  const [params]=useSearchParams();
  const [all,setAll]=useState(false);
  const [dismissed,setDismissed]=useState([]);
  const preview=params.get("sample")==="inbox" && !companyId;
  const examples=useMemo(()=>preview?previewResearch(companies):[],[preview,companies]);
  const list=[...runs,...examples.filter(e=>!runs.some(r=>r.id===e.id))].filter(r=>(!runningOnly||r.status==="running")&&(!companyId||r.companyId===companyId)&&!companies.deletedCompanies.includes(r.companyId));
  const running=list.filter(r=>r.status==="running");
  const filed=r=>r.filed||dismissed.includes(r.id);
  const fresh=list.filter(r=>r.status==="done"&&!filed(r));
  const recent=running[0] || fresh[0] || list[0];
  if(!recent || (companyId && !running.length && !fresh.length))return null;
  const open=row=>navigate(runRoute(row));
  const nameOf=row=>companies.companies.find(c=>c.id===row.companyId)?.name || row.report.name;
  const continuing = row => !filed(row) && row.resumeStep;
  const processing=fresh.filter(continuing).length;
  const action=row=>row.status==="running"?"查看进度":continuing(row)?"继续处理":row.status==="done"?"查看结果":"查看调研";
  return <div className="cr-inbox">
    <strong>{companyId?"近期调研":"公司调研"}</strong>
    <div className="cr-inbox-status">
      {running.length>0 && <StatusBadge tone="info">调研中 {running.length}</StatusBadge>}
      {processing>0 && <StatusBadge tone="info">处理中 {processing}</StatusBadge>}
      {fresh.length>processing && <StatusBadge tone="success">待查看 {fresh.length-processing}</StatusBadge>}
      <span title={recent.report.focus}>{nameOf(recent)} · {running.length?<Phase row={recent}/>:recent.report.focus||stamp(recent.report.at)}</span>
    </div>
    {Boolean(running.length||fresh.length)&&<Button size="sm" onClick={()=>open(recent)}>{action(recent)}</Button>}
    <Button size="sm" icon="history" onClick={()=>setAll(true)}>调研记录</Button>
    <Modal open={all} title="调研记录" size="lg" close={()=>setAll(false)}>
      <div className="cr-inbox-list">{list.map(row=><div key={row.id} className="cr-row">
        <div className="cr-copy">
          <strong>{nameOf(row)} <span> · {row.report.focus||"综合调研"}</span></strong>
          <small>{row.status==="running"?<Phase row={row}/>:stamp(row.report.at)+(row.status==="done"?" · "+row.report.jobs.length+" 条招聘线索":"")}</small>
        </div>
        <StatusBadge tone={row.status==="running"?"info":row.status==="error"?"warning":"neutral"}>
          {{running:"调研中",stopped:"已停止",error:"未完成",done:filed(row)?"已处理":continuing(row)?"处理中":"调研完成"}[row.status]}
        </StatusBadge>
        <div className="cr-line">
          {row.status==="done"&&!filed(row)&&!continuing(row)&&<Button size="sm" onClick={()=>row.preview?setDismissed([...dismissed,row.id]):patchRun(row.id,{filed:true})}>标为已处理</Button>}
          <Button size="sm" onClick={()=>open(row)}>{action(row)}</Button>
        </div>
      </div>)}</div>
    </Modal>
  </div>
}

export function ResearchProgress({id,company,close}){
  const location=useLocation();
  const navigate=useNavigate();
  const [params]=useSearchParams();
  const companies=useCompanyContacts();
  const preview=useMemo(()=>{
    if(id==="preview-archive" && company){
      const report=sampleReport(company.name,"核对技术团队招聘需求",company,liveCompanies(companies));
      report.jobs=report.jobs.map((job,i)=>i<8
        ? {...job,owner:"",needsOwner:true,source:company.name+" · 统一招聘页"} : job);
      return {id,companyId:company.id,preview:true,opened:true,status:"done",resumeStep:"jobs",report:{...report,id}};
    }
    if(id==="preview-duplicate" || id==="preview-chain"){
      const [name, focus] = id==="preview-chain"
        ? [samples.single.name, "调研公司业务、产业链定位及招聘情况"]
        : ["星澜机器人", "核对研发团队的招聘需求"];
      const report=sampleReport(name,focus,null,liveCompanies(companies));
      return {id,preview:true,opened:true,status:"done",report:{...report,id}};
    }
    return id.startsWith("preview-")?previewResearch(companies).find(r=>r.id===id):null;
  },[id,companies,company]);
  const stored=useRuns().find(r=>r.id===id)||preview;
  const row=stored?.companyId===company?.id?stored:null;
  // Only redirect a reopened pre-save URL, not the transition while saving.
  const [editKey,setEditKey]=useState(null);
  const [redirect]=useState(()=>{
    if(company||!stored?.companyId)return null;
    const target=new URL(runRoute(stored),window.location.origin);
    for(const key of ["state","view","section","job"])if(params.has(key))target.searchParams.set(key,params.get(key));
    return target.pathname+target.search;
  });
  useEffect(()=>{
    if(redirect)navigate(redirect,{replace:true});
  },[redirect,navigate]);
  const report=company?.researchHistory?.find(r=>r.id===id)||row?.report;
  useEffect(()=>{if(row && row.status!=="running"&&!row.opened)patchRun(id,{opened:true})},[id,row]);
  if(redirect)return null;
  if(!report)return <StateBanner tone="warning" title="此调研已不可用" action={<Button onClick={close}>返回</Button>}/>;
  if(!row||row.status==="done"){
    // The URL may locate a saved source, but cannot unlock an unreviewed step.
    const origin=params.get("job");
    const savedSource=origin && report.jobs.some(j=>j.id===origin && report.receipts[j.id]);
    const limited=[params.get("state"),row?.scenario].some(v=>["limited","permission-limited"].includes(v));
    const completed=!!company && (!row || !!row.reviewed);
    const history=limited || completed || savedSource || (company && params.get("view")==="history");
    const section=history ? (savedSource?"jobs":params.get("section")) : row?.resumeStep;
    const canAddJobs=completed&&!limited&&section==="jobs"&&report.jobs.some(j=>!report.receipts[j.id]);
    const mode=!history?"flow":canAddJobs&&editKey===location.key?"supplement":"browse";
    const switchSection=value=>{
      const query=new URLSearchParams(params);
      query.delete("job");
      if(value){
        query.set("section",value);
        query.set("view","history");
      }else{
        query.delete("section");
        query.delete("view");
      }
      navigate(location.pathname+"?"+query,{state:location.state,replace:true});
    };
    return <ResearchReview key={id+":"+location.key+":"+mode} section={section} company={company} report={report}
      mode={mode} limited={limited} onTab={switchSection}
      onResume={history&&!completed&&!limited ? ()=>switchSection(null) : null}
      onEdit={canAddJobs?()=>setEditKey(location.key):null} onCancel={()=>setEditKey(null)}
      inProgress={!!row?.resumeStep&&!row.filed} close={close}/>;
  }
  const running=row.status==="running";
  return <div className="s4-create-page cr-update-page">
    <div className="s4-create-workspace cr-entry">
      <header><h2>{report.name} · 公司调研</h2><p>{report.focus||"综合调研"}</p></header>
      <div className="s4-form-grid"><div className="cr-copy">
        <strong>{running?<Phase row={row}/>:row.status==="error"?"公开来源暂时无法读取":"已停止调研"}</strong>
        <small>开始于 {stamp(new Date(row.start))}</small>
      </div></div>
      <StateBanner tone={row.status==="error"?"warning":"info"} title={running?"调研在后台进行，完成后将通知你。":"已保留调研要求，未修改公司资料。"}/>
      <footer>
        {running?<Button onClick={()=>stopRun(id)}>停止调研</Button>:<Button onClick={()=>restartRun(id)}>{row.status==="error"?"重试":"开始调研"}</Button>}
        {company&&<Button onClick={close}>返回公司</Button>}
        <Button tone="primary" onClick={()=>navigate("/companies")}>返回公司列表</Button>
      </footer>
    </div>
  </div>
}
