import { useState } from "react";
import { Button, FormField, Modal, TextInput } from "./asset-ui";

export function publicProfileUrl(value) {
  const raw = value.trim();
  const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(raw) ? raw : `https://${raw}`);
  if (
    !["https:", "http:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    !url.hostname.includes(".")
  )
    throw new Error("请输入不含账号密码的 HTTP 或 HTTPS 公开链接");
  return url;
}

function linkType(url) {
  const host = url.hostname.toLowerCase();
  const isDomain = (domain) => host === domain || host.endsWith(`.${domain}`);
  if (isDomain("github.com")) return "GitHub";
  if (isDomain("linkedin.com")) return "LinkedIn";
  if (
    [
      "scholar.google.com",
      "scholar.google.com.hk",
      "scholar.google.cn",
      "scholar.google.co.uk",
    ].includes(host)
  )
    return "Google Scholar";
  if (isDomain("orcid.org")) return "ORCID";
  return "公开网页";
}

export function PublicProfileLinksEditor({ links, close, onSave }) {
  const [draft, setDraft] = useState(() => [
    ...links.map((link) => publicProfileUrl(link[1]).href),
    "",
  ]);
  const [errors, setErrors] = useState({});
  const save = () => {
    const nextErrors = {};
    const normalized = draft.flatMap((raw, index) => {
      if (!raw.trim() && index === links.length) return [];
      try {
        const url = publicProfileUrl(raw);
        const previous = links[index];
        const unchanged =
          previous && publicProfileUrl(previous[1]).href === url.href;
        return [unchanged ? previous : [linkType(url), url.href, "用户提供"]];
      } catch (error) {
        nextErrors[index] = error.message;
        return [];
      }
    });
    if (
      new Set(normalized.map((link) => publicProfileUrl(link[1]).href)).size !==
      normalized.length
    )
      nextErrors[draft.length - 1] = "这个公开链接已经存在";
    setErrors(nextErrors);
    if (!Object.keys(nextErrors).length) onSave(normalized);
  };
  return (
    <Modal
      open
      close={close}
      size="xl"
      title="编辑公开资料链接"
      description="根据域名识别类型；手工新增或修改的链接标为用户提供，不代表已核实身份。"
      footer={
        <>
          <Button onClick={close}>取消</Button>
          <Button tone="primary" onClick={save}>
            保存修改
          </Button>
        </>
      }
    >
      <div className="s4-form-grid">
        {draft.map((value, index) => (
          <FormField
            key={index}
            label={links[index]?.[0] || "新增链接"}
            span={2}
            error={errors[index]}
          >
            <TextInput
              value={value}
              onChange={(next) =>
                setDraft((current) =>
                  current.map((item, i) => (i === index ? next : item)),
                )
              }
              placeholder="粘贴公开资料 URL"
            />
          </FormField>
        ))}
      </div>
    </Modal>
  );
}
