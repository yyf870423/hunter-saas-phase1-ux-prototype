import { getCompanyContactSnapshot, saveCompany, saveContact } from "../company-contact-store";
import {
  getOpportunityPermission,
  getOpportunitySnapshot,
  runOpportunityCommand,
} from "../opportunity-store";
import { companyByName, liveCompanies, normalize } from "./samples";

export const stamp = (iso) =>
  new Date(iso).toLocaleString("zh-CN", {
    hour12: false,
    month: "2-digit",
    day: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
export const historyOf = (company) => company?.researchHistory || [];
const withReport = (company, report) =>
  [report, ...historyOf(company).filter((r) => r.id !== report.id)].sort((a, b) =>
    b.at.localeCompare(a.at),
  );
export function retainReport(company, report) {
  const original = getCompanyContactSnapshot().companies.find((item) => item.id === company.id);
  return saveCompany({ researchHistory: withReport(original, report) }, company.id);
}
export const ownerId = (report, owner, company) =>
  owner === report.name ? company?.id : report.relations.find((r) => r.name === owner)?.id;
export function matchContact(row, companyId, rows) {
  return rows.find(
    (c) =>
      !c.deletedAt &&
      c.companyId === companyId &&
      c.name === row.name &&
      (row.email ? c.email === row.email : c.role === row.role),
  );
}
export const existingJob = (job, id, opps) =>
  opps.find(
    (o) =>
      o.companyId === id &&
      !o.deletedAt &&
      o.directions.some(
        (d) => !d.archived && d.name === job.title && (!d.location || d.location === job.location),
      ),
  );
export function planGroups(report, chosen, groupNames, targets, ops, company) {
  const groups = new Map();
  for (const job of report.jobs) {
    const key = job.owner + "-" + job.team;
    const id = ownerId(report, job.owner, company);
    const options = ops.filter((o) => o.companyId === id && !o.deletedAt && o.status === "跟进中");
    // A renamed group keeps the actual saved destination across batches.
    const previous = report.groupTargets?.[key];
    const into = targets[key] ?? previous ?? options.find((o) => o.title === job.team)?.id ?? "new";
    if (!groups.has(key))
      groups.set(key, {
        key,
        options,
        owner: job.owner,
        title: groupNames[key] ?? job.team,
        into,
        rows: [],
        selected: [],
      });
    const g = groups.get(key);
    g.rows.push(job);
    if (chosen.includes(job.id)) g.selected.push(job);
  }
  return [...groups.values()];
}

export function writeResearch({
  company,
  report,
  fields,
  changed,
  chosen,
  groups,
  links,
  contacts,
  reuse,
  decisions,
}) {
  if (getOpportunityPermission()) throw Error("没有保存权限。");
  const state = getCompanyContactSnapshot(),
    records = liveCompanies(state);
  const original = records.find((c) => c.id === company?.id);
  if (company && (!original || original.updatedAt !== company.updatedAt))
    throw Error("公司资料已变化，请重开本次调研核对。");
  const receipts = { ...report.receipts };
  const owners = new Set(
    [...report.contacts, ...report.jobs]
      .filter((row) => chosen.includes(row.id))
      .map((row) => row.owner),
  );
  const creating = report.relations.filter((r) => owners.has(r.name) && r.id === "new");
  if (owners.has("")) throw Error("请先确认招聘线索的所属公司。");
  if (report.relations.some((r) => owners.has(r.name) && !r.id))
    throw Error("请先确认招聘需求的公司归属。");
  const patch = {};
  for (const key of changed) {
    if (key === "name" && (!fields.name.trim() || companyByName(records.filter(r=>r.id!==company?.id),fields.name)))
      throw Error("公司名称不可用，请核对公司名称与已有档案。");
    patch[key] = fields[key];
    receipts[key] = { kind: "field", value: fields[key] };
  }
  const opportunities = getOpportunitySnapshot().opportunities;
  for (const { row, id } of reuse) {
    const companyId = ownerId(report, row.owner, company);
    const current = row.title
      ? existingJob(row, companyId, opportunities)
      : matchContact(row, companyId, state.contacts);
    if (!current || current.id !== id) throw Error("原记录已变化，请重新比对。");
    const directionId = row.title ? current.directions.find(d=>!d.archived && d.name===row.title && (!d.location || d.location===row.location))?.id : undefined;
    receipts[row.id] = { kind: row.title ? "opportunity" : "person", id, companyId, directionId };
  }
  const writing = groups.filter((g) => g.selected.length);
  const names = new Set();
  for (const g of writing) {
    const id = ownerId(report, g.owner, company);
    if (g.owner !== report.name && id !== "new" && !records.some((r) => r.id === id))
      throw Error("所属单位已不可用，请重新核对。");
    if (g.into === "new") {
      const key = g.owner + ":" + normalize(g.title);
      if (!normalize(g.title)) throw Error("请填写招聘机会名称。");
      if (names.has(key) || g.options.some((o) => normalize(o.title) === normalize(g.title)))
        throw Error("已有同名招聘机会，请选择补入已有机会或填写不同名称。");
      names.add(key);
    } else if (!g.options.some((o) => o.id === g.into)) throw Error("目标招聘机会已变化，请重新选择。");
    if (
      g.selected.some(
        (j) =>
          existingJob(j, id, opportunities) && (decisions[j.id] !== "different" || g.into !== "new"),
      )
    )
      throw Error("该需求已存在，请重新核对后选择。");
  }
  if (!original && companyByName(records, fields.name))
    throw Error("公司库中已有这家公司，请核对已有档案。");
  if (!original && !fields.name?.trim()) throw Error("请输入公司名称。");
  for (const relation of creating) {
    if (companyByName(records, relation.name)) throw Error("所属公司已有档案，请重新选择。");
  }
  const result = {
    ...report,
    groupTargets: { ...report.groupTargets },
    // The company's recruitment notice never identified the employer. Keep the user's choice on the receipt.
    jobs: report.jobs.map((job) => job.needsOwner ? { ...job, owner: "" } : job),
    relations: report.relations.map((r) => ({ ...r, id: r.id === "new" ? undefined : r.id })),
    receipts,
  };
  let saved = saveCompany(
    {
      ...(!company ? { aliases: [], industries: [], location: "", name: fields.name } : {}),
      ...patch,
      ...(links ? { relatedIds: links } : {}),
      researchHistory: withReport(original, result),
    },
    original?.id,
  );
  try {
    for (const unit of creating) {
      const created = saveCompany({
        name: unit.name,
        industries: [],
        aliases: [],
        location: "",
        website: "",
        talents: 0,
      });
      result.relations.find((r) => r.name === unit.name).id = created.id;
    }

    for (const row of report.contacts.filter((row) => chosen.includes(row.id))) {
      const companyId = ownerId(result, row.owner, saved);
      const existing = matchContact(row, companyId, contacts);
      const contact =
        existing ||
        saveContact(companyId, {
          name: row.name,
          categories: [row.category],
          role: row.role,
          email: row.email,
          phone: "",
          candidateId: "",
          region: "",
          relationStatus: "当前",
          notes: "来源：" + row.source + " · " + row.date,
        });
      receipts[row.id] = { kind: "person", id: contact.id, companyId };
    }
    for (const g of writing) {
      const entries = g.selected;
      const companyId = ownerId(result, g.owner, saved);
      const current = getOpportunitySnapshot().opportunities.find((o) => o.id === g.into);
      const source = {
        id: report.id + ":" + entries.map((j) => j.id).join("."),
        kind: "signal",
        label: "公司调研 · 归档至" + g.owner,
        content: entries
          .map((j) => [j.title, j.location, j.team, j.source, j.date, j.summary,
            j.needsOwner && "来源未明确实际用人单位"].filter(Boolean).join(" · "))
          .join("\n"),
      };
      const { opportunityId } = runOpportunityCommand("opportunity.save", {
        id: current?.id,
        expectedVersion: current?.version,
        keepSeparate: entries.every((j) => decisions[j.id] === "different"),
        patch: current
          ? {}
          : {
              companyId,
              title: g.title.trim(),
              summary: entries.map((j) => j.title + "（" + j.location + "）").join("、"),
              evidence: source.content,
              priority: "中",
              missing: "招聘人数、薪资范围与委托情况",
            },
        directions: entries.map((j) => ({
          name: j.title,
          requirement: j.summary,
          location: j.location,
          jd: j.jd,
          missing: j.jd ? "薪资范围、招聘人数" : "完整 JD、薪资范围、招聘人数",
        })),
        source,
      });
      result.groupTargets[g.key] = opportunityId;
      const updated=getOpportunitySnapshot().opportunities.find(o=>o.id===opportunityId);
      entries.forEach((job) => {
        const target=updated.directions.find(d=>!d.archived&&d.name===job.title);
        receipts[job.id] = { kind: "opportunity", id: opportunityId, companyId, directionId:target.id, team:g.rows[0].team };
      });
    }
    saved = retainReport(saved, result);
    return { saved };
  } catch (error) {
    // Persist the links already obtained; a second visit must not re-create them.
    return { saved: retainReport(saved, result), error: error.message };
  }
}
