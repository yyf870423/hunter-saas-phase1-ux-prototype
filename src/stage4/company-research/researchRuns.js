import { useEffect, useSyncExternalStore } from "react";
import { getCompanyContactSnapshot } from "../company-contact-store";
import { retainReport } from "./adoption";
import { liveCompanies } from "./samples";

const key="hb-company-research-flow-2";
const listeners=new Set();
const read=()=>JSON.parse(localStorage.getItem(key)||"[]");
let rows=read();
function refresh(){
  rows=read();
  listeners.forEach(fn=>fn());
}
window.addEventListener("storage",e=>{if(e.key===key||!e.key)refresh()});
function commit(next){
  localStorage.setItem(key,JSON.stringify(next));
  refresh();
}
const subscribe=fn=>{listeners.add(fn);return ()=>listeners.delete(fn)};
export const useRuns=()=>useSyncExternalStore(subscribe,()=>rows);
export const runRoute=row=>row.companyId ? "/companies/"+row.companyId+"?tab=history&research="+row.id :
  "/companies/new?mode=research&research="+row.id;
export function enqueue(report,companyId,scenario){
  const start=Date.now();
  commit([{report,id:report.id,companyId,scenario,start,due:start+4500,status:"running"},...read()]);
}
export function patchRun(id,patch){
  commit(read().map(row=>row.id===id?{...row,...patch}:row));
}
// A preview fixture becomes a resumable local run only after an explicit action.
export function rememberStep(report,companyId,resumeStep){
  const current=read();
  const original=current.find(r=>r.id===report.id);
  const row={...original,id:report.id,report,companyId,resumeStep,
    opened:true,filed:!resumeStep,reviewed:!resumeStep||!!original?.reviewed,
    status:"done",due:original?.due??Date.parse(report.at)};
  commit([row,...current.filter(r=>r.id!==row.id)]);
}
export function stopRun(id){
  if(read().some(r=>r.id===id&&r.status==="running"))patchRun(id,{status:"stopped"});
}
export function restartRun(id){
  const row=read().find(r=>r.id===id);
  if(row && ["stopped","error"].includes(row.status)){
    const start=Date.now();
    patchRun(id,{status:"running",start,due:start+4500,scenario:row.status==="error"?null:row.scenario});
  }
}
// Local simulation: recover by deadline even if the original tab was closed.
function finishDue(){
  for(const row of read()){
    if(row.status!=="running"||row.due>Date.now())continue;
    const company=liveCompanies(getCompanyContactSnapshot()).find(c=>c.id===row.companyId);
    try{
      if(row.scenario==="error"||(row.companyId&&!company))throw Error();
      if(company&&!company.researchHistory?.some(r=>r.id===row.id))retainReport(company,row.report);
      patchRun(row.id,{status:"done"});
    }catch{patchRun(row.id,{status:"error"})}
  }
}
export function useResearchNotices(){
  const runs=useRuns();
  useEffect(()=>{
    const next=runs.filter(r=>r.status==="running").sort((a,b)=>a.due-b.due)[0];
    if(!next)return;
    const handle=setTimeout(finishDue,Math.max(0,next.due-Date.now()));
    return ()=>clearTimeout(handle);
  },[runs]);
  return runs.filter(r=>["done","error"].includes(r.status)).map(row=>({
    type:"公司调研",id:"research-"+row.id,research:true,unread:!row.opened,
    title:row.report.name+" · "+(row.status==="done"?"调研完成":"调研未完成"),
    source:row.status==="done"?"发现 "+row.report.jobs.length+" 条招聘线索":"重新查看调研要求",
    time:new Date(row.due).toLocaleString("zh-CN"),route:runRoute(row)
  }));
}
