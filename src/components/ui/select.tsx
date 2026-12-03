"use client";

/**
 * Select · Combobox · MultiSelect — accessible replacements for native <select>
 * (DESIGN_SYSTEM §8, ARIA 1.2 combobox + listbox pattern).
 * The popover is portalled to <body> with fixed positioning so it is never clipped
 * by overflow containers (tables, modals, cards) and flips up when there is no room below.
 */

import { Check, ChevronDown, Search, X } from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";

export type OptionValue = string | number;

export interface SelectOption<T extends OptionValue = string> {
  value: T;
  label: string;
  /** Leading visual: flag emoji, logo, icon. */
  icon?: ReactNode;
  /** Secondary line under the label. */
  sub?: string;
  /** Right-aligned mono meta ("412", "soon"). */
  meta?: string;
  disabled?: boolean;
  /** Group heading; consecutive options with the same group are rendered together. */
  group?: string;
  /** Extra text used for searching (e.g. country, city). */
  keywords?: string;
}

/* ------------------------------------------------------------------ positioning */
function usePopoverPosition(anchor: React.RefObject<HTMLElement | null>, open: boolean, minWidth = 0) {
  const [style, setStyle] = useState<CSSProperties>({ position: "fixed", visibility: "hidden", zIndex: 85 });
  const [up, setUp] = useState(false);
  useLayoutEffect(() => {
    if (!open) return;
    const update = () => {
      const el = anchor.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const vw = window.innerWidth;
      const below = vh - r.bottom;
      const flip = below < 300 && r.top > below;
      const width = Math.min(Math.max(r.width, minWidth), vw - 16);
      const left = Math.max(8, Math.min(r.left, vw - width - 8));
      setUp(flip);
      setStyle(
        flip
          ? { position: "fixed", left, width, right: "auto", top: "auto", bottom: vh - r.top + 6, zIndex: 85 }
          : { position: "fixed", left, width, right: "auto", bottom: "auto", top: r.bottom + 6, zIndex: 85 }
      );
    };
    const raf = requestAnimationFrame(update);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [open, anchor, minWidth]);
  return { style, up };
}

function useOutsideClose(refs: React.RefObject<HTMLElement | null>[], open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (refs.some((r) => r.current?.contains(target))) return;
      onClose();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
    };
  }, [open, onClose, refs]);
}

function normalize(s: string) {
  return s.toLocaleLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");
}

/** Highlights the first match of `q` inside `text` with <mark>. */
export function Highlight({ text, q }: { text: string; q: string }) {
  if (!q) return <>{text}</>;
  const i = normalize(text).indexOf(normalize(q));
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}

function filterOptions<T extends OptionValue>(options: SelectOption<T>[], q: string) {
  const n = normalize(q.trim());
  if (!n) return options;
  return options.filter((o) => normalize(`${o.label} ${o.sub ?? ""} ${o.keywords ?? ""}`).includes(n));
}

function nextEnabled<T extends OptionValue>(list: SelectOption<T>[], from: number, dir: 1 | -1) {
  if (list.length === 0) return -1;
  let i = from;
  for (let n = 0; n < list.length; n++) {
    i = (i + dir + list.length) % list.length;
    if (!list[i].disabled) return i;
  }
  return -1;
}

