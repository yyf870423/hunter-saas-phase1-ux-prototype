import { useState } from "react";
import { Icon } from "../components/Icon";
import { Button, FormField, Modal, SegmentedControl, SelectMenu, StateBanner } from "../stage4/asset-ui";
import { defaultScheduleRule, schedulePreviewLabel, scheduleRuleError, scheduleRuleLabel, weekdayNames } from "./schedule-rule";
import "./schedule-editor.css";

export function PeriodicScheduleFields({ value, onChange }) {
  const update = patch => onChange({ ...value, ...patch });
  const toggle = (key, entry) => update({ [key]: value[key].includes(entry) ? value[key].filter(item => item !== entry) : [...value[key], entry].sort((a, b) => a - b) });
  return (
    <div className="s2-schedule-fields">
      <FormField label="执行周期" span={2} required>
        <SegmentedControl label="执行周期" value={value.frequency} options={[["daily", "每天"], ["weekly", "每周"], ["monthly", "每月"]].map(([value, label]) => ({ value, label }))} onChange={frequency => update({ frequency, weekdays: frequency === "weekly" ? [1] : [], monthdays: frequency === "monthly" ? [1] : [] })} />
      </FormField>
      {value.frequency !== "daily" ? <FormField label={value.frequency === "weekly" ? "执行星期" : "执行日期"} span={2} required>
        <div className={`s2-schedule-days ${value.frequency === "monthly" ? "is-month" : ""}`} role="group" aria-label={value.frequency === "weekly" ? "执行星期" : "执行日期"}>
          {Array.from({ length: value.frequency === "weekly" ? 7 : 31 }, (_, index) => index + 1).map(day => {
            const key = value.frequency === "weekly" ? "weekdays" : "monthdays";
            const selected = value[key].includes(day);
            const label = key === "weekdays" ? weekdayNames[day - 1] : `${day}日`;
            return <button type="button" key={day} aria-label={label} aria-pressed={selected} className={selected ? "is-selected" : ""} onClick={() => toggle(key, day)}>{label}</button>;
          })}
        </div>
      </FormField> : null}
      <FormField label="执行时间" span={2} required>
        <div className="s2-schedule-time">
          <Icon name="clock" />
          <SelectMenu ariaLabel="小时" label="小时" value={String(value.hour).padStart(2, "0")} options={Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, "0"))} onChange={hour => update({ hour: Number(hour) })} />
          <span>:</span>
          <SelectMenu ariaLabel="分钟" label="分钟" value={String(value.minute).padStart(2, "0")} options={Array.from({ length: 60 }, (_, minute) => String(minute).padStart(2, "0"))} onChange={minute => update({ minute: Number(minute) })} searchable />
          <small>中国标准时间</small>
        </div>
      </FormField>
      <dl className="s2-schedule-preview">
        <div><dt>执行安排</dt><dd>{scheduleRuleLabel(value)}</dd></div>
        <div><dt>下次执行</dt><dd>{schedulePreviewLabel(value)}</dd></div>
      </dl>
      {value.frequency === "monthly" && value.monthdays.some(day => day > 28) ? <p className="s2-schedule-note">当月没有的日期将跳过。</p> : null}
    </div>
  );
}

export function PeriodicScheduleEditor({ open, close, value = defaultScheduleRule, onSave }) {
  const [draft, setDraft] = useState(() => structuredClone(value));
  const [error, setError] = useState("");
  if (!open) return null;
  return <Modal open close={close} title="设置执行周期" footer={<><Button onClick={close}>取消</Button><Button tone="primary" onClick={() => { const next = scheduleRuleError(draft); setError(next); if (!next) { onSave(draft); close(); } }}>确定</Button></>}>
    {draft ? <PeriodicScheduleFields value={draft} onChange={next => { setDraft(next); setError(""); }} /> : <div className="s4-detail-stack">
      <StateBanner tone="warning" title="原执行规则未完整记录" description="请明确设置新的执行周期；未确认前保留原任务配置。" />
      <FormField label="执行周期" required><SegmentedControl label="执行周期" value="" options={[["daily", "每天"], ["weekly", "每周"], ["monthly", "每月"]].map(([value, label]) => ({ value, label }))} onChange={frequency => { setError(""); setDraft({ ...structuredClone(defaultScheduleRule), frequency, weekdays: frequency === "weekly" ? [1] : [], monthdays: frequency === "monthly" ? [1] : [] }); }} /></FormField>
    </div>}
    {error ? <StateBanner tone="danger" title={error} /> : null}
  </Modal>;
}
