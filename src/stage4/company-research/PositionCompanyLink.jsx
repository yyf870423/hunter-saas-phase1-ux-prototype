import { useState } from "react";
import { Button, DefinitionGrid, EntitySelect, FormField, Modal, StateBanner, useToast } from "../asset-ui";
import { useCompanyContacts } from "../company-contact-store";
import { useOpportunityAction } from "../OpportunityComponents";
import { getOpportunityPermission, useOpportunityState } from "../opportunity-store";
import { liveCompanies, normalize } from "./samples";

// 名称仅影响演示中的推荐顺序，不能推导公司归属。
export function resemblesCompany(position, company) {
  const text = normalize(position.company);
  if (!company || text.length < 2 || position.companyId) return false;
  return [company.name, ...(company.aliases || [])].some(label => {
    const name = normalize(label);
    return name.length >= 2 && (text.includes(name) || name.includes(text));
  });
}

export function confirmedCompany(position, companyId) {
  if (!position || position.companyId || !companyId) return undefined;
  return { companyId, positionVersion: position.version, companyText: position.company };
}

export function PositionPicker({ positions, company, value, onChange, label = "选择已有岗位" }) {
  const mixed = positions.some(position => position.companyId);
  const rows = positions.map(position => {
    const suggested = resemblesCompany(position, company);
    const detail = position.companyId ? position.status :
      [position.company, position.location, mixed && "未关联公司"].filter(Boolean).join(" · ");
    return {
      value: position.id, label: position.name + " · " + detail,
      rank: position.companyId ? 0 : suggested ? 1 : 2,
    };
  }).sort((a, b) => a.rank - b.rank);
  if (!rows.length) return <StateBanner title="暂无可关联的岗位" />;
  return <FormField label={label} required>
    <EntitySelect label="搜索已有岗位" searchPlaceholder="搜索岗位或原公司名称"
      value={value} onChange={onChange} options={rows} searchable emptyLabel="没有匹配的岗位" />
  </FormField>;
}

export function CompanyComparison({ position, company, withOpportunity = false }) {
  return <div className="s4-detail-stack">
    <DefinitionGrid columns={2} items={[
      ["岗位原公司名称", position.company], ["将关联到", company.name],
      ["岗位地点", position.location || "待确认"], ["公司所在地", company.location || "暂未填写"],
    ]} />
    <StateBanner title={withOpportunity ? "同时关联公司和这条招聘需求" : "仅补充公司归属"}
      description="保留原公司名称、岗位 JD、匹配结果和候选人推进记录。" />
  </div>;
}

function LinkDialog({ role, scope, close }) {
  const action = useOpportunityAction();
  const notify = useToast();
  const companies = liveCompanies(useCompanyContacts()).filter(c => !scope || scope.some(item => item.id === c.id));
  const state = useOpportunityState();
  const [companyId, setCompanyId] = useState(scope?.length === 1 ? scope[0].id : "");
  const [roleId, setRoleId] = useState(role?.id || "");
  const positions = state.positions.filter(p => !p.companyId && !p.deletedAt);
  const selected = positions.find(p => p.id === roleId);
  const company = companies.find(c => c.id === companyId);
  const choices = companies.map(c => ({ value: c.id, label: c.name, suggested: role && resemblesCompany(role, c) }));
  if (role) choices.sort((a, b) => Number(b.suggested) - Number(a.suggested));
  const save = () => action.run("position.link-company", {
    positionId: roleId, companyLink: confirmedCompany(selected, companyId),
  }, {}, () => {
    notify(selected.name + " 已关联至" + company.name);
    close();
  });
  const clearError = () => action.setError(null);
  const chooseCompany = id => { setCompanyId(id); if (!role) setRoleId(""); clearError(); };
  const chooseRole = id => { setRoleId(id); clearError(); };
  return <Modal open close={action.busy ? () => {} : close} title={role ? "关联公司" : "关联已有岗位"}
    footer={<><Button onClick={close} disabled={action.busy}>取消</Button>
      <Button tone="primary" disabled={action.busy || !selected || !company || getOpportunityPermission()} onClick={save}>
        {action.busy ? "关联中" : role ? "确认关联公司" : "确认关联岗位"}
      </Button></>}>
    <div className="s4-detail-stack">
      {role ? <div className="cr-copy"><strong>{role.name}</strong><small>原公司名称：{role.company}</small></div>
        : scope.length === 1 && <div className="cr-copy"><strong>{company?.name || "公司不可用"}</strong></div>}
      {companies.length === 0 ? <StateBanner title="暂无可关联的公司档案" /> :
        (role || scope.length > 1) && <FormField label="用人公司" required>
          <EntitySelect label="选择公司档案" value={companyId} searchable onChange={chooseCompany}
            searchPlaceholder="搜索公司名称" emptyLabel="没有匹配的公司" options={choices} />
        </FormField>}
      {!role && company && <PositionPicker positions={positions} company={company} value={roleId} onChange={chooseRole} />}
      {selected && company && <>
        <CompanyComparison position={selected} company={company} />
        {!role && <p className="s4-long-copy">{selected.jd}</p>}
      </>}
      {action.errorView}
    </div>
  </Modal>;
}

export function PositionCompanyAction({ role, scope }) {
  const [open, setOpen] = useState(false);
  return <>
    <Button size="sm" icon="link" disabled={getOpportunityPermission()} onClick={() => setOpen(true)}>
      {role ? "关联公司" : "关联已有岗位"}
    </Button>
    {open && <LinkDialog role={role} scope={scope} close={() => setOpen(false)} />}
  </>;
}
