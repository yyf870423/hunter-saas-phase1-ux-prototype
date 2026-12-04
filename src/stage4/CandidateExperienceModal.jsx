import { useState } from "react";
import { Button, DatePicker, FormField, Modal, SelectMenu, StateBanner, TextArea, TextInput } from "./asset-ui";
import { companies } from "./data";

export function CandidateExperienceModal({ entry, close, onSave }) {
  const [draft, setDraft] = useState(() => entry || {
    company: "", companyId: null, title: "", department: "", period: "", teamSize: "", detail: "",
  });
  const [error, setError] = useState("");
  const update = (key) => (value) => { setDraft((current) => ({ ...current, [key]: value })); setError(""); };
  const save = () => {
    if (!draft.company.trim() || !draft.title.trim() || !draft.detail.trim()) {
      setError("请填写公司原文、职位和职责与亮点。"); return;
    }
    try { onSave(draft); }
    catch (e) { setError(e.message || "未能保存，当前输入已保留。"); }
  };
  return <Modal open close={close} size="xl" title={entry ? "编辑工作经历" : "添加工作经历"} description="公司原文和正式公司关系分别保存" footer={<>
    <Button onClick={close}>取消</Button><Button tone="primary" onClick={save}>保存经历</Button>
  </>}>
    <div className="s4-form-grid">
      <FormField label="公司原文" required><TextInput value={draft.company} onChange={update("company")} /></FormField>
      <FormField label="正式公司关联"><SelectMenu label="选择公司" ariaLabel="选择公司" value={companies.find((company) => company.id === draft.companyId)?.name || "未关联"} options={["未关联", ...companies.map((company) => company.name)]} onChange={(name) => update("companyId")(companies.find((company) => company.name === name)?.id || null)} searchable /></FormField>
      <FormField label="职位" required><TextInput value={draft.title} onChange={update("title")} /></FormField>
      <FormField label="部门"><TextInput value={draft.department || ""} onChange={update("department")} /></FormField>
      <FormField label="起止时间"><DatePicker label="选择起止时间" mode="month-range" value={draft.period || ""} allowOngoing onChange={update("period")} /></FormField>
      <FormField label="团队规模"><TextInput value={draft.teamSize || ""} onChange={update("teamSize")} /></FormField>
      <FormField label="职责与亮点" required span={2}><TextArea value={draft.detail} onChange={update("detail")} rows={6} /></FormField>
    </div>
    {error && <StateBanner tone="danger" title={error} />}
  </Modal>;
}
