import { useState } from "react";
import { Icon } from "../components/Icon";
import { Button, FieldGroup, FileDrop, Modal, StateBanner, StatusBadge, useToast } from "./asset-ui";
import { asAttachment, attachmentOptions, downloadAttachment, forgetFiles, keepFiles } from "./attachment-demo";
import { openFilePreview } from "./file-preview";
import "./attachment-files.css";

export function AttachmentFiles({ files, source, remove, busy, blockLast, compact = false }) {
  const notify = useToast();
  const [target, setTarget] = useState(null);
  const [error, setError] = useState("");
  const close = () => { if (!busy) { setTarget(null); setError(""); } };
  async function confirm() {
    try {
      await remove(target);
      setTarget(null);
      setError("");
    } catch {
      setError("删除失败，请核对原文件后重试。");
    }
  }
  if (!files.length) return null;
  return <>
    <div className={"s4-file-list ax-files" + (compact ? " is-compact" : "")}>
      {files.map(file => <article key={file.id || file.key}>
        <i><Icon name="file" /></i>
        <span><b>{file.name}</b>
          <small>{[file.type, file.time, file.size].filter(Boolean).join(" · ")}</small>
        </span>
        {!compact && <StatusBadge tone="neutral">已保存</StatusBadge>}
        <div>
          <button type="button" onClick={() => openFilePreview({ ...file, source })}>预览</button>
          {file.id && <button type="button" onClick={() => downloadAttachment(file).catch(() =>
            notify("原文件不可用，请核对浏览器存储。", "error"))}>下载</button>}
          {remove && <button type="button" className="is-danger" disabled={busy || blockLast}
            title={blockLast ? "先保存备注或添加其他文件，再删除最后一个文件" : "删除文件"}
            onClick={() => setTarget(file)}>删除</button>}
        </div>
      </article>)}
    </div>
    {blockLast && remove && <small>请先保存备注或添加其他文件，再删除最后一个文件。</small>}
    <Modal open={!!target} title="删除文件" description={`删除“${target?.name}”后将无法恢复。`}
      close={close} isolateEscape closeDisabled={busy} footer={<>
        <Button disabled={busy} onClick={close}>取消</Button>
        <Button tone="danger" loading={busy} onClick={confirm}>确认删除</Button>
      </>}>
      {error && <StateBanner title={error} tone="danger" />}
    </Modal>
  </>;
}

export function CandidateOtherFiles({ candidate }) {
  const key = "ax-files:" + candidate.id;
  const [files, setFiles] = useState(() => JSON.parse(sessionStorage.getItem(key)) || candidate.files.map(asAttachment));
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const notify = useToast();
  function save(next) {
    sessionStorage.setItem(key, JSON.stringify(next));
    setFiles(next);
  }
  const close = () => { if (!busy) { setOpen(false); setPending([]); setError(""); } };
  async function upload() {
    if (busy) return;
    setBusy(true);
    let next = files;
    const failed = [];
    const messages = new Set();
    for (const file of pending) {
      try {
        await keepFiles([file], added => {
          const updated = [...added, ...next];
          save(updated);
          next = updated;
        });
      } catch (e) {
        failed.push(file);
        messages.add(e.message);
      }
    }
    setPending(failed);
    setBusy(false);
    if (failed.length) {
      const count = pending.length - failed.length;
      setError((count ? `已保存 ${count} 份。` : "") + [...messages].join(" "));
    } else {
      setOpen(false);
      notify("文件已上传", "success");
    }
  }
  return <FieldGroup title="其他文件" description="作品集、证明、推荐材料和沟通附件与简历版本分开。"
    action={<Button size="sm" icon="plus" onClick={() => setOpen(true)}>添加文件</Button>}>
    <AttachmentFiles source="其他文件" files={files} busy={busy} remove={async file => {
      save(files.filter(item => item !== file));
      await forgetFiles([file]);
      notify("文件已删除", "success");
    }} />
    {!files.length && <StateBanner title="暂无其他文件" />}
    <Modal open={open} close={close} closeDisabled={busy} size="lg" title="添加文件"
      description="上传作品集、证书、推荐材料等附件，不会作为简历解析。"
      footer={<><Button disabled={busy} onClick={close}>取消</Button>
        <Button tone="primary" loading={busy} disabled={!pending.length} onClick={upload}>上传</Button></>}>
      <FileDrop {...attachmentOptions} files={pending} disabled={busy} error={error}
        onFiles={items => { setError(""); setPending(items); }} />
      <p className="s4-prototype-note">【原型说明，正式实现不展示】仅在浏览器本地演示，请使用虚构资料。</p>
    </Modal>
  </FieldGroup>;
}