/* ------------------------------------------------------------------ option list */
function OptionList<T extends OptionValue>({
  id,
  options,
  active,
  setActive,
  isSelected,
  onPick,
  query,
  multi,
  emptyText,
  loading,
}: {
  id: string;
  options: SelectOption<T>[];
  active: number;
  setActive: (i: number) => void;
  isSelected: (v: T) => boolean;
  onPick: (o: SelectOption<T>) => void;
  query: string;
  multi?: boolean;
  emptyText: ReactNode;
  loading?: boolean;
}) {
  const listRef = useRef<HTMLUListElement | null>(null);
  useEffect(() => {
    if (active < 0) return;
    const el = listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [active]);

  if (loading) {
    return (
      <ul className="listbox" role="listbox" id={id} aria-busy="true">
        {[0, 1, 2].map((i) => (
          <li key={i} className="px-3 py-2.5" aria-hidden="true">
            <div className="skeleton skeleton--text w-3/4" />
          </li>
        ))}
      </ul>
    );
  }
  return (
    <ul ref={listRef} className="listbox" role="listbox" id={id} aria-multiselectable={multi || undefined}>
      {options.length === 0 && (
        <li className="listbox__empty" role="presentation">
          {emptyText}
        </li>
      )}
      {options.map((o, i) => {
        const heading = o.group && (i === 0 || options[i - 1].group !== o.group) ? o.group : null;
        const selected = isSelected(o.value);
        return (
          <FragmentWithGroup key={String(o.value)} heading={heading}>
            <li
              id={`${id}-${i}`}
              data-index={i}
              role="option"
              aria-selected={selected}
              aria-disabled={o.disabled || undefined}
              className={cn("listbox__item", i === active && "is-active")}
              onMouseEnter={() => !o.disabled && setActive(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => !o.disabled && onPick(o)}
            >
              {multi && (
                <span className="listbox__box" aria-hidden="true">
                  <Check strokeWidth={3} />
                </span>
              )}
              {o.icon}
              <span className="min-w-0 flex-1">
                <span className="listbox__label block">
                  <Highlight text={o.label} q={query} />
                </span>
                {o.sub && <span className="listbox__sub">{o.sub}</span>}
              </span>
              {o.meta && <span className="listbox__meta">{o.meta}</span>}
              {!multi && <Check className="listbox__check" strokeWidth={1.9} aria-hidden="true" />}
            </li>
          </FragmentWithGroup>
        );
      })}
    </ul>
  );
}

function FragmentWithGroup({ heading, children }: { heading: string | null; children: ReactNode }) {
  return (
    <>
      {heading && (
        <li className="listbox__group" role="presentation">
          {heading}
        </li>
      )}
      {children}
    </>
  );
}

/* ------------------------------------------------------------------ Select */
export interface SelectProps<T extends OptionValue> {
  value: T | null | undefined;
  onChange: (value: T) => void;
  options: SelectOption<T>[];
  placeholder?: string;
  size?: "md" | "sm";
  error?: boolean;
  disabled?: boolean;
  loading?: boolean;
  /** Show a search field in the popover (default: when more than 10 options). */
  searchable?: boolean;
  id?: string;
  className?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
  /** Minimum popover width (px) — useful for small triggers. */
  popoverMinWidth?: number;
}

export function Select<T extends OptionValue>({
  value,
  onChange,
  options,
  placeholder,
  size = "md",
  error,
  disabled,
  loading,
  searchable,
  id,
  className,
  popoverMinWidth,
  ...aria
}: SelectProps<T>) {
  const { t } = useT();
  const autoId = useId();
  const listId = `${id ?? autoId}-lb`;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(-1);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);
  const typeahead = useRef<{ s: string; t: number }>({ s: "", t: 0 });
  const withSearch = searchable ?? options.length > 10;
  const { style, up } = usePopoverPosition(triggerRef, open, popoverMinWidth ?? 0);

  const filtered = useMemo(() => (withSearch ? filterOptions(options, query) : options), [options, query, withSearch]);
  const selected = options.find((o) => o.value === value);

  const close = useCallback((focus = true) => {
    setOpen(false);
    setQuery("");
    if (focus) triggerRef.current?.focus();
  }, []);
  const closeNoFocus = useCallback(() => close(false), [close]);
  const refs = useMemo(() => [triggerRef, popRef] as React.RefObject<HTMLElement | null>[], []);
  useOutsideClose(refs, open, closeNoFocus);

  const openList = () => {
    if (disabled) return;
    const idx = filtered.findIndex((o) => o.value === value);
    setActive(idx >= 0 ? idx : nextEnabled(filtered, -1, 1));
    setOpen(true);
  };

  useEffect(() => {
    if (open && withSearch) requestAnimationFrame(() => searchRef.current?.focus());
  }, [open, withSearch]);

  const pick = (o: SelectOption<T>) => {
    onChange(o.value);
    close();
  };

  const onKey = (e: ReactKeyboardEvent) => {
    if (disabled) return;
    switch (e.key) {
      case "ArrowDown":
      case "ArrowUp": {
        e.preventDefault();
        if (!open) return openList();
        setActive((a) => nextEnabled(filtered, a, e.key === "ArrowDown" ? 1 : -1));
        return;
      }
      case "Home":
        if (open) {
          e.preventDefault();
          setActive(nextEnabled(filtered, -1, 1));
        }
        return;
      case "End":
        if (open) {
          e.preventDefault();
          setActive(nextEnabled(filtered, filtered.length, -1));
        }
        return;
      case "Enter":
      case " ": {
        if (e.key === " " && open && withSearch) return; // typing a space in search
        e.preventDefault();
        if (!open) return openList();
        const o = filtered[active];
        if (o && !o.disabled) pick(o);
        return;
      }
      case "Escape":
        if (open) {
          e.preventDefault();
          e.stopPropagation();
          close();
        }
        return;
      case "Tab":
        if (open) close(false);
        return;
      default:
        if (!withSearch && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          const now = Date.now();
          const ta = typeahead.current;
          ta.s = now - ta.t > 600 ? e.key : ta.s + e.key;
          ta.t = now;
          const idx = filtered.findIndex((o) => !o.disabled && normalize(o.label).startsWith(normalize(ta.s)));
          if (idx >= 0) {
            if (!open) setOpen(true);
            setActive(idx);
          }
        }
    }
  };

  return (
    <div className={cn("select-root", className)}>
      <button
        ref={triggerRef}
        type="button"
        id={id}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
        aria-invalid={error || undefined}
        aria-label={aria["aria-label"]}
        aria-labelledby={aria["aria-labelledby"]}
        aria-describedby={aria["aria-describedby"]}
        disabled={disabled}
        className={cn("select-trigger", size === "sm" && "select-trigger--sm", error && "is-error")}
        onClick={() => (open ? close() : openList())}
        onKeyDown={onKey}
      >
        {selected ? (
          <span className="select-trigger__value">
            {selected.icon}
            <span className="truncate-1">{selected.label}</span>
          </span>
        ) : (
          <span className="select-trigger__placeholder">{placeholder ?? t.ui.select.placeholder}</span>
        )}
        <ChevronDown className="select-trigger__chevron" strokeWidth={1.9} aria-hidden="true" />
      </button>
      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div ref={popRef} className={cn("listbox-pop", up && "listbox-pop--up")} style={style} onKeyDown={onKey}>
            {withSearch && (
              <div className="listbox-pop__search">
                <Search aria-hidden="true" />
                <input
                  ref={searchRef}
                  value={query}
                  aria-label={t.common.search}
                  aria-controls={listId}
                  aria-autocomplete="list"
                  aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
                  placeholder={t.ui.select.search}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    const next = filterOptions(options, e.target.value);
                    setActive(nextEnabled(next, -1, 1));
                  }}
                />
              </div>
            )}
            <OptionList
              id={listId}
              options={filtered}
              active={active}
              setActive={setActive}
              isSelected={(v) => v === value}
              onPick={pick}
              query={withSearch ? query : ""}
              emptyText={query ? <EmptyQuery q={query} /> : t.ui.select.empty}
              loading={loading}
            />
          </div>,
          document.body
        )}
    </div>
  );
}

