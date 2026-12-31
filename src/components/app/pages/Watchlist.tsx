"use client";
import { useState } from "react";
import { useApi, useNow } from "@/lib/app/api";
import { usd } from "@/lib/app/format";
import { useT } from "@/lib/app/i18n";
import type { CoinDetail } from "@/lib/app/types";
import { useWatch, watch, type Alert } from "@/lib/app/watch";
import { Ago, CoinCell, CoinTags, coinHref, WatchStar } from "../coinbits";
import { BlockNow, TrendingRow } from "../front";
import { Ic } from "../icons";
import { toast } from "../toast";
import { Btn, Chip, Empty, PageHead, Panel, Pct, Seg, Sk, Spark } from "../ui";

function Row({ address, onAlert }: { address: `0x${string}`; onAlert: (a: `0x${string}`) => void }) {
  const t = useT();
  const { data, error } = useApi<CoinDetail>(`/coins/${address}`, 8000);
  const c = data?.coin;
  if (!c) return <tr><td><WatchStar coin={address} /></td><td colSpan={7}>{error ? <span className="v-mute">{t("This coin isn't on TURRET any more.")}</span> : <Sk h={20} />}</td></tr>;
  return (
    <tr>
      <td><WatchStar coin={c.address} /></td>
      <td><CoinCell c={c} /></td>
      <td><CoinTags c={c} max={2} /></td>
      <td className="n">{usd(c.mcapUsd)}</td>
      <td className="n"><Pct v={c.change24h} /></td>
      <td className="n">{usd(c.volume24hUsd)}</td>
      <td><Spark data={c.spark} /></td>
      <td><span className="v-row" style={{ flexWrap: "nowrap", justifyContent: "flex-end" }}><Btn kind="soft" size="s" icon="bell" onClick={() => onAlert(c.address)}>{t("Alert")}</Btn><Btn kind="line" size="s" href={coinHref(c)}>{t("Trade")}</Btn></span></td>
    </tr>
  );
}

function AlertMaker({ coin, onDone }: { coin: `0x${string}`; onDone: () => void }) {
  const t = useT();
  const { data } = useApi<CoinDetail>(`/coins/${coin}`, 8000);
  const [side, setSide] = useState<"above" | "below">("above");
  const [text, setText] = useState("");
  const c = data?.coin;
  const n = Number(text.replace(/[$,\s]/g, ""));
  if (!c) return <Sk h={90} r={8} />;
  return (
    <div className="wl-maker">
      <b>{t("Tell me when ${s} moves", { s: c.symbol })}</b>
      <Seg grow size="s" label={t("Direction")} value={side} onChange={setSide} items={[{ value: "above", label: t("Goes above") }, { value: "below", label: t("Falls below") }]} />
      <div className="v-inwrap"><input className="v-input mono" inputMode="decimal" autoFocus value={text} placeholder={String(Math.round(c.mcapUsd * (side === "above" ? 2 : 0.7)))} aria-label={t("Market cap")} onChange={(e) => { if (/^\d*[.,]?\d*$/.test(e.target.value)) setText(e.target.value); }} /><span>USD</span></div>
      <small className="v-mute">{t("Market cap now {x}", { x: usd(c.mcapUsd) })}</small>
      <div className="v-row">
        <Btn kind="ink" size="s" disabled={!(n > 0)} onClick={() => {
          watch.addAlert({ coin: c.address, symbol: c.symbol, side, mcapUsd: n });
          if (typeof Notification !== "undefined" && Notification.permission === "default") void Notification.requestPermission();
          toast({ kind: "ok", title: t("Alert saved") });
          onDone();
        }}>{t("Save alert")}</Btn>
        <Btn kind="soft" size="s" onClick={onDone}>{t("Never mind")}</Btn>
      </div>
    </div>
  );
}

export function Watchlist() {
  const t = useT();
  useNow(20);
  const { coins, alerts } = useWatch();
  const [making, setMaking] = useState<`0x${string}` | null>(null);
  const armed = alerts.filter((a) => !a.firedAt).length;
  const line = (a: Alert) => (
    <li key={a.id} data-fired={a.firedAt ? "" : undefined}>
      <span className="wl-bell"><Ic n={a.firedAt ? "check" : "bell"} /></span>
      <span><b>${a.symbol}</b> {a.side === "above" ? t("goes above") : t("falls below")} <b className="mono">{usd(a.mcapUsd)}</b><small>{a.firedAt ? <>{t("Rang")} <Ago ts={a.firedAt} now={Math.floor(Date.now() / 1000)} /></> : t("Watching")}</small></span>
      <button type="button" className="v-x" aria-label={t("Remove")} onClick={() => watch.removeAlert(a.id)}><Ic n="trash" /></button>
    </li>
  );
  return (
    <>
      <PageHead title={t("The coins you keep an eye on")} sub={t("Star any coin and it lands here. Add an alert and we tell you when it moves. It all stays in this browser, no account needed.")} art="tower" fact={<BlockNow />}>
        <Chip icon="star">{t("{n} watched", { n: coins.length })}</Chip>
        <Chip tone="sky" icon="bell">{t("{n} alerts on", { n: armed })}</Chip>
      </PageHead>
      <div className="wl-grid">
        <section className="v-panel" data-flush>
          {coins.length === 0 ? (
            <Empty icon="star" title={t("Nothing on your list yet")} text={t("Tap the star next to any coin. We'll keep it here for you.")}>
              <Btn kind="ink" size="s" href="/app/coins">{t("Browse coins")}</Btn>
            </Empty>
          ) : (
            <div className="v-scroll">
              <table className="v-table">
                <thead><tr><th /><th>{t("Coin")}</th><th>{t("What's fixed")}</th><th className="n">{t("Market cap")}</th><th className="n">{t("24h")}</th><th className="n">{t("24h volume")}</th><th>{t("Last 24h")}</th><th /></tr></thead>
                <tbody>{coins.map((a) => <Row key={a} address={a} onAlert={setMaking} />)}</tbody>
              </table>
            </div>
          )}
        </section>
        <Panel icon="bell" title={t("Alerts")} right={typeof Notification !== "undefined" && Notification.permission === "default" ? <button type="button" onClick={() => void Notification.requestPermission()}>{t("Allow notifications")}</button> : undefined}>
          {making ? <AlertMaker coin={making} onDone={() => setMaking(null)} /> : null}
          {alerts.length === 0 && !making ? <p className="v-hint"><Ic n="bell" />{t("No alerts yet. Press Alert on a coin and pick a market cap.")}</p> : <ul className="wl-alerts">{alerts.map(line)}</ul>}
          <p className="v-hint" style={{ margin: "12px 0 14px" }}><Ic n="shield" />{t("An alert only tells you. If you want the trade to happen by itself, even while you sleep, that is what Guard is for.")}</p>
          <Btn kind="sky" size="s" icon="shield" href="/app/guard">{t("Open Guard")}</Btn>
        </Panel>
      </div>
      {coins.length < 4 ? <TrendingRow /> : null}
    </>
  );
}
