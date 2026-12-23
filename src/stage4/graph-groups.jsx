import { useEffect, useState } from "react";
import { Icon } from "../components/Icon";
import { Button, FormField, Modal, TextInput } from "./asset-ui";
import "./graph-groups.css";

const palette = [
  ["blue", "蓝"],
  ["green", "绿"],
  ["amber", "琥珀"],
  ["violet", "紫"],
  ["rose", "玫红"],
  ["cyan", "青"],
];

export function NodeGroupEditor({ open, close, onSave }) {
  const [name, setName] = useState("");
  const [color, setColor] = useState("blue");
  useEffect(() => {
    if (open) {
      setName("");
      setColor("blue");
    }
  }, [open]);
  return (
    <Modal
      open={open}
      close={close}
      title="建立分组"
      footer={
        <>
          <Button onClick={close}>取消</Button>
          <Button tone="primary" disabled={!name.trim()} onClick={() => onSave(name.trim(), color)}>
            建立
          </Button>
        </>
      }
    >
      <div className="s4-form-grid">
        <FormField label="分组名称" required span={2}>
          <TextInput ariaLabel="分组名称" value={name} onChange={setName} placeholder="如：算法侧" />
        </FormField>
        <FormField label="颜色" span={2}>
          <div className="tg-group-palette" role="radiogroup" aria-label="颜色">
            {palette.map(([key, label]) => (
              <button
                type="button"
                role="radio"
                key={key}
                aria-checked={color === key}
                aria-label={label}
                className={`tg-group-swatch is-${key} ${color === key ? "is-active" : ""}`}
                onClick={() => setColor(key)}
              />
            ))}
          </div>
        </FormField>
      </div>
    </Modal>
  );
}

export function NodeGroupChip({ group, onDismiss }) {
  if (!group) return null;
  return (
    <span className={`tg-group-chip is-${group.color}`}>
      {group.name}
      {onDismiss ? (
        <button
          type="button"
          className="tg-group-chip-dismiss"
          aria-label={`解散分组 ${group.name}`}
          onClick={() => onDismiss(group)}
        >
          <Icon name="close" />
        </button>
      ) : null}
    </span>
  );
}

// 系统按资料推导的关系：删除或改名只记为人工决定，可以恢复。
export const isDerivedRelation = (edge) => edge?.kind === "derived" || edge?.origin === "hierarchy";
export const overriddenRelations = (page) => page.edges.filter((edge) => edge.override);
export const hideDerivedRelation = (edge) => ({ ...edge, hidden: true, override: "hidden" });
export const renameDerivedRelation = (edge, label) => {
  const original = edge.originalLabel ?? edge.label;
  if (label === original) return restoreDerivedRelation(edge);
  return { ...edge, label, originalLabel: original, override: "label" };
};
export const restoreDerivedRelation = ({ override, originalLabel, ...edge }) => ({
  ...edge,
  label: originalLabel ?? edge.label,
  hidden: false,
});

export function HiddenRelationsPanel({ page, close, onRestore }) {
  const items = overriddenRelations(page);
  const nodeLabel = (id) => page.nodes.find((node) => node.id === id)?.label || "节点已删除";
  return (
    <aside className="tg-overlay-panel tg-hidden-panel" aria-label="隐藏与改名过的推导">
      <header>
        <span>
          <small>当前知识图谱</small>
          <h2>隐藏与改名过的推导</h2>
        </span>
        <button type="button" aria-label="关闭隐藏内容" onClick={close}>
          <Icon name="close" />
        </button>
      </header>
      <p>这些系统推导关系被人工隐藏或改名（原始资料不受影响）。恢复后按资料立即重新推导显示。</p>
      {items.length ? (
        <div>
          {items.map((edge) => {
            const pair = `${nodeLabel(edge.source)} → ${nodeLabel(edge.target)}`;
            const renamed = edge.override === "label";
            return (
              <article key={edge.id}>
                <span>
                  <small>{edge.origin === "hierarchy" ? "层级推导" : "资料推导"}</small>
                  <b>{renamed ? edge.label || "未命名" : pair}</b>
                  <p>{renamed ? `${pair} 的推导显示为此名称` : "这条系统推导当前被隐藏"}</p>
                </span>
                <Button size="sm" onClick={() => onRestore(edge, renamed ? edge.label || pair : pair)}>
                  恢复
                </Button>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="tg-panel-empty">
          <Icon name="check" />
          <b>没有隐藏或改名过的推导关系</b>
        </div>
      )}
    </aside>
  );
}
