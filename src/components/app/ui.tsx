"use client";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { XL } from "@/lib/app/chain";
import { pct, short } from "@/lib/app/format";
import { useT } from "@/lib/app/i18n";
import { Ic, type IconName } from "./icons";
import type { TxStep } from "./wallet";

// ------------------------------------------------------------------ buttons

type BtnKind = "ink" | "terra" | "line" | "soft" | "buy" | "sell" | "sky" | "deep";
export function Btn({
  kind = "ink", size = "m", block, step = "idle", busy, disabled, icon, href, children, onClick, type = "button", title,
}: {
  kind?: BtnKind; size?: "s" | "m" | "l"; block?: boolean; step?: TxStep; busy?: boolean; disabled?: boolean; icon?: IconName;
  href?: string; children?: ReactNode; onClick?: () => void; type?: "button" | "submit"; title?: string;
}) {
  const working = busy || step === "wallet" || step === "pending";
  const mark = working ? <i className="v-spin" /> : step === "ok" ? <Ic n="check" /> : step === "fail" ? <Ic n="x" /> : icon ? <Ic n={icon} /> : null;
  const cls = `v-btn${block ? " v-btn--block" : ""}`;
  if (href) return <Link className={cls} data-kind={kind} data-size={size} href={href} title={title}>{mark}{children ? <span>{children}</span> : null}</Link>;
  return (
    <button type={type} className={cls} data-kind={kind} data-size={size} data-step={step} disabled={disabled || working} onClick={onClick} title={title}>
      {mark}{children ? <span>{children}</span> : null}
    </button>
  );
}

// ------------------------------------------------------------------ coins

/** The coin's own picture. Without one: a neutral coin mark, never an invented letter. */
export function CoinImg({ src, size = 36 }: { src: string | null | undefined; size?: number }) {
  const [bad, setBad] = useState(false);
  const st = { width: size, height: size } as CSSProperties;
  if (!src || bad) return <span className="v-img v-img--none" style={st}><Ic n="coin" size={Math.round(size * 0.56)} /></span>;
  return <img className="v-img" style={st} src={src} alt="" loading="lazy" decoding="async" onError={() => setBad(true)} />;
}

export function QuoteLogo({ symbol, size = 16 }: { symbol: string; size?: number }) {
  return <img className="v-qlogo" src={`/assets/logos/${symbol === "USDC" ? "usdc" : "okb"}.svg`} alt="" width={size} height={size} />;
}

export function Pct({ v, digits = 1 }: { v: number | null | undefined; digits?: number }) {
  if (v === null || v === undefined || !Number.isFinite(v)) return <span className="v-pct">–</span>;
  return <span className="v-pct" data-dir={v > 0 ? "up" : v < 0 ? "down" : undefined}>{pct(v, digits)}</span>;
}

/** A 24-point price line. Colour follows the direction of the whole line. */
export function Spark({ data, w = 84, h = 28 }: { data: number[] | undefined; w?: number; h?: number }) {
  if (!data || data.length < 2) return <svg className="v-spark" width={w} height={h} aria-hidden="true" />;
  let lo = Infinity, hi = -Infinity;
  for (const x of data) { lo = Math.min(lo, x); hi = Math.max(hi, x); }
  const span = hi - lo || 1;
  const pts = data.map((x, i) => `${((i / (data.length - 1)) * (w - 2) + 1).toFixed(1)},${(h - 2 - ((x - lo) / span) * (h - 4)).toFixed(1)}`).join(" ");
  const up = data[data.length - 1]! >= data[0]!;
  return (
    <svg className="v-spark" data-dir={up ? "up" : "down"} width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <polyline points={pts} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

// ------------------------------------------------------------------ small pieces

export function Chip({ tone, icon, children, title }: { tone?: "terra" | "sky" | "up" | "down" | "gold" | "ink"; icon?: IconName; children: ReactNode; title?: string }) {
  return <span className="v-chip" data-tone={tone} title={title}>{icon ? <Ic n={icon} /> : null}{children}</span>;
}

export function Tip({ text }: { text: string }) {
  return <span className="v-tip" tabIndex={0} role="note" aria-label={text} data-tip={text}><Ic n="info" /></span>;
}

export function Copy({ text, label }: { text: string; label?: string }) {
  const t = useT();
  const [done, setDone] = useState(false);
  return (
    <button
      type="button" className="v-copy" aria-label={label ?? t("Copy")} title={label ?? t("Copy")}
      onClick={() => { void navigator.clipboard?.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1300); }); }}
    >
      <Ic n={done ? "check" : "copy"} />
    </button>
  );
}

