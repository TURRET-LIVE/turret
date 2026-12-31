"use client";
import Link from "next/link";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { useApi, useNow } from "@/lib/app/api";
import { isOfficial } from "@/lib/app/official";
import { ago, amount, quoteDecimals, quoteSymbol, units, usd } from "@/lib/app/format";
import { useT } from "@/lib/app/i18n";
import type { Coin, TapeTrade } from "@/lib/app/types";
import { useWatch } from "@/lib/app/watch";
import { EASE_OUT, reducedMotion } from "@/lib/dom";
import { coinHref } from "./coinbits";
import { Ic } from "./icons";

/** Two coins can share a ticker: ours carries a check. */
function Ours({ a }: { a: string }) {
  const t = useT();
  return isOfficial(a) ? <i className="k-ours" title={t("This is TURRET's own coin")}><Ic n="check" /></i> : null;
}

export const NO_PIC = "/assets/coin-none.svg";
const GHOSTS = Array.from({ length: 30 }, (_, k) => 38 + ((k * 23) % 34));

/** Rows that arrive push the others along: down in the column, sideways in the strip on a phone. */
function useSlide(ids: string[]) {
  const ol = useRef<HTMLOListElement>(null);
  const last = useRef<string | null>(null);
  const head = ids[0] ?? null;
  useLayoutEffect(() => {
    const was = last.current, el = ol.current;
    last.current = head;
    if (!was || !head || was === head || !el || document.hidden || reducedMotion()) return;
    const k = ids.indexOf(was);
    if (k < 1 || k > 3) return; // a long gap is a jump, not a slide
    const rows = [...el.children] as HTMLElement[], strip = getComputedStyle(el).display === "flex";
    const by = rows.slice(0, k).reduce((s, r) => s + (strip ? r.offsetWidth : r.offsetHeight), 0);
    rows.forEach((r, i) => r.animate(
      i < k ? [{ opacity: 0, transform: strip ? `translateX(${-by / 3}px)` : `translateY(${-by / 3}px)` }, { opacity: 1, transform: "none" }] : [{ transform: strip ? `translateX(${-by}px)` : `translateY(${-by}px)` }, { transform: "none" }],
      { duration: 260, easing: EASE_OUT },
    ));
  });
  return ol;
}

function Tape({ ids, children, none }: { ids: string[] | null; children: ReactNode; none: string }) {
  const ol = useSlide(ids ?? []);
  if (ids?.length) return <ol className="k-tape" ref={ol}>{children}</ol>;
  return (
    <ol className="k-tape" aria-busy={!ids || undefined}>
      {ids ? <li className="k-none">{none}</li> : null}
      {GHOSTS.map((w, i) => <li key={i} className="k-ghost" aria-hidden="true"><i /><i style={{ width: w }} /><i /></li>)}
    </ol>
  );
}

/**
 * The column on the right of every page: what just happened, newest on top. The Activity page already lists every
 * trade, so there the column shows the newest coins instead.
 */
export function Rail({ show }: { show: "trades" | "coins" }) {
  const t = useT();
  const now = useNow(1);
  const { coins: starred } = useWatch();
  const { data: trades } = useApi<TapeTrade[]>(show === "trades" ? "/trades?limit=40" : null, 4000);
  const { data: newest } = useApi<Coin[]>(show === "coins" ? "/coins?sort=new&limit=40" : null, 8000);
  const { data: all } = useApi<Coin[]>(starred.length ? "/coins?sort=mcap&limit=200" : null, 15000);
  const mine = starred.map((a) => all?.find((c) => c.address.toLowerCase() === a.toLowerCase())).filter((c) => !!c).slice(0, 5);
  const list = show === "trades" ? trades : newest;
  return (
    <aside className="k-live" data-empty={list?.length === 0 || undefined} aria-label={show === "trades" ? t("Live trades") : t("New coins")}>
      {mine.length ? (
        <section className="k-watch">
          <h2>{t("Watchlist")}<Link href="/app/watchlist">{t("Alerts")}<Ic n="right" /></Link></h2>
          <div>{mine.map((c) => <Link key={c.address} href={coinHref(c)}><img src={c.image ?? NO_PIC} alt="" /><b>{c.symbol}</b><span>{usd(c.mcapUsd)}</span></Link>)}</div>
        </section>
      ) : null}
      {show === "trades" ? (
        <>
          <h2>{t("Live trades")}<span><i className="v-up">{t("Buy")}</i><i className="v-down">{t("Sell")}</i></span></h2>
          <Tape ids={trades ? trades.map((x) => x.id) : null} none={t("No trades yet. The first buy lands here the second it happens.")}>
            {trades?.slice(0, 32).map((x) => (
              <li key={x.id}>
                <Link href={coinHref({ address: x.coin })}>
                  <img src={x.coinInfo.image ?? NO_PIC} alt="" /><Ours a={x.coin} /><b>{x.coinInfo.symbol}</b><time>{now ? ago(x.timestamp, now) : ""}</time>
                  <span className={x.isBuy ? "v-up" : "v-down"}>{x.isBuy ? "+" : "−"}{amount(units(x.quoteAmount, quoteDecimals(x.coinInfo.quote)), quoteSymbol(x.coinInfo.quote))}</span>
                </Link>
              </li>
            ))}
          </Tape>
        </>
      ) : (
        <>
          <h2>{t("New coins")}</h2>
          <Tape ids={newest ? newest.map((c) => c.address) : null} none={t("No coins here yet. The first one lands here the second it launches.")}>
            {newest?.slice(0, 32).map((c) => (
              <li key={c.address}><Link href={coinHref(c)}><img src={c.image ?? NO_PIC} alt="" /><Ours a={c.address} /><b>{c.symbol}</b><time>{now ? ago(c.createdAt, now) : ""}</time><span>{usd(c.mcapUsd)}</span></Link></li>
            ))}
          </Tape>
        </>
      )}
    </aside>
  );
}
