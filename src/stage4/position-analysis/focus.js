import { keywordText } from "./samples.js";

// 精简显示用的短文案与寻访路线。编辑过的字段不再套用原短文案，按编辑值显示。
export function draftReport(report, patch) {
  const { counts, ...changes } = patch;
  const value = { ...report, ...changes };
  if (!report.focus) return value;
  const focus = { ...report.focus };
  for (const key of Object.keys(changes))
    if (key !== "keywords" && changes[key] !== report[key]) delete focus[key];
  if (focus.keywords && changes.keywords) {
    const sizes = counts || routeSizes(focus.keywords, value.keywords);
    let before = 0,
      after = 0;
    const routes = focus.keywords.routes.map((route, i) => {
      const original = report.keywords.slice(before, before + route.checks.length);
      const rows = value.keywords.slice(after, after + sizes[i]);
      before += route.checks.length;
      after += sizes[i];
      return {
        ...route,
        checks: rows.map((row) => {
          const j = original.findIndex((old) => keywordText(old) === keywordText(row) && old.at(-1) === row.at(-1));
          return route.checks[j] ?? null;
        }),
      };
    });
    focus.keywords = { ...focus.keywords, routes };
  }
  return { ...value, focus };
}

// 关键词按路线依次分组。新增的组合排在第一条路线，减少时从最后一条路线扣除。
export function routeSizes(guide, keywords) {
  const sizes = guide.routes.map((route) => route.checks.length);
  let extra = keywords.length - sizes.reduce((sum, size) => sum + size, 0);
  if (extra > 0) sizes[0] += extra;
  for (let i = sizes.length - 1; extra < 0; i--) {
    const cut = Math.min(sizes[i], -extra);
    sizes[i] -= cut;
    extra += cut;
  }
  return sizes;
}

export function routeRows(guide, keywords) {
  let offset = 0;
  return guide.routes.map((route) => {
    const rows = keywords.slice(offset, offset + route.checks.length);
    offset += rows.length;
    return { ...route, rows };
  });
}
