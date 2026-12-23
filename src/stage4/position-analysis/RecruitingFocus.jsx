import { Fragment, useState } from "react";
import { ArrowRight, LogIn, Search, Send, Target, Users } from "lucide-react";
import { Button, FieldGroup, StatusBadge, useToast } from "../asset-ui";
import { IconButton } from "../../stage1/ui";
import { routeRows } from "./focus";
import { fields, keywordText } from "./samples";
import "./recruiting-focus.css";

const sections = {
  goal: "岗位定位",
  routes: "寻访路线",
  signals: "简历判断与初聊",
  client: "客户确认事项",
  role: "岗位解析",
  strategy: "招聘难度与找人建议",
};
const profileKeys = ["transfer", "peers", "level", "culture", "soft"];

function useDetails(focus) {
  const [expanded, setExpanded] = useState([]);
  const keys = [];
  if (focus.goal) keys.push("goal");
  if (focus.keywords) keys.push("routes", "signals");
  if (focus.question) keys.push("client");
  if (["upstream", "output", "downstream", "partners", ...profileKeys].some((key) => key in focus))
    keys.push("role");
  if (focus.path || focus.reason || focus.appeal) keys.push("strategy");
  const all = keys.every((key) => expanded.includes(key));
  const brief = (key) => !expanded.includes(key);
  const toggle = (key) => {
    if (!keys.includes(key)) return null;
    const open = !brief(key);
    return (
      <Button
        size="sm"
        tone="ghost"
        className="pf-reveal"
        aria-label={open ? "收起" + sections[key] : "展开" + sections[key] + "全文"}
        aria-expanded={open}
        icon={open ? "chevronUp" : "chevronDown"}
        onClick={() =>
          setExpanded((now) => (now.includes(key) ? now.filter((item) => item !== key) : [...now, key]))
        }
      >
        {open ? "收起" : "全文"}
      </Button>
    );
  };
  const toggleAll = keys.length > 0 && (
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

export function CopyAction({ text, label, subject, iconOnly }) {
  const notify = useToast();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      notify("已复制" + subject);
    } catch {
      notify("复制失败，请手动选择" + subject, "error");
    }
  };
  if (iconOnly)
    return <IconButton icon="copy" label={"复制：" + text} title="复制关键词" onClick={copy} />;
  return (
    <Button size="sm" icon="copy" onClick={copy}>
      {label}
    </Button>
  );
}

function ShortGoal({ text }) {
  const parts = /^(优先找|先找)(.+?)(的人[。！]?)$/u.exec(text);
  if (!parts) return <strong>{text}</strong>;
  return (
    <>
      {parts[1]}
      <strong>{parts[2]}</strong>
      {parts[3]}
    </>
  );
}

