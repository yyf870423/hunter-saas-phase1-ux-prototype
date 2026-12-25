import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useNavigate, useNavigationType, useSearchParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { useGraphMenuDismiss as useMenuDismiss } from "../components/useGraphMenuDismiss";
import { isAssetVersionBadge } from "./asset-detail-visibility";
import { openPositionLabel, openPositions } from "./auto-matching-demo";
import {
  Button,
  Drawer,
  EmptyState,
  IconButton,
  Modal,
  SearchField,
  StatusBadge,
  Tabs,
  useToast,
} from "../stage1/ui";

export function AssetPageHeader({
  eyebrow = "业务资产",
  title,
  description,
  count,
  primaryLabel,
  primaryIcon = "plus",
  onPrimary,
  actions,
}) {
  return (
    <header className="s4-page-header">
      <div>
        <small>{eyebrow}</small>
        <h1>{title}</h1>
        {description ? <p>{description}</p> : null}
      </div>
      <div className="s4-page-actions">
        {count !== undefined ? (
          <span className="s4-result-count">{count} 条</span>
        ) : null}
        {actions}
        {primaryLabel ? (
          <Button tone="primary" icon={primaryIcon} onClick={onPrimary}>
            {primaryLabel}
          </Button>
        ) : null}
      </div>
    </header>
  );
}

export function CustomCheckbox({
  checked,
  onChange,
  label,
  ariaLabel,
  disabled = false,
}) {
  const [draftChecked, setDraftChecked] = useState(Boolean(checked));
  useEffect(() => setDraftChecked(Boolean(checked)), [checked]);
  const toggle = () => {
    const next = !draftChecked;
    setDraftChecked(next);
    onChange?.(next);
  };
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={draftChecked}
      aria-label={ariaLabel || label || "切换选择"}
      className={`s4-checkbox ${draftChecked ? "is-checked" : ""}`}
      disabled={disabled}
      onClick={toggle}
    >
      <i>{draftChecked ? <Icon name="check" /> : null}</i>
      {label ? <span>{label}</span> : null}
    </button>
  );
}

export function CustomRadio({
  checked,
  onChange,
  label,
  description,
  disabled = false,
}) {
  const [draftChecked, setDraftChecked] = useState(Boolean(checked));
  useEffect(() => setDraftChecked(Boolean(checked)), [checked]);
  return (
    <button
      type="button"
      role="radio"
      aria-checked={draftChecked}
      className={`s4-radio ${draftChecked ? "is-checked" : ""}`}
      disabled={disabled}
      onClick={() => {
        setDraftChecked(true);
        onChange?.();
      }}
    >
      <i>
        <span />
      </i>
      <span>
        <b>{label}</b>
        {description ? <small>{description}</small> : null}
      </span>
    </button>
  );
}

export function SegmentedControl({ label, value, options, onChange }) {
  const hasSelection = options.some(option => option.value === value);
  return <div className="s4-segmented-control" role="radiogroup" aria-label={label} style={{ "--s4-segment-count": options.length }}>
    {options.map((option, index) => <button type="button" key={option.value} role="radio" aria-label={option.label} aria-checked={value === option.value} tabIndex={value === option.value || (!hasSelection && index === 0) ? 0 : -1} onClick={() => onChange(option.value)} onKeyDown={event => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      const next = event.key === "Home" ? 0 : event.key === "End" ? options.length - 1 : (index + (event.key === "ArrowRight" ? 1 : options.length - 1)) % options.length;
      onChange(options[next].value);
      event.currentTarget.parentElement.querySelectorAll("button")[next].focus();
    }}>{option.label}</button>)}
  </div>;
}

