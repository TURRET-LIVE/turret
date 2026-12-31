"use client";
import { useCallback, useEffect, useEffectEvent, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Icon, Logo } from "@/components/Icon";
import { T, useLang } from "@/components/Lang";
import { Lines, Reveal } from "@/components/Reveal";
import { clamp, fitCanvas, reducedMotion, shortHex, vars, whileVisible } from "@/lib/dom";

type Kind = "rise" | "drop" | "dip";
type Fill = { kind: Kind; at: number; tx: string };
const KINDS: Record<Kind, { start: number; lo: number; hi: number; color: string; up: boolean; tab: "o1" | "o2" | "o3"; act: "a_rise" | "a_drop" | "a_dip" }> = {
  rise: { start: 2.0, lo: 1.15, hi: 2.4, color: "#e2b96b", up: true, tab: "o1", act: "a_rise" },
  drop: { start: 0.7, lo: 0.36, hi: 0.94, color: "#ee8a62", up: false, tab: "o2", act: "a_drop" },
  dip: { start: 0.6, lo: 0.36, hi: 0.94, color: "#84c8ea", up: false, tab: "o3", act: "a_dip" },
};
const ORDER = ["rise", "drop", "dip"] as const;
const LO = 0.1, HI = 2.6, SPAN = 24, ENTRY_K = 20, STILL = 4; // price range, seconds on screen, entry market cap in $K, the frozen moment for reduced motion

/** The example price: always the same smooth line for a given second. */
const price = (s: number) => Math.max(0.3, 1.3 + 0.84 * Math.sin(s / 2.6 - 1.2) + 0.12 * Math.sin(s / 0.61) + 0.05 * Math.sin(s / 0.23 + 2));
const times = (v: number) => `${v.toFixed(2)}x`, usd = (v: number) => `$${(ENTRY_K * v).toFixed(1)}K`, down = (v: number) => `−${Math.round((1 - v) * 100)}%`;