function SearchPlan({ guide, keywords, details, edit }) {
  const short = details.brief("routes");
  const signals = details.brief("signals");
  const routes = routeRows(guide, keywords);
  return (
    <>
      <FieldGroup
        title={short ? "寻访路线" : "去哪里找，怎么搜"}
        className={short ? "pv-routes pf-short" : "pv-routes"}
        action={
          <div className="s4-command-actions">
            {details.toggle("routes")}
            {edit("寻访关键词", "编辑关键词")}
          </div>
        }
      >
        <div className="pv-scope">
          <Search size={16} aria-hidden="true" />
          <p>{guide.scope[short ? 0 : 1]}</p>
        </div>
        {short ? (
          <div className="pf-routes">
            <div className="pf-columns" aria-hidden="true">
              <span>团队与职位</span>
              <span>搜索词</span>
              <span>核实重点</span>
            </div>
            {routes.map((route) => (
              <section key={route.condition} className="pf-route">
                <div>
                  <h3>
                    <span>{route.condition}</span>
                    {route.team}
                  </h3>
                  <p>{route.titles}</p>
                </div>
                <div className="pf-queries">
                  {!route.rows.length && <p>暂无寻访组合</p>}
                  {route.rows.map((row, i) => (
                    <div className="pf-query" key={i}>
                      <div>
                        <b>{keywordText(row)}</b>
                        <CopyAction text={keywordText(row)} subject="关键词" iconOnly />
                      </div>
                      <p>{route.checks[i] ?? row.at(-1)}</p>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <dl>
            {routes.map((route) => (
              <div key={route.condition} className="pv-route">
                <dt>{route.condition}</dt>
                <dd>
                  <h3>{route.team}</h3>
                  <p className="pv-titles">职位：{route.titles}</p>
                  <p>{route.detail}</p>
                  {!route.rows.length && <p>暂无寻访组合</p>}
                  {route.rows.map((row, i) => (
                    <div className="pv-query" key={i}>
                      <div>
                        <b>{keywordText(row)}</b>
                        <CopyAction text={keywordText(row)} label="复制" subject="关键词" />
                      </div>
                      <p>{row.at(-1)}</p>
                    </div>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        )}
        <div className="pv-company-source">
          <b>{short ? "找目标公司" : "目标公司从哪来"}</b>
          <p>{guide.companies[short ? 0 : 1]}</p>
        </div>
      </FieldGroup>
      <FieldGroup
        title={signals ? "简历判断与初聊" : "先联系谁，第一通电话问什么"}
        action={details.toggle("signals")}
        className={signals ? "pv-signals pf-short" : "pv-signals"}
      >
        {!signals && <h3>简历示例</h3>}
        {[
          ["优先联系", guide.priority],
          ["先核实", guide.verify],
        ].map(([label, examples], i) => (
          <div className="pv-example" key={label}>
            <b>{label}</b>
            <div>
              {(signals ? examples.slice(0, 1) : examples).map(([brief, excerpt, check]) => (
                <div key={brief}>
                  <q>{signals ? brief : excerpt}</q>
                  {(!signals || i === 1) && <p>{check}</p>}
                </div>
              ))}
            </div>
          </div>
        ))}
        <div className="pv-call">
          <div>
            <h3>电话追问</h3>
            <CopyAction text={guide.call} label="复制问题" subject="问题" />
          </div>
          <p>{guide.call}</p>
          <p>
            {!signals && <strong>值得约聊：</strong>}
            {guide.followUp[signals ? 0 : 1]}
          </p>
        </div>
      </FieldGroup>
    </>
  );
}

const stages = [
  ["upstream", LogIn],
  ["output", Send],
  ["downstream", Users],
];

export function RecruitingFocus({ report, edit, actions, targets, keywords }) {
  const focus = report.focus;
  const details = useDetails(focus);
  const { brief, toggle, toggleAll } = details;
  const value = (section, key) => (brief(section) ? (focus[key]?.short ?? report[key]) : report[key]);
  const path = value("strategy", "path");
  const steps = path.split("\n").filter((step) => step.trim());
  const shortGoal = brief("goal") && focus.goal;
  return (
    <div className="pv-report pf-interactive">
      <div className="s4-command-actions">
        {toggleAll}
        {actions}
      </div>
      <section className={shortGoal ? "pv-summary pf-overview" : "pv-summary"}>
        <div className="pv-goal">
          <Target size={21} aria-hidden="true" />
          <h2>{shortGoal ? <ShortGoal text={shortGoal.short} /> : report.goal}</h2>
          {!shortGoal && toggle("goal")}
        </div>
        {shortGoal && (
          <>
            <div className="pf-delivery">
              <span>看交付</span>
              {shortGoal.delivery.map((step, i) => (
                <Fragment key={step}>
                  {i > 0 && <ArrowRight size={15} aria-hidden="true" />}
                  <b>{step}</b>
                </Fragment>
              ))}
            </div>
            {toggle("goal")}
          </>
        )}
      </section>
      <div className="pv-layout pv-hunt">
        {focus.keywords ? (
          <SearchPlan guide={focus.keywords} keywords={report.keywords} details={details} edit={edit} />
        ) : (
          keywords
        )}
        <section className={brief("client") ? "pv-brief pf-short" : "pv-brief"}>
          <div className="pv-line">
            <b>建议问客户</b>
            <p>{value("client", "question")}</p>
            {toggle("client")}
          </div>
          {focus.question && (
            <div className="pv-line">
              <b>根据答复调整</b>
              <p>{focus.question.decision[brief("client") ? 0 : 1]}</p>
            </div>
          )}
        </section>
      </div>
      <div className="pv-layout">
        <FieldGroup
          title="岗位解析"
          className={brief("role") ? "pv-role pf-short" : "pv-role"}
          action={
            <div className="s4-command-actions">
              {toggle("role")}
              {edit("岗位解析", "编辑解析")}
            </div>
          }
        >
          <div className="pv-map">
            {stages.map(([key, Mark], i) => (
              <Fragment key={key}>
                <section className={"pv-stage pv-" + key}>
                  <h3>
                    <Mark size={17} aria-hidden="true" />
                    {fields[key]}
                  </h3>
                  <p>{value("role", key)}</p>
                </section>
                {i < 2 && <ArrowRight className="pv-next" size={21} aria-hidden="true" />}
              </Fragment>
            ))}
          </div>
          <div className="pv-line pv-loop">
            <b>{fields.partners}</b>
            <p>{value("role", "partners")}</p>
          </div>
          <div className="pv-profile">
            {profileKeys.map((key) => (
              <div key={key} className="pv-line">
                <b>{fields[key]}</b>
                <p>{value("role", key)}</p>
              </div>
            ))}
          </div>
        </FieldGroup>
        <aside className="pv-aside">
          <FieldGroup
            title={
              <>
                招聘难度与找人建议
                <StatusBadge tone={report.difficulty === "较高" ? "warning" : "info"}>
                  {report.difficulty}
                </StatusBadge>
              </>
            }
            className="pv-strategy"
            action={
              <div className="s4-command-actions">
                {toggle("strategy")}
                {edit("招聘难度与找人建议")}
              </div>
            }
          >
            <section className="pv-order">
              <h3>经历核实顺序</h3>
              {steps.length > 1 ? (
                <ol>
                  {steps.map((step) => (
                    <li key={step}>
                      <p>{step}</p>
                    </li>
                  ))}
                </ol>
              ) : (
                <p>{path}</p>
              )}
            </section>
            {["reason", "appeal"].map((key) => (
              <section key={key}>
                <h3>{fields[key]}</h3>
                <p>{value("strategy", key)}</p>
              </section>
            ))}
          </FieldGroup>
          {targets}
        </aside>
      </div>
    </div>
  );
}
