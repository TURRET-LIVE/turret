"use client";
import { useState } from "react";
import { useApi } from "@/lib/app/api";
import { quoteAmount, quoteSymbol, units, usd } from "@/lib/app/format";
import { useT } from "@/lib/app/i18n";
import type { GuardStats, Stats } from "@/lib/app/types";
import { BlockNow } from "../front";
import { Ic } from "../icons";
import { Empty, PageHead, Panel, QuoteLogo, Seg, Sk, Stat } from "../ui";

/** Daily bars drawn with plain boxes: the tallest day fills the height, hover shows the number. */
function Bars({ rows, tone, fmt }: { rows: { t: number; v: number }[]; tone: "terra" | "sky"; fmt: (v: number) => string }) {
  const max = Math.max(...rows.map((r) => r.v), 0);
  const [hot, setHot] = useState<number | null>(null);
  const shown = hot !== null ? rows[hot] : rows[rows.length - 1];
  const day = (t: number) => new Date(t * 1000).toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
  return (
    <div className="st-bars" data-tone={tone}>
      <p className="st-bars-read"><b className="mono">{shown ? fmt(shown.v) : "–"}</b><span className="mono">{shown ? day(shown.t) : ""}</span></p>
      <div className="st-bars-plot" onPointerLeave={() => setHot(null)}>
        {rows.map((r, i) => (
          <span key={r.t} data-hot={hot === i || undefined} onPointerEnter={() => setHot(i)} title={`${day(r.t)} · ${fmt(r.v)}`}>
            <i style={{ transform: `scaleY(${max > 0 ? Math.max(r.v / max, r.v > 0 ? 0.03 : 0) : 0})` }} />
          </span>
        ))}
      </div>
      <p className="st-bars-axis mono"><span>{rows[0] ? day(rows[0].t) : ""}</span><span>{rows.length ? day(rows[rows.length - 1]!.t) : ""}</span></p>
    </div>
  );
}