function EmptyQuery({ q }: { q: string }) {
  const { t } = useT();
  const [a, b] = t.ui.select.noMatch.split("{q}");
  return (
    <>
      {a}
      <mark>{q}</mark>
      {b}
    </>
  );
}

/* ------------------------------------------------------------------ Combobox */
export interface ComboboxProps<T extends OptionValue> {
  value: T | null | undefined;
  onChange: (value: T | null) => void;
  options: SelectOption<T>[];
  placeholder?: string;
  error?: boolean;
  disabled?: boolean;
  loading?: boolean;
  id?: string;
  className?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  /** When set, typed text that matches nothing can be committed as a free value. */
  onCustom?: (text: string) => void;
  customLabel?: (text: string) => string;
}

export function Combobox<T extends OptionValue>({
  value,
  onChange,
  options,
  placeholder,
  error,
  disabled,
  loading,
  id,
  className,
  onCustom,
  customLabel,
  ...aria
}: ComboboxProps<T>) {
  const { t } = useT();
  const autoId = useId();
  const listId = `${id ?? autoId}-lb`;
  const selected = options.find((o) => o.value === value);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState<string | null>(null); // null = show selected label
  const [active, setActive] = useState(-1);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const popRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const { style, up } = usePopoverPosition(rootRef, open);
  const query = text ?? "";
  const filtered = useMemo(() => filterOptions(options, query), [options, query]);
  const shown = text ?? selected?.label ?? "";

  const close = useCallback(() => {
    setOpen(false);
    setText(null);
  }, []);
  const refs = useMemo(() => [rootRef, popRef] as React.RefObject<HTMLElement | null>[], []);
  useOutsideClose(refs, open, close);

  const pick = (o: SelectOption<T>) => {
    onChange(o.value);
    setOpen(false);
    setText(null);
  };

  const onKey = (e: ReactKeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        setActive(nextEnabled(filtered, -1, 1));
        return;
      }
      setActive((a) => nextEnabled(filtered, a, e.key === "ArrowDown" ? 1 : -1));
    } else if (e.key === "Enter") {
      if (!open) return;
      e.preventDefault();
      const o = filtered[active];
      if (o && !o.disabled) pick(o);
      else if (onCustom && query.trim()) {
        onCustom(query.trim());
        close();
      }
    } else if (e.key === "Escape") {
      if (open) {
        e.preventDefault();
        e.stopPropagation();
        close();
      }
    } else if (e.key === "Tab") {
      close();
    }
  };

  return (
    <div className={cn("select-root", className)}>
      <div ref={rootRef} className={cn("combobox", open && "is-open", error && "!border-[var(--danger)]")}>
        <Search aria-hidden="true" />
        <input
          ref={inputRef}
          id={id}
          className="combobox__input"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
          aria-invalid={error || undefined}
          aria-label={aria["aria-label"]}
          aria-labelledby={aria["aria-labelledby"]}
          disabled={disabled}
          value={shown}
          placeholder={placeholder ?? t.ui.select.search}
          autoComplete="off"
          onFocus={() => {
            setOpen(true);
            setActive(nextEnabled(filtered, -1, 1));
          }}
          onClick={() => setOpen(true)}
          onChange={(e) => {
            setText(e.target.value);
            setOpen(true);
            setActive(nextEnabled(filterOptions(options, e.target.value), -1, 1));
          }}
          onKeyDown={onKey}
        />
        {(value !== null && value !== undefined) || text ? (
          <button
            type="button"
            className="combobox__clear"
            aria-label={t.ui.select.clear}
            disabled={disabled}
            onClick={() => {
              onChange(null);
              setText("");
              inputRef.current?.focus();
            }}
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        ) : null}
      </div>
      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div ref={popRef} className={cn("listbox-pop", up && "listbox-pop--up")} style={style}>
            <OptionList
              id={listId}
              options={filtered}
              active={active}
              setActive={setActive}
              isSelected={(v) => v === value}
              onPick={pick}
              query={query}
              loading={loading}
              emptyText={
                onCustom && query.trim() ? (
                  <button
                    type="button"
                    className="btn-chunky btn-chunky--secondary btn-chunky--sm"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      onCustom(query.trim());
                      close();
                    }}
                  >
                    {customLabel ? customLabel(query.trim()) : query.trim()}
                  </button>
                ) : query ? (
                  <EmptyQuery q={query} />
                ) : (
                  t.ui.select.empty
                )
              }
            />
          </div>,
          document.body
        )}
    </div>
  );
}

