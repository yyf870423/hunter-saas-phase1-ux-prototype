import { candidates } from "./data";

export const publicationText = {
  papers: { label: "论文", unit: "篇", people: "作者", units: "单位", icon: "paper", number: "DOI、arXiv 编号" },
  patents: { label: "专利", unit: "件", people: "发明人", units: "申请人", icon: "patent", number: "公开号或申请号" },
};

export const candidateName = (id) => candidates.find((item) => item.id === id)?.name || "候选人";

export function relationBadge(links) {
  const linked = links.filter((item) => item.status === "linked");
  const shown = linked.length ? linked : links;
  if (!shown.length) return null;
  const name = candidateName(shown[0].candidateId);
  return {
    tone: linked.length ? "success" : "warning",
    label: `${linked.length ? "已关联" : "可能是"} ${name}${shown.length > 1 ? `等 ${shown.length} 位` : ""}`,
  };
}
