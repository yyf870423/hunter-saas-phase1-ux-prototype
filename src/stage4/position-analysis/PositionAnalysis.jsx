import { useState } from "react";
import { useSearchParams, useLocation } from "react-router-dom";
import {
  Button,
  CustomCheckbox,
  FieldGroup,
  FormField,
  Modal,
  StateBanner,
  TextArea,
  useToast,
} from "../asset-ui";
import { runOpportunityCommand, getOpportunityPermission } from "../opportunity-store";
import { describe, EditAnalysis, Report } from "./Report";
import { fields, analysisSample, proposals, exampleWish } from "./samples";
import { Progress, putRun, useRuns } from "./runs";

function Setup({ position, jd, close, start }) {
  const [wish, setWish] = useState("");
  const [revise, setRevise] = useState(false);
  return (
    <Modal
      open
      title={jd ? "AI 解析当前岗位" : "分析招聘需求"}
      description={position.name + " · " + position.company}
      size="lg"
      close={close}
      footer={
        <>
          <Button onClick={close}>取消</Button>
          <Button tone="primary" icon="sparkles" onClick={() => start(wish.trim(), jd && revise)}>
            {jd ? "开始解析" : "开始分析"}
          </Button>
        </>
      }
    >
      <div className="pa-form">
        <FormField label={jd ? "补充要求" : "分析要求"}>
          <TextArea rows={5} value={wish} onChange={setWish} placeholder={"例如：" + exampleWish} />
        </FormField>
        {jd && <CustomCheckbox label="同时生成岗位 JD 修改建议" checked={revise} onChange={setRevise} />}
        <small>
          {jd ? "提取招聘要求并生成招聘分析" : "仅更新招聘分析，不修改岗位 JD 和招聘要求"}，不会新增任务。
        </small>
        <div className="pa-form">
          <small>【原型说明，正式实现不展示】选择示例可体验不同优化方向。</small>
          <div className="s4-command-actions">
            {[
              ["补充目标团队", exampleWish],
              ["只改关键词", "只改寻访关键词，优先汽车零部件量产背景。"],
              ["科研优先", "客户更关注研究和原型验证，请先找有方法创新经历的人。"],
            ].map(([label, text]) => (
              <Button key={label} size="sm" onClick={() => setWish(text)}>
                {label}
              </Button>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}

function Comparison({ field, previous, suggestion }) {
  const added =
    field === "targets" &&
    suggestion.length > previous.length &&
    JSON.stringify(suggestion.slice(suggestion.length - previous.length)) === JSON.stringify(previous);
  return (
    <>
      <div className="pa-old">
        <small>当前内容</small>
        <p>{added ? previous.map((t) => t.name).join("、") || "暂无建议" : describe(field, previous)}</p>
      </div>
      <div className="pa-new">
        <small>{added ? "优先新增" : "AI 建议"}</small>
        <p>
          {describe(field, added ? suggestion.slice(0, suggestion.length - previous.length) : suggestion)}
        </p>
      </div>
    </>
  );
}

function Review({ run, before, leave, apply, discard }) {
  const [edit, setEdit] = useState("");
  const changes = run.changes;
  const selected = run.selected || [];
  const update = (patch) => putRun(run.id, patch);
  const old = { ...before, jd: run.source.jd, requirements: run.source.requirements };
  return (
    <section className="pa-review" aria-label="审核岗位解析结果">
      {Object.keys(changes).length > 0 && (
        <FieldGroup
          title={run.initial ? "另选岗位资料变更" : "核对分析建议"}
          description={run.source.wish || "根据现有岗位资料重新分析"}
          action={
            !run.initial && (
              <Button size="sm" onClick={leave}>
                返回原分析
              </Button>
            )
          }
        >
          {Object.keys(changes).map((k) => (
            <article key={k} className="pa-diff">
              <div className="pa-title">
                <CustomCheckbox
                  label={fields[k]}
                  ariaLabel={"采纳" + fields[k]}
                  checked={selected.includes(k)}
                  onChange={(on) =>
                    update({ selected: on ? [...selected, k] : selected.filter((x) => x !== k) })
                  }
                />
                <Button size="sm" icon="edit" onClick={() => setEdit(k)}>
                  修改建议
                </Button>
              </div>
              <Comparison field={k} previous={old[k]} suggestion={changes[k]} />
              <div>
                <small>调整依据</small>
                <p>{run.reasons[k]}</p>
              </div>
            </article>
          ))}
        </FieldGroup>
      )}
      <footer className="pa-tools">
        <small>
          {run.initial
            ? "首次招聘分析"
            : "已选 " + selected.length + " / " + Object.keys(changes).length + " 项"}
        </small>
        <div className="s4-command-actions">
          <Button onClick={discard}>放弃建议</Button>
          <Button
            tone="primary"
            disabled={!run.initial && !selected.length}
            onClick={() => apply(Object.fromEntries(selected.map((k) => [k, changes[k]])))}
          >
            {run.initial
              ? selected.length
                ? "采纳分析及 " + selected.length + " 项变更"
                : "采纳招聘分析"
              : selected.length
                ? "采纳 " + selected.length + " 项"
                : "采纳所选"}
          </Button>
        </div>
      </footer>
      {edit && (
        <EditAnalysis
          section={fields[edit]}
          keys={[edit]}
          value={changes}
          close={() => setEdit("")}
          save={(patch) =>
            update({
              changes: { ...changes, ...patch },
              selected: [...new Set([...selected, edit])],
            })
          }
        />
      )}
    </section>
  );
}

const suggestions = (role, before, wish, revise, jd) => {
  const requirements = role.requirements || role.confirmedRequirements?.join("\n") || "";
  const source = { jd: role.jd, requirements, wish };
  const changes = proposals(role, before, wish, revise);
  if (jd) {
    const explicit = role.jd?.split("任职要求").at(1)?.split("加分项")[0].trim();
    if (explicit && !requirements.includes(explicit) && explicit !== role.hiringAnalysis?.suggested)
      changes.requirements = explicit;
  }
  const reasons = Object.fromEntries(
    Object.keys(changes).map((k) => [
      k,
      k === "jd"
        ? "依据你选择的 JD 修改选项，单独补充加分项。"
        : k === "requirements"
          ? "摘自本次岗位原文的任职要求，采纳后仍需单独确认。"
          : k === "targets"
            ? "示例项目复盘显示该团队负责产线导入与节拍压测，具备相近的交付环境。"
            : k === "transfer"
              ? "汽车产线的节拍验证可迁移，但不等于已具备机器人策略研发经验。"
              : k === "keywords"
                ? "根据本次寻访侧重点调整搜索顺序，不增加筛选门槛。"
                : wish
                  ? "依据本次指导意见调整，原有的明确要求仍保留。"
                  : "从岗位职责中的实际交付任务提炼。",
    ]),
  );
  return { source, changes, reasons };
};

export function PositionAnalysis({ position, seeded = false }) {
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const existing = position.hiringAnalysis;
  const current = existing?.value || (seeded ? analysisSample(position) : null);
  const source = existing?.source || {
    jd: position.jd,
    requirements: position.requirements || position.confirmedRequirements?.join("\n"),
  };
  const id = "analysis-" + position.id;
  const run = useRuns().find((r) => r.id === id);
  const [show, setShow] = useState(false);
  const [setup, setSetup] = useState(false);
  const [discard, setDiscard] = useState(false);
  const notify = useToast();
  const limited = getOpportunityPermission();
  const jd = params.get("launch") === "jd";
  const close = () => {
    setSetup(false);
    if (jd) {
      const next = new URLSearchParams(params);
      next.delete("launch");
      setParams(next, { state, replace: true });
    }
  };
  const start = (wish, revise) => {
    const next = suggestions(position, current, wish, revise, jd);
    if (!current) {
      next.initial = next.changes;
      next.changes = Object.fromEntries(
        Object.entries(next.initial).filter(([k]) => k === "requirements" || k === "jd"),
      );
      delete next.initial.requirements;
      delete next.initial.jd;
    }
    close();
    putRun(id, {
      ...next,
      name: position.name,
      company: position.company,
      position: position.id,
      started: Date.now(),
      version: position.version,
      expected: existing?.revision || 0,
      selected: [],
    });
  };
  const finish = () => {
    putRun(id, null);
    setShow(false);
    setDiscard(false);
    close();
  };
  const save = (updated, adopting = false) => {
    const { jd: rewrite, requirements, ...value } = updated;
    try {
      runOpportunityCommand("position.analysis", {
        id: position.id,
        expected: adopting ? run.expected : existing?.revision || 0,
        expectedVersion: run?.version,
        jd: rewrite,
        analysis: {
          ...existing,
          value,
          source: adopting ? run.source : source,
          suggested: requirements || existing?.suggested,
        },
      });
      if (adopting) finish();
      notify(adopting ? "已采纳所选建议" : "招聘分析已保存");
    } catch (error) {
      notify(error.message, "error");
    }
  };
  const launch = (
    <Button size="sm" icon="sparkles" disabled={limited} onClick={() => setSetup(true)}>
      {current ? "重新分析" : "分析岗位"}
    </Button>
  );
  const ready = run?.status === "待审核";
  const hasChanges = ready && (run.initial || Object.keys(run.changes).length > 0);
  const report = current ? (
    <Report value={current} source={source} save={save} action={!run && launch} />
  ) : (
    !run && (
      <FieldGroup title="岗位解析" action={launch}>
        <p className="s4-long-copy">暂无招聘分析</p>
      </FieldGroup>
    )
  );
  return (
    <div className="pa-report">
      {limited && <StateBanner title="只读，无法修改招聘分析" />}
      {(setup || jd) && !run && !limited && <Setup position={position} jd={jd} start={start} close={close} />}
      {run && !ready && <Progress compact run={run} back={run.status === "已停止" ? finish : null} />}
      {ready && !show && (
        <StateBanner
          title={hasChanges ? "招聘分析已完成" : "没有新的修改建议"}
          description={run.source.wish}
          action={
            <Button disabled={limited} size="sm" onClick={hasChanges ? () => setShow(true) : finish}>
              {hasChanges ? "查看建议" : "完成"}
            </Button>
          }
        />
      )}
      {ready && show && !limited ? (
        <>
          {run.initial && (
            <>
              <div className="pa-title">
                <b>待采纳的招聘分析</b>
                <Button onClick={() => setShow(false)}>返回</Button>
              </div>
              <Report value={run.initial} source={run.source} save={(initial) => putRun(id, { initial })} />
            </>
          )}
          <Review
            run={run}
            before={current}
            leave={() => setShow(false)}
            discard={() => setDiscard(true)}
            apply={(patch) => save({ ...current, ...run.initial, ...patch }, true)}
          />
        </>
      ) : (
        report
      )}
      <Modal
        open={discard}
        title="放弃本次分析建议？"
        close={() => setDiscard(false)}
        footer={
          <>
            <Button onClick={() => setDiscard(false)}>取消</Button>
            <Button tone="danger" onClick={finish}>
              确认放弃
            </Button>
          </>
        }
      >
        现有岗位资料和招聘分析不变。
      </Modal>
    </div>
  );
}
