import {useState} from "react";
import {Link} from "react-router-dom";
import {Button,Modal} from "../asset-ui";
import {useCompanyContacts} from "../company-contact-store";
import {Source} from "./ResearchSelections";
import {stamp} from "./adoption";

export function originOf({companies,deletedCompanies},opportunity,direction) {
  for(const company of companies){
    if(deletedCompanies.includes(company.id))continue;
    for(const report of company.researchHistory || []){
      const job=report.jobs.find(j=>{
        const receipt=report.receipts[j.id];
        if(receipt?.id!==opportunity.id)return false;
        return receipt.directionId ? receipt.directionId===direction.id :
          j.title===direction.name && (!direction.location || j.location===direction.location);
      });
      if(job)return {job,report,company};
    }
  }
}

function ResearchEvidence({origin,opportunity}) {
  const {job,report,company}=origin;
  return <div className="cr-proof">
    <strong>{job.title}{job.location && " · "+job.location}</strong>
    <p>{job.summary}</p>
    <div className="cr-line">
      <small>{job.source} · {job.date}{job.needsOwner?" · 来源未明确实际用人单位":""}</small>
      <Source row={job} inline label={job.jd?"查看原文":"查看摘要"}/>
      <Link className="s4-inline-link is-control" to={"/companies/"+company.id+"?tab=history&section=jobs&research="+report.id+"&job="+job.id}
        state={{fromOpportunity:opportunity.id}}>返回原调研</Link>
    </div>
  </div>;
}

export function OpportunityEvidence({opportunity,inspect}) {
  const companies=useCompanyContacts();
  const origins=opportunity.directions.map(d=>originOf(companies,opportunity,d)).filter(Boolean);
  const notes=opportunity.sources.filter(row=>row.content&&!origins.some(o=>row.kind==="signal"&&row.id?.startsWith(o.report.id+":")));
  const manual=opportunity.evidence&&!opportunity.sources.some(row=>row.content===opportunity.evidence);
  return <div className="cr-proof-list">
    {manual && <div className="cr-proof"><p>{opportunity.evidence}</p></div>}
    {origins.map(o=><ResearchEvidence key={o.report.id+o.job.id} origin={o} opportunity={opportunity}/>)}
    {notes.map(row=><div className="cr-proof" key={row.id}>
      <strong>{row.label}</strong>
      <p>{row.content}</p>
      <div className="cr-line">
        {row.at && <small>{stamp(row.at)}</small>}
        <button type="button" className="s4-inline-link is-control" onClick={()=>inspect(row)}>查看依据</button>
      </div>
    </div>)}
    {!manual&&!origins.length&&!notes.length&&<p className="cr-note">尚未记录发现依据</p>}
  </div>;
}

export function DemandEvidence({opportunity,direction}) {
  const origin=originOf(useCompanyContacts(),opportunity,direction);
  const [visible,setVisible]=useState(false);
  if(origin) return <ResearchEvidence origin={origin} opportunity={opportunity}/>;
  const sources=opportunity.sources.filter(s=>s.content && s.kind!=="signal");
  if(!sources.length&&!opportunity.evidence)return null;
  return <div className="cr-proof"><div className="cr-line">
    <small>机会依据：{sources[0]?.label||"用户记录"}</small>
    <button type="button" className="s4-inline-link is-control" onClick={()=>setVisible(true)}>查看依据</button></div>
    <Modal open={visible} title="机会发现依据" close={()=>setVisible(false)} footer={<Button onClick={()=>setVisible(false)}>关闭</Button>}>
      <div className="s4-detail-stack">
        {opportunity.evidence&&<p className="s4-long-copy">{opportunity.evidence}</p>}
        {sources.map(s=><div className="cr-copy" key={s.id}><strong>{s.label} · {stamp(s.at)}</strong>
          <p className="s4-long-copy">{s.content}</p></div>)}
      </div>
    </Modal>
  </div>
}