/* ------------------------------------------------------------------ MultiSelect */
export interface MultiSelectProps<T extends OptionValue> {
  values: T[];
  onChange: (values: T[]) => void;
  options: SelectOption<T>[];
  min?: number;
  max?: number;
  label: string;
  id?: string;
  placeholder?: string;
  disabled?: boolean;
  loading?: boolean;
  /** Visual for chips (defaults to option.icon). */
  chipIcon?: (o: SelectOption<T>) => ReactNode;
  /** Small mono text after the chip label (e.g. flag). */
  chipMeta?: (o: SelectOption<T>) => ReactNode;
  /** Force the error state (e.g. after a failed submit). */
  forceError?: boolean;
  /** Hide the 5-slot meter. */
  hideSlots?: boolean;
  /** Custom hint/error texts. */
  messages?: Partial<{ under: string; ok: string; full: string; hint: string }>;
  className?: string;
}

export function MultiSelect<T extends OptionValue>({
  values,
  onChange,
  options,
  min = 0,
  max = Infinity,
  label,
  id,
  placeholder,
  disabled,
  loading,
  chipIcon,
  chipMeta,
  forceError,
  hideSlots,
  messages,
  className,
}: MultiSelectProps<T>) {
  const { t, f } = useT();
  const autoId = useId();
  const baseId = id ?? autoId;
  const listId = `${baseId}-lb`;
  const labelId = `${baseId}-label`;
  const msgId = `${baseId}-msg`;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(-1);
  const [touched, setTouched] = useState(false);
  const [shake, setShake] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const popRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const { style, up } = usePopoverPosition(rootRef, open);
  const n = values.length;
  const full = Number.isFinite(max) && n >= max;
  const under = n < min;
  const showError = (touched || forceError) && under;
  const byValue = useMemo(() => new Map(options.map((o) => [o.value, o])), [options]);

  const decorated = useMemo(
    () =>
      filterOptions(options, query).map((o) =>
        full && !values.includes(o.value) ? { ...o, disabled: true, meta: t.ui.select.limit } : o
      ),
    [options, query, full, values, t]
  );

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
    setTouched(true);
  }, []);
  const refs = useMemo(() => [rootRef, popRef] as React.RefObject<HTMLElement | null>[], []);
  useOutsideClose(refs, open, close);

  const toggle = (o: SelectOption<T>) => {
    if (values.includes(o.value)) {
      onChange(values.filter((v) => v !== o.value));
    } else if (full) {
      setShake(true);
      setTimeout(() => setShake(false), 260);
    } else {
      onChange([...values, o.value]);
      setQuery("");
    }
  };

  const onKey = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        setActive(nextEnabled(decorated, -1, 1));
        return;
      }
      setActive((a) => nextEnabled(decorated, a, e.key === "ArrowDown" ? 1 : -1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      const o = decorated[active];
      if (o) {
        if (o.disabled && !values.includes(o.value)) {
          setShake(true);
          setTimeout(() => setShake(false), 260);
        } else toggle(o);
      }
    } else if (e.key === "Backspace" && query === "" && n > 0) {
      onChange(values.slice(0, -1));
    } else if (e.key === "Escape") {
      if (open) {
        e.preventDefault();
        e.stopPropagation();
        close();
      }
    } else if (e.key === "Tab") {
      if (open) close();
    }
  };

  const counterClass = full ? "is-full" : under ? "is-under" : "is-ok";
  const counterText = full
    ? f(t.ui.multi.counterFull, { n, max })
    : under
      ? f(t.ui.multi.counterUnder, { n, max: Number.isFinite(max) ? max : n, min })
      : Number.isFinite(max)
        ? `${n}/${max}`
        : String(n);
  const remaining = Number.isFinite(max) ? max - n : 0;
  const message = showError
    ? (messages?.under ?? f(t.ui.multi.under, { min }))
    : full
      ? (messages?.full ?? t.ui.multi.full)
      : n >= min && n > 0 && Number.isFinite(max)
        ? (messages?.ok ?? f(t.ui.multi.ok, { n: remaining }))
        : (messages?.hint ?? (min > 0 ? f(t.ui.multi.hint, { min, max }) : ""));

  return (
    <div className={cn("grid min-w-0", className)}>
      <div className="ms-head">
        <label id={labelId} htmlFor={`${baseId}-input`} className="field-label !mb-0">
          {label}
        </label>
        {(min > 0 || Number.isFinite(max)) && (
          <span className={cn("ms-counter", counterClass)} aria-live="polite">
            {counterText}
          </span>
        )}
      </div>
      <div className="select-root">
        <div
          ref={rootRef}
          className={cn(
            "multiselect",
            open && "is-open",
            showError && "is-error",
            full && "is-full",
            shake && "animate-[shake_240ms_ease]"
          )}
          onClick={() => {
            if (disabled) return;
            inputRef.current?.focus();
            setOpen(true);
          }}
        >
          {values.map((v) => {
            const o = byValue.get(v);
            if (!o) return null;
            return (
              <span key={String(v)} className="ms-chip">
                {chipIcon ? chipIcon(o) : o.icon}
                <span className="ms-chip__label">{o.label}</span>
                {chipMeta && <span className="ms-chip__n">{chipMeta(o)}</span>}
                <button
                  type="button"
                  className="chip__x"
                  aria-label={f(t.ui.multi.remove, { name: o.label })}
                  disabled={disabled}
                  onClick={(e) => {
                    e.stopPropagation();
                    onChange(values.filter((x) => x !== v));
                  }}
                >
                  <X aria-hidden="true" />
                </button>
              </span>
            );
          })}
          <input
            ref={inputRef}
            id={`${baseId}-input`}
            className="combobox__input"
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-labelledby={labelId}
            aria-describedby={message ? msgId : undefined}
            aria-invalid={showError || undefined}
            aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
            disabled={disabled}
            value={query}
            placeholder={n === 0 ? (placeholder ?? t.ui.select.search) : full ? "" : t.ui.multi.addMore}
            autoComplete="off"
            onFocus={() => {
              setOpen(true);
              setActive(nextEnabled(decorated, -1, 1));
            }}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
              setActive(0);
            }}
            onKeyDown={onKey}
          />
        </div>
        {open &&
          typeof document !== "undefined" &&
          createPortal(
            <div ref={popRef} className={cn("listbox-pop", up && "listbox-pop--up")} style={style}>
              <OptionList
                id={listId}
                multi
                options={decorated}
                active={active}
                setActive={setActive}
                isSelected={(v) => values.includes(v)}
                onPick={toggle}
                query={query}
                loading={loading}
                emptyText={query ? <EmptyQuery q={query} /> : t.ui.select.empty}
              />
              <div className="listbox-pop__foot">
                <span className="max-sm:hidden">{t.ui.select.keysHint}</span>
                <span className="mono">{f(t.ui.multi.selectedCount, { n })}</span>
              </div>
            </div>,
            document.body
          )}
      </div>
      {!hideSlots && Number.isFinite(max) && max <= 10 && (
        <div className="ms-slots" style={{ gridTemplateColumns: `repeat(${max}, 1fr)` }} aria-hidden="true">
          {Array.from({ length: max }).map((_, i) => (
            <span key={i} className={cn("ms-slot", i < n ? "is-filled" : i < min && "is-min")} />
          ))}
        </div>
      )}
      {message && (
        <span id={msgId} className={cn("mt-2", showError ? "field-error" : "field-hint")} role={showError ? "alert" : undefined}>
          {message}
        </span>
      )}
    </div>
  );
}
