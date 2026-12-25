import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Icon } from "../components/Icon";
import { Composer } from "../stage2/automation-ui";
import { TaskWorkStatus } from "../stage2/TaskConversation";
import { Button, StateBanner } from "./asset-ui";
import { replyText } from "./publication-search";
import { placeRest, startSearch, stopSearch, undoSearch, usePublicationRun } from "./publication-store";
import { publicationText } from "./publication-ui";

const examples = {
  papers: ["机器人抓取，近两年的", "大模型推理加速", "清华大学做自动驾驶的", "ICRA 和 RSS 上的机器人学习，不要综述"],
  patents: ["机器人抓取", "星澜机器人的专利", "动力电池散热", "机器人的实用新型，不要拓界机器人"],
};

/** 最近说的一句和它的结果。 */
function Turn({ kind, run }) {
  const navigate = useNavigate();
  const { label, unit } = publicationText[kind];
  const other = kind === "papers" ? "patents" : "papers";
  if (run.status === "running") return (
    <section className="s4-ask-turn">
      <q>{run.sentence}</q>
      <TaskWorkStatus running label={`正在从${label}库里找`} />
    </section>
  );
  if (run.status === "failed") return (
    <section className="s4-ask-turn">
      <StateBanner tone="danger" icon="warning" title="网络连接中断，没有完成" description={`“${run.sentence}”还没有找，列表没有变。`}
        action={<Button size="sm" onClick={() => startSearch(kind, run.sentence)}>重试</Button>} />
    </section>
  );
  const { answer } = run;
  const { text, how, note } = replyText(answer, kind);
  const left = answer.type === "found" ? answer.kinds.reduce((sum, one) => sum + answer.rest[one].length, 0) : 0;
  const added = Object.values(answer.added || {}).flat().length;
  return (
    <section className="s4-ask-turn" aria-live="polite" aria-label="这次的结果">
      <div>
        <q>{run.sentence}</q>
        <p>{text}{note ? ` ${note}` : ""}</p>
        {how ? <small>按这样找的：{how}</small> : null}
      </div>
      <div className="s4-ask-actions">
        {left ? <Button size="sm" onClick={() => placeRest(kind)}>其余 {left} {answer.kinds.length > 1 ? "项" : publicationText[answer.kinds[0]].unit}也放进来</Button> : null}
        {answer.type === "found" && answer.kinds.includes(other) ? <Button size="sm" onClick={() => navigate(`/${other}`)}>去看{publicationText[other].label}</Button> : null}
        {(answer.relax || []).map((item) => (
          <Button key={item.label} size="sm" onClick={() => startSearch(kind, item.label, { conditions: item.conditions, kinds: answer.kinds, follow: answer.follow })}>
            {item.label}（{item.count} {answer.kinds.length > 1 ? "项" : unit}）
          </Button>
        ))}
        {answer.toTask ? <Button size="sm" onClick={() => navigate(`/new?prompt=${encodeURIComponent(run.sentence)}`)}>到任务里说</Button> : null}
        {added ? <Button size="sm" tone="ghost" onClick={() => undoSearch(kind)}>撤销</Button> : null}
      </div>
    </section>
  );
}

/** 说一句话就开始找，找到的直接放进列表。空页面和列表上方共用。 */
export function PublicationAsk({ kind, compact = false }) {
  const run = usePublicationRun(kind);
  const [value, setValue] = useState("");
  const { label, icon } = publicationText[kind];
  const running = run?.status === "running";
  const composer = (
    <Composer
      compact={compact} ariaLabel={`想看哪方面的${label}`} value={value} onChange={setValue} streaming={running}
      placeholder={compact ? (run?.base ? `接着说，例如“年份放宽到五年”；也可以换个方面` : `还想看哪方面的${label}？找到的会加进列表`) : `例如：${examples[kind][0]}`}
      onSend={(sentence) => { setValue(""); startSearch(kind, sentence); }}
      onStop={() => { setValue(run.sentence); stopSearch(kind); }}
    />
  );
  if (compact) return <div className="s4-ask">{composer}{run && run.status !== "quiet" ? <Turn kind={kind} run={run} /> : null}</div>;
  return (
    <section className="s4-ask-start">
      <i><Icon name={icon} /></i>
      <h2>想看哪方面的{label}？</h2>
      <div className="s4-ask">
        {composer}
        {run ? <Turn kind={kind} run={run} /> : null}
        {running ? null : (
          <div className="s2-starter-prompts">
            <small>可以这样说</small>
            <div>{examples[kind].map((example) => <button type="button" key={example} onClick={() => setValue(example)}>{example}<Icon name="chevronRight" /></button>)}</div>
          </div>
        )}
      </div>
    </section>
  );
}