export function FloatingPanel({
  open,
  anchorRef,
  panelRef,
  className,
  width = 240,
  matchAnchorWidth = true,
  align = "start",
  placement = "bottom",
  gap = 6,
  role,
  ariaLabel,
  portalTarget,
  children,
}) {
  const [style, setStyle] = useState(null);
  const fallbackPanelRef = useRef(null);
  const floatingRef = panelRef || fallbackPanelRef;
  useLayoutEffect(() => {
    if (!open || !anchorRef.current) {
      setStyle(null);
      return undefined;
    }
    let lastGeometry = "";
    const update = () => {
      const rect = anchorRef.current?.getBoundingClientRect();
      if (!rect) return;
      const viewportPadding = 8;
      const resolvedWidth = Math.min(
        matchAnchorWidth ? Math.max(width, rect.width) : width,
        window.innerWidth - viewportPadding * 2,
      );
      if (placement === "right") {
        const panel = floatingRef.current;
        const panelHeight = panel
          ? panel.scrollHeight + panel.offsetHeight - panel.clientHeight
          : 0;
        const geometry = [rect.top, rect.right, rect.left, resolvedWidth, panelHeight, window.innerWidth, window.innerHeight].join(",");
        if (geometry === lastGeometry) return;
        lastGeometry = geometry;
        const preferredLeft =
          rect.right + gap + resolvedWidth <=
          window.innerWidth - viewportPadding
            ? rect.right + gap
            : rect.left - resolvedWidth - gap;
        // Keep viewport bounds in CSS as well as tracking the anchor geometry.
        const top = `clamp(8px, ${rect.top}px, calc(100dvh - ${panelHeight + viewportPadding}px))`;
        setStyle({
          position: "fixed",
          left: `clamp(8px, ${preferredLeft}px, calc(100vw - ${resolvedWidth + viewportPadding}px))`,
          top,
          width: resolvedWidth,
          maxWidth: "calc(100vw - 16px)",
          maxHeight: `calc(100dvh - 8px - ${top})`,
          visibility: "visible",
          zIndex: 220,
        });
        return;
      }
      const preferredLeft =
        align === "end" ? rect.right - resolvedWidth : rect.left;
      const left = Math.min(
        Math.max(viewportPadding, preferredLeft),
        window.innerWidth - resolvedWidth - viewportPadding,
      );
      const below = window.innerHeight - rect.bottom - viewportPadding;
      const above = rect.top - viewportPadding;
      const openUpward = below < 260 && above > below;
      const maxHeight = Math.max(180, (openUpward ? above : below) - gap);
      setStyle({
        position: "fixed",
        left,
        right: "auto",
        top: openUpward ? "auto" : rect.bottom + gap,
        bottom: openUpward ? window.innerHeight - rect.top + gap : "auto",
        width: resolvedWidth,
        maxHeight,
        zIndex: 220,
      });
    };
    update();
    const observer = placement === "right" ? new ResizeObserver(update) : null;
    if (floatingRef.current) {
      observer?.observe(floatingRef.current);
      for (const child of floatingRef.current.children) observer?.observe(child);
    }
    observer?.observe(anchorRef.current);
    let frame;
    // ResizeObserver misses position-only shifts caused by sibling layout or fonts.
    const trackAnchor = () => {
      update();
      frame = requestAnimationFrame(trackAnchor);
    };
    if (placement === "right") frame = requestAnimationFrame(trackAnchor);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      observer?.disconnect();
      if (frame !== undefined) cancelAnimationFrame(frame);
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [align, anchorRef, floatingRef, gap, matchAnchorWidth, open, placement, width]);
  if (!open || (!style && placement !== "right")) return null;
  return createPortal(
    <div
      ref={floatingRef}
      className={`${className} s4-floating-panel`}
      style={
        style || {
          position: "fixed",
          visibility: "hidden",
          width,
          maxWidth: "calc(100vw - 16px)",
          maxHeight: "calc(100dvh - 16px)",
        }
      }
      role={role}
      aria-label={ariaLabel}
    >
      {children}
    </div>,
    portalTarget || document.body,
  );
}

export function RowActionMenu({ label, items }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef(null);
  const panel = useRef(null);
  const close = () => {
    if (panel.current?.contains(document.activeElement)) trigger.current?.focus({ preventScroll: true });
    setOpen(false);
  };
  useMenuDismiss(open, close, trigger, panel);
  const first = items.findIndex(item => !item.disabled);
  if (first < 0) return null;
  const menuKeys = event => {
    if (event.key === "Tab") return close();
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const enabled = [...panel.current.querySelectorAll("button:enabled")];
    const idx = enabled.indexOf(document.activeElement);
    const next = event.key === "Home" ? 0 : event.key === "End" ? enabled.length - 1
      : (idx + (event.key === "ArrowDown" ? 1 : -1) + enabled.length) % enabled.length;
    enabled[next].focus();
  };
  return <>
    <IconButton icon="more" label={label} title="更多操作" aria-haspopup="menu" aria-expanded={open}
      onClick={event => { trigger.current = event.currentTarget; setOpen(current => !current); }} />
    <FloatingPanel open={open} anchorRef={trigger} panelRef={panel} width={168} align="end"
      className="s2-more-menu s2-history-action-menu" role="menu" ariaLabel={label}
      portalTarget={trigger.current?.closest(".s1-app")}>
      {items.map(({ label: name, icon, action, danger, disabled }, index) =>
        <button type="button" key={name} role="menuitem" tabIndex={-1} autoFocus={index === first}
          className={danger ? "is-danger" : ""} disabled={disabled}
          onKeyDown={menuKeys} onClick={() => { close(); action(); }}>
          {icon}{name}
        </button>
      )}
    </FloatingPanel>
  </>;
}

export function SelectMenu({
  label,
  ariaLabel,
  value,
  options,
  onChange,
  optionIcons = {},
  multiple = false,
  searchable = false,
  // 允许使用列表里没有的值。多选：按 Enter 添加；单选：点“使用”、按 Enter，
  // 或没有任何匹配项时直接离开，都会采用输入的内容。
  creatable = false,
  createNote = "",
  searchPlaceholder = "",
  emptyLabel = "",
  disabled = false,
  className = "",
  panelClassName = "",
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [draftValue, setDraftValue] = useState(value ?? (multiple ? [] : ""));
  const ref = useRef(null);
  const panelRef = useRef(null);
  const valueKey = JSON.stringify(value ?? (multiple ? [] : ""));
  useEffect(
    () => setDraftValue(value ?? (multiple ? [] : "")),
    [multiple, valueKey],
  );
  const values = multiple ? draftValue || [] : draftValue ? [draftValue] : [];
  const visible = options.filter((option) =>
    option.toLowerCase().includes(query.trim().toLowerCase()),
  );
  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => {
      if (
        !ref.current?.contains(event.target) &&
        !panelRef.current?.contains(event.target)
      ) {
        if (creatable && !multiple && query.trim() && !visible.length)
          choose(query.trim());
        else setOpen(false);
        if (!multiple) setQuery("");
      }
    };
    const escape = (event) => {
      if (event.key === "Escape") {
        event.stopImmediatePropagation();
        setOpen(false);
        if (!multiple) setQuery("");
        ref.current?.querySelector("button")?.focus();
      }
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", escape, true);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", escape, true);
    };
  });
  const display = values.length
    ? multiple
      ? `${label} · ${values.length}`
      : values[0]
    : label;
  const displayIcon =
    !multiple && values.length ? optionIcons[values[0]] : undefined;
  const choose = (picked) => {
    // 单选输入的内容和已有选项只差大小写时，用已有选项。
    const option =
      (!multiple &&
        options.find((item) => item.toLowerCase() === picked.toLowerCase())) ||
      picked;
    if (multiple) {
      const next = values.includes(option)
        ? values.filter((item) => item !== option)
        : [...values, option];
      setDraftValue(next);
      onChange?.(next);
      return;
    }
    setDraftValue(option);
    onChange?.(option);
    setQuery("");
    setOpen(false);
  };
  const exact = options.some(
    (item) => item.toLowerCase() === query.trim().toLowerCase(),
  );
  return (
    <div
      className={`s4-select ${open ? "is-open" : ""} ${className}`}
      ref={ref}
    >
      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
      >
        <span className="s4-select-value">
          {displayIcon ? (
            <Icon className="s4-select-value-icon" name={displayIcon} />
          ) : null}
          <span>{display}</span>
        </span>
        <Icon name={open ? "chevronUp" : "chevronDown"} />
      </button>
      <FloatingPanel
        open={open}
        anchorRef={ref}
        panelRef={panelRef}
        className={`s4-select-panel ${panelClassName}`}
        portalTarget={ref.current?.closest(".s1-app, .ops-app")}
        width={260}
      >
        {searchable ? (
          <label className="s4-select-search">
            <Icon name="search" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (
                  event.key === "Enter" &&
                  creatable &&
                  query.trim() &&
                  !values.includes(query.trim())
                ) {
                  event.preventDefault();
                  choose(query.trim());
                  setQuery("");
                }
              }}
              placeholder={
                searchPlaceholder ||
                (creatable ? `输入${label}后按 Enter 添加` : `搜索${label}`)
              }
              autoFocus
            />
          </label>
        ) : null}
        {creatable && multiple && query.trim() && !visible.includes(query.trim()) ? (
          <div className="s4-select-create-hint">
            按 Enter 添加“{query.trim()}”
          </div>
        ) : null}
        <div className="s4-select-options">
          {emptyLabel && !visible.length && !creatable && <div className="s4-select-create-hint" role="status">{emptyLabel}</div>}
          {visible.map((option) => (
            <button
              type="button"
              className={values.includes(option) ? "is-selected" : ""}
              key={option}
              onClick={() => choose(option)}
            >
              {multiple ? (
                <span className="s4-option-check">
                  {values.includes(option) ? <Icon name="check" /> : null}
                </span>
              ) : null}
              {optionIcons[option] ? (
                <Icon
                  className="s4-select-option-icon"
                  name={optionIcons[option]}
                />
              ) : null}
              <span className="s4-select-option-label">{option}</span>
              {!multiple && values.includes(option) ? (
                <Icon name="check" />
              ) : null}
            </button>
          ))}
          {creatable && !multiple && query.trim() && !exact ? (
            <button type="button" onClick={() => choose(query.trim())}>
              <Icon name="plus" />
              <span className="s4-select-option-label">
                使用“{query.trim()}”
                {createNote ? <small>{createNote}</small> : null}
              </span>
            </button>
          ) : null}
        </div>
        {multiple ? (
          <footer>
            <span>已选 {values.length} 项</span>
            <button
              type="button"
              disabled={!values.length}
              onClick={() => {
                setDraftValue([]);
                onChange?.([]);
              }}
            >
              清空
            </button>
          </footer>
        ) : null}
      </FloatingPanel>
    </div>
  );
}

// customValue / onCustom：允许直接输入没有建档的名称，此时 value 为空、名称由调用方保存。
export function EntitySelect({
  options,
  value,
  onChange,
  customValue = "",
  onCustom,
  ...props
}) {
  const choices = options.map((option) => ({
    ...option,
    display:
      options.filter((item) => item.label === option.label).length > 1
        ? `${option.label} · ${option.value}`
        : option.label,
  }));
  return (
    <SelectMenu
      {...props}
      options={choices.map((option) => option.display)}
      creatable={Boolean(onCustom)}
      value={
        choices.find((option) => option.value === value)?.display || customValue
      }
      onChange={(display) => {
        const choice = choices.find((option) => option.display === display);
        if (!choice && onCustom) onCustom(display);
        else onChange(choice?.value || "");
      }}
    />
  );
}

/**
 * 新增候选人或岗位时的“立即人岗匹配”选项，所有新增入口共用；默认勾上，取消只影响这一次。
 * unavailable：暂时无法匹配的原因，此时不可勾选。
 */
export function PostWriteMatchingOptions({
  entityType,
  enabled,
  disabled = false,
  onEnabledChange,
  scope = "all",
  onScopeChange,
  selectedPositions = [],
  onSelectedPositionsChange,
  error = "",
  label,
  unavailable = "",
}) {
  const isCandidate = entityType === "candidate";
  const active = enabled && !unavailable;
  return (
    <section
      className={`s4-post-write-matching ${active ? "is-enabled" : ""}`}
    >
      <div className="s4-post-write-matching-switch">
        <CustomCheckbox
          checked={active}
          disabled={disabled || Boolean(unavailable)}
          onChange={onEnabledChange}
          label={label || (isCandidate ? "写入后立即人岗匹配" : "创建后立即人岗匹配")}
        />
        <p>
          {unavailable || (isCandidate
            ? "资料保存后在后台匹配，不用等待；需要确认身份的，确认并写入后再匹配。"
            : "岗位保存后在后台匹配，不用等待，可以随时离开页面。")}
        </p>
      </div>
      {active && isCandidate ? (
        <div className="s4-post-write-matching-options">
          <span>匹配范围</span>
          <div role="radiogroup" aria-label="候选人匹配岗位范围">
            <CustomRadio
              checked={scope === "all"}
              onChange={() => onScopeChange?.("all")}
              label="全部招聘中岗位"
              description={`匹配当前工作空间的 ${openPositions.length} 个招聘中岗位。`}
            />
            <CustomRadio
              checked={scope === "selected"}
              onChange={() => onScopeChange?.("selected")}
              label="指定岗位"
              description="只匹配本次选择的一个或多个岗位。"
            />
          </div>
          {scope === "selected" ? (
            <div className="s4-post-write-position-select">
              <SelectMenu
                label="选择岗位"
                value={selectedPositions}
                options={openPositions.map(openPositionLabel)}
                multiple
                searchable
                onChange={onSelectedPositionsChange}
              />
              {error ? <b role="alert">{error}</b> : null}
            </div>
          ) : null}
        </div>
      ) : null}
      {active && !isCandidate ? (
        <div className="s4-post-write-matching-summary">
          <Icon name="users" />
          <span>
            <b>匹配系统内可用候选人</b>
            <small>
              不匹配人物线索、已删除候选人或资料不足以完成判断的人选。
            </small>
          </span>
        </div>
      ) : null}
    </section>
  );
}

