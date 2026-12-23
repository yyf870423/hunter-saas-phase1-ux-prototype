import { useState } from "react";
import { Button, FormField, TextArea, StateBanner } from "../asset-ui";
import { directionJdInfo } from "../opportunity-jd";
import { useCompanyContacts } from "../company-contact-store";

export function PositionPreparation({
  opportunity,
  direction,
  draft,
  change,
  prepared,
  setPrepared,
  disabled,
  open,
  setOpen,
}) {
  const [focus, setFocus] = useState(prepared?.focus || "");
  const company = useCompanyContacts().companies.find((c) => c.id === opportunity.companyId);
  const original = directionJdInfo(direction, opportunity);
  const prepare = () => {
    const before = draft;
    const missing = direction.missing || opportunity.missing;
    const context = [
      company?.intro,
      opportunity.title + " · " + direction.name,
      focus && "本次整理要求：" + focus,
    ].filter(Boolean);
    const base = prepared && draft.jd === prepared.generated ? prepared.base : draft.jd;
    const content = base || direction.requirement || opportunity.summary;
    const emphasis = focus.includes("交付")
      ? "与实施团队共同验证交付效果，跟踪上线后的质量表现。"
      : focus.includes("团队")
        ? "与团队负责人共同分解目标，明确跨团队协作和交付标准。"
        : "与上下游同事对齐验证标准，跟进" +
          draft.name.replace(/工程师|研究员/, "") +
          "方向的落地效果。";
    const jd = base
      ? content + "\n\n建议补充（待确认）\n" + emphasis
      : "岗位职责（根据招聘需求整理，待确认）\n" + content + "\n" + emphasis;
    setPrepared({
      focus, readyAt:Date.now()+1800,
      before,
      previous: prepared,
      base,
      generated: jd,
      context: context.join("\n"),
      missing,
      source: original.source?.content || original.text || direction.requirement || opportunity.summary,
    });
    setOpen(false);
  };
  return (
    <div className="cr-prepare">
      {prepared && (
        <StateBanner
          title={
            original.text
              ? "已保留原 JD，建议补充的内容已单独标注。"
              : "尚未取得原 JD，以下由招聘需求整理，需进一步确认。"
          }
          description={[
            prepared.focus && "整理要求：" + prepared.focus,
            prepared.missing && "待确认：" + prepared.missing,
          ]
            .filter(Boolean)
            .join("；")}
          action={
            <Button
              size="sm"
              disabled={open || draft.jd !== prepared.generated}
              onClick={() => {
                change({ ...draft, jd: prepared.before.jd });
                setPrepared(prepared.previous || null);
              }}
            >
              撤回整理
            </Button>
          }
        />
      )}
      {open ? (
        <>
          <FormField label="整理要求">
            <TextArea
              value={focus}
              onChange={setFocus}
              rows={3}
              placeholder="例如：突出团队协作与项目交付，保留原 JD 的明确要求。"
            />
          </FormField>
          <div className="cr-line">
            <Button onClick={() => setOpen(false)}>取消整理</Button>
            <Button tone="primary" icon="sparkles" disabled={disabled} onClick={prepare}>
              整理岗位草稿
            </Button>
          </div>
        </>
      ) : (
        <div className="cr-line">
          <Button icon="sparkles" disabled={disabled} onClick={() => setOpen(true)}>
            AI 整理岗位
          </Button>
        </div>
      )}
    </div>
  );
}
