import { useRef, useState } from "react";
import { Button, DefinitionGrid, Drawer, StateBanner, useToast } from "./asset-ui";
import { attachmentOptions, downloadAttachment, downloadBlob, keepFiles } from "./attachment-demo";
import { openFilePreview } from "./file-preview";
import "./manual-records.css";

function Snapshot({ value, kind }) {
  if (!value) return <p>无此版本内容</p>;
  return (
    <>
      <DefinitionGrid
        columns={2}
        items={
          kind === "interview"
            ? [
                ["候选人", value.candidate],
                ["面试轮次", value.round],
                ["来源", value.source],
                ["有效性", value.valid],
                ["获知日期", value.learnedAt],
              ]
            : [
                ["发生时间", value.time],
                ["渠道", "其他"],
                ["方向", "内部记录"],
                ["来源", value.source],
                ["主题", ""],
                ["后续行动", ""],
                ["后续时间", ""],
              ]
        }
      />
      <h4>记录内容</h4>
      <p className="s4-record-history-text">{value.content}</p>
      <h4>当时附件</h4>
      {value.attachments.length ? (
        <ul className="s4-record-history-files">
          {value.attachments.map((file) => (
            <li key={file.name}>
              {file.name} · {file.size}
            </li>
          ))}
        </ul>
      ) : (
        <p>无附件</p>
      )}
    </>
  );
}

// record：{ kind, history }；按版本倒序，逐版对照变更前后。
export function ManualRecordHistory({ record, close }) {
  return (
    <Drawer open={Boolean(record)} close={close} title="编辑历史" className="s4-record-history-drawer">
      {record ? (
        <div className="s4-detail-stack">
          {!record.history.length ? <StateBanner title="暂无编辑历史" /> : null}
          {[...record.history].reverse().map((entry) => (
            <section className="s4-record-revision" key={entry.revision}>
              <header>
                <h3>
                  版本 {entry.revision} · {entry.operation}
                </h3>
                <small>{entry.at}</small>
              </header>
              <div className="s4-record-history-compare">
                <section>
                  <h3>变更前</h3>
                  <Snapshot value={entry.before} kind={record.kind} />
                </section>
                <section>
                  <h3>变更后</h3>
                  <Snapshot value={entry.after} kind={record.kind} />
                </section>
              </div>
            </section>
          ))}
        </div>
      ) : null}
    </Drawer>
  );
}

export function RecordAttachments({ files, source, onAdd }) {
  const notify = useToast();
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const download = (file) =>
    file.id
      ? downloadAttachment(file).catch(() => notify("原文件不可用，请核对浏览器存储。", "error"))
      : downloadBlob(file.name, new Blob(["【原型说明】虚构沟通要点，仅供演示。"], { type: "text/plain;charset=utf-8" }));
  const add = async (picked) => {
    if (busy || !picked.length) return;
    setBusy(true);
    setError("");
    try {
      await keepFiles(picked, onAdd);
      notify("附件已添加", "success");
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  };
  if (!files.length && !onAdd) return null;
  return (
    <div className="s4-detail-stack s4-record-attachments">
      {files.length ? (
        <div className="s4-contact-company-relations">
          {files.map((file) => (
            <article className="s4-contact-file-row" key={file.id || file.key}>
              <span>
                <b>
                  <button
                    type="button"
                    className="s4-inline-link"
                    aria-label={"预览 " + file.name}
                    onClick={() => openFilePreview({ ...file, source })}
                  >
                    {file.name}
                  </button>
                </b>
                <small>{file.size} · 已保存</small>
              </span>
              <Button size="sm" icon="download" aria-label={"下载 " + file.name} onClick={() => download(file)}>
                下载
              </Button>
            </article>
          ))}
        </div>
      ) : null}
      {onAdd ? (
        <>
          <Button size="sm" icon="plus" loading={busy} onClick={() => input.current?.click()}>
            添加附件
          </Button>
          <input
            ref={input}
            type="file"
            hidden
            multiple
            accept={attachmentOptions.fileTypes}
            aria-label="添加附件"
            onChange={(event) => {
              add([...event.target.files]);
              event.target.value = "";
            }}
          />
        </>
      ) : null}
      {error ? <StateBanner tone="danger" title={error} /> : null}
    </div>
  );
}
