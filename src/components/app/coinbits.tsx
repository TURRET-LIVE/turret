"use client";
import Link from "next/link";
import { useRef } from "react";
import { useApi } from "@/lib/app/api";
import { ago, bps } from "@/lib/app/format";
import { useT } from "@/lib/app/i18n";
import { standingOf } from "@/lib/app/official";
import type { Coin, Stats } from "@/lib/app/types";
import { useWatch, watch } from "@/lib/app/watch";
import { Ic } from "./icons";
import { Chip, CoinImg } from "./ui";

export const coinHref = (c: { address: string }) => `/app/coin/${c.address}`;

/** USD per OKB, shared by every page (one request for the whole app). */
export function useOkb(): number {
  return useApi<Stats>("/stats", 20000).data?.okbUsd ?? 0;
}

export function WatchStar({ coin }: { coin: Coin["address"] }) {
  const t = useT();
  const on = useWatch().has(coin);
  return (
    <button
      type="button" className="v-star" aria-pressed={on} aria-label={on ? t("Remove from watchlist") : t("Add to watchlist")} title={on ? t("Remove from watchlist") : t("Add to watchlist")}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); watch.toggle(coin); }}
    >
      <Ic n={on ? "starOn" : "star"} />
    </button>
  );
}

/** Says which coin is TURRET's own, and which ones only share its name. Nothing for every other coin. */
export function Standing({ c }: { c: Parameters<typeof standingOf>[0] }) {
  const t = useT();
  const s = standingOf(c);
  if (!s) return null;
  return s === "official"
    ? <em className="k-real" title={t("This is TURRET's own coin")}><Ic n="check" />{t("Official")}</em>
    : <em className="k-other" title={t("This is not TURRET's own coin")}>{t("Not official")}</em>;
}

/** Picture, name and ticker: the first cell of every coin row. */
export function CoinCell({ c, size = 34, sub }: { c: Pick<Coin, "address" | "name" | "symbol" | "image"> & { links?: Coin["links"] }; size?: number; sub?: React.ReactNode }) {
  return (
    <Link className="v-coin" href={coinHref(c)}>
      <CoinImg src={c.image} size={size} />
      <span><b>{c.name}</b><small>{sub ?? `$${c.symbol}`} <Standing c={c} /></small></span>
    </Link>
  );
}

/** What is fixed about a coin, as small tags: tax, who is paid, extras. */
export function CoinTags({ c, max = 4 }: { c: Coin; max?: number }) {
  const t = useT();
  const tags: React.ReactNode[] = [];
  tags.push(<Chip key="t" title={t("Trade tax, fixed at launch")}>{t("{x} tax", { x: bps(c.taxBps) })}</Chip>);
  if (c.dividend && c.holderBps > 0) tags.push(<Chip key="d" tone="up" icon="coins" title={t("Share of the tax paid to holders")}>{t("{x} to holders", { x: bps(c.holderBps) })}</Chip>);
  if (c.dividend && c.burnBps > 0) tags.push(<Chip key="b" tone="terra" icon="flame" title={t("Share of the tax used to buy back and burn")}>{t("{x} burn", { x: bps(c.burnBps) })}</Chip>);
  if (c.graduated) tags.push(<Chip key="g" tone="gold" icon="trophy">{t("Graduated")}</Chip>);
  if (c.boostedUntil) tags.push(<Chip key="s" tone="sky" icon="bolt">{t("Boosted")}</Chip>);
  return <span className="v-tags">{tags.slice(0, max)}</span>;
}

/** Tells which rows arrived in the last moments, so they can come in with a blink (the first full list never blinks). */
export function useFresh(keys: string[]): (k: string) => boolean {
  const first = useRef<Map<string, number> | null>(null);
  const now = Date.now();
  if (!first.current) {
    if (keys.length) first.current = new Map(keys.map((k) => [k, 0]));
  } else {
    for (const k of keys) if (!first.current.has(k)) first.current.set(k, now);
    if (first.current.size > 800) first.current = new Map([...first.current].slice(-400));
  }
  return (k) => now - (first.current?.get(k) ?? 0) < 2400;
}

/** "3m ago" / "just now", for sentences. Tables show the bare "3m" from ago(). */
export function Ago({ ts, now }: { ts: number | string; now: number }) {
  const t = useT();
  if (!now) return null;
  const a = ago(ts, Math.max(now, Number(ts)));
  return <>{a === "now" ? t("just now") : t("{x} ago", { x: a })}</>;
}