export function Addr({ a, link = true, head = 6, tail = 4 }: { a: string | null | undefined; link?: boolean; head?: number; tail?: number }) {
  if (!a) return <span className="v-addr">–</span>;
  return (
    <span className="v-addr">
      {link ? <a href={`${XL.explorer}/address/${a}`} target="_blank" rel="noreferrer">{short(a, head, tail)}</a> : short(a, head, tail)}
      <Copy text={a} />
    </span>
  );
}

export const TxLink = ({ hash }: { hash: string }) => (
  <a className="v-txl" href={`${XL.explorer}/tx/${hash}`} target="_blank" rel="noreferrer" aria-label="OKLink"><Ic n="ext" /></a>
);

export function Sk({ w, h = 16, r = 6 }: { w?: number | string; h?: number; r?: number }) {
  return <span className="v-sk" style={{ width: w ?? "100%", height: h, borderRadius: r }} />;
}

export function Empty({ icon = "compass", title, text, children }: { icon?: IconName; title: string; text?: string; children?: ReactNode }) {
  return (
    <div className="v-empty">
      <span className="v-empty-ic"><Ic n={icon} /></span>
      <b>{title}</b>
      {text ? <p>{text}</p> : null}
      {children ? <div className="v-empty-act">{children}</div> : null}
    </div>
  );
}

/** A number that blinks once when it changes (green up, red down). */
export function Tick({ v, children }: { v: number; children: ReactNode }) {
  const last = useRef(v);
  const dir = v > last.current ? "up" : v < last.current ? "down" : null;
  useEffect(() => { last.current = v; }, [v]);
  return <span className="v-tick" data-dir={dir ?? undefined} key={dir ? v : "same"}>{children}</span>;
}

export function Stat({ label, value, sub, tone, tip }: { label: string; value: ReactNode; sub?: ReactNode; tone?: "up" | "terra" | "sky"; tip?: string }) {
  return (
    <div className="v-stat" data-tone={tone}>
      <dt>{label}{tip ? <Tip text={tip} /> : null}</dt>
      <dd>{value}</dd>
      {sub ? <small>{sub}</small> : null}
    </div>
  );
}

// ------------------------------------------------------------------ choices

/** A row of choices where one is pressed. */
export function Seg<V extends string | number>({ value, onChange, items, label, size = "m", grow }: {
  value: V; onChange: (v: V) => void; items: { value: V; label: ReactNode; count?: number }[]; label: string; size?: "s" | "m"; grow?: boolean;
}) {
  return (
    <div className="v-seg" role="group" aria-label={label} data-size={size} data-grow={grow || undefined}>
      {items.map((it) => (
        <button key={String(it.value)} type="button" aria-pressed={it.value === value} onClick={() => onChange(it.value)}>
          {it.label}{it.count !== undefined ? <i>{it.count}</i> : null}
        </button>
      ))}
    </div>
  );
}

/** Underlined tabs for the parts of one page. */
export function Tabs<V extends string>({ value, onChange, items, label }: { value: V; onChange: (v: V) => void; items: { value: V; label: ReactNode; count?: number }[]; label: string }) {
  return (
    <div className="v-tabs" role="tablist" aria-label={label}>
      {items.map((it) => (
        <button key={it.value} type="button" role="tab" aria-selected={it.value === value} onClick={() => onChange(it.value)}>
          {it.label}{it.count !== undefined ? <i>{it.count}</i> : null}
        </button>
      ))}
    </div>
  );
}

export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button type="button" className="v-switch" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}><i /></button>;
}

