import { useState } from "react";
import { matchingPositions, openPositionLabel, openPositions } from "./auto-matching-demo";

const UNAVAILABLE = {
  candidate: "还没有招聘中的岗位，暂时不能匹配。新建岗位后会自动匹配人才库。",
  position: "人才库里还没有候选人，暂时不能匹配。",
};

/**
 * “立即人岗匹配”选项的状态，所有新增入口共用。默认勾上；取消只影响这一次，不记住。
 * 链接参数 match：none 不勾选，selected 指定岗位，unavailable 暂时不能匹配。
 */
export function usePostWriteMatching(entityType, params) {
  const initial = params.get("match") || "all";
  const unavailable = initial === "unavailable" ? UNAVAILABLE[entityType] : "";
  const [enabled, setEnabled] = useState(initial !== "none" && !unavailable);
  const [scope, setScope] = useState(initial === "selected" ? "selected" : "all");
  const [selected, setSelected] = useState(initial === "selected" ? [openPositionLabel(openPositions[0])] : []);
  const [error, setError] = useState("");
  const clear = (update) => (next) => { update(next); setError(""); };
  const candidate = entityType === "candidate";
  const value = { enabled, scope: candidate ? scope : "all", positions: candidate && scope === "selected" ? selected : [] };
  return {
    enabled,
    value,
    positionIds: matchingPositions(value).map((position) => position.id),
    optionProps: { entityType, enabled, onEnabledChange: clear(setEnabled), scope, onScopeChange: clear(setScope),
      selectedPositions: selected, onSelectedPositionsChange: clear(setSelected), error, unavailable },
    /** 选了“指定岗位”却没选岗位时提示，并返回 false。 */
    validate: () => {
      const ok = !(candidate && enabled && scope === "selected" && !selected.length);
      setError(ok ? "" : "请至少选择一个岗位");
      return ok;
    },
  };
}
