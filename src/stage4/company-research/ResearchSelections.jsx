import { useEffect, useRef, useState } from "react";
import { Icon } from "../../components/Icon";
import { Link, useSearchParams } from "react-router-dom";
import {
  Button,
  CustomCheckbox,
  EntitySelect,
  FieldGroup,
  FormField,
  Modal,
  StateBanner,
  StatusBadge,
  TextInput,
  SelectMenu,
} from "../asset-ui";
import { contactRoute } from "../company-contact-store";
import { existingJob, matchContact, ownerId } from "./adoption";

export function Receipt({ to, children }) {
  return to ? (
    <Link className="s4-inline-link is-control is-compact" to={to} target="_blank" rel="noopener noreferrer">
      {children}
    </Link>
  ) : (
    <StatusBadge tone="neutral">原记录不可用</StatusBadge>
  );
}
function CompareChoice({ row, existing, decision, decide, disabled }) {
  const [open, setOpen] = useState(false);
  const job = Boolean(row.title);
  const match = job ? existing.directions.find((d) => d.name === row.title && !d.archived) : existing;
  return (
    <>
      <Button size="sm" disabled={disabled} onClick={() => setOpen(true)}>
        {decision === "same"
          ? "将关联已有记录"
          : decision === "different"
            ? "已选分开保存"
            : "比对已有记录"}
      </Button>
      <Modal
        open={open}
        close={() => setOpen(false)}
        title={job ? "核对相似招聘需求" : "核对招聘联系人"}
        footer={
          <>
            <Button
              onClick={() => {
                decide(row.id, null);
                setOpen(false);
              }}
            >
              暂不处理
            </Button>
            {job && (
              <Button
                onClick={() => {
                  decide(row.id, "different");
                  setOpen(false);
                }}
              >
                另建机会
              </Button>
            )}
            <Button
              tone="primary"
              onClick={() => {
                decide(row.id, "same");
                setOpen(false);
              }}
            >
              关联已有记录
            </Button>
          </>
        }
      >
        <div className="s4-detail-stack">
          <div className="cr-copy">
            <strong>本次调研 · {row.owner}</strong>
            <span>{job ? row.title + " · " + row.location : row.name + " · " + row.role}</span>
            <p>{job ? row.summary : row.email || "未公开联系方式"}</p>
            <small>
              {row.source} · {row.date}
            </small>
          </div>
          <div className="cr-copy">
            <strong>已有记录 · {job ? existing.title : existing.name}</strong>
            <span>{job ? match.name + " · " + (match.location || "地点未填写") : existing.role}</span>
            <p>{job ? match.requirement || existing.summary : existing.email || "未填写邮箱"}</p>
          </div>
        </div>
      </Modal>
    </>
  );
}
export function Source({ row, label='查看依据', inline=false }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {inline ? <button type="button" className="s4-inline-link is-control" onClick={()=>setOpen(true)}>{label}</button> :
        <Button size="sm" onClick={() => setOpen(true)}>{label}</Button>}
      <Modal
        open={open}
        title={row.title || row.name}
        close={() => setOpen(false)}
        footer={<Button onClick={() => setOpen(false)}>关闭</Button>}
      >
        <div className="cr-copy">
          <strong>
            {row.needsOwner ? "未注明用人单位" : row.owner} · {row.location || row.role}
          </strong>
          <small>
            {row.source} · {row.date}
          </small>
          {row.title && <p className="s4-long-copy">{row.jd || row.summary + "（尚未取得完整 JD）"}</p>}
          {row.name && <p>{row.email || "未公开联系方式"}</p>}
        </div>
      </Modal>
    </>
  );
}
export function ResearchContacts({
  readOnly,
  primaryName,
  report,
  company,
  chosen,
  toggle,
  contacts,
  disabled,
  decisions,
  decide,
}) {
  return (
    <div className="s4-detail-stack">
      <FieldGroup title="招聘联系人">
        {!report.contacts.length && <StateBanner title="未找到有明确来源的招聘联系人" />}
        {report.contacts.map((row) => {
          const done = report.receipts[row.id];
          const existing = done
            ? contacts.find((c) => c.id === done.id && !c.deletedAt)
            : matchContact(row, ownerId(report, row.owner, company), contacts);
          return (
            <div className="cr-row" key={row.id}>
              {!readOnly && !done && !existing && (
                <CustomCheckbox
                  ariaLabel={"选择" + row.name}
                  disabled={disabled}
                  checked={chosen.includes(row.id)}
                  onChange={() => toggle(row.id)}
                />
              )}
              <div className="cr-copy">
                <strong>
                  {row.name} · {row.role}
                </strong>
                <small>
                  {row.owner===report.name?primaryName:row.owner} · {row.email || "未公开联系方式"}
                </small>
                <small>
                  {row.source} · {row.date}
                </small>
              </div>
              <div className="cr-line">
                {existing && !done && !readOnly && (
                  <CompareChoice
                    row={row}
                    existing={existing}
                    decision={decisions[row.id]}
                    decide={decide}
                    disabled={disabled}
                  />
                )}
                {(existing || done) && (
                  <Receipt to={existing && contactRoute(existing)}>查看已有联系人</Receipt>
                )}
                <Source row={row} />
              </div>
            </div>
          );
        })}
      </FieldGroup>
      {report.channel && (
        <FieldGroup title="公开招聘渠道">
          <div className="cr-copy">
            <strong>{report.channel}</strong>
            <small>{report.name} · 官网招聘页</small>
          </div>
        </FieldGroup>
      )}
    </div>
  );
}

