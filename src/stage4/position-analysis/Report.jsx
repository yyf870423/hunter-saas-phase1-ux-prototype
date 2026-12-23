import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Button,
  Drawer,
  FieldGroup,
  FormField,
  Modal,
  SelectMenu,
  StateBanner,
  StatusBadge,
  TextArea,
  TextInput,
  useToast,
} from "../asset-ui";
import { useCompanyContacts } from "../company-contact-store";
import { getOpportunityPermission } from "../opportunity-store";
import { draftReport, routeRows, routeSizes } from "./focus";
import { RecruitingFocus } from "./RecruitingFocus";
import { fields, groups, keywordText } from "./samples";
import "./analysis.css";

const difficultyOptions = ["较低", "中等", "较高", "待判断"];

export function describe(key, value) {
  if (!value || !value.length) return "暂无";
  if (key === "keywords")
    return value.map((row) => [keywordText(row), row.at(-1)].filter(Boolean).join(" · ")).join("\n");
  if (key === "targets") return value.map((t) => t.name + " · " + t.team + "：" + t.reason).join("\n");
  return value;
}

export function ItemsEditor({ name, rows, change }) {
  const words = name === "keywords";
  const companyFields = [
    ["name", "公司"],
    ["team", "目标团队"],
  ];
  const purpose = words ? 1 : "reason";
  const alter = (i, k, v) =>
    change(
      rows.map((r, n) => {
        if (i !== n) return r;
        if (words) return r.map((x, j) => (j === k ? v : x));
        return { ...r, [k]: v, ...(k !== "reason" ? { proof: "", excerpt: "" } : {}) };
      }),
    );
  return (
    <>
      {rows.map((row, i) => (
        <div className="pa-form" key={i}>
          <div className="pa-title">
            <b>
              {words ? "组合" : "优先顺序"} {i + 1}
            </b>
            <Button size="sm" onClick={() => change(rows.filter((_, j) => j !== i))}>
              移除
            </Button>
          </div>
          {words ? (
            <FormField label="关键词">
              <TextInput value={row[0]} placeholder="多个关键词用空格分隔" onChange={(v) => alter(i, 0, v)} />
            </FormField>
          ) : (
            <div className="pa-pair">
              {companyFields.map(([key, label]) => (
                <FormField key={key} label={label}>
                  <TextInput
                    ariaLabel={label + (i + 1)}
                    value={row[key]}
                    onChange={(v) => alter(i, key, v)}
                  />
                </FormField>
              ))}
            </div>
          )}
          <FormField label={words ? "寻访目的" : "推荐理由"}>
            <TextArea rows={2} value={row[purpose]} onChange={(v) => alter(i, purpose, v)} />
          </FormField>
        </div>
      ))}
      <div>
        <Button
          icon="plus"
          size="sm"
          onClick={() => change([...rows, words ? ["", ""] : { name: "", team: "", reason: "" }])}
        >
          {words ? "添加组合" : "添加公司"}
        </Button>
      </div>
    </>
  );
}
function KeywordRoutes({ guide, rows, counts, change }) {
  const sizes = counts || routeSizes(guide, rows);
  const groups = routeRows(
    { routes: guide.routes.map((route, i) => ({ ...route, checks: Array(sizes[i]).fill(null) })) },
    rows,
  );
  return (
    <div className="pa-form pv-keywords-edit">
      {groups.map((route, i) => (
        <section className="pa-form" key={route.condition}>
          <h3>{route.condition}</h3>
          <ItemsEditor
            name="keywords"
            rows={route.rows}
            change={(next) =>
              change(
                groups.flatMap((group, j) => (j === i ? next : group.rows)),
                sizes.map((size, j) => (j === i ? next.length : size)),
              )
            }
          />
        </section>
      ))}
    </div>
  );
}

