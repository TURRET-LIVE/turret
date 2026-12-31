"use client";
import { useEffect, useId, useRef, useState, type PointerEvent } from "react";
import { useApi, useNow } from "@/lib/app/api";
import { ago, usd } from "@/lib/app/format";
import { useT } from "@/lib/app/i18n";
import type { Candle, Coin } from "@/lib/app/types";

export type Pt = { t: number; v: number };
/** A market cap somebody is waiting for, drawn as a line across the chart. */
export type Aim = { v: number; tone: "up" | "down" | "sky" };
export const full = (v: number) => (v > 0 && v < 10 ? usd(v) : `$${Math.round(v).toLocaleString("en-US")}`);

/** A coin's market cap over its last day (or since launch), in USD. The 24-point line stands in until candles are here. */
export function useLine(c: Coin | null | undefined): Pt[] {
  const now = useNow(60);
  const born = c ? Number(c.createdAt) : 0, age = now && born ? now - born : 0;
  const tf = age < 3 * 3600 ? 60 : age < 86400 ? 300 : 900;
  const { data } = useApi<Candle[]>(c && now ? `/coins/${c.address}/candles?tf=${tf}&n=${tf === 60 ? 180 : tf === 300 ? 288 : 96}` : null, 15000);
  if (!c || !now) return [];
  const k = Number(c.priceE18) > 0 ? c.mcapUsd / Number(c.priceE18) : 0;
  if (data && data.length > 5) {
    const every = Math.ceil(data.length / 110);
    return data.filter((_, i) => (data.length - 1 - i) % every === 0).map((x) => ({ t: x.t, v: Number(x.close) * k }));
  }
  const from = Math.max(born, now - 86400), n = c.spark.length;
  return c.spark.map((v, i) => ({ t: from + ((now - from) * (i + 1)) / n, v: v * 1e18 * k }));
}

/** The big line chart in the coin's own colour (--c from the card around it). Pointing at it reads out any moment. */
export function Area({ pts, id, aims = [] }: { pts: Pt[]; id: string; aims?: Aim[] }) {
  const t = useT();
  const now = useNow(20);
  const grad = useId();
  const box = useRef<HTMLDivElement>(null), hair = useRef<SVGGElement>(null), out = useRef<HTMLOutputElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.round(e!.contentRect.width), h: Math.round(e!.contentRect.height) }));
    ro.observe(box.current!);
    return () => ro.disconnect();
  }, []);
  const { w, h } = size;
  if (!w || pts.length < 2) return <div className="k-chart" ref={box} />;
  const W = w - (w < 520 ? 54 : 66), H = h - 24, end = W - 6;
  const vals = pts.map((p) => p.v), all = [...vals, ...aims.map((a) => a.v)];
  const top = Math.max(...all), low = Math.min(...all), flat = top - low < top * 0.002;
  const y = (v: number) => (flat ? H * 0.55 : 12 + (1 - (v - low) / (top - low)) * (H - 18));
  const xy = pts.map((p, i) => [(i / (pts.length - 1)) * end, y(p.v)] as const);
  const line = `M${xy.map(([a, b]) => `${a.toFixed(1)} ${b.toFixed(1)}`).join("L")}`;
  const last = xy[xy.length - 1]!, cap = vals[vals.length - 1]!;
  const marks = flat ? [] : [low, low + (top - low) * 0.45, top].filter((v) => Math.abs(y(v) - last[1]) > 18 && aims.every((a) => Math.abs(y(v) - y(a.v)) > 18));
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const b = e.currentTarget.getBoundingClientRect(), i = Math.round(Math.min(1, Math.max(0, (e.clientX - b.left) / end)) * (pts.length - 1)), at = xy[i]!;
    const g = hair.current!, o = out.current!;
    g.style.display = ""; o.hidden = false;
    g.setAttribute("transform", `translate(${at[0]} 0)`);
    g.lastElementChild!.setAttribute("cy", String(at[1]));
    o.textContent = `${full(vals[i]!)} · ${now && i < pts.length - 1 ? t("{x} ago", { x: ago(pts[i]!.t, now) }) : t("Now")}`;
    o.style.transform = `translateX(${Math.min(W - o.offsetWidth, Math.max(0, at[0] - o.offsetWidth / 2))}px)`;
  };
  const leave = () => { hair.current!.style.display = "none"; out.current!.hidden = true; };
  return (
    <div className="k-chart" ref={box}>
      <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={t("Market cap")} onPointerMove={move} onPointerLeave={leave}>
        <defs><linearGradient id={grad} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--c)" stopOpacity=".34" /><stop offset="1" stopColor="var(--c)" stopOpacity="0" /></linearGradient></defs>
        {marks.map((v) => <g key={v}><line x1="0" x2={W} y1={y(v)} y2={y(v)} className="k-grid" /><text x={w} y={y(v) + 4} textAnchor="end">{usd(v)}</text></g>)}
        <g className="k-draw" key={id}><path d={`${line}L${end} ${H}L0 ${H}Z`} fill={`url(#${grad})`} /><path className="k-path" d={line} /></g>
        {aims.map((a) => <g key={a.tone + a.v} className="k-target" data-tone={a.tone}><line x1="0" x2={W} y1={y(a.v)} y2={y(a.v)} /><text x={w} y={y(a.v) + 4} textAnchor="end">{usd(a.v)}</text></g>)}
        <circle cx={last[0]} cy={last[1]} r="4.5" className="k-dot" />
        {aims.some((a) => Math.abs(y(a.v) - last[1]) <= 18) ? null : <text x={w} y={last[1] + 4} textAnchor="end" className="k-now">{usd(cap)}</text>}
        {now ? [0, 1, 2, 3].map((k) => { const p = pts[Math.round((k / 3) * (pts.length - 1))]!; return <text key={k} x={(k / 3) * end} y={h - 3} textAnchor={k === 0 ? "start" : k === 3 ? "end" : "middle"}>{k === 3 ? t("Now") : t("{x} ago", { x: ago(p.t, now) })}</text>; }) : null}
        <g className="k-hair" ref={hair} style={{ display: "none" }}><line y1="4" y2={H} /><circle r="4" /></g>
      </svg>
      <output ref={out} hidden />
    </div>
  );
}