/** Our own dropdown (the browser's select cannot be styled and looks different on every phone). */
export function Select<V extends string | number>({ value, onChange, items, label, align = "left" }: {
  value: V; onChange: (v: V) => void; items: { value: V; label: string; icon?: ReactNode }[]; label: string; align?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const id = useId();
  const cur = items.find((i) => i.value === value) ?? items[0];
  useEffect(() => {
    if (!open) return;
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", out);
    return () => document.removeEventListener("pointerdown", out);
  }, [open]);
  const key = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") return setOpen(false);
    if (!open && (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ")) { e.preventDefault(); setAt(Math.max(0, items.findIndex((i) => i.value === value))); return setOpen(true); }
    if (!open) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setAt((a) => Math.min(items.length - 1, a + 1)); }
    if (e.key === "ArrowUp") { e.preventDefault(); setAt((a) => Math.max(0, a - 1)); }
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); const it = items[at]; if (it) onChange(it.value); setOpen(false); }
  };
  return (
    <div className="v-select" ref={box} data-open={open || undefined} data-align={align}>
      <button type="button" aria-haspopup="listbox" aria-expanded={open} aria-label={label} aria-controls={id} onClick={() => { setAt(Math.max(0, items.findIndex((i) => i.value === value))); setOpen((o) => !o); }} onKeyDown={key}>
        {cur?.icon}<span>{cur?.label}</span><Ic n="down" />
      </button>
      {open ? (
        <ul className="v-pop" id={id} role="listbox" aria-label={label}>
          {items.map((it, i) => (
            <li key={String(it.value)} role="option" aria-selected={it.value === value} data-at={i === at || undefined} onPointerEnter={() => setAt(i)} onClick={() => { onChange(it.value); setOpen(false); }}>
              {it.icon}<span>{it.label}</span>{it.value === value ? <Ic n="check" /> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

// ------------------------------------------------------------------ modal

export function Modal({ open, onClose, title, width = 480, children }: { open: boolean; onClose: () => void; title: string; width?: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", key);
    document.body.classList.add("v-lock");
    ref.current?.focus();
    return () => {
      document.removeEventListener("keydown", key);
      document.body.classList.remove("v-lock");
      before?.focus?.();
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="v-modal" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="v-modal-box" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref} style={{ maxWidth: width }}>
        <header><b>{title}</b><button type="button" className="v-x" aria-label="Close" onClick={onClose}><Ic n="x" /></button></header>
        <div className="v-modal-body">{children}</div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ page furniture

/** Our own pictures: the tower at four moments and three reliefs. Each page has one of its own. */
export type Art = "tower" | "dusk" | "night" | "wall" | "ledge" | "bricks" | "walls" | "coins";

/** The top of every page: what it is for, its buttons, and a picture that carries one live fact. */
export function PageHead({ title, sub, children, art, fact }: { title: string; sub?: ReactNode; children?: ReactNode; art?: Art; fact?: ReactNode }) {
  return (
    <header className="v-head" data-art={art}>
      <div className="v-head-say">
        <h1>{title}</h1>
        {sub ? <p>{sub}</p> : null}
        {children ? <div className="v-head-do">{children}</div> : null}
      </div>
      {art ? <div className="v-head-pic" style={{ backgroundImage: `url(/assets/cards/${art}.webp)` }}>{fact ? <span className="k-block">{fact}</span> : null}</div> : null}
    </header>
  );
}

export function Panel({ title, icon, right, children, flush, className }: { title?: ReactNode; icon?: IconName; right?: ReactNode; children: ReactNode; flush?: boolean; className?: string }) {
  return (
    <section className={`v-panel${className ? ` ${className}` : ""}`} data-flush={flush || undefined}>
      {title ? <header className="v-panel-head"><b>{icon ? <Ic n={icon} /> : null}{title}</b>{right ? <span className="v-panel-right">{right}</span> : null}</header> : null}
      <div className="v-panel-body">{children}</div>
    </section>
  );
}

/** A text field with its label, hint and error in one place. */
export function Field({ label, hint, error, tip, children, right }: { label: string; hint?: ReactNode; error?: string; tip?: string; children: ReactNode; right?: ReactNode }) {
  return (
    <label className="v-field" data-err={error ? "" : undefined}>
      <span className="v-field-top"><span>{label}{tip ? <Tip text={tip} /> : null}</span>{right ? <em>{right}</em> : null}</span>
      {children}
      {error ? <span className="v-field-err">{error}</span> : hint ? <span className="v-field-hint">{hint}</span> : null}
    </label>
  );
}
