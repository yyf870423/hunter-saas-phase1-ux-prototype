import { useEffect, useMemo, useRef, useState } from "react";
import { Button, CustomCheckbox, FormField, Modal, SelectMenu, StateBanner, TagList, TextArea, TextInput, useToast } from "./asset-ui";
import { candidateNames, libraryWorks, unitAliases } from "./publication-library-data";
import { emptyConditions, hasConditions, parseScopeSentence, patentTypeOptions, sortWorks, venueOptions, worksFor, yearLabel } from "./publication-scope";
import { addScopes, updateScope, usePublications, workLinks } from "./publication-store";
import { publicationText } from "./publication-ui";
import { professionalDirections, publicationIndustries } from "./publication-vocabulary";

export const scopeExamples = {
  papers: ["机器人抓取，近两年的", "大模型推理加速", "清华大学做自动驾驶的"],
  patents: ["机器人抓取", "动力电池散热", "拓界机器人的专利"],
};

const industryOptions = [...new Set(publicationIndustries.map((item) => item.level2))];
const thisYear = 2026;
const yearChoices = [["不限年份", null, null], ["近 1 年", thisYear, thisYear], ["近 2 年", thisYear - 1, thisYear], ["近 3 年", thisYear - 2, thisYear], ["近 5 年", thisYear - 4, thisYear]];

function YearSelect({ conditions, onChange }) {
  const preset = yearChoices.find(([, from, to]) => from === conditions.from && to === conditions.to)?.[0];
  const current = preset || yearLabel(conditions);
  const options = yearChoices.map(([label]) => label);
  return (
    <SelectMenu
      label="年份" ariaLabel="年份" value={current} options={preset ? options : [current, ...options]}
      onChange={(label) => {
        const choice = yearChoices.find(([name]) => name === label);
        if (choice) onChange({ from: choice[1], to: choice[2] });
      }}
    />
  );
}

function ChosenTags({ items, tone, onChange }) {
  return items.length ? (
    <TagList items={items} tone={tone} removable onRemove={(name) => onChange(items.filter((item) => item !== name))} />
  ) : null;
}

