"use client";
import { useState } from "react";
import { useApi, useNow } from "@/lib/app/api";
import { ago, quoteAmount, usd } from "@/lib/app/format";
import { useT } from "@/lib/app/i18n";
import type { Coin, GuardFill, Stats, TapeTrade } from "@/lib/app/types";
import { CoinCell, coinHref, CoinTags, useFresh } from "../coinbits";
import { BlockNow, LineMark, Tinted } from "../front";
import { NO_PIC } from "../Rail";
import { Addr, Btn, Chip, Empty, PageHead, Seg, Sk, Tabs, TxLink } from "../ui";

/** What the market is doing this minute: the newest trade, and the last 24 hours next to it. */
function Pulse({ trades, now }: { trades: TapeTrade[] | undefined; now: number }) {
  const t = useT();
  const { data: s } = useApi<Stats>("/stats", 20000);
  const x = trades?.[0];
  const buys = trades?.length ? Math.round((trades.filter((y) => y.isBuy).length / trades.length) * 100) : 0;
  const days = s?.series.map((d) => d.volumeUsd) ?? [];
  return (
    <section className="a-top">
      <Tinted src={x?.coinInfo.image} tone={x ? undefined : "#14774a"} className="a-last">
        <img src={x ? x.coinInfo.image ?? NO_PIC : "/assets/cards/coins.webp"} alt="" key={x?.coin} />
        {x ? (
          <div>
            <p className="a-what"><Chip tone={x.isBuy ? "up" : "down"}>{x.isBuy ? t("Bought") : t("Sold")}</Chip><time>{now ? ago(x.timestamp, now) : ""}</time></p>
            <b className="a-big">{quoteAmount(x.quoteAmount, x.coinInfo.quote)}</b>
            <p>{x.isBuy ? t("spent on {s} by", { s: x.coinInfo.symbol }) : t("taken out of {s} by", { s: x.coinInfo.symbol })} <Addr a={x.trader} /></p>
            <Btn kind="deep" href={coinHref({ address: x.coin })}>{t("Trade {s}", { s: x.coinInfo.symbol })}</Btn>
          </div>
        ) : (
          <div>
            <b className="a-big">{trades ? t("Waiting for the first trade") : "–"}</b>
            <p>{t("It lands here the second it happens on X Layer.")}</p>
            <Btn kind="terra" icon="plus" href="/app/launch">{t("Launch a coin")}</Btn>
          </div>
        )}
      </Tinted>
      <div className="a-day">
        <h2>{t("Last 24 hours")}</h2>
        <dl><div><dt>{t("Volume")}</dt><dd>{s ? usd(s.volume24hUsd) : "–"}</dd></div><div><dt>{t("Trades")}</dt><dd>{s ? s.trades24h.toLocaleString("en-US") : "–"}</dd></div></dl>
        {trades?.length ? (
          <div className="a-sides"><p><span className="v-up">{t("Buys {x}%", { x: buys })}</span><span className="v-down">{t("Sells {x}%", { x: 100 - buys })}</span></p><span><i style={{ flex: buys }} /><i style={{ flex: 100 - buys }} /></span><small>{t("of the last {n} trades", { n: trades.length })}</small></div>
        ) : null}
        <div className="a-month"><LineMark data={days.length > 1 ? days : [0, 0]} w={260} h={48} /><small>{t("Volume a day, last 30 days")}</small></div>
      </div>
    </section>
  );
}

