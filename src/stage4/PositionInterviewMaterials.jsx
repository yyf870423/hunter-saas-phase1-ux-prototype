import { useMemo, useState } from "react";
import { AttachmentFiles } from "./AttachmentFiles";
import { InterviewGuide } from "./InterviewGuide";
import { sampleGuides, sampleRecords } from "./interview-guide-demo";
import { forgetFiles, interviewAttachmentOptions, keepFiles } from "./attachment-demo";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { SearchField } from "../stage1/ui";
import {
  Button,
  DatePicker,
  Drawer,
  FieldGroup,
  FileDrop,
  FormField,
  Modal,
  SelectMenu,
  StatusBadge,
  Tabs,
  TextArea,
  TextInput,
  useToast,
} from "./asset-ui";


export function buildInterviewGuideRecord() {
  return {
    id: "position-interview-guide-v3",
    type: "面试指南整理",
    title: "岗位面试指南 · v3",
    target: "具身智能 VLA 算法负责人",
    source: "岗位详情 · 面试资料",
    state: "complete",
    startedAt: "8 月 29 日 17:38",
    updatedAt: "8 月 29 日 17:40",
    summary: "已使用 6 条有效沟通记录生成候选人版面试指南。",
    plan: [
      {
        title: "读取沟通记录",
        detail: "读取岗位 JD、仍适用的沟通记录及附件。",
        state: "complete",
        label: "已完成",
      },
      {
        title: "清理敏感信息",
        detail: "移除候选人身份、薪资和内部评价。",
        state: "complete",
        label: "已完成",
      },
      {
        title: "生成并保存指南",
        detail: "生成新版本并保存为当前岗位面试指南，原版本继续保留。",
        state: "complete",
        label: "已完成",
      },
    ],
    runs: [
      {
        id: "run-interview-guide-v3",
        label: "运行 #3",
        time: "8 月 29 日 17:38 · 2 分 06 秒",
        detail: "生成候选人版指南并通过敏感信息检查。",
        status: "完成",
        tone: "success",
      },
    ],
  };
}

export function PositionInterviewMaterials({ position }) {
  const [params] = useSearchParams();
  const scenario = params.get("example") || "regular";
  const storageKey = "interview-demo:" + position.id + ":" + scenario;
  return <InterviewWorkspace key={storageKey} {...{ storageKey, position, scenario }} />;
}