export function ResearchSelections({
  onAddJobs,
  supplement,
  readOnly,
  report,
  company,
  groups,
  ops,
  assignOwner,
  selectBatch,
  assignment,
  setAssignment,
  primaryName,
  chosen,
  toggle,
  setGroupName,
  setTarget,
  move,
  disabled,
  decisions,
  decide,
}) {
  const [query, setQuery] = useState("");
  const [edit, setEdit] = useState(null);
  const [scope, setScope] = useState(supplement?"未采纳":"全部需求");
  const [previousFilter,setPreviousFilter]=useState(null);
  const selected=row=>chosen.includes(row.id)||Boolean(decisions[row.id]);
  const showSelection=()=>{
    if(previousFilter){
      setQuery(previousFilter.query);
      setScope(previousFilter.scope);
      focusJob(previousFilter.anchor);
      setPreviousFilter(null);
    }else{
      setPreviousFilter({query,scope,anchor});
      setQuery("");
      setScope("已选择");
    }
  };
  const employer=name=>name===report.name ? primaryName : name;
  const [renaming,setRenaming]=useState(null);
  const [params]=useSearchParams();
  const memoryKey="cr-group:"+report.id;
  const [anchor,setAnchor]=useState(()=>params.get("job") || sessionStorage.getItem(memoryKey));
  const directory=useRef(null);
  function focusJob(id){
    setAnchor(id);
    setRenaming(null);
    if(id)sessionStorage.setItem(memoryKey,id);
    else sessionStorage.removeItem(memoryKey);
  }
  const hasLeads = report.jobs.some((j) => j.needsOwner);
  const options = [
    { value: report.name, label: primaryName || report.name },
    ...report.relations.map((r) => ({ value: r.name, label: r.name + (r.id ? "" : "（未建档）") })),
  ];
  const titleOf=g=>!g.owner || g.into==="new" ? g.title : g.options.find(o=>o.id===g.into)?.title||"已不可用";
  const presented = groups
    .map((g) => ({
      ...g,
      rows: g.rows.filter((j) => {
        const includes = [j.title, j.owner, employer(j.owner), j.location, j.team, g.title, titleOf(g), j.source]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase());
        return (
          includes && (!supplement || !report.receipts[j.id]) &&
          (scope === "全部需求" || (scope === "待归档" && !j.owner) ||
            (scope === "已选择"
              ? chosen.includes(j.id) || Boolean(decisions[j.id])
              : scope === "已保存" ? Boolean(report.receipts[j.id]) : scope === "未采纳" && !report.receipts[j.id]))
        );
      }),
    }))
    .filter((g) => g.rows.length);
  const active=presented.find(g=>g.rows.some(row=>row.id===anchor)) || presented[0];
  const metaOf=g=>{
    const count=g.rows.filter(selected).length;
    const filtered=query.trim() || scope!=="全部需求";
    return (filtered?"筛出 "+g.rows.length+" 条":g.rows.length+" 条需求")+(count?" · 已选 "+count:"");
  };
  const switchGroup=key=>focusJob(presented.find(g=>g.key===key).rows[0].id);
  useEffect(()=>{
    const list=directory.current;
    const current=list?.querySelector('[aria-current="true"]');
    if(!current)return;
    const rect=current.getBoundingClientRect(), bounds=list.getBoundingClientRect();
    if(rect.top<bounds.top||rect.bottom>bounds.bottom)list.scrollTop+=rect.top-bounds.top-8;
  },[active?.key]);
  return (
    <div className="s4-detail-stack cr-jobs">
      <div className={"cr-filters"+(onAddJobs||(!readOnly&&(previousFilter||report.jobs.some(selected)))?" has-picked":"")}>
        <TextInput
          value={query}
          onChange={setQuery}
          placeholder="搜索岗位、团队、公司或地点"
          ariaLabel="搜索招聘需求"
        />
        <SelectMenu
          label="需求范围"
          value={scope}
          options={supplement ? ["未采纳", ...(hasLeads?["待归档"]:[]), "已选择"] :
            ["全部需求", ...(hasLeads ? ["待归档"] : []), ...(readOnly?[]:["已选择"]), "已保存", "未采纳"]}
          onChange={value=>{setScope(value);setPreviousFilter(null);}}
        />
        {onAddJobs && <Button tone="primary" icon="plus" size="sm" onClick={onAddJobs}>补选未采纳需求</Button>}
        {!readOnly && (previousFilter||report.jobs.some(selected)) &&
          <Button size="sm" onClick={showSelection}>{previousFilter?"返回筛选":"查看全部已选"}</Button>}
      </div>
      {!presented.length && (
        <StateBanner
          title={report.jobs.length ? "没有符合条件的需求" : "未找到符合本次要求的公开招聘需求"}
        />
      )}
      {active && <>
        <div className="cr-group-mobile">
          <EntitySelect label="切换招聘分组" value={active.key} onChange={switchGroup}
            options={presented.map(g=>({
              value:g.key, label:[titleOf(g),employer(g.owner)||"待归档",metaOf(g)].join(" · ")
            }))}/>
        </div>
        <div className="s4-ai-review-layout cr-job-browser">
          <nav className="s4-ai-review-fields" aria-label="招聘分组">
            <header><b>招聘分组</b><small>{presented.length} 组</small></header>
            <div ref={directory}>
              {presented.map(g=><article key={g.key} className={active===g?"is-active":""}>
                <button type="button" aria-current={active===g?"true":undefined} onClick={()=>switchGroup(g.key)}
                  title={titleOf(g)+" · "+(employer(g.owner)||"待归档")}>
                  <span><b>{titleOf(g)}</b>
                  <small>{metaOf(g)} · {employer(g.owner)||"待归档"}</small></span>
                  <Icon name="chevronRight"/>
                </button>
              </article>)}
            </div>
          </nav>
          {[active].map((group) => (
        <FieldGroup
          key={group.key}
          className="cr-job-group"
          title={renaming?.key===group.key ?
            <TextInput ariaLabel="机会名称" value={renaming.title} onChange={title=>setRenaming({...renaming,title})}/>
            : <span className="cr-job-heading">
              {titleOf(group)}
              <small>{employer(group.owner)||"用人单位待确认"} · {metaOf(group)}{!readOnly && group.into!=="new"?" · 补入已有机会":""}</small>
            </span>}
          action={readOnly ? null : !group.owner ?
            <CustomCheckbox label={query.trim()?"全选筛选结果":"全选本组"} disabled={disabled}
              checked={group.rows.every(selected)}
              onChange={()=>selectBatch(group.rows.map(j=>j.id),!group.rows.every(selected))}/> :
            renaming?.key===group.key ? <div className="cr-line">
              <Button size="sm" onClick={()=>setRenaming(null)}>取消</Button>
              <Button size="sm" tone="primary" disabled={disabled || !renaming.title.trim()} onClick={()=>{
                setGroupName(group.key,renaming.title.trim()); setRenaming(null);
              }}>确认</Button>
            </div> : group.rows.every(j=>report.receipts[j.id]) ? null :
              <Button icon="edit" size="sm" disabled={disabled} onClick={()=>(group.options.length || group.into!=="new")?
                setEdit({group,title:group.title,into:group.into}):setRenaming({key:group.key,title:group.title})}>
                {(group.options.length || group.into!=="new")?"选择保存去向":"修改机会名称"}
              </Button>
          }
        >
          {group.rows.map((job) => {
            const done = report.receipts[job.id];
            const original = done
              ? ops.find((o) => o.id === done.id && !o.deletedAt)
              : job.owner && existingJob(job, ownerId(report, job.owner, company), ops);
            const selected = chosen.includes(job.id) || Boolean(decisions[job.id]);
            return (
              <div className={"cr-row cr-job-row" + (selected ? " is-picked" : "")} key={job.id} id={"cr-job-"+job.id} data-origin={params.get("job")===job.id||undefined}>
                {!readOnly && !(original || done) && (
                  <CustomCheckbox
                    ariaLabel={"选择" + job.title}
                    checked={selected}
                    disabled={disabled}
                    onChange={() => toggle(job.id)}
                  />
                )}
                <div className="cr-copy">
                  <strong>
                    {job.title} <span>· {job.location}</span>
                  </strong>

                  {job.needsOwner && <small>{job.source}{job.owner?" · 用人单位待确认":""}</small>}
                </div>
                <small className="cr-job-meta">{job.date || "日期不明"} · {job.jd ? "有原 JD" : "缺完整 JD"}</small>
                <div className="cr-line">
                  {done && <StatusBadge tone="success">已保存</StatusBadge>}
                  {!readOnly && job.needsOwner && job.owner && !done && (
                    <Button size="sm" disabled={disabled}
                      onClick={() => setAssignment({batch:[job],owner:job.owner,editing:true})}>
                      更改归档
                    </Button>
                  )}
                  {!readOnly && original && !done && (
                    <CompareChoice
                      row={job}
                      existing={original}
                      decision={decisions[job.id]}
                      decide={decide}
                      disabled={disabled}
                    />
                  )}
                  {original || done ? (
                    <Receipt to={original && "/opportunities/" + original.id + "?tab=directions"}>
                      查看已有机会
                    </Receipt>
                  ) : !readOnly && job.owner && (
                    <Button
                      size="sm"
                      disabled={disabled}
                      onClick={() => setEdit({ job, title: job.team })}
                    >
                      移动分组
                    </Button>
                  )}
                  <Source row={job} />
                </div>
              </div>
            );
          })}
        </FieldGroup>
          ))}
        </div>
      </>}
      {assignment && (
        <Modal
          open title={assignment.editing ? "更改归档公司" : "选择归档公司"}
          close={() => setAssignment(null)}
          footer={
            <>
              <Button onClick={() => setAssignment(null)}>取消</Button>
              {assignment.editing && (
                <Button onClick={() => {
                  focusJob(assignment.batch[0].id);
                  assignOwner(assignment.batch, "");
                  setAssignment(null);
                  setScope(supplement?"未采纳":"全部需求");
                }}>撤销归档选择</Button>
              )}
              <Button tone="primary" disabled={!assignment.owner || disabled}
                onClick={() => {
                  focusJob(assignment.batch[0].id);
                  assignOwner(assignment.batch, assignment.owner);
                  setAssignment(null);
                  if (scope === "待归档") setScope(supplement?"未采纳":"全部需求");
                }}>
                确认选择
              </Button>
            </>
          }>
          <div className="s4-detail-stack">
            <FormField label="招聘机会归档至" required>
              <EntitySelect label="选择公司" options={options} value={assignment.owner}
                onChange={(owner) => setAssignment({ ...assignment, owner })} />
            </FormField>
            <p className="s1-modal-copy">仅指定机会的归档公司，实际用人单位仍待确认。
              {report.relations.some(r=>r.name===assignment.owner&&!r.id) && "该单位尚未建档，保存时需核对档案。"}</p>
            <div className="cr-copy">
              <strong>本次归档 · {assignment.batch.length} 条需求</strong>
              {assignment.batch.map(j=><div key={j.id} className="cr-row cr-copy">
                <strong>{j.title} · {j.location}</strong><small>{j.team} · {j.source}</small>
              </div>)}
            </div>
          </div>
        </Modal>
      )}
      {edit && (
        <Modal
          open
          title={edit.job ? "移动到其他分组" : "选择保存去向"}
          description={!edit.job ? employer(edit.group.owner) + " · " + edit.group.title + " · 已选 " + edit.group.selected.length + " 条需求" : undefined}
          close={() => setEdit(null)}
          footer={
            <>
              <Button onClick={() => setEdit(null)}>取消</Button>
              <Button
                tone="primary"
                disabled={!edit.title.trim()}
                onClick={() => {
                  if (edit.job) {
                    focusJob(edit.job.id);
                    move(edit.job.id, edit.title.trim());
                  }
                  else {
                    setGroupName(edit.group.key, edit.title.trim());
                    setTarget(edit.group.key, edit.into);
                  }
                  setEdit(null);
                }}
              >
                确认
              </Button>
            </>
          }
        >
          <div className="s4-detail-stack">
            {edit.job ? (
              <FormField label={edit.job.title + " · " + employer(edit.job.owner)}>
                <SelectMenu
                  label="选择或新建分组"
                  value={edit.title}
                  onChange={(title) => setEdit({ ...edit, title })}
                  options={groups.filter((g) => g.owner === edit.job.owner).map((g) => g.rows[0].team)}
                  searchable
                  creatable
                  searchPlaceholder="搜索或输入新分组名称"
                />
              </FormField>
            ) : (
              <>
                <FormField label="将本组勾选的需求保存到">
                  <EntitySelect
                    label="选择招聘机会"
                    options={[
                      { value: "new", label: "新建招聘机会" },
                      ...edit.group.options.map((o) => ({ value: o.id, label: "补入：" + o.title })),
                    ]}
                    value={edit.into}
                    onChange={(into) => setEdit({ ...edit, into })}
                  />
                </FormField>
                {edit.into === "new" ? (
                  <FormField label="机会名称" required>
                    <TextInput value={edit.title} onChange={(title) => setEdit({ ...edit, title })} />
                  </FormField>
                ) : (
                  <p className="s4-long-copy">
                    {edit.group.options.find((o) => o.id === edit.into)?.summary}
                  </p>
                )}
              </>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