export function Activity() {
  const t = useT();
  const now = useNow(1);
  const [tab, setTab] = useState<"trades" | "launches" | "guard">("trades");
  const [side, setSide] = useState<"all" | "buy" | "sell">("all");
  const [min, setMin] = useState(0);
  const { data: trades } = useApi<TapeTrade[]>("/trades?limit=120", 4000);
  const { data: coins } = useApi<Coin[]>(tab === "launches" ? "/coins?sort=new&limit=60" : null, 8000);
  const { data: fills } = useApi<GuardFill[]>(tab === "guard" ? "/guard/fills?limit=80" : null, 8000);
  const fresh = useFresh((trades ?? []).map((x) => x.id));
  const shown = (trades ?? []).filter((x) => (side === "all" || (side === "buy") === x.isBuy) && x.quoteUsd >= min);
  const KIND: Record<GuardFill["kind"], [string, "up" | "sky" | "down"]> = { dip: [t("Bought the dip"), "sky"], profit: [t("Took profit"), "up"], stop: [t("Stop loss"), "down"] };
  return (
    <>
      <PageHead title={t("Everything, as it happens")} sub={t("Every trade, every launch and every Guard order that ran, straight from X Layer.")} art="night" fact={<BlockNow />} />
      <Pulse trades={trades} now={now} />
      <section className="v-panel">
        <div className="ac-top">
          <Tabs label={t("Kind of activity")} value={tab} onChange={setTab} items={[{ value: "trades", label: t("Trades") }, { value: "launches", label: t("Launches") }, { value: "guard", label: t("Guard orders") }]} />
          {tab === "trades" ? (
            <div className="v-row">
              <Seg size="s" label={t("Side")} value={side} onChange={setSide} items={[{ value: "all", label: t("All") }, { value: "buy", label: t("Buys") }, { value: "sell", label: t("Sells") }]} />
              <Seg size="s" label={t("Smallest size")} value={min} onChange={setMin} items={[{ value: 0, label: t("Any size") }, { value: 10, label: "$10+" }, { value: 100, label: "$100+" }, { value: 1000, label: "$1K+" }]} />
            </div>
          ) : null}
        </div>
        <div className="v-scroll">
          {tab === "trades" ? (
            <table className="v-table">
              <thead><tr><th>{t("When")}</th><th>{t("Coin")}</th><th>{t("Side")}</th><th className="n">{t("Amount")}</th><th className="n">{t("Value")}</th><th>{t("Wallet")}</th><th /></tr></thead>
              <tbody>
                {!trades ? Array.from({ length: 8 }, (_, i) => <tr key={i}><td colSpan={7}><Sk h={20} /></td></tr>)
                  : shown.length === 0 ? <tr><td colSpan={7}><Empty icon="swap" title={t("Quiet for now. The first trade will land here.")} /></td></tr>
                  : shown.map((x) => (
                    <tr key={x.id} data-new={fresh(x.id) || undefined}>
                      <td className="mono v-mute">{now ? ago(x.timestamp, now) : "–"}</td>
                      <td><CoinCell c={{ ...x.coinInfo, address: x.coin }} size={26} /></td>
                      <td><Chip tone={x.isBuy ? "up" : "down"}>{x.isBuy ? t("Buy") : t("Sell")}</Chip>{x.firstBuy ? <> <Chip tone="gold">{t("First buy")}</Chip></> : null}</td>
                      <td className="n">{quoteAmount(x.quoteAmount, x.coinInfo.quote)}</td>
                      <td className="n">{usd(x.quoteUsd)}</td>
                      <td><Addr a={x.trader} /></td>
                      <td><TxLink hash={x.txHash} /></td>
                    </tr>
                  ))}
              </tbody>
            </table>
          ) : tab === "launches" ? (
            <table className="v-table">
              <thead><tr><th>{t("When")}</th><th>{t("Coin")}</th><th>{t("What's fixed")}</th><th>{t("Creator")}</th><th className="n">{t("Creator's first buy")}</th><th className="n">{t("Market cap")}</th></tr></thead>
              <tbody>
                {!coins ? Array.from({ length: 8 }, (_, i) => <tr key={i}><td colSpan={6}><Sk h={20} /></td></tr>)
                  : coins.length === 0 ? <tr><td colSpan={6}><Empty icon="launch" title={t("No coins here yet. Your first one takes about a minute.")} /></td></tr>
                  : coins.map((c) => (
                    <tr key={c.address}>
                      <td className="mono v-mute">{now ? ago(c.createdAt, now) : "–"}</td>
                      <td><CoinCell c={c} size={28} /></td>
                      <td><CoinTags c={c} max={3} /></td>
                      <td><Addr a={c.creator} /></td>
                      <td className="n">{c.firstBuy === "0" ? "–" : quoteAmount(c.firstBuy, c.quote)}</td>
                      <td className="n">{usd(c.mcapUsd)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          ) : (
            <table className="v-table">
              <thead><tr><th>{t("When")}</th><th>{t("Coin")}</th><th>{t("Order")}</th><th className="n">{t("Value")}</th><th className="n">{t("Guard fee")}</th><th>{t("Wallet")}</th><th /></tr></thead>
              <tbody>
                {!fills ? Array.from({ length: 6 }, (_, i) => <tr key={i}><td colSpan={7}><Sk h={20} /></td></tr>)
                  : fills.length === 0 ? <tr><td colSpan={7}><Empty icon="shield" title={t("No automatic order has run yet")} text={t("Open orders are private. They show up here only after they run.")} /></td></tr>
                  : fills.map((f) => (
                    <tr key={f.id}>
                      <td className="mono v-mute">{now ? ago(f.timestamp, now) : "–"}</td>
                      <td><CoinCell c={{ address: f.coin, name: f.name, symbol: f.symbol, image: null }} size={26} /></td>
                      <td><Chip tone={KIND[f.kind][1]}>{KIND[f.kind][0]}</Chip></td>
                      <td className="n">{usd(f.valueUsd)}</td>
                      <td className="n">{quoteAmount(f.fee, f.quote)}</td>
                      <td><Addr a={f.wallet} /></td>
                      <td><TxLink hash={f.txHash} /></td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </>
  );
}