/** 方向：一句话 → 固定条件 → 用户核对后保存。新加和修改共用。 */
export function PublicationScopeDialog({ kind, sentence: initialSentence = "", scope, close, onAdded }) {
  const notify = useToast();
  const state = usePublications();
  const text = publicationText[kind];
  const [stage, setStage] = useState(scope ? "edit" : initialSentence ? "parsing" : "input");
  const [sentence, setSentence] = useState(scope?.sentence || initialSentence);
  const [name, setName] = useState(scope?.name || "");
  const [conditions, setConditions] = useState(scope?.conditions || emptyConditions());
  const [selectedKinds, setSelectedKinds] = useState([kind]);
  const [result, setResult] = useState({ unsupported: [], unmatched: false });
  const [extra, setExtra] = useState([]);
  const timer = useRef(null);
  const patch = (changes) => setConditions((current) => ({ ...current, ...changes }));

  const parse = () => {
    setStage("parsing");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      if (sentence.includes("模拟断网")) return setStage("failed");
      const parsed = parseScopeSentence(sentence, kind);
      setName(parsed.name);
      setConditions(parsed.conditions);
      setSelectedKinds(parsed.kinds);
      setResult(parsed);
      setExtra([]);
      setStage("edit");
    }, 900);
  };
  useEffect(() => {
    if (stage === "parsing") parse();
    return () => window.clearTimeout(timer.current);
    // 只在打开时识别一次；之后由按钮触发。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const found = useMemo(
    () => Object.fromEntries(["papers", "patents"].map((item) => [item, sortWorks(worksFor(item, conditions), conditions, state.links)])),
    [conditions, state.links],
  );
  const works = selectedKinds.flatMap((item) => found[item]);
  const related = works.filter((work) => workLinks(state, work.id).length).length;
  const ready = hasConditions(conditions) && selectedKinds.length > 0;
  const broad = ready && !conditions.directions.length && !conditions.keywords.length && !conditions.units.length && !conditions.people.length && !conditions.venues.length && !conditions.patentTypes.length && Boolean(conditions.industries.length);
  const suggestions = broad
    ? [...new Set(works.flatMap((work) => work.directions))].slice(0, 5)
    : [];
  const shows = (key) => conditions[key].length > 0 || extra.includes(key);
  const hidden = [kind === "papers" ? ["venues", "会议或期刊"] : ["patentTypes", "专利类型"], ["industries", "行业"], ["units", text.units], ["people", text.people], ["keywords", "关键词"], ["excludes", "不要的"]].filter(([key]) => !shows(key));
  const total = selectedKinds.map((item) => `${found[item].length} ${publicationText[item].unit}${publicationText[item].label}`).join("、");

  const save = () => {
    const base = { name: name.trim() || sentence.slice(0, 14), sentence, conditions };
    if (scope) updateScope(scope.id, base);
    else onAdded(addScopes(selectedKinds.map((item) => ({ ...base, kind: item }))));
    notify(scope ? "条件已更新" : works.length ? `已显示 ${total}` : "条件已保存，库里有了会自动出现");
    close();
  };

  const footer = stage === "input" || stage === "failed" ? (
    <>
      <Button onClick={close}>取消</Button>
      <Button tone="primary" disabled={!sentence.trim()} onClick={parse}>{stage === "failed" ? "重试" : "查找"}</Button>
    </>
  ) : stage === "parsing" ? (
    <Button onClick={close}>取消</Button>
  ) : (
    <>
      {scope ? null : <Button tone="ghost" onClick={() => setStage("input")}>改一下说法</Button>}
      <Button onClick={close}>取消</Button>
      <Button tone="primary" disabled={!ready} onClick={save}>
        {scope ? "保存" : works.length ? "显示这些" : "先保存条件"}
      </Button>
    </>
  );

  return (
    <Modal
      open close={close} size="lg" footer={footer}
      title={scope ? `修改“${scope.name}”` : stage === "edit" ? "核对条件" : `想看哪方面的${text.label}？`}
      description={stage === "edit" && !scope ? `“${sentence}”` : undefined}
    >
      {stage === "parsing" ? (
        <div className="s4-scope-parsing" role="status"><span className="s1-spinner" /><p>正在理解这句话…</p></div>
      ) : stage === "input" || stage === "failed" ? (
        <div className="s4-scope-input">
          {stage === "failed" ? <StateBanner tone="danger" icon="warning" title="网络连接中断，没有完成" description="刚才输入的内容还在，可以重试。" /> : null}
          <TextArea ariaLabel={`想看哪方面的${text.label}`} value={sentence} onChange={setSentence} rows={3} placeholder={`例如：${scopeExamples[kind][0]}`} />
          <div className="s4-scope-examples">
            {scopeExamples[kind].map((example) => <Button key={example} size="sm" onClick={() => setSentence(example)}>{example}</Button>)}
          </div>
        </div>
      ) : (
        <div className="s4-scope-editor">
          {result.unsupported.length ? (
            <StateBanner title={`“${result.unsupported.join("”“")}”用不上`} description="库里没有这项信息，其余条件照常使用。" />
          ) : null}
          {result.unmatched && conditions.keywords.length ? (
            <StateBanner title="没有对应的专业方向" description={`先按“${conditions.keywords.join("、")}”查题目和摘要，也可以自己选一个专业方向。`} />
          ) : null}
          <div className="s4-form-grid">
            <FormField label="名称"><TextInput ariaLabel="名称" value={name} onChange={setName} maxLength={14} /></FormField>
            <FormField label={kind === "papers" ? "发表年份" : "公开年份"}>
              <YearSelect conditions={conditions} onChange={patch} />
            </FormField>
            <FormField label="专业方向" span={2}>
              <SelectMenu label="选择专业方向" ariaLabel="专业方向" multiple searchable searchPlaceholder="搜索 120 项专业方向" emptyLabel="没有这个方向，可以改用关键词"
                value={conditions.directions} options={professionalDirections} onChange={(directions) => patch({ directions })} />
              <ChosenTags items={conditions.directions} tone="info" onChange={(directions) => patch({ directions })} />
            </FormField>
            {shows("keywords") ? (
              <FormField label="关键词" span={2}>
                <SelectMenu label="添加关键词" ariaLabel="关键词" multiple searchable creatable value={conditions.keywords} options={conditions.keywords}
                  onChange={(keywords) => patch({ keywords, mustInclude: keywords.length ? conditions.mustInclude || !conditions.keywords.length : false })} />
                <ChosenTags items={conditions.keywords} onChange={(keywords) => patch({ keywords, mustInclude: keywords.length ? conditions.mustInclude : false })} />
                {conditions.keywords.length && conditions.directions.length ? (
                  <CustomCheckbox checked={conditions.mustInclude} label="只看题目或摘要写到这些词的" onChange={(mustInclude) => patch({ mustInclude })} />
                ) : null}
              </FormField>
            ) : null}
            {shows("excludes") ? (
              <FormField label="不要的" span={2}>
                <SelectMenu label="添加不要的词或单位" ariaLabel="不要的" multiple searchable creatable value={conditions.excludes} options={conditions.excludes}
                  onChange={(excludes) => patch({ excludes })} />
                <ChosenTags items={conditions.excludes} onChange={(excludes) => patch({ excludes })} />
              </FormField>
            ) : null}
            {shows("patentTypes") ? (
              <FormField label="专利类型" span={2}>
                <SelectMenu label="选择专利类型" ariaLabel="专利类型" multiple value={conditions.patentTypes} options={patentTypeOptions} onChange={(patentTypes) => patch({ patentTypes })} />
                <ChosenTags items={conditions.patentTypes} onChange={(patentTypes) => patch({ patentTypes })} />
              </FormField>
            ) : null}
            {shows("venues") ? (
              <FormField label="会议或期刊" span={2}>
                <SelectMenu label="选择会议或期刊" ariaLabel="会议或期刊" multiple searchable searchPlaceholder="搜索会议或期刊" emptyLabel="库里没有这个会议或期刊"
                  value={conditions.venues} options={venueOptions} onChange={(venues) => patch({ venues })} />
                <ChosenTags items={conditions.venues} onChange={(venues) => patch({ venues })} />
              </FormField>
            ) : null}
            {shows("industries") ? (
              <FormField label="行业" span={2}>
                <SelectMenu label="选择行业" ariaLabel="行业" multiple searchable searchPlaceholder="搜索行业" emptyLabel="没有这个行业"
                  value={conditions.industries} options={industryOptions} onChange={(industries) => patch({ industries })} />
                <ChosenTags items={conditions.industries} onChange={(industries) => patch({ industries })} />
              </FormField>
            ) : null}
            {shows("units") ? (
              <FormField label={text.units} span={2}>
                <SelectMenu label={`添加${text.units}`} ariaLabel={text.units} multiple searchable creatable value={conditions.units}
                  options={[...new Set([...conditions.units, ...unitAliases.map(([first]) => first)])]} onChange={(units) => patch({ units })} />
                <ChosenTags items={conditions.units} onChange={(units) => patch({ units })} />
              </FormField>
            ) : null}
            {shows("people") ? (
              <FormField label={text.people} span={2}>
                <SelectMenu label={`添加${text.people}`} ariaLabel={text.people} multiple searchable creatable value={conditions.people}
                  options={[...new Set([...conditions.people, ...Object.values(candidateNames).map(([first]) => first)])]} onChange={(people) => patch({ people })} />
                <ChosenTags items={conditions.people} onChange={(people) => patch({ people })} />
              </FormField>
            ) : null}
            {(kind === "papers" && conditions.units.length) || conditions.people.length ? (
              <div className="s4-form-span-2">
                <CustomCheckbox checked={conditions.firstAuthor} label={kind === "papers" ? "只看第一作者" : "只看第一发明人"} onChange={(firstAuthor) => patch({ firstAuthor })} />
              </div>
            ) : null}
          </div>
          {hidden.length ? (
            <div className="s4-scope-more">
              <span>再加条件</span>
              {hidden.map(([key, label]) => <Button key={key} size="sm" icon="plus" onClick={() => setExtra((current) => [...current, key])}>{label}</Button>)}
            </div>
          ) : null}
          {broad ? (
            <StateBanner title="范围比较大，选一两个专业方向会更准" action={
              <span className="s4-scope-examples">{suggestions.map((item) => <Button key={item} size="sm" onClick={() => patch({ directions: [item] })}>{item}</Button>)}</span>} />
          ) : null}
          <section className="s4-scope-result" aria-live="polite">
            {scope ? null : (
              <div className="s4-scope-kinds">
                {["papers", "patents"].map((item) => (
                  <CustomCheckbox key={item} checked={selectedKinds.includes(item)} label={`${publicationText[item].label} ${found[item].length} ${publicationText[item].unit}`}
                    onChange={(checked) => setSelectedKinds((current) => (checked ? ["papers", "patents"].filter((one) => one === item || current.includes(one)) : current.filter((one) => one !== item)))} />
                ))}
              </div>
            )}
            {!hasConditions(conditions) ? <p>至少选一个条件。</p> : !selectedKinds.length ? <p>选论文或专利。</p> : works.length ? (
              <>
                <p>找到 <b>{total}</b>{related ? <>，其中 <b>{related}</b> 项和候选人有关</> : null}。</p>
                <ul>{works.slice(0, 3).map((work) => <li key={work.id}>{work.titleZh || work.title}</li>)}</ul>
              </>
            ) : <p>库里暂时没有。可以减少条件，也可以先保存，以后有了会自动出现。</p>}
          </section>
        </div>
      )}
      <p className="s4-import-prototype-note s4-publication-note">
        【原型说明，正式实现不展示】示例库只有 {libraryWorks.papers.length} 篇论文、{libraryWorks.patents.length} 件专利，只认得一部分说法，比正式产品差很多。输入“模拟断网”可以看失败提示。
      </p>
    </Modal>
  );
}