/** 确认导入前说明：写入后会匹配哪些岗位。 */
/** 从表单或列表进入详情时从页面顶部开始；浏览器后退仍回到原位置。 */
export function useStartAtTop(id) {
  const navigation = useNavigationType();
  useLayoutEffect(() => {
    if (navigation !== "POP") window.scrollTo({ top: 0, behavior: "instant" });
  }, [id]);
}

export function PostWriteMatchingNotice({ entityType, matching }) {
  const isCandidate = entityType === "candidate";
  return <StateBanner icon="sparkles" title="写入后自动开始人岗匹配"
    description={!isCandidate ? "只匹配成功创建的岗位，失败的不会开始。" : `只匹配成功写入的候选人，匹配${matching.scope === "selected" ? `已选择的 ${matching.positions.length} 个岗位` : `全部 ${openPositions.length} 个招聘中岗位`}；需要确认身份的，确认并写入后再匹配。`} />;
}

const monthLabels = [
  "1 月",
  "2 月",
  "3 月",
  "4 月",
  "5 月",
  "6 月",
  "7 月",
  "8 月",
  "9 月",
  "10 月",
  "11 月",
  "12 月",
];
const weekLabels = ["一", "二", "三", "四", "五", "六", "日"];
const padDatePart = (value) => String(value).padStart(2, "0");
const parseYear = (value, fallback = 2026) =>
  Number(String(value || "").match(/\d{4}/)?.[0] || fallback);
const parseMonthParts = (value) => {
  const parts = [...String(value || "").matchAll(/(\d{4})[.-](\d{1,2})/g)].map(
    (match) => ({ year: Number(match[1]), month: Number(match[2]) }),
  );
  return {
    start: parts[0] || null,
    end: parts[1] || null,
    ongoing: String(value || "").includes("至今"),
  };
};

