import { Fragment, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  CornerDownRight,
  Users,
  LogIn,
  Search,
  Send,
  Target,
} from "lucide-react";
import {
  Button,
  DetailHeader,
  Drawer,
  FieldGroup,
  Modal,
  StateBanner,
  StatusBadge,
  useToast,
} from "../asset-ui";
import { IconButton } from "../../stage1/ui";
import { compactReport, compactRoutes, shortGuide } from "./focus-example";
import { EditAnalysis, ItemsEditor } from "./Report";
import { fields } from "./samples";
import { focus, jd, rationale, sensorReport, sourcing } from "./sensor-example";
import "./recruiting-focus.css";
import "./visual-preview.css";

function Emphasis({ text, phrase }) {
  const at = phrase ? text.indexOf(phrase) : -1;
  if (at === -1) return text;
  return (
    <>
      {text.slice(0, at)}
      <strong>{phrase}</strong>
      {text.slice(at + phrase.length)}
    </>
  );
}

const sections = {
  goal: "岗位定位",
  routes: "寻访路线",
  signals: "简历判断与初聊",
  client: "客户确认事项",
  role: "岗位解析",
  strategy: "招聘难度与找人建议",
};

function useDetails(enabled) {
  const [expanded, setExpanded] = useState([]);
  const keys = Object.keys(sections);
  const all = expanded.length === keys.length;
  const brief = (key) => enabled && !expanded.includes(key);
  const toggle = (key) => {
    if (!enabled) return null;
    const open = !brief(key);
    return (
      <Button
        size="sm"
        tone="ghost"
        className="pf-reveal"
        aria-label={
          open ? "收起" + sections[key] : "展开" + sections[key] + "全文"
        }
        aria-expanded={open}
        icon={open ? "chevronUp" : "chevronDown"}
        onClick={() =>
          setExpanded((previous) =>
            previous.includes(key)
              ? previous.filter((k) => k !== key)
              : [...previous, key],
          )
        }
      >
        {open ? "收起" : "全文"}
      </Button>
    );
  };
  const toggleAll = enabled && (
    <Button
      icon={all ? "chevronUp" : "chevronDown"}
      aria-expanded={all}
      onClick={() => setExpanded(all ? [] : keys)}
    >
      {all ? "收起全部" : "展开全部"}
    </Button>
  );
  return { brief, toggle, toggleAll };
}

function Overview({ report, compact, toggle }) {
  if (compact)
    return (
      <section className="pv-summary pf-overview">
        <div className="pv-goal">
          <Target size={21} aria-hidden="true" />
          <h2>
            <Emphasis text={report.goal} phrase="主导过激光传感器量产整改" />
          </h2>
        </div>
        <div className="pf-delivery">
          <span>看交付</span>
          <b>定位漂移</b>
          <ArrowRight size={15} aria-hidden="true" />
          <b>制定整改方案</b>
          <ArrowRight size={15} aria-hidden="true" />
          <b>通过质量验收</b>
        </div>
        {toggle}
      </section>
    );

  const [goal, secondary] =
    report.goal === sensorReport.goal ? report.goal.split("，") : [report.goal];
  return (
    <section className="pv-summary">
      <div className="pv-goal">
        <Target size={21} aria-hidden="true" />
        <h2>
          <Emphasis text={goal} phrase={focus.goal} />
        </h2>
        {toggle}
      </div>
      {secondary && (
        <div className="pv-line">
          <b>筛选侧重</b>
          <p>{secondary}</p>
        </div>
      )}
    </section>
  );
}

function CopyAction({ text, label, subject, iconOnly }) {
  const notify = useToast();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      notify("已复制" + subject);
    } catch {
      notify("复制失败，请手动选择" + subject);
    }
  };
  if (iconOnly)
    return (
      <IconButton
        icon="copy"
        label={"复制：" + text}
        title="复制关键词"
        onClick={copy}
      />
    );
  return (
    <Button size="sm" icon="copy" onClick={copy}>
      {label}
    </Button>
  );
}

function EditSearches({ routes, close, save }) {
  const [draft, setDraft] = useState(routes);
  const [error, setError] = useState("");
  const apply = () => {
    const normalized = draft.map((route) => ({
      ...route,
      keywords: route.keywords.map(([words, note]) => [
        words.trim().split(/\s+/).join(" "),
        note.trim(),
      ]),
    }));
    for (const { condition, keywords } of normalized) {
      for (const [words] of keywords) {
        if (!words)
          return setError(
            "请补充「" + condition + "」中的空白关键词，或移除该组合。",
          );
      }
    }
    save(normalized);
    close();
  };
  return (
    <Modal
      open
      size="lg"
      title="编辑寻访关键词"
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
      <div className="pa-form pv-keywords-edit">
        {draft.map(({ condition, keywords }, i) => (
          <section className="pa-form" key={condition}>
            <h3>{condition}</h3>
            <ItemsEditor
              name="keywords"
              rows={keywords}
              change={(rows) => {
                setDraft(
                  draft.map((route, j) =>
                    j === i ? { ...route, keywords: rows } : route,
                  ),
                );
                setError("");
              }}
            />
          </section>
        ))}
        {error && <StateBanner tone="danger" title={error} />}
      </div>
    </Modal>
  );
}

