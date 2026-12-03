const overviewLabel = "专业方向|核心竞争力|职业特点|岗位方向|适合岗位";

function separateNumberedItems(line) {
  if (!/^1[.、)）](?:\s+|(?=[\p{Script=Han}]))/u.test(line)) return line;
  const markers = [...line.matchAll(/(^|[ \t]+)(\d{1,2})[.、)）](?=[ \t]+\S|[\p{Script=Han}])/gu)];
  if (markers.length < 2 || markers.some((marker, index) => Number(marker[2]) !== index + 1)) return line;
  return markers.map((marker, index) => {
    const start = marker.index + marker[0].length;
    const end = markers[index + 1]?.index ?? line.length;
    return `${index + 1}. ${line.slice(start, end).trim()}`;
  }).join("\n");
}

// Presentation only: never rewrite the saved source or guess ambiguous item boundaries.
export function formatAssetLongText(value, kind = "body") {
  let text = String(value ?? "").replace(/\r\n?/g, "\n");
  text = text.split("\n").map(separateNumberedItems).join("\n");
  if (kind === "overview" && new RegExp(`^(?:${overviewLabel})[：:]`, "u").test(text)) {
    text = text.replace(new RegExp(`[；;][ \\t]*(?=(?:${overviewLabel})[：:])`, "gu"), match => `${match.trimEnd()}\n\n`);
    text = text.replace(new RegExp(`(^|\\n\\n)((?:${overviewLabel})[：:])`, "gu"), "$1**$2**");
  }
  return text;
}