export function DatePicker({
  label = "选择时间",
  value,
  onChange,
  mode = "date",
  yearOptions = [],
  allowOngoing = false,
  initialYear = 2026,
  initialDate = "",
  className = "",
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const panelRef = useRef(null);
  const initialRange = parseMonthParts(value || initialDate);
  const [draftValue, setDraftValue] = useState(
    value || (mode === "years" ? [] : ""),
  );
  const [selectedYears, setSelectedYears] = useState(
    Array.isArray(value) ? value : [],
  );
  const [viewYear, setViewYear] = useState(
    initialRange.start?.year || parseYear(value || initialDate, initialYear),
  );
  const [viewMonth, setViewMonth] = useState(
    Math.max(
      0,
      Number(String(value || initialDate).match(/\d{4}-(\d{2})/)?.[1] || 8) - 1,
    ),
  );
  const [selectedDate, setSelectedDate] = useState(
    String(value || initialDate).match(/\d{4}-\d{2}-\d{2}/)?.[0] ||
      `${initialYear}-08-21`,
  );
  const [hour, setHour] = useState(String(value || "").match(/(?:T| )(\d{2}):/)?.[1] || "09");
  const [minute, setMinute] = useState(String(value || "").match(/:(\d{2})/)?.[1] || "00");
  const [rangeStep, setRangeStep] = useState("start");
  const [rangeStart, setRangeStart] = useState(initialRange.start);
  const [rangeEnd, setRangeEnd] = useState(initialRange.end);
  const [rangeOngoing, setRangeOngoing] = useState(initialRange.ongoing);
  const valueKey = JSON.stringify(value || "");
  useEffect(() => {
    setDraftValue(value || (mode === "years" ? [] : ""));
    if (mode === "datetime" || mode === "date") {
      const parts = String(value || initialDate).match(/(\d{4})-(\d{2})-\d{2}/);
      if (parts) {
        setSelectedDate(parts[0]);
        setViewYear(Number(parts[1]));
        setViewMonth(Number(parts[2]) - 1);
      }
      setHour(String(value || "").match(/(?:T| )(\d{2}):/)?.[1] || "09");
      setMinute(String(value || "").match(/:(\d{2})/)?.[1] || "00");
    }
    if (mode === "years") setSelectedYears(Array.isArray(value) ? value : []);
    if (mode === "month-range") {
      const next = parseMonthParts(value);
      setRangeStart(next.start);
      setRangeEnd(next.end);
      setRangeOngoing(next.ongoing);
      setViewYear(next.start?.year || initialYear);
      setRangeStep("start");
    }
  }, [initialYear, initialDate, mode, valueKey]);
  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => {
      if (
        !ref.current?.contains(event.target) &&
        !panelRef.current?.contains(event.target)
      )
        setOpen(false);
    };
    const escape = (event) => {
      if (event.key === "Escape") {
        event.stopImmediatePropagation();
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", escape, true);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", escape, true);
    };
  }, [open]);
  const commit = (next) => {
    setDraftValue(next);
    onChange?.(next);
  };
  const shiftMonth = (step) => {
    const date = new Date(viewYear, viewMonth + step, 1);
    setViewYear(date.getFullYear());
    setViewMonth(date.getMonth());
  };
  const chooseMonth = (month) => {
    const next = { year: viewYear, month };
    if (rangeStep === "start") {
      setRangeStart(next);
      setRangeEnd(null);
      setRangeOngoing(false);
      setRangeStep("end");
      return;
    }
    const startNumber =
      (rangeStart?.year || viewYear) * 12 + (rangeStart?.month || month);
    const endNumber = viewYear * 12 + month;
    if (endNumber < startNumber) {
      setRangeStart(next);
      setRangeEnd(null);
      setRangeStep("end");
      return;
    }
    setRangeEnd(next);
    setRangeOngoing(false);
  };
  const confirmMonthRange = () => {
    if (!rangeStart || (!rangeEnd && !rangeOngoing)) return;
    const start = `${rangeStart.year}.${padDatePart(rangeStart.month)}`;
    const end = rangeOngoing
      ? "至今"
      : `${rangeEnd.year}.${padDatePart(rangeEnd.month)}`;
    commit(`${start} - ${end}`);
    setOpen(false);
  };
  const resolvedYearOptions = yearOptions.length
    ? yearOptions.map(String)
    : Array.from({ length: 12 }, (_, index) => String(viewYear - 5 + index));
  const firstDay = new Date(viewYear, viewMonth, 1).getDay();
  const leadingDays = (firstDay + 6) % 7;
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const display = Array.isArray(draftValue)
    ? draftValue.length
      ? `${label} · ${draftValue.length}`
      : label
    : draftValue || label;
  const accessibleLabel = display === label ? label : `${label}：${display}`;
  return (
    <div
      className={`s4-date-picker ${open ? "is-open" : ""} ${className}`}
      ref={ref}
    >
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={accessibleLabel}
        onClick={() => setOpen((current) => !current)}
      >
        <Icon name="calendar" />
        <span>{display}</span>
        <Icon name={open ? "chevronUp" : "chevronDown"} />
      </button>
      <FloatingPanel
        open={open}
        anchorRef={ref}
        panelRef={panelRef}
        className="s4-date-picker-panel"
        portalTarget={ref.current?.closest(".s1-app, .ops-app")}
        width={mode === "month-range" ? 344 : 320}
        matchAnchorWidth={false}
        role="dialog"
        ariaLabel={`${label}时间选择器`}
      >
        <header>
          <span>
            <b>{label}</b>
            <small>
              {mode === "month-range"
                ? "在同一面板中依次选择开始和结束时间"
                : mode === "years"
                  ? "可以选择多个年份"
                  : "选择后立即更新当前字段"}
            </small>
          </span>
          <IconButton
            icon="close"
            label="关闭时间选择器"
            onClick={() => setOpen(false)}
          />
        </header>
        {mode === "month-range" ? (
          <>
            <div className="s4-date-range-steps">
              <button
                type="button"
                className={rangeStep === "start" ? "is-active" : ""}
                onClick={() => {
                  setRangeStep("start");
                  if (rangeStart) setViewYear(rangeStart.year);
                }}
              >
                <small>开始</small>
                <b>
                  {rangeStart
                    ? `${rangeStart.year}.${padDatePart(rangeStart.month)}`
                    : "请选择"}
                </b>
              </button>
              <Icon name="chevronRight" />
              <button
                type="button"
                className={rangeStep === "end" ? "is-active" : ""}
                onClick={() => {
                  setRangeStep("end");
                  if (rangeEnd) setViewYear(rangeEnd.year);
                }}
              >
                <small>结束</small>
                <b>
                  {rangeOngoing
                    ? "至今"
                    : rangeEnd
                      ? `${rangeEnd.year}.${padDatePart(rangeEnd.month)}`
                      : "请选择"}
                </b>
              </button>
            </div>
            <div className="s4-date-picker-nav">
              <IconButton
                icon="chevronLeft"
                label="上一年"
                onClick={() => setViewYear((year) => year - 1)}
              />
              <b>{viewYear} 年</b>
              <IconButton
                icon="chevronRight"
                label="下一年"
                onClick={() => setViewYear((year) => year + 1)}
              />
            </div>
            <div className="s4-month-grid">
              {monthLabels.map((monthLabel, index) => {
                const month = index + 1;
                const selected =
                  (rangeStart?.year === viewYear &&
                    rangeStart.month === month) ||
                  (rangeEnd?.year === viewYear && rangeEnd.month === month);
                return (
                  <button
                    type="button"
                    className={selected ? "is-selected" : ""}
                    key={monthLabel}
                    onClick={() => chooseMonth(month)}
                  >
                    {monthLabel}
                  </button>
                );
              })}
            </div>
            <footer>
              {allowOngoing && rangeStep === "end" ? (
                <button
                  type="button"
                  onClick={() => {
                    setRangeOngoing(true);
                    setRangeEnd(null);
                  }}
                >
                  设为至今
                </button>
              ) : (
                <span />
              )}
              <Button
                size="sm"
                tone="primary"
                disabled={!rangeStart || (!rangeEnd && !rangeOngoing)}
                onClick={confirmMonthRange}
              >
                确定
              </Button>
            </footer>
          </>
        ) : mode === "year" || mode === "years" ? (
          <>
            {mode === "year" ? (
              <div className="s4-date-picker-nav">
                <IconButton
                  icon="chevronLeft"
                  label="上一组年份"
                  onClick={() => setViewYear((year) => year - 12)}
                />
                <b>
                  {viewYear - 5} - {viewYear + 6}
                </b>
                <IconButton
                  icon="chevronRight"
                  label="下一组年份"
                  onClick={() => setViewYear((year) => year + 12)}
                />
              </div>
            ) : null}
            <div className="s4-year-grid">
              {resolvedYearOptions.map((year) => {
                const selected =
                  mode === "years"
                    ? selectedYears.includes(year)
                    : String(draftValue) === year;
                return (
                  <button
                    type="button"
                    className={selected ? "is-selected" : ""}
                    key={year}
                    onClick={() => {
                      if (mode === "years") {
                        setSelectedYears((current) =>
                          current.includes(year)
                            ? current.filter((item) => item !== year)
                            : [...current, year],
                        );
                        return;
                      }
                      commit(year);
                      setOpen(false);
                    }}
                  >
                    {year}
                  </button>
                );
              })}
            </div>
            {mode === "years" ? (
              <footer>
                <button type="button" onClick={() => setSelectedYears([])}>
                  清空
                </button>
                <Button
                  size="sm"
                  tone="primary"
                  onClick={() => {
                    commit(selectedYears);
                    setOpen(false);
                  }}
                >
                  确定
                </Button>
              </footer>
            ) : null}
          </>
        ) : (
          <>
            <div className="s4-date-picker-nav">
              <IconButton
                icon="chevronLeft"
                label="上个月"
                onClick={() => shiftMonth(-1)}
              />
              <b>
                {viewYear} 年 {monthLabels[viewMonth]}
              </b>
              <IconButton
                icon="chevronRight"
                label="下个月"
                onClick={() => shiftMonth(1)}
              />
            </div>
            <div className="s4-week-grid">
              {weekLabels.map((day) => (
                <span key={day}>{day}</span>
              ))}
            </div>
            <div className="s4-day-grid">
              {Array.from({ length: leadingDays }, (_, index) => (
                <i key={`blank-${index}`} />
              ))}
              {Array.from({ length: daysInMonth }, (_, index) => {
                const day = index + 1;
                const date = `${viewYear}-${padDatePart(viewMonth + 1)}-${padDatePart(day)}`;
                return (
                  <button
                    type="button"
                    className={selectedDate === date ? "is-selected" : ""}
                    key={date}
                    onClick={() => {
                      setSelectedDate(date);
                      if (mode === "date") {
                        commit(date);
                        setOpen(false);
                      }
                    }}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
            {mode === "datetime" ? (
              <div className="s4-time-grid">
                <small>选择时间</small>
                <div className="s4-time-presets">
                  {["09:00", "10:30", "14:30", "16:00", "18:30"].map((time) => (
                    <button
                      type="button"
                      className={
                        String(draftValue).endsWith(time) ? "is-selected" : ""
                      }
                      key={time}
                      onClick={() => {
                        commit(`${selectedDate} ${time}`);
                        setOpen(false);
                      }}
                    >
                      {time}
                    </button>
                  ))}
                </div>
                <div className="s4-date-time-inputs">
                  <TextInput ariaLabel="小时" value={hour} onChange={setHour} inputMode="numeric" maxLength={2} />
                  <span>:</span>
                  <TextInput ariaLabel="分钟" value={minute} onChange={setMinute} inputMode="numeric" maxLength={2} />
                  <Button size="sm" tone="primary"
                    disabled={!/^\d{1,2}$/.test(hour) || Number(hour) > 23 || !/^\d{1,2}$/.test(minute) || Number(minute) > 59}
                    onClick={() => { commit(`${selectedDate} ${padDatePart(Number(hour))}:${padDatePart(Number(minute))}`); setOpen(false); }}>
                    确定
                  </Button>
                </div>
              </div>
            ) : null}
          </>
        )}
      </FloatingPanel>
    </div>
  );
}

export function FilterBar({
  query,
  setQuery,
  placeholder,
  filters = [],
  trailing,
}) {
  return (
    <section className="s4-filter-bar s4-filter-scope">
      <SearchField
        value={query}
        onChange={setQuery}
        placeholder={placeholder}
      />
      <div className="s4-filter-controls">
        {filters.map((filter) =>
          filter.render ? (
            <span className="s4-filter-custom" key={filter.key || filter.label}>
              {filter.render}
            </span>
          ) : (
            <SelectMenu key={filter.label} {...filter} />
          ),
        )}
      </div>
      {trailing ? <div className="s4-filter-trailing">{trailing}</div> : null}
    </section>
  );
}

export function ColumnMenu({ columns, visible, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const panelRef = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (event) =>
      !ref.current?.contains(event.target) &&
      !panelRef.current?.contains(event.target) &&
      setOpen(false);
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);
  return (
    <div className="s4-column-menu" ref={ref}>
      <IconButton
        icon="settings"
        label="设置显示列"
        onClick={() => setOpen((current) => !current)}
      />
      <FloatingPanel
        open={open}
        anchorRef={ref}
        panelRef={panelRef}
        className="s4-column-panel"
        width={280}
        align="end"
      >
        <header>
          <b>显示列</b>
          <small>拖拽顺序将在正式产品中保留</small>
        </header>
        {columns.map((column) => (
          <div key={column.key}>
            <CustomCheckbox
              checked={column.required || visible.includes(column.key)}
              disabled={column.required}
              onChange={(checked) =>
                onChange(
                  checked
                    ? [...visible, column.key]
                    : visible.filter((item) => item !== column.key),
                )
              }
              label={column.label}
            />
            {column.required ? <em>固定</em> : <Icon name="menu" />}
          </div>
        ))}
      </FloatingPanel>
    </div>
  );
}

export function DataTable({
  columns,
  rows,
  visibleColumns,
  selected,
  onSelect,
  onRow,
  rowActions,
  stickyEdges = false,
  minWidth,
  empty,
}) {
  const shown = columns.filter(
    (column) =>
      !visibleColumns || column.required || visibleColumns.includes(column.key),
  );
  const allChecked =
    rows.length > 0 && rows.every((row) => selected?.has(row.id));
  const toggleAll = (checked) =>
    onSelect?.(checked ? new Set(rows.map((row) => row.id)) : new Set());
  if (!rows.length)
    return (
      empty || (
        <EmptyState
          icon="search"
          title="没有符合条件的数据"
          description="调整搜索词或筛选条件后再试。"
        />
      )
    );
  return (
    <div
      className={`s4-table-wrap ${stickyEdges ? "s4-table-scroll s4-table-sticky-edges" : ""}`}
      data-sticky-edges={stickyEdges ? "true" : undefined}
    >
      <table
        className="s4-data-table"
        style={
          minWidth ? { "--s4-table-min-width": `${minWidth}px` } : undefined
        }
      >
        <colgroup>
          {onSelect ? <col style={{ width: 42 }} /> : null}
          {shown.map((column) => (
            <col
              key={column.key}
              style={column.width ? { width: column.width } : undefined}
            />
          ))}
          {rowActions ? <col style={{ width: 72 }} /> : null}
        </colgroup>
        <thead>
          <tr>
            {onSelect ? (
              <th className="s4-select-cell">
                <CustomCheckbox
                  checked={allChecked}
                  onChange={toggleAll}
                  ariaLabel="选择当前页全部数据"
                />
              </th>
            ) : null}
            {shown.map((column, columnIndex) => (
              <th
                key={column.key}
                className={`s4-data-col-${column.key} ${stickyEdges && columnIndex === 0 ? "is-sticky-first" : ""}`}
              >
                {column.label}
              </th>
            ))}
            {rowActions ? <th className="s4-actions-cell">操作</th> : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.id}
              className={selected?.has(row.id) ? "is-selected" : ""}
            >
              {onSelect ? (
                <td className="s4-select-cell">
                  <CustomCheckbox
                    checked={selected.has(row.id)}
                    ariaLabel={`选择${row.name || row.title || row.label || row.id}`}
                    onChange={(checked) => {
                      const next = new Set(selected);
                      if (checked) next.add(row.id);
                      else next.delete(row.id);
                      onSelect(next);
                    }}
                  />
                </td>
              ) : null}
              {shown.map((column, columnIndex) => (
                <td
                  key={column.key}
                  data-label={column.label}
                  className={`s4-data-col-${column.key} ${stickyEdges && columnIndex === 0 ? "is-sticky-first" : ""}`}
                >
                  <button
                    type="button"
                    className={`s4-table-value ${columnIndex === 0 ? "is-primary" : ""}`}
                    onClick={() => onRow?.(row, column.key)}
                  >
                    {column.render ? (
                      column.render(row)
                    ) : (
                      <TooltipText tip={String(row[column.key] || "—")}>
                        {row[column.key] || "—"}
                      </TooltipText>
                    )}
                  </button>
                </td>
              ))}
              {rowActions ? (
                <td className="s4-actions-cell">{rowActions(row)}</td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// 页码窗口（参考本地版 Hunter 翻页逻辑）：首页、末页常驻，当前页前后各 2 页，中间跳开的用省略号。
export function paginationWindow(page, pages) {
  const visible = new Set([1, pages]);
  for (let item = Math.max(1, page - 2); item <= Math.min(pages, page + 2); item += 1)
    visible.add(item);
  const sorted = [...visible].filter((item) => item >= 1).sort((x, y) => x - y);
  const items = [];
  sorted.forEach((item, index) => {
    if (index && item - sorted[index - 1] > 1) items.push(`gap-${item}`);
    items.push(item);
  });
  return items;
}

export function Pagination({
  page,
  pages,
  onChange,
  pageSize = 20,
  pageSizeOptions,
  onPageSizeChange,
  total,
}) {
  const [jump, setJump] = useState("");
  const go = (next) => onChange(Math.max(1, Math.min(pages, next)));
  const submitJump = () => {
    const target = Math.floor(Number(jump));
    setJump("");
    if (Number.isInteger(target) && target > 0) go(target);
  };
  const from = total ? (page - 1) * pageSize + 1 : 0;
  const to = total ? Math.min(total, page * pageSize) : 0;
  return (
    <nav className="s4-pagination" aria-label="分页">
      <span className="s4-pagination-summary">
        {typeof total === "number"
          ? total
            ? `共 ${total} 条 · 第 ${from}–${to} 条`
            : "共 0 条"
          : `第 ${page} / ${pages} 页`}
      </span>
      <div className="s4-pagination-pages">
        <IconButton
          icon="chevronLeft"
          label="上一页"
          disabled={page <= 1}
          onClick={() => go(page - 1)}
        />
        {paginationWindow(page, pages).map((item) =>
          typeof item === "number" ? (
            <button
              type="button"
              className={page === item ? "is-active" : ""}
              aria-current={page === item ? "page" : undefined}
              key={item}
              onClick={() => go(item)}
            >
              {item}
            </button>
          ) : (
            <span className="s4-pagination-gap" key={item} aria-hidden="true">
              …
            </span>
          ),
        )}
        <IconButton
          icon="chevronRight"
          label="下一页"
          disabled={page >= pages}
          onClick={() => go(page + 1)}
        />
      </div>
      <div className="s4-pagination-tools">
        <label className="s4-pagination-jump">
          <span>跳至</span>
          <input
            type="number"
            inputMode="numeric"
            min="1"
            max={pages}
            value={jump}
            aria-label={`跳至第几页，共 ${pages} 页`}
            onChange={(event) => setJump(event.target.value)}
            onKeyDown={(event) => {
              if ([".", "e", "E", "+", "-"].includes(event.key)) event.preventDefault();
              else if (event.key === "Enter") submitJump();
            }}
          />
          <span>页</span>
        </label>
        {pageSizeOptions?.length && onPageSizeChange ? (
          // 产品决策 2026-11-22：列表可切换每页条数（表格 20 / 50 / 100，论文专利卡片 5 / 10 / 20）。
          <SelectMenu
            ariaLabel="每页条数"
            className="s4-pagination-size"
            value={`每页 ${pageSize} 条`}
            options={pageSizeOptions.map((size) => `每页 ${size} 条`)}
            onChange={(next) => onPageSizeChange(Number(String(next).replace(/\D/g, "")))}
          />
        ) : (
          <span>每页 {pageSize} 条</span>
        )}
      </div>
    </nav>
  );
}

export function AssetListState({ state, label, onRetry, creatable = true, children }) {
  if (state === "loading") {
    return (
      <div className="s4-list-loading" aria-label={`${label}正在加载`}>
        <header>
          <span />
          <span />
          <span />
          <span />
        </header>
        {[0, 1, 2, 3, 4].map((row) => (
          <article key={row}>
            <i />
            <span />
            <span />
            <span />
            <b />
          </article>
        ))}
      </div>
    );
  }
  if (state === "error") {
    return (
      <EmptyState
        icon="warning"
        title={`${label}加载失败`}
        description="网络连接中断，已保留当前筛选条件。"
        action={
          <Button tone="primary" icon="refresh" onClick={onRetry}>
            重新加载
          </Button>
        }
      />
    );
  }
  if (state === "limited") {
    return (
      <EmptyState
        icon="warning"
        title="当前账号只能查看摘要"
        description={`你没有查看${label}详细资料的权限，可以联系工作空间管理员。`}
        action={creatable ? <Button disabled>新建{label}</Button> : null}
      />
    );
  }
  return children;
}

export function DetailHeader({
  icon,
  title,
  subtitle,
  badges = [],
  onBack,
  backLabel = "返回列表",
  onEdit,
  onDelete,
  children,
}) {
  const visibleBadges = badges.filter(badge => !isAssetVersionBadge(badge.label));
  return (
    <header className="s4-detail-header">
      <button type="button" className="s4-back-button" onClick={onBack}>
        <Icon name="chevronLeft" />
        {backLabel}
      </button>
      <div className="s4-detail-title-row">
        <i>
          <Icon name={icon} />
        </i>
        <span>
          {subtitle ? <small>{subtitle}</small> : null}
          <h1>{title}</h1>
          {visibleBadges.length ? <div>
            {visibleBadges.map((badge) => (
              <StatusBadge key={badge.label} tone={badge.tone || "neutral"}>
                {badge.label}
              </StatusBadge>
            ))}
          </div> : null}
        </span>
        <div className="s4-detail-actions">
          {children}
          {onEdit ? (
            <Button icon="edit" onClick={onEdit}>
              编辑
            </Button>
          ) : null}
          {onDelete ? (
            <Button tone="danger-outline" icon="trash" onClick={onDelete}>
              删除
            </Button>
          ) : null}
        </div>
      </div>
    </header>
  );
}

export function StepProgress({ steps, value, label }) {
  const current = steps.findIndex(step => step.value === value);
  return (
    <ol className="s4-step-progress" aria-label={label}>
      {steps.map((step, i) => (
        <li key={step.value} aria-current={i === current ? "step" : undefined}
          className={i < current ? "is-complete" : undefined}>
          <span aria-hidden="true">{i < current ? <Icon name="check" size={14} /> : i + 1}</span>
          <b>{step.label}</b>
          {step.detail && <small>{step.detail}</small>}
        </li>
      ))}
    </ol>
  );
}

export function DetailTabs({ tabs, value, onChange, variant = "page" }) {
  return (
    <div className={variant === "inset" ? "s4-inset-tabs" : "s4-detail-tabs"}>
      <Tabs label="详情内容" items={tabs} value={value} onChange={onChange} />
    </div>
  );
}

export function FieldGroup({
  title,
  description,
  action,
  children,
  className = "",
}) {
  return (
    <section className={`s4-field-group ${className}`}>
      <header>
        <span>
          <h2>{title}</h2>
          {description ? <p>{description}</p> : null}
        </span>
        {action}
      </header>
      <div className="s4-field-group-body">{children}</div>
    </section>
  );
}

export function DefinitionGrid({ items, columns = 3 }) {
  return (
    <dl className={`s4-definition-grid s4-definition-grid-${columns}`}>
      {items.map(([label, value, content]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{content || value || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

export function TagList({
  items = [],
  tone = "neutral",
  removable = false,
  onRemove,
  maxVisible,
}) {
  const visibleItems =
    typeof maxVisible === "number" ? items.slice(0, maxVisible) : items;
  const hiddenItems = items.slice(visibleItems.length);
  return (
    <span className={`s4-tag-list ${hiddenItems.length ? "has-overflow" : ""}`}>
      {visibleItems.map((item) => (
        <span className={`s4-tag s4-tag-${tone}`} key={item}>
          {item}
          {removable ? (
            <button
              type="button"
              aria-label={`移除${item}`}
              onClick={() => onRemove(item)}
            >
              <Icon name="close" />
            </button>
          ) : null}
        </span>
      ))}
      {hiddenItems.length ? (
        <TooltipText tip={hiddenItems.join("、")} trigger="hidden-tags">
          <span className="s4-tag s4-tag-overflow">+{hiddenItems.length}</span>
        </TooltipText>
      ) : null}
    </span>
  );
}

export function FormField({
  label,
  action,
  required,
  help,
  error,
  children,
  span = 1,
  onBlur,
}) {
  // onBlur：字段内任一输入离开焦点时触发（React 的 blur 会冒泡），用于“离开后即时校验”。
  const Field = action ? "div" : "label";
  return (
    <Field
      {...(action ? { role: "group", "aria-label": label + "及操作" } : {})}
      className={`s4-form-field s4-form-span-${span} ${error ? "has-error" : ""}`}
      onBlur={onBlur}
    >
      <span className={action ? "s4-field-title-action" : undefined}>
        {action ? <span>{label}{required && <em>*</em>}</span> :
          <>{label}{required && <em>*</em>}</>}
        {action}
      </span>
      {children}
      {help ? <small>{help}</small> : null}
      {error ? <b>{error}</b> : null}
    </Field>
  );
}

export function TextInput({
  value,
  onChange,
  placeholder,
  disabled = false,
  ariaLabel,
  inputMode,
  maxLength,
}) {
  const [draftValue, setDraftValue] = useState(value || "");
  useEffect(() => setDraftValue(value || ""), [value]);
  return (
    <input
      className="s4-input"
      value={draftValue}
      disabled={disabled}
      aria-label={ariaLabel}
      inputMode={inputMode}
      maxLength={maxLength}
      onChange={(event) => {
        setDraftValue(event.target.value);
        onChange?.(event.target.value);
      }}
      placeholder={placeholder}
    />
  );
}

export function TextArea({
  value,
  onChange,
  ariaLabel,
  placeholder,
  rows = 4,
  disabled = false,
}) {
  const [draftValue, setDraftValue] = useState(value || "");
  useEffect(() => setDraftValue(value || ""), [value]);
  return (
    <textarea
      className="s4-textarea"
      aria-label={ariaLabel}
      value={draftValue}
      disabled={disabled}
      onChange={(event) => {
        setDraftValue(event.target.value);
        onChange?.(event.target.value);
      }}
      placeholder={placeholder}
      rows={rows}
    />
  );
}

export function FileDrop({
  files = [],
  onFiles,
  accept = "PDF、DOCX、XLSX",
  multiple = true,
  error,
  maxFiles,
  sizeLabel = "50 MB",
  fileTypes,
  append = false,
  disabled = false,
}) {
  const inputRef = useRef(null);
  const [limitError, setLimitError] = useState("");
  // 产品决策 2026-11-22：候选人批量导入单次最多 100 份；超出时提示分批，不静默丢弃。
  const takeFiles = (incoming) => {
    const next = append ? [...files, ...incoming] : incoming;
    if (disabled) return;
    if (maxFiles && next.length > maxFiles) {
      setLimitError(`单次最多上传 ${maxFiles} 份，本次选择了 ${next.length} 份，请分批上传。`);
      return;
    }
    setLimitError("");
    onFiles(next);
  };
  const shownError = error || limitError;
  return (
    <div className="s4-file-drop-wrap">
      <button
        type="button"
        className={`s4-file-drop ${shownError ? "has-error" : ""}`}
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          if (disabled) return;
          const dropped = Array.from(event.dataTransfer.files || []);
          takeFiles(multiple ? dropped : dropped.slice(0, 1));
        }}
      >
        <i>
          <Icon name="upload" />
        </i>
        <b>选择文件或拖到这里</b>
        <span>
          支持 {accept}{sizeLabel ? `，单个文件不超过 ${sizeLabel}` : ""}
          {maxFiles ? `，单次最多 ${maxFiles} 份` : ""}
        </span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept={fileTypes}
        multiple={multiple}
        hidden
        disabled={disabled}
        onChange={(event) => {
          takeFiles(Array.from(event.target.files || []));
          event.target.value = "";
        }}
      />
      {shownError ? <p className="s4-file-error">{shownError}</p> : null}
      {files.length ? (
        <div className="s4-uploaded-files">
          {files.map((file, index) => (
            <span key={`${file.name || file}-${index}`}>
              <Icon name="file" />
              <b>{file.name || file}</b>
              <small>准备上传</small>
              <button
                type="button"
                aria-label={`移除 ${file.name || file}`}
                disabled={disabled}
                onClick={() => onFiles(files.filter((item) => item !== file))}
              >
                <Icon name="close" />
              </button>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function DeleteAssetModal({
  open,
  close,
  assetLabel,
  assetName,
  impact,
  onConfirm,
  description,
  confirmLabel,
}) {
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) setBusy(false);
  }, [open]);
  return (
    <Modal
      open={open}
      close={close}
      closeDisabled={busy}
      title={`删除${assetLabel}`}
      description={description ?? `“${assetName}”将进入回收站 30 天`}
      footer={
        <>
          <Button disabled={busy} onClick={close}>
            取消
          </Button>
          <Button
            tone="danger"
            loading={busy}
            onClick={() => {
              setBusy(true);
              window.setTimeout(() => {
                onConfirm();
                setBusy(false);
              }, 550);
            }}
          >
            {confirmLabel ?? "删除并进入回收站"}
          </Button>
        </>
      }
    >
      <div className="s4-delete-impact">
        <Icon name="warning" />
        <span>
          <b>不会级联删除独立资产</b>
          <p>{impact}</p>
        </span>
      </div>
    </Modal>
  );
}

export function ActivityTimeline({ items, onEdit, onDelete, renderAttachments }) {
  return (
    <ol className="s4-timeline">
      {items.map((item, index) => {
        const [time, type, content, source] = Array.isArray(item)
          ? item : [item.time, item.type, item.content, item.source];
        const editable = Array.isArray(item) || item.editable !== false;
        const identity = Array.isArray(item) ? index : item.id;
        return (
        <li key={item.id || `${time}-${content}`}>
          <time>{time}</time>
          <i />
          <div>
            <span>
              <b>{type}</b>
              <em>{source}</em>
              {editable && (onEdit || onDelete) ? (
                <span className="s4-timeline-actions">
                  {onEdit ? (
                    <button type="button" onClick={() => onEdit(identity)}>
                      <Icon name="edit" />
                      编辑
                    </button>
                  ) : null}
                  {onDelete ? (
                    <button
                      type="button"
                      className="is-danger"
                      onClick={() => onDelete(identity)}
                    >
                      <Icon name="trash" />
                      删除
                    </button>
                  ) : null}
                </span>
              ) : null}
            </span>
            <p>{content}</p>
            {renderAttachments?.(item)}
          </div>
        </li>
      ); })}
    </ol>
  );
}

export function SourceList({ items, onOpen }) {
  return (
    <div className="s4-source-list">
      {items.map((item) => {
        const href = item.href || null;
        const open = item.onClick || (onOpen ? () => onOpen(item) : null);
        const content = (
          <>
            <i>
              <Icon name={item.icon || "link"} />
            </i>
            <span>
              <b>{item.title}</b>
              <p>{item.description}</p>
              <small>{item.meta}</small>
            </span>
            {item.status ? (
              <StatusBadge tone={item.tone || "success"}>
                {item.status}
              </StatusBadge>
            ) : null}
            {href || open ? (
              <Icon
                className="s4-source-open-icon"
                name={href ? "external" : "chevronRight"}
              />
            ) : null}
          </>
        );
        return href ? (
          <a
            href={href}
            key={item.id || item.title}
            target="_blank"
            rel="noreferrer"
          >
            {content}
          </a>
        ) : open ? (
          <button type="button" key={item.id || item.title} onClick={open}>
            {content}
          </button>
        ) : (
          <article key={item.id || item.title}>{content}</article>
        );
      })}
    </div>
  );
}

export function EntityLink({ icon, title, meta, onClick }) {
  return (
    <button type="button" className="s4-entity-link" onClick={onClick}>
      <i>
        <Icon name={icon} />
      </i>
      <span>
        <b>{title}</b>
        <small>{meta}</small>
      </span>
      <Icon name="chevronRight" />
    </button>
  );
}

export function useAssetNavigation() {
  const navigate = useNavigate();
  const detail = (type, id) => navigate(`/${type}/${id}`);
  return { navigate, detail };
}

// 产品决策 2026-11-22：页码和每页条数写进网址，从详情返回时自动恢复；切换每页条数回到第 1 页。
export function usePagedUrlState(sizeOptions, defaultSize) {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedSize = Number(searchParams.get("size"));
  const pageSize = sizeOptions.includes(requestedSize) ? requestedSize : defaultSize;
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const update = (patch) =>
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        Object.entries(patch).forEach(([key, value]) => {
          if (value === null || value === undefined) next.delete(key);
          else next.set(key, String(value));
        });
        return next;
      },
      { replace: true },
    );
  return {
    page,
    pageSize,
    sizeOptions,
    setPage: (nextPage) => update({ page: nextPage > 1 ? nextPage : null }),
    setPageSize: (nextSize) =>
      update({ size: nextSize === defaultSize ? null : nextSize, page: null }),
  };
}

export function useListController(
  items,
  searchKeys,
  pageSize = 6,
  controls = {},
) {
  const [internalQuery, setInternalQuery] = useState("");
  const [internalPage, setInternalPage] = useState(1);
  const query = controls.query ?? internalQuery;
  const setQuery = controls.onQueryChange || setInternalQuery;
  const setPage = controls.onPageChange || setInternalPage;
  const [selected, setSelected] = useState(new Set());
  const normalized = query.trim().toLowerCase();
  const filtered = useMemo(
    () =>
      !normalized
        ? items
        : items.filter((item) =>
            searchKeys.some((key) =>
              String(item[key] || "")
                .toLowerCase()
                .includes(normalized),
            ),
          ),
    [items, normalized, searchKeys],
  );
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const page = Math.max(1, Math.min(controls.page ?? internalPage, pages));
  const rows = filtered.slice((page - 1) * pageSize, page * pageSize);
  const previousQuery = useRef(query);
  useEffect(() => {
    if (previousQuery.current === query) return;
    previousQuery.current = query;
    setInternalPage(1);
    controls.onPageChange?.(1);
    setSelected(new Set());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);
  return {
    query,
    setQuery,
    page,
    setPage,
    pages,
    rows,
    filtered,
    selected,
    setSelected,
  };
}

export function BulkBar({ count, children, onClear }) {
  if (!count) return null;
  return (
    <div className="s4-bulk-bar">
      <span>
        已选 <b>{count}</b> 项
      </span>
      <div>{children}</div>
      <button type="button" onClick={onClear}>
        取消选择
      </button>
    </div>
  );
}

export function StateBanner({
  tone = "info",
  icon = "info",
  title,
  description,
  action,
}) {
  return (
    <section className={`s4-state-banner s4-state-banner-${tone}`}>
      <Icon name={icon} />
      <span>
        <b>{title}</b>
        <p>{description}</p>
      </span>
      {action}
    </section>
  );
}

export function ProgressBar({ value, label }) {
  return (
    <div className="s4-progress">
      <span>
        <b>{label}</b>
        <em>{value}%</em>
      </span>
      <i>
        <b style={{ width: `${value}%` }} />
      </i>
    </div>
  );
}

export function TooltipText({
  children,
  tip,
  className = "",
  trigger = "truncated",
  clampLines,
}) {
  const anchorRef = useRef(null);
  const showTimerRef = useRef(null);
  const tooltipId = useId();
  const [eligible, setEligible] = useState(
    trigger === "hidden-tags" || trigger === "always",
  );
  const [tooltip, setTooltip] = useState(null);
  const isTruncated = (element) => {
    return (
      element.scrollWidth > element.clientWidth + 1 ||
      element.scrollHeight > element.clientHeight + 1
    );
  };
  useLayoutEffect(() => {
    const element = anchorRef.current;
    if (!element) return undefined;
    const update = () =>
      setEligible(
        trigger === "hidden-tags" ||
          trigger === "always" ||
          Boolean(tip && isTruncated(element)),
      );
    update();
    if (
      trigger === "hidden-tags" ||
      trigger === "always" ||
      !window.ResizeObserver
    )
      return undefined;
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [clampLines, tip, trigger]);
  useEffect(() => {
    if (!eligible) setTooltip(null);
  }, [eligible]);
  useEffect(
    () => () => {
      if (showTimerRef.current) window.clearTimeout(showTimerRef.current);
    },
    [],
  );
  const show = () => {
    const element = anchorRef.current;
    if (!element || !tip) return;
    const canShow =
      trigger === "hidden-tags" || trigger === "always" || isTruncated(element);
    if (!canShow) {
      if (eligible) setEligible(false);
      return;
    }
    if (!eligible) setEligible(true);
    const rect = element.getBoundingClientRect();
    const width = Math.min(
      Math.max(96, Array.from(String(tip)).length * 12 + 20),
      320,
      window.innerWidth - 24,
    );
    const left = Math.min(
      Math.max(12, rect.left),
      window.innerWidth - width - 12,
    );
    const openAbove = window.innerHeight - rect.bottom < 96 && rect.top > 96;
    setTooltip({
      left,
      top: openAbove ? "auto" : rect.bottom + 6,
      bottom: openAbove ? window.innerHeight - rect.top + 6 : "auto",
      width,
      placement: openAbove ? "above" : "below",
      theme:
        document.querySelector(".s1-app")?.getAttribute("data-theme") ||
        "light",
    });
  };
  const showWithDelay = () => {
    if (showTimerRef.current) window.clearTimeout(showTimerRef.current);
    showTimerRef.current = window.setTimeout(show, 150);
  };
  const hide = () => {
    if (showTimerRef.current) window.clearTimeout(showTimerRef.current);
    showTimerRef.current = null;
    setTooltip(null);
  };
  return (
    <span
      ref={anchorRef}
      className={`s4-tooltip ${clampLines ? "is-line-clamped" : ""} ${className}`}
      style={clampLines ? { "--s4-tooltip-lines": clampLines } : undefined}
      tabIndex={eligible && trigger !== "always" ? 0 : undefined}
      aria-describedby={tooltip ? tooltipId : undefined}
      onMouseEnter={showWithDelay}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
      onKeyDown={(event) => {
        if (event.key === "Escape") hide();
      }}
    >
      {children}
      {tooltip
        ? createPortal(
            <span
              id={tooltipId}
              className={`s4-floating-tooltip is-${tooltip.placement} is-${tooltip.theme}`}
              role="tooltip"
              style={{
                left: tooltip.left,
                top: tooltip.top,
                bottom: tooltip.bottom,
                width: tooltip.width,
              }}
            >
              {tip}
            </span>,
            document.body,
          )
        : null}
    </span>
  );
}

export function StatusFromText({ value }) {
  const tone = [
    "招聘中",
    "跟进中",
    "已完成",
    "已入职",
    "已关联",
    "可下载",
    "已完成",
  ].includes(value)
    ? "success"
    : ["已暂停", "待核实", "需要处理", "处理中", "生成中", "有条件"].includes(
          value,
        )
      ? "warning"
      : ["已关闭", "失败", "拒绝"].includes(value)
        ? "danger"
        : "info";
  return <StatusBadge tone={tone}>{value}</StatusBadge>;
}

export function PageStateSwitcher({ state }) {
  if (!state || state === "normal") return null;
  return <span className="s4-prototype-state">原型状态：{state}</span>;
}

export function FilePreview({ name, type = "PDF", close }) {
  const [selectedPage, setSelectedPage] = useState(1);
  return (
    <div className="s4-file-preview">
      <header>
        <span>
          <Icon name="file" />
          <b>{name}</b>
          <small>{type} · 预览</small>
        </span>
        <IconButton icon="close" label="关闭预览" onClick={close} />
      </header>
      <div>
        <aside>
          {[1, 2, 3].map((page) => (
            <button
              type="button"
              className={page === selectedPage ? "is-active" : ""}
              key={page}
              onClick={() => setSelectedPage(page)}
            >
              <span>{page}</span>
              <small>第 {page} 页</small>
            </button>
          ))}
        </aside>
        <article>
          <div className="s4-document-sheet">
            <small className="s4-document-page-number">
              第 {selectedPage} 页
            </small>
            <h2>林昊</h2>
            <p>机器人学习负责人 · 上海</p>
            <h3>职业概览</h3>
            <p>
              具备 12
              年机器人学习、强化学习与真机部署经验，长期负责算法团队与数据闭环建设。
            </p>
            <h3>工作经历</h3>
            <b>拓界机器人 · 机器人学习负责人</b>
            <p>负责多任务操作策略、数据闭环和团队管理。</p>
            <h3>代表项目</h3>
            <p>多任务机器人操作策略平台、Sim2Real 数据闭环。</p>
          </div>
        </article>
      </div>
    </div>
  );
}

export function NotFoundState({ label, onBack }) {
  return (
    <EmptyState
      icon="search"
      title={`没有找到${label}`}
      description="该记录可能已被删除，或当前链接已经失效。"
      action={<Button onClick={onBack}>返回列表</Button>}
    />
  );
}

export function HorizontalScrollControl({ scrollRef, label = "横向滚动表格" }) {
  const [metrics, setMetrics] = useState({ value: 0, max: 0 });

  useLayoutEffect(() => {
    const element = scrollRef.current;
    if (!element) return undefined;
    const update = () =>
      setMetrics({
        value: Math.round(element.scrollLeft),
        max: Math.max(0, Math.round(element.scrollWidth - element.clientWidth)),
      });
    update();
    element.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(element);
    if (element.firstElementChild) observer.observe(element.firstElementChild);
    return () => {
      element.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, [scrollRef]);

  if (!metrics.max) return null;
  return (
    <div className="s4-horizontal-scroll-control">
      <Icon name="chevronLeft" />
      <input
        type="range"
        min="0"
        max={metrics.max}
        value={metrics.value}
        aria-label={label}
        onChange={(event) => {
          const value = Number(event.target.value);
          scrollRef.current?.scrollTo({ left: value, behavior: "auto" });
          setMetrics((current) => ({ ...current, value }));
        }}
      />
      <Icon name="chevronRight" />
    </div>
  );
}

function hierarchyLevelCell(rows, rowIndex, level) {
  const path = rows[rowIndex].path || [];
  const node = path[level];
  if (!node) return { node: null, rowSpan: 1 };
  const key = path
    .slice(0, level + 1)
    .map((item) => item.id || item.label)
    .join("/");
  if (rowIndex > 0) {
    const previousKey = (rows[rowIndex - 1].path || [])
      .slice(0, level + 1)
      .map((item) => item.id || item.label)
      .join("/");
    if (previousKey === key && rows[rowIndex - 1].path?.[level]) return null;
  }
  let rowSpan = 1;
  for (let index = rowIndex + 1; index < rows.length; index += 1) {
    const nextKey = (rows[index].path || [])
      .slice(0, level + 1)
      .map((item) => item.id || item.label)
      .join("/");
    if (nextKey !== key || !rows[index].path?.[level]) break;
    rowSpan += 1;
  }
  return { node, rowSpan };
}

export function HierarchyTable({
  rows,
  columns,
  page,
  pages,
  pageSize = 5,
  totalLabel,
  onPageChange,
  renderLevel,
  rowClassName,
  scrollLabel = "横向滚动层级表格",
  testId,
  levelColumns = ["一级节点", "二级节点", "三级节点", "四级及更深"].map((label) => ({ label })),
}) {
  const scrollRef = useRef(null);
  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return undefined;
    const handleWheel = (event) => {
      if (!event.shiftKey || !event.deltaY) return;
      event.preventDefault();
      element.scrollLeft += event.deltaY;
    };
    element.addEventListener("wheel", handleWheel, { passive: false });
    return () => element.removeEventListener("wheel", handleWheel);
  }, []);
  return (
    <div className="tg-table-view s4-hierarchy-table">
      <div
        className="tg-table-scroll"
        data-testid={testId}
        ref={scrollRef}
        role="region"
        aria-label={scrollLabel}
        tabIndex="0"
      >
        <table>
          <thead>
            <tr aria-label="层级表格列">
              {levelColumns.map((column) => <th key={column.label} style={{ width: column.width }}>{column.label}</th>)}
              {columns.map((column) => (
                <th key={column.key} style={{ width: column.width }}>{column.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {!rows.length ? <tr><td colSpan={levelColumns.length + columns.length}>没有符合条件的数据</td></tr> : null}
            {rows.map((row, rowIndex) => (
              <tr key={row.id} className={rowClassName?.(row) || ""}>
                {levelColumns.map((_, level) => {
                  const cell = hierarchyLevelCell(rows, rowIndex, level);
                  if (!cell) return null;
                  return (
                    <td
                      key={level}
                      rowSpan={cell.rowSpan}
                      className={`tg-level-cell ${cell.node ? "" : "is-empty"}`}
                    >
                      {cell.node ? renderLevel(cell.node, level, row) : "—"}
                    </td>
                  );
                })}
                {columns.map((column) => (
                  <td key={column.key}>{column.render(row)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="tg-table-pagination">
        <span>{totalLabel}</span>
        <Pagination
          page={page}
          pages={pages}
          pageSize={pageSize}
          onChange={onPageChange}
        />
      </div>
    </div>
  );
}

export function RelationshipAiEmptyState({
  title,
  description,
  actionLabel,
  onAction,
}) {
  return (
    <div className="s4-relationship-empty">
      <span>
        <Icon name="graph" />
      </span>
      <h3>{title}</h3>
      <p>{description}</p>
      <Button tone="primary" icon="sparkles" onClick={onAction}>
        {actionLabel}
      </Button>
    </div>
  );
}

export function RelationshipAiProcessingState({
  title,
  description,
  prompt,
  steps = ["读取已有关联资产", "整理可核验关系", "生成可查看结果"],
  activeStep = 1,
}) {
  return (
    <section className="s4-relationship-processing" aria-live="polite">
      <header>
        <span className="s4-relationship-processing-icon">
          <Icon name="sparkles" />
        </span>
        <span>
          <small>AI 正在处理</small>
          <h3>{title}</h3>
          <p>{description}</p>
        </span>
        <StatusBadge tone="info">运行中</StatusBadge>
      </header>
      {prompt ? (
        <div className="s4-relationship-processing-prompt">
          <small>本次要求</small>
          <p>{prompt}</p>
        </div>
      ) : null}
      <ol>
        {steps.map((step, index) => {
          const state =
            index < activeStep
              ? "complete"
              : index === activeStep
                ? "running"
                : "pending";
          return (
            <li className={`is-${state}`} key={step}>
              <i>{state === "complete" ? <Icon name="check" /> : <span />}</i>
              <span>
                <b>{step}</b>
                <small>
                  {state === "complete"
                    ? "已完成"
                    : state === "running"
                      ? "正在处理"
                      : "等待处理"}
                </small>
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function RelationshipAiDialog({
  open,
  close,
  title,
  description,
  initialPrompt,
  submitLabel,
  onSubmit,
}) {
  const [prompt, setPrompt] = useState(initialPrompt || "");
  useEffect(() => {
    if (open) setPrompt(initialPrompt || "");
  }, [initialPrompt, open]);
  return (
    <Modal
      open={open}
      close={close}
      size="lg"
      title={title}
      description={description}
      footer={
        <>
          <Button onClick={close}>取消</Button>
          <Button
            tone="primary"
            disabled={!prompt.trim()}
            onClick={() => onSubmit(prompt.trim())}
          >
            {submitLabel}
          </Button>
        </>
      }
    >
      <FormField label="告诉 Hunter 需要如何整理" required>
        <TextArea
          value={prompt}
          onChange={setPrompt}
          rows={6}
          placeholder="说明目标、关注范围、需要优先展示的关系，以及不应纳入的内容。"
        />
      </FormField>
      <p className="s4-relationship-ai-hint">
        Hunter
        会结合当前资产、已核验证据和可用的公开资料生成或更新关系图；证据不足的关系会标记为待确认。
      </p>
    </Modal>
  );
}

export { Button, Drawer, Modal, StatusBadge, Tabs, useToast };
