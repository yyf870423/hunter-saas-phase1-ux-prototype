import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Button,
  FieldGroup,
  CustomCheckbox,
  StateBanner,
  StatusBadge,
  Modal,
  DefinitionGrid,
  SelectMenu,
} from "../asset-ui";
import { candidates } from "../data";
import { employees, liveCompanies, companyByName } from "./samples";
import { useCompanyContacts, saveCompany } from "../company-contact-store";

export function ResearchPeople({ names, embedded = false }) {
  const [filter, setFilter] = useState("全部任职");
  const [active, setActive] = useState(null);
  const navigate = useNavigate();
  const rows = employees(candidates, names).filter(
    (row) =>
      filter === "全部任职" ||
      row.periods.some(([, , end]) => filter === (end ? "历史任职" : "当前任职")),
  );
  return (
    <FieldGroup
      title={"任职人才 · " + rows.length}
      action={
        <SelectMenu
          label="任职时间"
          options={["全部任职", "当前任职", "历史任职"]}
          value={filter}
          onChange={setFilter}
        />
      }
    >
      {rows.length === 0 && <StateBanner title="没有找到符合条件的任职经历" />}
      {rows.map((row) => (
        <div key={row.id || row.name} className="cr-row">
          <div className="cr-copy">
            <strong>{row.name}</strong>
            <small>
              {row.title} · {row.location}
            </small>
          </div>
          <div className="cr-periods">
            {row.periods.map(([unit, start, end]) => (
              <div key={unit}>
                <StatusBadge tone={end ? "neutral" : "success"}>{end ? "曾任" : "现任"}</StatusBadge>
                <span>{unit}</span>
                {start && (
                  <small>
                    {start} 至 {end || "今"}
                  </small>
                )}
              </div>
            ))}
          </div>
          <Button
            size="sm"
            onClick={() => (row.id && !embedded ? navigate("/candidates/" + row.id) : setActive(row))}
          >
            查看经历
          </Button>
        </div>
      ))}
      {active && (
        <Modal
          open
          title={active.name + " · 工作经历"}
          close={() => setActive(null)}
          footer={<Button onClick={() => setActive(null)}>关闭</Button>}
        >
          <DefinitionGrid
            columns={1}
            items={[
              ["当前职位", active.title],
              ["地点", active.location],
              ...active.periods.map(([unit, start, end]) => [
                unit,
                start ? start + " 至 " + (end || "今") : "当前任职",
              ]),
            ]}
          />
        </Modal>
      )}
    </FieldGroup>
  );
}

export function RelationSuggestions({ relations, links, setLinks, disabled = false, readOnly = false }) {
  return (
    <FieldGroup title="关联企业">
      {relations.map((item) => (
        <div key={item.name} className="cr-row">
          {!readOnly && item.id && (
            <CustomCheckbox
              checked={links.includes(item.id)}
              disabled={disabled}
              ariaLabel={"关联" + item.name}
              onChange={(yes) =>
                setLinks(yes ? [...links, item.id] : links.filter((id) => id !== item.id))
              }
            />
          )}
          <div className="cr-copy">
            <strong>
              {item.name}
              {!item.id && " · 未建档"}
              {readOnly && item.id && (links.includes(item.id)?" · 已关联":" · 未关联")}
            </strong>
            <small>{item.excerpt}</small>
            <small>来源：{item.evidence}</small>
          </div>
          <StatusBadge tone="info">{item.kind}</StatusBadge>
        </div>
      ))}
    </FieldGroup>
  );
}

export function companyScope(company, state) {
  const records = liveCompanies(state);
  const units = records.filter((c) => company.relatedIds?.includes(c.id));
  const parents = records.filter((c) => c.relatedIds?.includes(company.id));
  return { units, parents };
}
export function RelatedCompanies({ company }) {
  const state = useCompanyContacts();
  const navigate = useNavigate();
  const { units, parents } = companyScope(company, state);
  const [edit, setEdit] = useState(null);
  const [error, setError] = useState("");
  const possible =
    company.researchHistory
      ?.find((r) => r.relations.length)
      ?.relations.map((r) => ({ ...r, id: r.id || companyByName(liveCompanies(state), r.name)?.id }))
      .filter((r) => liveCompanies(state).some((c) => c.id === r.id)) || [];
  if (!possible.length && !units.length && !parents.length) return null;
  return (
    <FieldGroup
      title="关联企业"
      action={
        possible.length > 0 && (
          <Button
            size="sm"
            icon="edit"
            onClick={() => {
              setError("");
              setEdit(units.map((c) => c.id));
            }}
          >
            管理关联
          </Button>
        )
      }
    >
      {units.length + parents.length === 0 && <StateBanner title="尚未确认关联企业" />}
      {[...parents, ...units].map((c) => (
        <div className="cr-row" key={c.id}>
          <div className="cr-copy">
            <strong>{c.name}</strong>
            <small>
              {parents.includes(c)
                ? "所属集团"
                : possible.find((r) => r.id === c.id)?.kind || "关联企业"}{" "}
              · {c.location}
            </small>
          </div>
          <Button size="sm" onClick={() => navigate("/companies/" + c.id)}>
            查看公司
          </Button>
        </div>
      ))}
      {edit && (
        <Modal
          open
          title="管理关联企业"
          close={() => setEdit(null)}
          footer={
            <>
              <Button onClick={() => setEdit(null)}>取消</Button>
              <Button
                tone="primary"
                onClick={() => {
                  try {
                    saveCompany({ relatedIds: edit }, company.id);
                    setEdit(null);
                  } catch (e) {
                    setError(e.message);
                  }
                }}
              >
                保存关联
              </Button>
            </>
          }
        >
          <RelationSuggestions relations={possible} links={edit} setLinks={setEdit} />
          {error && <StateBanner tone="danger" title={error} />}
        </Modal>
      )}
    </FieldGroup>
  );
}