/** TURRET Guard, shown with a running price and a trigger line you can drag. */
export function GuardDemo() {
  const { lang, t } = useLang();
  const [kind, setKind] = useState<Kind>("rise");
  const [at, setAt] = useState<Record<Kind, number>>({ rise: KINDS.rise.start, drop: KINDS.drop.start, dip: KINDS.dip.start });
  const [filled, setFilled] = useState<Fill | null>(null); // the order just ran
  const [note, setNote] = useState<Fill | null>(null), [swap, setSwap] = useState(false); // the ticket line, a beat behind so it can crossfade
  const [dragging, setDragging] = useState(false), [hits, setHits] = useState(0);
  const wrap = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null), trig = useRef<HTMLDivElement>(null), ticket = useRef<HTMLDivElement>(null);
  const tabs = useRef<HTMLDivElement>(null), thumb = useRef<HTMLSpanElement>(null), nowEl = useRef<HTMLElement>(null);
  const box = useRef({ h: 0, nowX: 0 }), grab = useRef<{ id: number; off: number } | null>(null), ready = useRef(false), marks = useRef<{ s: number; v: number; c: string }[]>([]);

  const o = KINDS[kind], v = at[kind];
  const yOf = (p: number) => 22 + (1 - (p - LO) / (HI - LO)) * (box.current.h - 44);
  const pOf = (y: number) => LO + (1 - (y - 22) / (box.current.h - 44)) * (HI - LO);

  const draw = useEffectEvent((s: number) => {
    const [c, w, h] = fitCanvas(cv.current!), { nowX } = box.current, pps = nowX / SPAN;
    c.font = `500 11px ${getComputedStyle(trig.current!).fontFamily}`;
    c.textBaseline = "middle"; c.lineWidth = 1;
    for (const g of [0.5, 1, 1.5, 2, 2.5]) {
      const y = Math.round(yOf(g)) + 0.5;
      c.strokeStyle = g === 1 ? "rgba(255,255,255,.16)" : "rgba(255,255,255,.06)";
      c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke();
      c.fillStyle = "rgba(238,242,244,.42)";
      c.fillText(g === 1 ? `${t("entry")} 1.0x` : `${g.toFixed(1)}x`, clamp(w * 0.03, 20, 56), y - 9);
    }
    c.beginPath();
    for (let x = 0; x <= nowX; x += 3) { const y = yOf(price(s - (nowX - x) / pps)); if (x) c.lineTo(x, y); else c.moveTo(x, y); }
    const p = price(s), py = yOf(p);
    c.lineTo(nowX, py);
    c.strokeStyle = "#eef2f4"; c.lineWidth = 2; c.lineJoin = "round"; c.stroke();
    c.lineTo(nowX, h); c.lineTo(0, h); c.closePath();
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "rgba(238,242,244,.13)"); g.addColorStop(1, "rgba(238,242,244,0)");
    c.fillStyle = g; c.fill();
    const dot = (x: number, y: number, r: number, color: string) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = color; c.fill(); };
    marks.current = marks.current.filter((m) => s - m.s < SPAN);
    for (const m of marks.current) { const x = nowX - (s - m.s) * pps, y = yOf(m.v); dot(x, y, 9, `${m.c}44`); dot(x, y, 4.5, m.c); }
    dot(nowX, py, 9 + 3 * Math.sin(s * 3), "rgba(238,242,244,.16)");
    dot(nowX, py, 4, "#fff");
    const label = times(p);
    if (nowEl.current!.textContent !== label) nowEl.current!.textContent = label;

    // an order runs only on a real crossing, never because the line was dragged over the price
    if (filled || grab.current) return;
    if (o.up ? p < v - 0.03 : p > v + 0.03) ready.current = true;
    else if (ready.current && (o.up ? p >= v : p <= v)) {
      ready.current = false;
      marks.current.push({ s, v: p, c: o.color });
      setFilled({ kind, at: p, tx: shortHex() });
      setHits((n) => n + 1);
    }
  });

  // after a fill the order is armed again, so the example keeps running
  useEffect(() => {
    if (!filled) return;
    const id = setTimeout(() => setFilled(null), 3800);
    return () => clearTimeout(id);
  }, [filled]);

  useEffect(() => {
    if (filled === note) return;
    setSwap(true);
    const id = setTimeout(() => { setNote(filled); setSwap(false); }, reducedMotion() ? 0 : 170);
    return () => clearTimeout(id);
  }, [filled, note]);

  const place = useCallback(() => {
    trig.current!.style.transform = `translateY(${yOf(v).toFixed(1)}px)`;
    if (reducedMotion()) draw(STILL);
  // yOf only reads refs
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v]);
  useEffect(place, [place, lang]);
  const onResize = useEffectEvent(() => {
    const w = wrap.current!, wr = w.getBoundingClientRect(), tr = ticket.current!.getBoundingClientRect();
    const beside = getComputedStyle(ticket.current!).position === "absolute";
    box.current = { h: cv.current!.clientHeight, nowX: beside ? Math.max(wr.width * 0.45, tr.left - wr.left - 70) : wr.width * 0.86 };
    place();
  });
  const moveThumb = useEffectEvent(() => {
    const b = tabs.current!.querySelector<HTMLElement>('[aria-pressed="true"]')!;
    thumb.current!.style.width = `${b.offsetWidth}px`;
    thumb.current!.style.transform = `translateX(${b.offsetLeft}px)`;
  });
  useEffect(() => moveThumb(), [kind, lang]);

  useEffect(() => {
    let raf = 0;
    const ro = new ResizeObserver(() => { onResize(); moveThumb(); });
    ro.observe(wrap.current!); ro.observe(tabs.current!);
    const tick = (now: number) => { draw(now / 1000); raf = requestAnimationFrame(tick); };
    const off = whileVisible(wrap.current!, 0.05, (on) => {
      cancelAnimationFrame(raf);
      if (on && !reducedMotion()) raf = requestAnimationFrame(tick);
    });
    return () => { cancelAnimationFrame(raf); ro.disconnect(); off(); };
  }, []);

  const setV = (p: number) => { ready.current = false; setAt((a) => ({ ...a, [kind]: clamp(p, o.lo, o.hi) })); };
  const local = (e: PointerEvent) => e.clientY - wrap.current!.getBoundingClientRect().top;
  const grip = {
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
      if (grab.current) return; // a second finger never takes over
      grab.current = { id: e.pointerId, off: local(e) - yOf(v) };
      e.currentTarget.setPointerCapture(e.pointerId);
      setDragging(true);
    },
    onPointerMove: (e: PointerEvent) => { if (grab.current?.id === e.pointerId) setV(pOf(local(e) - grab.current.off)); },
    onLostPointerCapture: (e: PointerEvent) => { if (grab.current?.id === e.pointerId) { grab.current = null; setDragging(false); } },
    onKeyDown: (e: KeyboardEvent) => {
      const d = e.key === "ArrowUp" || e.key === "ArrowRight" ? 0.05 : e.key === "ArrowDown" || e.key === "ArrowLeft" ? -0.05 : 0;
      if (d) { e.preventDefault(); setV(v + d); }
    },
  };
  const choose = (k: Kind) => { ready.current = false; setFilled(null); setKind(k); };

  const act = t(o.act), trigger = kind === "rise" ? `${times(v)} · ${usd(v)}` : kind === "drop" ? `${down(v)} · ${usd(v)}` : `${usd(v)} · ${times(v)}`;

  return (
    <section className="guard" id="guard">
      <div className="grain" aria-hidden="true" />
      <Reveal className="guard__top">
        <div>
          <div className="kick fo">TURRET Guard</div>
          <Lines className="h2" k="g_h" />
        </div>
        <div className="fr" style={vars({ "--d": "180ms" })}>
          <p className="lead t">{t("g_p")}</p>
          <p className="guard__fine"><b className="t">{t("g_fee")}</b> <T k="g_lim" /></p>
        </div>
      </Reveal>

      <div className="gtabs" ref={tabs} role="group" aria-label={t("r1")}>
        <span className="gtabs__thumb" ref={thumb} aria-hidden="true" />
        {ORDER.map((k) => <button key={k} type="button" className="t" aria-pressed={k === kind} onClick={() => choose(k)}>{t(KINDS[k].tab)}</button>)}
      </div>

      <div className="gwrap" ref={wrap}>
        <canvas ref={cv} aria-hidden="true" />
        <div
          className={`trig${dragging ? " drag" : ""}`} ref={trig} style={vars({ "--c": o.color })} role="slider" tabIndex={0} aria-orientation="vertical"
          aria-label={t("r2")} aria-valuemin={o.lo} aria-valuemax={o.hi} aria-valuenow={Number(v.toFixed(2))} aria-valuetext={trigger} {...grip}
        >
          <span key={hits} className={`trig__line${hits ? " hit" : ""}`} />
          <span className="trig__tag"><Icon n="grip" /><span>{act} · {kind === "drop" ? down(v) : times(v)}</span></span>
        </div>
        <div className="ticket" ref={ticket}>
          <div className="ticket__head">
            <img src="/assets/coin-watch.webp" alt="" />
            <div><b>Watchtower</b><small>$WATCH</small></div>
            <span className={`status ${filled ? "fill" : "watch"}`}><i /><T k={filled ? "filled" : "watching"} /></span>
          </div>
          <div className="row"><T k="r1" /><b>{act}</b></div>
          <div className="row"><T k="r2" /><b>{trigger}</b></div>
          <div className="row"><T k="r3" /><b ref={nowEl}>1.00x</b></div>
          <div className={`ticket__fill${note ? " show" : ""}${swap ? " swap" : ""}`}>
            <span>{note ? `${t(note.kind === "dip" ? "bought" : "sold")} ${t("at")} ${times(note.at)} · tx ${note.tx}` : t("wait")}</span>
          </div>
          <div className="ticket__sig"><Logo n="okxWallet" /><T k="sig" /></div>
        </div>
        <span className="ghint t">{t("hint")}</span>
        <span className="ex t">{t("ex")}</span>
      </div>
    </section>
  );
}
