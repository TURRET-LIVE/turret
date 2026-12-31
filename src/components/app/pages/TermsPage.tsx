"use client";
import { useApi, useNow } from "@/lib/app/api";
import { XL } from "@/lib/app/chain";
import { clock, dateTime, units, usd } from "@/lib/app/format";
import { useT } from "@/lib/app/i18n";
import type { GuardConfig, Stats, Terms } from "@/lib/app/types";
import { BlockNow } from "../front";
import { Ic } from "../icons";
import { Addr, Chip, Copy, PageHead, Panel, QuoteLogo, Sk, Stat, TxLink } from "../ui";

export function TermsPage() {
  const t = useT();
  const now = useNow(1);
  const { data } = useApi<Terms>("/terms", 15000);
  const { data: stats } = useApi<Stats>("/stats", 60000);
  const { data: guard } = useApi<GuardConfig>("/guard/config", 60000);
  const okb = stats?.okbUsd ?? 0;
  const share = data ? data.platformShareBps / 100 : null;
  const max = data ? data.limits.maxPlatformBps / 100 : 20;
  const hours = data ? Math.round(data.limits.increaseDelaySeconds / 3600) : 48;
  const KIND = { CHANGED: t("Changed"), SCHEDULED: t("Announced"), CANCELLED: t("Called off") } as const;

  return (
    <>
      <PageHead title={t("The rules, read live from the chain")} sub={t("What TURRET takes, what it can change and what it can never touch. If a number here changes, you'll see it here first, with notice.")} art="dusk" fact={<BlockNow />}>
        {data ? <Chip tone={data.paused ? "gold" : "up"} icon={data.paused ? "pause" : "check"}>{data.paused ? t("New launches are paused") : t("Launches are open")}</Chip> : null}
      </PageHead>
      <dl className="v-stats">
        <Stat label={t("TURRET's share of the tax")} tone="terra" value={share === null ? "–" : `${share}%`} sub={share === 0 ? t("the whole tax goes to the creator's split") : t("of each coin's trade tax")} />
        <Stat label={t("The most it can ever be")} value={`${max}%`} sub={t("written in the contract")} />
        <Stat label={t("Notice before a rise")} value={t("{h} hours", { h: hours })} sub={t("and only for coins launched after")} />
        <Stat label={t("Launch fee")} tone="up" value={t("None")} sub={t("network gas only")} />
        <Stat label={t("Guard fee")} tone="sky" value={guard ? `${guard.feeBps / 100}%` : "–"} sub={t("only when an order runs")} />
      </dl>

      {data?.scheduled ? (
        <div className="tm-notice">
          <Ic n="clock" />
          <span><b>{t("A change has been announced")}</b>{t("TURRET's share becomes {x}% for coins launched after {when}. Coins launched before then keep {now}%.", { x: data.scheduled.bps / 100, when: dateTime(data.scheduled.effectiveAt), now: share ?? 0 })}</span>
          <b className="mono">{now ? clock(Math.max(0, Number(data.scheduled.effectiveAt) - now)) : ""}</b>
        </div>
      ) : null}

      <div className="tm-grid">
        <Panel icon="check" title={t("What can never change")}>
          <ul className="tm-list" data-tone="up">
            <li><Ic n="check" /><span><b>{t("A coin's tax and its split")}</b>{t("Set by the creator at launch, then fixed for that coin for ever.")}</span></li>
            <li><Ic n="check" /><span><b>{t("TURRET's share of a coin that already launched")}</b>{t("A coin keeps the share it launched with. Later changes don't reach back.")}</span></li>
            <li><Ic n="check" /><span><b>{t("The locked liquidity")}</b>{t("There is no function to take it out. Not for the creator, not for TURRET.")}</span></li>
            <li><Ic n="check" /><span><b>{t("The supply")}</b>{t("One billion coins at launch. No more can be created.")}</span></li>
            <li><Ic n="check" /><span><b>{t("What you already earned")}</b>{t("Creator tax and holder pay wait in the contract until you claim them.")}</span></li>
          </ul>
        </Panel>
        <Panel icon="edit" title={t("What TURRET can change")}>
          <ul className="tm-list">
            <li><Ic n="clock" /><span><b>{t("Its share of the tax, for future coins")}</b>{t("Up to {max}% at most, after {h} hours of public notice. Lowering it takes effect at once.", { max, h: hours })}</span></li>
            <li><Ic n="pause" /><span><b>{t("Pause new launches")}</b>{t("For maintenance. Coins that already exist keep trading, paying and claiming as normal.")}</span></li>
            <li><Ic n="target" /><span><b>{t("Starting market caps and first-buy caps")}</b>{t("The two starting sizes on the launch form, for coins launched from then on.")}</span></li>
            <li><Ic n="bolt" /><span><b>{t("Boost plans and prices")}</b>{t("Shown on the My coins page before you pay.")}</span></li>
            <li><Ic n="shield" /><span><b>{t("Guard's fee and limits")}</b>{t("The fee is part of what you sign, so an open order always runs at the fee you agreed to.")}</span></li>
          </ul>
        </Panel>
      </div>

      <div className="tm-grid">
        <Panel flush icon="launch" title={t("Launch settings right now")}>
          {!data ? <div style={{ padding: 14 }}><Sk h={110} r={8} /></div> : (
            <table className="v-table">
              <thead><tr><th>{t("Pair")}</th><th className="n">{t("Start, small")}</th><th className="n">{t("Start, large")}</th><th className="n">{t("First buy cap, small")}</th><th className="n">{t("First buy cap, large")}</th><th>{t("Status")}</th></tr></thead>
              <tbody>{data.quotes.map((q) => {
                const dec = q.symbol === "USDC" ? 6 : 18, k = q.symbol === "USDC" ? 1 : okb;
                const cell = (v: string | null) => (v ? <>{units(v, dec).toLocaleString("en-US", { maximumFractionDigits: 2 })} {q.symbol}<span className="v-sub">{usd(units(v, dec) * k)}</span></> : "–");
                return <tr key={q.quote}><td><span className="v-row" style={{ gap: 6, flexWrap: "nowrap" }}><QuoteLogo symbol={q.symbol} />{q.symbol}</span></td><td className="n">{cell(q.mcapLow)}</td><td className="n">{cell(q.mcapHigh)}</td><td className="n">{cell(q.firstBuyLow)}</td><td className="n">{cell(q.firstBuyHigh)}</td><td><Chip tone={q.enabled ? "up" : undefined}>{q.enabled ? t("On") : t("Off")}</Chip></td></tr>;
              })}</tbody>
            </table>
          )}
          <dl className="v-kv tm-kv">
            <div><dt>{t("Tax choices")}</dt><dd>{(data?.limits.taxBps ?? [100, 300, 500]).map((b) => `${b / 100}%`).join(" · ")}</dd></div>
            <div><dt>{t("Sniper limit")}</dt><dd>{data ? t("{p}% of supply per transaction, first {m} min", { p: data.limits.snipeMaxShare, m: Math.round(data.limits.snipeWindowSeconds / 60) }) : "–"}</dd></div>
            <div><dt>{t("Treasury")}</dt><dd>{data?.treasury ? <Addr a={data.treasury} /> : "–"}</dd></div>
          </dl>
        </Panel>
        <Panel flush icon="clock" title={t("History of the share")} right={t("every change, from the chain")}>
          {!data ? <div style={{ padding: 14 }}><Sk h={110} r={8} /></div> : data.history.length === 0 ? <p className="v-hint" style={{ padding: 14 }}><Ic n="info" />{t("No change has ever been made. The share has been {x}% since day one.", { x: share ?? 0 })}</p> : (
            <table className="v-table">
              <thead><tr><th>{t("When")}</th><th>{t("What")}</th><th className="n">{t("Share of the tax")}</th><th>{t("Counts from")}</th><th /></tr></thead>
              <tbody>{data.history.map((h) => <tr key={h.id}><td className="mono v-mute">{dateTime(h.timestamp)}</td><td><Chip tone={h.kind === "CHANGED" ? "terra" : h.kind === "SCHEDULED" ? "sky" : undefined}>{KIND[h.kind]}</Chip></td><td className="n">{h.bps / 100}%</td><td className="mono v-mute">{h.effectiveAt ? dateTime(h.effectiveAt) : "–"}</td><td><TxLink hash={h.txHash} /></td></tr>)}</tbody>
            </table>
          )}
        </Panel>
      </div>

      <Panel icon="link" title={t("Contracts")} right="X Layer · 196">
        <ul className="dc-contracts">
          {([[t("Launcher"), data?.contracts.launcher], [t("Hook (tax and payouts)"), data?.contracts.hook], [t("Boost"), data?.contracts.boost], ["TURRET Guard", guard?.enabled ? guard.guard : undefined], ["Uniswap v4 PoolManager", data?.contracts.poolManager]] as [string, string | undefined][]).filter((r) => r[1]).map(([label, a]) => (
            <li key={label}><span>{label}</span><a className="mono" href={`${XL.explorer}/address/${a}`} target="_blank" rel="noreferrer">{a}</a><Copy text={a!} label={t("Copy address")} /></li>
          ))}
        </ul>
      </Panel>

      <Panel icon="info" title={t("Using TURRET")}>
        <div className="tm-prose">
          <p>{t("TURRET is software you use directly from your own wallet. It never holds your coins or your keys, and it can't undo a transaction you signed.")}</p>
          <p>{t("Anyone can launch a coin here. TURRET doesn't review, endorse or recommend any of them, and a place on the front page, a Boost or a Graduated badge says nothing about a coin's worth.")}</p>
          <p>{t("Coins here are small and move fast in both directions. You can lose everything you put in. Nothing on this site is financial advice. Check that using it is allowed where you live.")}</p>
          <p>{t("Automatic orders run on a best-effort basis: a busy network or a price that jumps past your level can delay an order or leave it unfilled. The minimum you signed always holds.")}</p>
        </div>
      </Panel>
    </>
  );
}