function RouteList({ routes }) {
  return (
    <div className="pf-routes">
      <div className="pf-columns" aria-hidden="true">
        <span>团队与职位</span>
        <span>搜索词</span>
        <span>核实重点</span>
      </div>
      {compactRoutes(routes).map(({ condition, team, titles, keywords }) => (
        <section key={condition} className="pf-route">
          <div>
            <h3>
              <span>{condition}</span>
              {team}
            </h3>
            <p>{titles}</p>
          </div>
          <div className="pf-queries">
            {keywords.map(([words, note], i) => (
              <div className="pf-query" key={i}>
                <div>
                  <b>{words}</b>
                  <CopyAction text={words} subject="关键词" iconOnly />
                </div>
                {note && <p>{note}</p>}
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function SearchPlan({ report, details }) {
  const { brief, toggle } = details;
  const shortRoutes = brief("routes");
  const shortSignals = brief("signals");
  const shortClient = brief("client");
  const guide = shortRoutes ? shortGuide : sourcing;
  const signals = shortSignals ? shortGuide : sourcing;
  const [routes, setRoutes] = useState(sourcing.routes);
  const [editing, setEditing] = useState(false);
  return (
    <div className="pv-layout pv-hunt">
      <FieldGroup
        title={shortRoutes ? "寻访路线" : "去哪里找，怎么搜"}
        className={shortRoutes ? "pv-routes pf-short" : "pv-routes"}
        action={
          <div className="s4-command-actions">
            {toggle("routes")}
            <Button size="sm" icon="edit" onClick={() => setEditing(true)}>
              编辑关键词
            </Button>
          </div>
        }
      >
        <div className="pv-scope">
          <Search size={16} aria-hidden="true" />
          <p>{guide.scope}</p>
        </div>
        {shortRoutes ? (
          <RouteList routes={routes} />
        ) : (
          <dl>
            {routes.map(({ condition, team, titles, keywords }) => (
              <div className="pv-route" key={condition}>
                <dt>{condition}</dt>
                <dd>
                  <h3>{team}</h3>
                  <p className="pv-titles">职位：{titles}</p>
                  {keywords.map(([words, note], i) => (
                    <div className="pv-query" key={i}>
                      <div>
                        <b>{words}</b>
                        <CopyAction
                          text={words}
                          label="复制"
                          subject="关键词"
                        />
                      </div>
                      {note && <p>{note}</p>}
                    </div>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        )}
        {editing && (
          <EditSearches
            routes={routes}
            save={setRoutes}
            close={() => setEditing(false)}
          />
        )}
        <div className="pv-company-source">
          <b>{shortRoutes ? "找目标公司" : "目标公司从哪来"}</b>
          <p>
            {report.targets.length
              ? report.targets
                  .map((t) => [t.name, t.team].filter(Boolean).join(" · "))
                  .join("；")
              : guide.companies}
          </p>
        </div>
      </FieldGroup>
      <FieldGroup
        title={shortSignals ? "简历判断与初聊" : "先联系谁，第一通电话问什么"}
        action={toggle("signals")}
        className={shortSignals ? "pv-signals pf-short" : "pv-signals"}
      >
        {!shortSignals && <h3>简历示例</h3>}
        {signals.examples.map(({ label, excerpt, check }) => (
          <div className="pv-example" key={label}>
            <b>{label}</b>
            <div>
              <q>{excerpt}</q>
              {check && <p>{check}</p>}
            </div>
          </div>
        ))}
        <div className="pv-call">
          <div>
            <h3>电话追问</h3>
            <CopyAction
              text={sourcing.question}
              label="复制问题"
              subject="问题"
            />
          </div>
          <p>{sourcing.question}</p>
          <p>
            {!shortSignals && <strong>值得约聊：</strong>}
            {signals.followUp}
          </p>
        </div>
      </FieldGroup>
      <section className={shortClient ? "pv-brief pf-short" : "pv-brief"}>
        <div className="pv-line">
          <b>建议问客户</b>
          <p>
            <Emphasis text={report.question} phrase={focus.question} />
          </p>
          {toggle("client")}
        </div>
        <div className="pv-line">
          <b>根据答复调整</b>
          <p>{shortClient ? shortGuide.decision : sourcing.decision}</p>
        </div>
      </section>
    </div>
  );
}

function Flow({ report }) {
  return (
    <div className="pv-flow">
      <div className="pv-map">
        {[
          ["upstream", LogIn],
          ["output", Send],
          ["downstream", Users],
        ].map(([key, Mark], i) => (
          <Fragment key={key}>
            <section className={"pv-stage pv-" + key}>
              <h3>
                <Mark size={17} aria-hidden="true" />
                {fields[key]}
              </h3>
              <p>
                <Emphasis
                  text={report[key].replaceAll("；", "；\n")}
                  phrase={focus[key]}
                />
              </p>
            </section>
            {i < 2 && (
              <ArrowRight className="pv-next" size={21} aria-hidden="true" />
            )}
          </Fragment>
        ))}
      </div>
      <div className="pv-line pv-loop">
        <b>{fields.partners}</b>
        <p>{report.partners}</p>
      </div>
    </div>
  );
}

function Strategy({ report }) {
  const path = report.path;
  const steps =
    path === sensorReport.path ? path.match(/[^，；]+[，；]?/g) : null;
  return (
    <>
      <section className="pv-order">
        <h3>经历核实顺序</h3>
        {steps ? (
          <>
            <ol>
              {steps.slice(0, 3).map((step, i) => (
                <li key={i}>
                  <p>{step}</p>
                </li>
              ))}
            </ol>
            <p className="pv-condition">
              <CornerDownRight size={15} aria-hidden="true" />
              {steps.slice(3).join("")}
            </p>
          </>
        ) : (
          <p>{path}</p>
        )}
      </section>
      {["reason", "appeal"].map((key) => (
        <section key={key}>
          <h3>{fields[key]}</h3>
          <p>
            <Emphasis
              text={report[key]
                .replace("。可让步项", "。\n可让步项")
                .replace("；难点在于", "；\n难点在于")}
              phrase={focus[key]}
            />
          </p>
        </section>
      ))}
    </>
  );
}

export function VisualPreview({ allowFocus }) {
  const details = useDetails(allowFocus);
  const { brief, toggle, toggleAll } = details;
  const navigate = useNavigate();
  const [report, setReport] = useState(sensorReport);
  const [edit, setEdit] = useState("");
  const [proof, setProof] = useState(false);
  const summary = allowFocus ? compactReport(report) : report;
  const view = (key) => (brief(key) ? summary : report);
  const role = view("role");
  const editButton = (key, label = "编辑") => (
    <Button icon="edit" size="sm" onClick={() => setEdit(key)}>
      {label}
    </Button>
  );
  return (
    <div
      className={
        "s4-detail-page pv-report pv-preview" + (allowFocus ? " pf-interactive" : "")
      }
    >
      <DetailHeader
        icon="briefcase"
        title="传感器工程师 · 量产整改"
        subtitle="虚构明川设备 · 上海 · 招聘分析"
        backLabel="返回岗位列表"
        onBack={() => navigate("/positions")}
      >
        {toggleAll}
        <Button icon="file" onClick={() => setProof(true)}>
          分析依据
        </Button>
      </DetailHeader>
      <Overview
        report={view("goal")}
        compact={brief("goal")}
        toggle={toggle("goal")}
      />
      <SearchPlan report={view("client")} details={details} />
      <div className="pv-layout">
        <FieldGroup
          title="岗位解析"
          className={brief("role") ? "pv-role pf-short" : "pv-role"}
          action={
            <div className="s4-command-actions">
              {toggle("role")}
              {editButton("岗位解析", "编辑解析")}
            </div>
          }
        >
          <Flow report={role} />
          <div className="pv-profile">
            {["transfer", "peers", "level", "culture", "soft"].map((key) => (
              <div key={key} className="pv-line">
                <b>{fields[key]}</b>
                <p>
                  <Emphasis text={role[key]} phrase={focus[key]} />
                </p>
              </div>
            ))}
          </div>
        </FieldGroup>
        <aside className="pv-aside">
          <FieldGroup
            title={
              <>
                招聘难度与找人建议
                <StatusBadge
                  tone={report.difficulty === "较高" ? "warning" : "info"}
                >
                  {report.difficulty}
                </StatusBadge>
              </>
            }
            className="pv-strategy"
            action={
              <div className="s4-command-actions">
                {toggle("strategy")}
                {editButton("招聘难度与找人建议")}
              </div>
            }
          >
            <Strategy report={view("strategy")} />
          </FieldGroup>
          <FieldGroup
            title="建议挖猎的公司"
            className="pv-targets"
            action={editButton("建议挖猎的公司")}
          >
            {report.targets.length === 0 ? (
              <p>暂无可核实的目标团队</p>
            ) : (
              report.targets.map(({ name, team, reason }, i) => (
                <section key={i}>
                  <b>{[name, team].filter(Boolean).join(" · ")}</b>
                  <p>{reason}</p>
                </section>
              ))
            )}
          </FieldGroup>
        </aside>
      </div>
      {edit && (
        <EditAnalysis
          section={edit}
          close={() => setEdit("")}
          value={report}
          save={(patch) => setReport({ ...report, ...patch })}
        />
      )}
      <Drawer
        open={proof}
        title="分析依据"
        className="pv-evidence"
        close={() => setProof(false)}
      >
        <section>
          <h3>分析时的岗位原文</h3>
          <p>{jd}</p>
        </section>
        <section>
          <h3>分析判断</h3>
          <p>{rationale}</p>
          <p>协作分工、可迁移背景和寻访顺序是寻访建议，不是招聘硬性要求。</p>
        </section>
      </Drawer>
    </div>
  );
}