export function StatsPage() {
  const t = useT();
  const { data } = useApi<Stats>("/stats", 15000);
  const { data: guard } = useApi<GuardStats>("/guard/stats", 30000);
  const [days, setDays] = useState(30);
  const series = (data?.series ?? []).slice(-days);
  const split = data ? [
    { label: t("To creators"), v: data.creatorEarnedUsd, tone: "terra" }, { label: t("To holders"), v: data.holdersEarnedUsd, tone: "up" },
    { label: t("Burned"), v: data.burnEarnedUsd, tone: "gold" }, { label: "TURRET", v: data.platformEarnedUsd, tone: "ink" },
  ] : [];
  const splitTotal = split.reduce((a, b) => a + b.v, 0);
  return (
    <>
      <PageHead title={t("TURRET in numbers")} sub={t("Counted from the contracts on X Layer. Nothing here is typed in by hand.")} art="night" fact={<BlockNow />}>
        <Seg label={t("Period")} value={days} onChange={setDays} items={[{ value: 7, label: t("7 days") }, { value: 30, label: t("30 days") }, { value: 90, label: t("90 days") }]} />
      </PageHead>
      <dl className="v-stats">
        <Stat label={t("Traded so far")} value={data ? usd(data.volumeUsd) : "–"} sub={data ? t("{n} trades", { n: data.trades.toLocaleString("en-US") }) : undefined} />
        <Stat label={t("Traded in 24h")} value={data ? usd(data.volume24hUsd) : "–"} sub={data ? t("{n} trades", { n: data.trades24h.toLocaleString("en-US") }) : undefined} />
        <Stat label={t("Coins launched")} value={data ? data.coins.toLocaleString("en-US") : "–"} sub={data ? t("{n} pay their holders", { n: data.dividendCoins }) : undefined} />
        <Stat label={t("Paid to creators")} tone="terra" value={data ? usd(data.creatorEarnedUsd) : "–"} />
        <Stat label={t("Paid to holders")} tone="up" value={data ? usd(data.holdersEarnedUsd) : "–"} />
        <Stat label={t("Wallets holding")} value={data ? data.holderPositions.toLocaleString("en-US") : "–"} sub={t("coin positions")} />
      </dl>
      <div className="st-grid">
        <Panel icon="chart" title={t("Traded each day")}>{data ? <Bars tone="terra" rows={series.map((s) => ({ t: s.t, v: s.volumeUsd }))} fmt={(v) => usd(v)} /> : <Sk h={190} r={8} />}</Panel>
        <Panel icon="launch" title={t("Coins launched each day")}>{data ? <Bars tone="sky" rows={series.map((s) => ({ t: s.t, v: s.launches }))} fmt={(v) => t("{n} coins", { n: v })} /> : <Sk h={190} r={8} />}</Panel>
      </div>
      <div className="st-grid" data-three>
        <Panel icon="coins" title={t("Where the tax went")} right={data ? usd(data.taxUsd) : undefined}>
          {!data ? <Sk h={120} r={8} /> : (
            <>
              <div className="ln-splitbar">{split.map((s) => <i key={s.label} data-tone={s.tone} style={{ flexGrow: s.v }} />)}{splitTotal === 0 ? <i style={{ flexGrow: 1, background: "var(--soft2)" }} /> : null}</div>
              <ul className="st-split">{split.map((s) => <li key={s.label}><span className="cp-dot" data-tone={s.tone} />{s.label}<b className="mono">{usd(s.v)}</b><small className="mono">{splitTotal > 0 ? ((s.v / splitTotal) * 100).toFixed(1) : "0"}%</small></li>)}</ul>
            </>
          )}
        </Panel>
        <Panel flush icon="swap" title={t("By pair coin")}>
          {!data ? <div style={{ padding: 14 }}><Sk h={120} r={8} /></div> : !data.perQuote.length ? <Empty icon="swap" title={t("Quiet for now. The first trade will land here.")} /> : (
            <table className="v-table">
              <thead><tr><th>{t("Pair")}</th><th className="n">{t("Coins")}</th><th className="n">{t("Trades")}</th><th className="n">{t("Volume")}</th><th className="n">{t("Tax")}</th></tr></thead>
              <tbody>{data.perQuote.map((q) => (
                <tr key={q.id}><td><span className="v-row" style={{ gap: 6, flexWrap: "nowrap" }}><QuoteLogo symbol={quoteSymbol(q.id)} />{quoteSymbol(q.id)}</span></td><td className="n">{q.coins}</td><td className="n">{q.trades.toLocaleString("en-US")}</td><td className="n">{quoteAmount(q.volume, q.id)}</td><td className="n">{quoteAmount(q.taxTotal, q.id)}</td></tr>
              ))}</tbody>
            </table>
          )}
        </Panel>
        <Panel icon="shield" title="TURRET Guard" right={t("automatic orders")}>
          <dl className="v-kv">
            <div><dt>{t("Orders run")}</dt><dd>{guard ? guard.orders.toLocaleString("en-US") : "–"}</dd></div>
            <div><dt>{t("Traded through Guard")}</dt><dd>{guard ? usd(guard.volumeUsd) : "–"}</dd></div>
            <div><dt>{t("Guard fees")}</dt><dd>{guard ? usd(guard.feesUsd) : "–"}</dd></div>
            <div><dt>{t("Wallets that used it")}</dt><dd>{guard ? guard.perQuote.reduce((a, q) => a + q.wallets, 0) : "–"}</dd></div>
            <div><dt>{t("Paid for Boosts")}</dt><dd>{data ? `${units(data.boostRevenue, 18).toLocaleString("en-US", { maximumFractionDigits: 3 })} OKB · ${usd(data.boostRevenueUsd)}` : "–"}</dd></div>
          </dl>
        </Panel>
      </div>
    </>
  );
}