function InterviewWorkspace({ position, storageKey, scenario }) {
  const navigate = useNavigate();
  const notify = useToast();
  const [params, setParams] = useSearchParams();
  const section = params.get("section") === "guide" ? "guide" : "records";
  const readOnly = scenario === "readonly";
  const [records, setItems] = useState(() => {
    const saved = JSON.parse(sessionStorage.getItem(storageKey));
    // Older demo sessions may contain an unconfirmed record. Never promote it to usable input.
    return saved?.map(item => item.status === "待核实" ? { ...item, status: "已失效" } : item)
      ?? sampleRecords(position, scenario);
  });
  const applicable = records.filter(record => record.status === "仍适用");
  const [versions, setVersions] = useState(() =>
    JSON.parse(sessionStorage.getItem(storageKey + ":guides")) || sampleGuides(position, scenario));
  const [saving, setSaving] = useState(false);
  const [fileError, setFileError] = useState("");
  const commit = items => {
    sessionStorage.setItem(storageKey, JSON.stringify(items));
    setItems(items);
  };
  const saveVersions = next => {
    sessionStorage.setItem(storageKey + ":guides", JSON.stringify(next));
    setVersions(next);
  };
  const [activeRecord, setActiveRecord] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [newRecordOpen, setNewRecordOpen] = useState(false);
  const [editingRecordId, setEditingRecordId] = useState(null);
  const [recordSubmitted, setRecordSubmitted] = useState(false);
  const [recordDraft, setRecordDraft] = useState({
    content: "",
    round: "",
    candidate: "",
    date: "",
    source: "",
    files: [],
  });
  const [query, setQuery] = useState("");
  const [roundFilter, setRoundFilter] = useState("");
  const stageNames = (position?.stages || []).map((stage) => stage.name);
  const recordStage = (record) => position?.stages?.find((stage) => stage.id === record.stageId)?.name || record.round;
  const recordStageLabel = (record) => {
    const name = recordStage(record);
    return !name ? "未记录流程阶段" : stageNames.includes(name) ? name : `原阶段：${name}`;
  };
  const [statusFilter, setStatusFilter] = useState("");

  const setSection = (value) => {
    const next = new URLSearchParams(params);
    if (value === "records") next.delete("section");
    else next.set("section", value);
    setParams(next);
  };
  const filteredRecords = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return records.filter((record) => {
      const matchesQuery =
        !normalized ||
        [record.title, record.content, record.candidate, record.source].some(
          (value) =>
            String(value || "")
              .toLowerCase()
              .includes(normalized),
        );
      const matchesRound = !roundFilter || recordStage(record) === roundFilter;
      const matchesStatus = !statusFilter || record.status === statusFilter;
      return matchesQuery && matchesRound && matchesStatus;
    });
  }, [query, records, roundFilter, statusFilter, position?.stages]);

  const openRecordEditor = (record = null) => {
    setEditingRecordId(record?.id || null);
    setRecordDraft({
      content: record?.content || "",
      round: record ? recordStage(record) || "" : "",
      candidate: record?.candidate || "",
      date: record?.date || "",
      source: record?.source || "",
      files: [],
    });
    setFileError("");
    setRecordSubmitted(false);
    setNewRecordOpen(true);
  };

  const existing = editingRecordId && records.find(r => r.id === editingRecordId);
  const empty = !recordDraft.content.trim() && !(existing?.files.length || recordDraft.files.length);
  const saveRecord = async () => {
    if (readOnly || saving) return;
    setRecordSubmitted(true);
    if (empty) return;
    const candidateMap = {
      林昊: "candidate-linhao",
      赵星羽: "candidate-zhaoxingyu",
      陈楚宁: "candidate-chenchuning",
      周明远: "candidate-zhoumingyuan",
    };
    if (editingRecordId && !existing) {
      notify("原记录已不可用，请关闭后重新打开", "error");
      return;
    }
    const nextRecord = {
      ...(existing || {
        id: `record-${Date.now()}`,
        status: "仍适用",
        included: false,
      }),
      content: recordDraft.content.trim(),
      round: recordDraft.round,
      stageId: position?.stages?.find((stage) => stage.name === recordDraft.round)?.id || "",
      candidate: recordDraft.candidate,
      candidateId:
        existing?.candidate === recordDraft.candidate
          ? existing.candidateId
          : candidateMap[recordDraft.candidate] || "",
      date: recordDraft.date,
      source: recordDraft.source.trim() || "猎头手动记录",
    };
    setSaving(true);
    try {
      await keepFiles(recordDraft.files, files => {
        const item = withFiles(nextRecord, existing ? existing.files : files);
        commit(existing ? records.map(r => r.id === existing.id ? item : r) : [item, ...records]);
        if (existing) setActiveRecord(item);
      }, interviewAttachmentOptions);
      setRecordSubmitted(false);
      setNewRecordOpen(false);
      notify("沟通记录已保存", "success");
    } catch (error) {
      setFileError(error.message);
    } finally {
      setSaving(false);
    }
  };

  function withFiles(item, files) {
    const title = item.content.trim().split(/[。！？\n]/)[0].slice(0, 24) || files[0]?.name || "沟通记录";
    return { ...item, title, files };
  }

  function replaceFiles(files) {
    const item = withFiles(existing, files);
    commit(records.map(r => r.id === item.id ? item : r));
    setActiveRecord(item);
  }

  function selectFiles(files) {
    const allowed = interviewAttachmentOptions.fileTypes.split(",");
    if (files.some(file => !allowed.some(ext => file.name.toLowerCase().endsWith(ext)))) {
      setFileError(`面试资料仅支持 ${interviewAttachmentOptions.accept} 文件。`);
      return;
    }
    setFileError("");
    if (existing) return attach(files);
    setRecordDraft(current => ({ ...current, files }));
  }

  async function attach(files) {
    if (!files.length || !existing || saving || readOnly) return;
    setSaving(true);
    try {
      await keepFiles(files, added => replaceFiles([...existing.files, ...added]), interviewAttachmentOptions);
      notify("附件已保存", "success");
    } catch (error) {
      setFileError(error.message);
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (readOnly || saving || !deleteTarget || deleteTarget !== activeRecord) return;
    setSaving(true);
    try {
      commit(records.filter(record => record.id !== deleteTarget.id));
      setActiveRecord(null);
      setDeleteTarget(null);
      await forgetFiles(deleteTarget.files);
      notify("沟通记录已删除");
    } catch {
      notify("无法完成删除，请核对记录和文件。", "error");
    } finally {
      setSaving(false);
    }
  }

  function updateStatus() {
    const status = activeRecord.status === "已失效" ? "仍适用" : "已失效";
    const next = { ...activeRecord, status, included: false };
    try {
      commit(records.map(r => r.id === next.id ? next : r));
      setActiveRecord(next);
      notify("记录已标记为" + status, "success");
    } catch {
      notify("未能保存记录状态。", "error");
    }
  }

  return (
    <div className="s4-detail-stack s4-interview-materials">
      <section className="s4-interview-summary" aria-label="面试资料概览">
        <span>
          <i>
            <Icon name="message" />
          </i>
          <span>
            <small>当前面试指南</small>
            <b>
              {versions[0] ? versions[0].version + " · " + versions[0].createdAt : "尚未整理"}
            </b>
          </span>
        </span>
        <dl>
          <div>
            <dt>有效记录</dt>
            <dd>{applicable.length}</dd>
          </div>
          <div>
            <dt>随附文件</dt>
            <dd>{applicable.reduce((count, record) => count + record.files.length, 0)}</dd>
          </div>
          <div>
            <dt>历史指南</dt>
            <dd>{versions.length}</dd>
          </div>
        </dl>
      </section>

      <Tabs
        label="面试资料内容"
        items={[
          { value: "records", label: "沟通记录", count: applicable.length },
          { value: "guide", label: "面试指南" },
        ]}
        value={section}
        onChange={setSection}
      />

      {section === "records" && (
        <FieldGroup
          title="沟通记录"
          description="已失效的记录仅供查阅，不计入面试资料。"
          action={
            <Button
              tone="primary"
              icon="plus"
              disabled={readOnly}
              onClick={() => openRecordEditor()}
            >
              新增记录
            </Button>
          }
        >
          <div className="s4-interview-record-toolbar s4-filter-scope">
            <SearchField
              value={query}
              onChange={setQuery}
              placeholder="搜索沟通内容、候选人或来源"
            />
            <div className="s4-interview-record-filters">
              <SelectMenu
                label="流程阶段"
                ariaLabel="流程阶段"
                value={roundFilter}
                options={stageNames}
                onChange={setRoundFilter}
              />
              <SelectMenu
                label="有效状态"
                value={statusFilter}
                options={["仍适用", "已失效"]}
                onChange={setStatusFilter}
              />
              {(roundFilter || statusFilter) && (
                <Button
                  size="sm"
                  onClick={() => {
                    setRoundFilter("");
                    setStatusFilter("");
                  }}
                >
                  清空筛选
                </Button>
              )}
            </div>
          </div>
          {filteredRecords.length ? (
            <div className="s4-interview-record-list">
              {filteredRecords.map((record) => (
                <button
                  type="button"
                  key={record.id}
                  onClick={() => setActiveRecord(record)}
                >
                  <time>{record.date || "日期未填"}</time>
                  <span>
                    <b>{record.title}</b>
                    {record.content && <p>{record.content}</p>}
                    {record.files.length > 0 && <small>附件 {record.files.length} 份
                      {record.content && " · " + record.files.map(f => f.name).join("、")}
                    </small>}
                    <small>
                      {recordStageLabel(record)} · {record.source}
                      {record.candidate ? ` · ${record.candidate}` : ""}
                    </small>
                  </span>
                  <span className="s4-interview-record-status">
                    <StatusBadge tone={record.status === "仍适用" ? "success" : "neutral"}>
                      {record.status}
                    </StatusBadge>
                  </span>
                  <Icon name="chevronRight" />
                </button>
              ))}
            </div>
          ) : (
            <div className="s4-interview-empty">
              <Icon name="search" />
              <b>{records.length ? "没有符合当前条件的沟通记录" : "暂无沟通记录"}</b>
              {records.length > 0 && <p>调整搜索词或清空筛选后再试。</p>}
            </div>
          )}
        </FieldGroup>
      )}
      <InterviewGuide {...{ position, records, versions, saveVersions, scenario, storageKey, readOnly }} active={section === "guide"} />

      <Drawer
        open={Boolean(activeRecord)}
        close={() => {
          if (!newRecordOpen && !deleteTarget) setActiveRecord(null);
        }}
        title="沟通记录详情"
        className="s4-interview-record-drawer"
      >
        {activeRecord ? (
          <div className="s4-interview-record-detail">
            <header>
              <span>
                <small>
                  {recordStageLabel(activeRecord)} · {activeRecord.date || "日期未填"}
                </small>
                <h3>{activeRecord.title}</h3>
              </span>
              <StatusBadge tone={activeRecord.status === "仍适用" ? "success" : "neutral"}>
                {activeRecord.status}
              </StatusBadge>
            </header>
            {activeRecord.content && <section>
              <h4>备注</h4>
              <p>{activeRecord.content}</p>
            </section>}
            <dl>
              <div>
                <dt>信息来源</dt>
                <dd>{activeRecord.source}</dd>
              </div>
              <div>
                <dt>关联候选人</dt>
                <dd>
                  {activeRecord.candidate ? (
                    <button
                      type="button"
                      onClick={() =>
                        navigate(`/candidates/${activeRecord.candidateId}`)
                      }
                    >
                      {activeRecord.candidate}
                      <Icon name="external" />
                    </button>
                  ) : (
                    "未关联"
                  )}
                </dd>
              </div>
            </dl>
            {activeRecord.files.length > 0 && <section>
              <h4>相关文件</h4>
              <AttachmentFiles files={activeRecord.files} source="面试资料" compact />
            </section>}
            {!readOnly && <footer>
              <Button tone="danger-outline" onClick={() => setDeleteTarget(activeRecord)}>删除</Button>
              <Button onClick={() => openRecordEditor(activeRecord)}>编辑</Button>
              <Button onClick={updateStatus}>
                {activeRecord.status === "已失效" ? "恢复为仍适用" : "标记为已失效"}
              </Button>
            </footer>}
          </div>
        ) : null}
      </Drawer>

      <Modal
        open={Boolean(deleteTarget)}
        isolateEscape
        closeDisabled={saving}
        close={() => { if (!saving) setDeleteTarget(null); }}
        title="删除沟通记录"
        description={deleteTarget?.files.length
          ? `这条记录及其 ${deleteTarget.files.length} 份附件将一并删除，已生成的面试指南不受影响。`
          : "删除这条记录不会影响已生成的面试指南。"}
        footer={<>
          <Button disabled={saving} onClick={() => setDeleteTarget(null)}>取消</Button>
          <Button tone="danger" loading={saving} onClick={confirmDelete}>确认删除</Button>
        </>}
      >
        <p className="s4-asset-long-text">{deleteTarget?.content || deleteTarget?.title}</p>
      </Modal>

      <Modal
        open={newRecordOpen}
        closeDisabled={saving}
        close={() => { if (!saving) setNewRecordOpen(false); }}
        size="lg"
        title={editingRecordId ? "编辑沟通记录" : "新增沟通记录"}
        description="记录候选人回访、客户沟通或猎头获得的面试信息。"
        footer={
          <>
            <Button disabled={saving} onClick={() => setNewRecordOpen(false)}>取消</Button>
            <Button tone="primary" loading={saving} onClick={saveRecord}>
              保存记录
            </Button>
          </>
        }
      >
        <div className="s4-interview-record-form">
          <FormField
            label="备注"
            span={2}
            error={recordSubmitted && empty ? "请填写需要保存的沟通内容，或添加文件。" : ""}
            help="备注和相关文件至少填写一项。"
          >
            <TextArea
              value={recordDraft.content}
              onChange={(content) =>
                setRecordDraft((current) => ({ ...current, content }))
              }
              rows={6}
              placeholder="例如：二面新增了数据质量追问，重点问失败样本定义、标注成本和数据治理取舍……"
            />
          </FormField>
          <FormField label="流程阶段" help={recordDraft.round && !stageNames.includes(recordDraft.round) ? `原记录为“${recordDraft.round}”，可保留原值或选择当前岗位的阶段。此处分类不会推进候选人。` : "仅分类这条沟通记录，不改变候选人的流程阶段。"}>
            <SelectMenu
              label="选择流程阶段"
              ariaLabel="流程阶段"
              value={recordDraft.round}
              options={stageNames}
              onChange={(round) =>
                setRecordDraft((current) => ({ ...current, round }))
              }
            />
          </FormField>
          <FormField label="关联候选人">
            <SelectMenu
              label="可选关联候选人"
              value={recordDraft.candidate}
              options={[
                ...new Set(
                  ["林昊", "赵星羽", "陈楚宁", recordDraft.candidate].filter(
                    Boolean,
                  ),
                ),
              ]}
              searchable
              onChange={(candidate) =>
                setRecordDraft((current) => ({ ...current, candidate }))
              }
            />
          </FormField>
          <FormField label="信息来源">
            <TextInput
              value={recordDraft.source}
              ariaLabel="信息来源"
              onChange={(source) =>
                setRecordDraft((current) => ({ ...current, source }))
              }
              placeholder="猎头手动记录"
            />
          </FormField>
          <FormField label="获知时间">
            <DatePicker
              label="选择获知时间"
              value={recordDraft.date}
              onChange={(date) =>
                setRecordDraft((current) => ({ ...current, date }))
              }
              mode="date"
              initialYear={2026}
            />
          </FormField>
          <FormField label="相关文件（可多选）" span={2}
            help={existing ? "添加和删除附件立即生效，取消编辑不会撤销。" : ""}>
            {existing && <AttachmentFiles compact source="面试资料" busy={saving} files={existing.files}
              blockLast={!existing.content.trim() && existing.files.length === 1}
              remove={async file => {
                replaceFiles(existing.files.filter(f => f !== file));
                await forgetFiles([file]);
              }} />}
            <FileDrop {...interviewAttachmentOptions} multiple files={recordDraft.files} disabled={saving}
              error={fileError} onFiles={selectFiles} />
            <small className="s4-prototype-note">【原型说明，正式实现不展示】仅在浏览器本地演示，请使用虚构资料。</small>
          </FormField>
        </div>
      </Modal>
    </div>
  );
}
