// 仅供静态原型演示。下载只接收预览中的段落，绝不序列化内部版本或输入。
import JSZip from "jszip";

const sizes = { title: 20, position: 13, profile: 11, heading: 14, text: 12, bullet: 12 };
const bold = kind => ["title", "heading", "position"].includes(kind);
const content = block => (block.kind === "bullet" ? "• " : "") + block.text;

async function word(blocks) {
  const zip = new JSZip();
  const documentType = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  zip.file("[Content_Types].xml", `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
    <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
    <Override PartName="/word/document.xml" ContentType="${documentType}.main+xml"/>
  </Types>`);
  zip.file("_rels/.rels", `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
    <Relationship Id="document" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
  </Relationships>`);
  const paragraphs = blocks.map(block => {
    const text = content(block).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
    return `<w:p><w:pPr><w:spacing w:before="${block.kind === "heading" ? 240 : 0}" w:after="120" w:line="360" w:lineRule="auto"/></w:pPr>
      <w:r><w:rPr><w:rFonts w:ascii="Calibri" w:eastAsia="Microsoft YaHei"/>${bold(block.kind) ? "<w:b/>" : ""}<w:sz w:val="${sizes[block.kind] * 2}"/></w:rPr>
      <w:t xml:space="preserve">${text}</w:t></w:r></w:p>`;
  });
  zip.file("word/document.xml", `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paragraphs.join("")}</w:body></w:document>`);
  return zip.generateAsync({ type: "blob", mimeType: documentType });
}

// Pages 没有服务端字体。用原型内的中文字体排出 A4 图像页，避免把浏览器打印页眉和地址发给客户。
async function pages(blocks) {
  await document.fonts.ready;
  const canvas = document.createElement("canvas");
  canvas.width = 1190;
  canvas.height = 1684;
  const context = canvas.getContext("2d");
  context.scale(2, 2);
  context.textBaseline = "top";
  const images = [];
  let y;
  const reset = () => {
    context.fillStyle = "#fff";
    context.fillRect(0, 0, 595, 842);
    context.fillStyle = "#171719";
    y = 56;
  };
  const finish = () => new Promise((resolve, reject) =>
    canvas.toBlob(image => {
      if (!image) { reject(new Error("无法生成 PDF")); return; }
      images.push(image);
      resolve();
    }, "image/jpeg", 0.95));
  reset();
  for (const block of blocks) {
    const size = sizes[block.kind];
    context.font = (bold(block.kind) ? "700 " : "400 ") + size + 'px "Noto Sans SC Variable", sans-serif';
    if (block.kind === "heading") y += 10;
    const lines = [];
    let line = "";
    for (const ch of content(block)) {
      const punctuation = "，。！？；：、”’）》".includes(ch);
      if (ch === "\n" || (!punctuation && context.measureText(line + ch).width > 475)) {
        lines.push(line);
        line = "";
      }
      if (ch !== "\n") line += ch;
    }
    lines.push(line);
    for (const value of lines) {
      if (y + (block.kind === "heading" ? 54 : size * 1.7) > 786) {
        await finish();
        reset();
      }
      context.fillText(value, 55, y);
      y += Math.round(size * 1.7);
    }
    y += 7;
  }
  await finish();
  return images;
}

async function pdf(blocks) {
  const images = await pages(blocks);
  const parts = ["%PDF-1.4\n"];
  const offsets = [0];
  let size = parts[0].length;
  function object(...pieces) {
    const obj = new Blob([offsets.length + " 0 obj\n", ...pieces, "\nendobj\n"]);
    offsets.push(size);
    parts.push(obj);
    size += obj.size;
  }
  object("<< /Type /Catalog /Pages 2 0 R >>");
  object(`<< /Type /Pages /Kids [${images.map((_, i) => (3 + i * 3) + " 0 R").join(" ")}] /Count ${images.length} >>`);
  for (const image of images) {
    const page = offsets.length;
    object(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /PageImage ${page + 1} 0 R >> >> /Contents ${page + 2} 0 R >>`);
    object(`<< /Type /XObject /Subtype /Image /Width 1190 /Height 1684 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.size} >>\nstream\n`, image, "\nendstream");
    const draw = "q 595 0 0 842 0 0 cm /PageImage Do Q\n";
    object(`<< /Length ${draw.length} >>\nstream\n${draw}endstream`);
  }
  parts.push(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  for (const offset of offsets.slice(1)) parts.push(String(offset).padStart(10, "0") + " 00000 n \n");
  parts.push(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${size}\n%%EOF\n`);
  return new Blob(parts, { type: "application/pdf" });
}

export async function downloadSample(blocks, format) {
  const blob = await (format === "docx" ? word(blocks) : pdf(blocks));
  const link = document.createElement("a");
  link.download = "候选人推荐报告." + format;
  link.href = URL.createObjectURL(blob);
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
