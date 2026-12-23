import { fileDatabase } from "./contact-file-storage";

export const attachmentOptions = {
  accept: "PDF、DOC、DOCX、TXT、PNG、JPG、JPEG、XLS、XLSX",
  fileTypes: ".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg,.xls,.xlsx",
  sizeLabel: null,
  append: true,
};

export const interviewAttachmentOptions = {
  ...attachmentOptions,
  accept: "DOCX、PDF、Excel（XLS、XLSX）、TXT、MD",
  fileTypes: ".docx,.pdf,.xls,.xlsx,.txt,.md",
};

export function attachmentProblem(file, options = attachmentOptions) {
  if (!options.fileTypes.split(",").some(ext => file.name.toLowerCase().endsWith(ext))) {
    return `不支持“${file.name}”的格式，请移除后重新选择。`;
  }
  return file.size ? "" : `“${file.name}”是空文件，请重新选择。`;
}

export function asAttachment(entry, index) {
  const [name, type, time, size] = Array.isArray(entry) ? entry : [entry, "面试资料"];
  return { key: "sample-" + index, name, type, time, size };
}

export async function keepFiles(files, save, options = attachmentOptions) {
  const issue = files.map(file => attachmentProblem(file, options)).find(Boolean);
  if (issue) throw new Error(issue);
  const added = [];
  try {
    for (const file of files) {
      const id = "attachment-demo-" + crypto.randomUUID();
      await fileDatabase("put", id, file);
      added.push({ id, name: file.name, type: "用户上传", time: new Date().toLocaleDateString("zh-CN"),
        size: Math.ceil(file.size / 1024) + " KB" });
    }
    save(added);
  } catch {
    await forgetFiles(added);
    throw new Error("文件未保存，请检查浏览器存储后重试。");
  }
}

export async function forgetFiles(files) {
  const ids = files.map(f => f.id).filter(Boolean);
  if (ids.length) await fileDatabase("deleteMany", ids);
}

export function downloadBlob(name, blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.download = name;
  link.href = url;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadAttachment(file) {
  const blob = await fileDatabase("get", file.id);
  if (!blob) throw new Error("missing");
  downloadBlob(file.name, blob);
}