export function EditAnalysis({ section, value, close, save, keys = groups[section] }) {
  const [draft, setDraft] = useState(() =>
    keys.includes("keywords")
      ? { ...value, keywords: value.keywords.map((row) => [keywordText(row), row.at(-1)]) }
      : value,
  );
  const [error, setError] = useState("");
  const apply = () => {
    const patch = {};
    for (const key of keys) {
      const v = draft[key];
      if (key === "targets" && v.some((r) => !r.name.trim() || !r.team.trim() || !r.reason.trim()))
        return setError("请填全公司、目标团队和推荐理由，或移除空白公司。");
      if (key === "keywords") {
        if (v.some(([text]) => !text.trim())) return setError("每组至少需要一个关键词。");
        if (v.some(([, purpose]) => !purpose.trim())) return setError("请填写每组关键词的寻访目的。");
        patch.keywords = v.map(([text, purpose]) => [...text.trim().split(/\s+/), purpose.trim()]);
        if (draft.counts) patch.counts = draft.counts;
        continue;
      }
      if (typeof v === "string" && !v.trim()) return setError("请填写" + fields[key] + "。");
      patch[key] = v;
    }
    save(patch);
    close();
  };
  return (
    <Modal
      open
      size="lg"
      title={"编辑" + section}
      close={close}
      footer={
        <>
          <Button onClick={close}>取消</Button>
          <Button tone="primary" onClick={apply}>
            保存修改
          </Button>
        </>
      }
    >
      <div className="pa-form">
        {keys.map((key) => {
          const change = (v) => {
            setDraft({ ...draft, [key]: v });
            setError("");
          };
          if (key === "keywords" && draft.focus?.keywords)
            return (
              <KeywordRoutes
                key={key}
                guide={draft.focus.keywords}
                rows={draft.keywords}
                counts={draft.counts}
                change={(keywords, counts) => {
                  setDraft({ ...draft, keywords, counts });
                  setError("");
                }}
              />
            );
          return Array.isArray(draft[key]) ? (
            <ItemsEditor key={key} name={key} rows={draft[key]} change={change} />
          ) : (
            <FormField label={fields[key]} key={key}>
              {key === "difficulty" ? (
                <SelectMenu
                  label="选择招聘难度"
                  ariaLabel={fields[key]}
                  options={difficultyOptions}
                  value={draft[key]}
                  onChange={change}
                />
              ) : (
                <TextArea rows={key === "jd" ? 12 : 2} value={draft[key]} onChange={change} />
              )}
            </FormField>
          );
        })}
        {error && <StateBanner tone="danger" title={error} />}
      </div>
    </Modal>
  );
}
function Lines({ data, items }) {
  return (
    <div className="s4-analysis-list">
      {items.map((k) => (
        <article key={k}>
          <b>{fields[k]}</b>
          <p>{data[k]}</p>
        </article>
      ))}
    </div>
  );
}
export function Report({ value: d, source, save, action }) {
  const [edit, setEdit] = useState("");
  const [proof, setProof] = useState(null);
  const notify = useToast();
  const navigate = useNavigate();
  const { companies, deletedCompanies } = useCompanyContacts();
  const editButton = (group, label = "编辑") =>
    !getOpportunityPermission() && (
      <Button icon="edit" size="sm" onClick={() => setEdit(group)}>
        {label}
      </Button>
    );
  const copy = async (words) => {
    try {
      await navigator.clipboard.writeText(words);
      notify("已复制关键词");
    } catch {
      notify("复制失败，请手动选择关键词", "error");
    }
  };
  const known = (target) =>
    target.proof && companies.find((c) => c.name === target.name && !deletedCompanies.includes(c.id));
  const targets = (
    <FieldGroup title="建议挖猎的公司" action={editButton("建议挖猎的公司")}>
      {!d.targets.length && <p>暂无可核实的目标团队</p>}
      {d.targets.map((t, i) => (
        <div key={i} className="pa-entry">
          <span className="pa-number">{String(i + 1).padStart(2, "0")}</span>
          <div>
            {known(t) ? (
              <a
                className="s4-inline-link"
                href={"#/companies/" + known(t).id}
                target="_blank"
                rel="noreferrer"
              >
                <b>{t.name}</b>
              </a>
            ) : (
              <b>{t.name}</b>
            )}
            <small>{t.team}</small>
            <p>{t.reason}</p>
          </div>
          {t.proof && (
            <Button size="sm" onClick={() => setProof(t)}>
              查看依据
            </Button>
          )}
        </div>
      ))}
    </FieldGroup>
  );
  const keywords = (
    <FieldGroup title="寻访关键词" action={editButton("寻访关键词")}>
      {!d.keywords.length && <p>暂无寻访组合</p>}
      {d.keywords.map((row, i) => (
        <div key={i} className="pa-entry">
          <span className="pa-number">{String(i + 1).padStart(2, "0")}</span>
          <div>
            <b>{keywordText(row)}</b>
            {row.at(-1) && <p>{row.at(-1)}</p>}
          </div>
          <Button size="sm" icon="copy" onClick={() => copy(keywordText(row))}>
            复制
          </Button>
        </div>
      ))}
    </FieldGroup>
  );
  const basisButton = (
    <Button size="sm" icon="file" onClick={() => setProof({ source })}>
      分析依据
    </Button>
  );
  return (
    <div className="pa-report">
      {d.focus ? (
        <RecruitingFocus
          report={d}
          edit={editButton}
          actions={
            <>
              {basisButton}
              {action}
            </>
          }
          targets={targets}
          keywords={keywords}
        />
      ) : (
        <>
          <div className="pa-lead">
            <div className="pa-title">
              <b>{d.goal}</b>
              {action}
            </div>
            <div className="pa-subline">
              <span>优先寻访</span>
              <p>{d.targets[0] ? d.targets[0].name + " · " + d.targets[0].team : "暂无可核实的目标团队"}</p>
            </div>
            <div className="pa-subline">
              <span>建议问客户</span>
              <p>{d.question}</p>
            </div>
          </div>
          <FieldGroup
            title="岗位解析"
            action={
              <div className="s4-command-actions">
                {basisButton}
                {editButton("岗位解析", "编辑解析")}
              </div>
            }
          >
            <div className="pa-chain">
              <h3>上下游关系</h3>
              <Lines data={d} items={["upstream", "output", "downstream", "partners"]} />
            </div>
            <Lines data={d} items={["transfer", "peers", "level", "culture", "soft"]} />
          </FieldGroup>
          <FieldGroup
            className="pa-strategy"
            title={
              <>
                招聘难度与找人建议
                <StatusBadge tone={d.difficulty === "较高" ? "warning" : "info"}>{d.difficulty}</StatusBadge>
              </>
            }
            action={editButton("招聘难度与找人建议")}
          >
            <Lines data={d} items={["reason", "appeal", "path"]} />
          </FieldGroup>
          {targets}
          {keywords}
        </>
      )}
      {edit && (
        <EditAnalysis
          section={edit}
          close={() => setEdit("")}
          value={d}
          save={(patch) => save(draftReport(d, patch))}
        />
      )}
      <Drawer
        open={!!proof}
        className="pv-evidence"
        title={proof?.name ? "建议挖猎依据" : "分析依据"}
        close={() => setProof(null)}
      >
        {proof && (
          <div className="pa-form">
            {proof.name ? (
              <>
                <b>
                  {proof.name} · {proof.team}
                </b>
                <p>{proof.excerpt}</p>
                <b>建议核实</b>
                <p>{proof.reason}</p>
                <small>{proof.proof}</small>
                {known(proof) && (
                  <div className="s4-command-actions">
                    <Button onClick={() => navigate("/companies/" + known(proof).id)}>查看公司资料</Button>
                    <Button
                      onClick={() =>
                        navigate(
                          "/new?prompt=" +
                            encodeURIComponent("梳理" + proof.name + "的组织结构（部门 / 关键岗位 / 任职人）"),
                        )
                      }
                    >
                      发起梳理
                    </Button>
                  </div>
                )}
              </>
            ) : (
              <>
                <b>分析时的岗位原文</b>
                <p>{proof.source?.jd || "暂无原文"}</p>
                <b>分析判断</b>
                <p>{proof.source?.wish ? "本次要求：" + proof.source.wish : "根据岗位交付目标、协作关系和公开资料整理。"}</p>
                <small>协作分工、可迁移背景和寻访顺序是寻访建议，不是招聘硬性要求。</small>
              </>
            )}
            <small>【原型说明，正式实现不展示】使用示例资料，未联网检索。</small>
          </div>
        )}
      </Drawer>
    </div>
  );
}
