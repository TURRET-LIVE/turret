"use client";
import { useEffect, useState } from "react";
import { useApi, useNow } from "@/lib/app/api";
import { erc20Abi } from "@/lib/app/chain";
import { ago, quoteAmount, quoteDecimals, tokens as fmtTokens, units, usd } from "@/lib/app/format";
import { useT } from "@/lib/app/i18n";
import type { Portfolio as PortfolioData } from "@/lib/app/types";
import { vars } from "@/lib/dom";
import { CoinCell, CoinTags, coinHref, useOkb } from "../coinbits";
import { BlockNow, TrendingRow } from "../front";
import { Gate } from "../Gate";
import { Ic } from "../icons";
import { Addr, Btn, Chip, Empty, PageHead, Pct, QuoteLogo, Sk, Tabs, TxLink } from "../ui";
import { useWallet } from "../wallet";

/** OKB and USDC in the wallet, read from the chain. */
function useCash() {
  const { pub, d, address } = useWallet();
  const now = useNow(12);
  const [cash, setCash] = useState<{ okb: bigint; usdc: bigint } | null>(null);
  useEffect(() => {
    if (!address) return setCash(null);
    let on = true;
    void Promise.all([pub.getBalance({ address }), pub.readContract({ abi: erc20Abi, address: d.usdc, functionName: "balanceOf", args: [address] })])
      .then(([okb, usdc]) => { if (on) setCash({ okb, usdc }); })
      .catch(() => {});
    return () => { on = false; };
  }, [pub, d.usdc, address, now]);
  return cash;
}

export function Portfolio() {
  const t = useT();
  const w = useWallet();
  const now = useNow(10);
  const okb = useOkb();
  const cash = useCash();
  const { data, error } = useApi<PortfolioData>(w.address ? `/portfolio/${w.address}` : null, 8000);
  const [tab, setTab] = useState<"coins" | "trades" | "claims">("coins");

  if (!w.address) {
    return (
      <>
        <PageHead title={t("Everything you hold, in one place")} sub={t("Your coins, what they're worth, what you can claim and every trade you made on TURRET.")} art="wall" fact={<BlockNow />} />
        <Gate tone="#2f6a88" title={t("Connect a wallet and we'll bring it all up")} text={t("It's read from X Layer each time. Nothing is stored about you, and looking costs nothing.")} items={[
          ["coin", t("Your coins"), t("How many you hold and what they're worth right now.")],
          ["gift", t("Ready to claim"), t("OKB and USDC from coins that pay their holders.")],
          ["swap", t("My trades"), t("Every buy and sell, with the tax you paid.")],
          ["shield", t("One tap to Guard"), t("Set a price and let Guard sell or buy for you.")],
        ]} />
        <TrendingRow />
      </>
    );
  }
  const okbUsd = cash ? units(cash.okb, 18) * okb : 0, usdcUsd = cash ? units(cash.usdc, 6) : 0;
  const total = (data?.totalUsd ?? 0) + okbUsd + usdcUsd;
  const parts = [
    ...(data?.positions ?? []).slice(0, 6).map((p) => ({ key: p.coin.address, label: p.coin.symbol, v: p.valueUsd })),
    { key: "okb", label: "OKB", v: okbUsd }, { key: "usdc", label: "USDC", v: usdcUsd },
  ].filter((p) => p.v > 0).sort((a, b) => b.v - a.v);
  const KIND = { CREATOR: t("Creator tax"), DIVIDEND: t("Holder pay"), PLATFORM: "TURRET", BUYBACK: t("Buy back") } as const;

  const claimable = data?.dividendsUsd ?? 0;
  return (
    <>
      <PageHead title={t("Everything you hold, in one place")} sub={<><Addr a={w.address} /> · {t("read from X Layer, nothing is stored about you")}</>} art="wall" fact={<BlockNow />}>
        <Btn kind="soft" size="l" icon="shield" href="/app/guard">{t("Protect a coin with Guard")}</Btn>
      </PageHead>
      <section className="k-feat p-sum" style={vars({ "--c": "#2f6a88" })}>
        <div className="p-sum-main">
          <h2>{t("All together")}</h2>
          <p className="k-cap"><b>{data && cash ? usd(total) : "–"}</b><small>{data ? (data.positions.length === 1 ? t("1 coin") : t("{n} coins", { n: data.positions.length })) : null}</small></p>
          <div className="pf-bar" role="img" aria-label={t("What your wallet is made of")}>{parts.map((p, i) => <i key={p.key} data-n={i % 6} style={{ flexGrow: p.v }} />)}</div>
          {parts.length ? <ul className="pf-key">{parts.map((p, i) => <li key={p.key}><span className="pf-dot" data-n={i % 6} />{p.label}<b>{((p.v / total) * 100).toFixed(1)}%</b></li>)}</ul> : <p className="p-sum-none">{t("This wallet is empty on X Layer. Bring some OKB over and it shows up here.")}</p>}
        </div>
        <div className="k-feat-side">
          <h3>{t("In the wallet")}</h3>
          <dl className="p-cash">
            <div><dt><QuoteLogo symbol="OKB" size={22} />OKB</dt><dd>{cash ? units(cash.okb, 18).toLocaleString("en-US", { maximumFractionDigits: 4 }) : "–"}<small>{cash ? usd(okbUsd) : ""}</small></dd></div>
            <div><dt><QuoteLogo symbol="USDC" size={22} />USDC</dt><dd>{cash ? units(cash.usdc, 6).toLocaleString("en-US", { maximumFractionDigits: 2 }) : "–"}</dd></div>
            <div><dt><Ic n="gift" />{t("Ready to claim")}</dt><dd className={claimable > 0 ? "v-up" : undefined}>{data ? usd(claimable) : "–"}</dd></div>
          </dl>
          <Btn kind={claimable > 0 ? "buy" : "deep"} block href="/app/earn">{claimable > 0 ? t("Claim holder pay") : t("See coins that pay")}</Btn>
        </div>
      </section>
      <section className="v-panel" data-flush>
        <div className="ac-top">
          <Tabs label={t("Portfolio")} value={tab} onChange={setTab} items={[{ value: "coins", label: t("Coins"), count: data?.positions.length }, { value: "trades", label: t("My trades"), count: data?.trades.length }, { value: "claims", label: t("My claims"), count: data?.claims.length }]} />
          <span className="v-row"><QuoteLogo symbol="OKB" /><span className="mono v-mute">OKB {usd(okb)}</span></span>
        </div>
        {!data ? (error ? <Empty icon="info" title={t("We can't reach the data right now")} text={t("Give it a moment. It will show up by itself.")} /> : <div style={{ padding: 14 }}><Sk h={160} r={8} /></div>) : (
          <div className="v-scroll">
            {tab === "coins" ? (
              data.positions.length === 0 ? <Empty icon="coin" title={t("You don't hold a TURRET coin yet")} text={t("Have a look at what's live. Or launch your own; it takes about a minute.")}><Btn kind="ink" size="s" href="/app">{t("See what's live")}</Btn><Btn kind="terra" size="s" icon="launch" href="/app/launch">{t("Launch a coin")}</Btn></Empty> : (
                <table className="v-table">
                  <thead><tr><th>{t("Coin")}</th><th>{t("What's fixed")}</th><th className="n">{t("You hold")}</th><th className="n">{t("Share of supply")}</th><th className="n">{t("Worth")}</th><th className="n">{t("24h")}</th><th className="n">{t("To claim")}</th><th /></tr></thead>
                  <tbody>{data.positions.map((p) => (
                    <tr key={p.coin.address}>
                      <td><CoinCell c={p.coin} /></td>
                      <td><CoinTags c={p.coin} max={2} /></td>
                      <td className="n">{fmtTokens(p.balance)}</td>
                      <td className="n">{(units(p.balance, 18) / 1e7).toFixed(2)}%</td>
                      <td className="n">{usd(p.valueUsd)}<span className="v-sub">{quoteAmount(p.value, p.coin.quote)}</span></td>
                      <td className="n"><Pct v={p.coin.change24h} /></td>
                      <td className="n v-up">{p.dividendOwed && p.dividendOwed !== "0" ? quoteAmount(p.dividendOwed, p.coin.quote) : "–"}</td>
                      <td><span className="v-row cr-acts"><Btn kind="line" size="s" href={coinHref(p.coin)}>{t("Trade")}</Btn><Btn kind="soft" size="s" icon="shield" href={`/app/guard?coin=${p.coin.address}`} title={t("Set an automatic order")} /></span></td>
                    </tr>
                  ))}</tbody>
                </table>
              )
            ) : tab === "trades" ? (
              data.trades.length === 0 ? <Empty icon="swap" title={t("No trades from this wallet yet")} /> : (
                <table className="v-table">
                  <thead><tr><th>{t("When")}</th><th>{t("Coin")}</th><th>{t("Side")}</th><th className="n">{t("Paid or received")}</th><th className="n">{t("Coins")}</th><th className="n">{t("Tax")}</th><th /></tr></thead>
                  <tbody>{data.trades.map((x) => {
                    const c = data.positions.find((p) => p.coin.address.toLowerCase() === x.coin.toLowerCase())?.coin;
                    return (
                      <tr key={x.id}>
                        <td className="mono v-mute">{now ? ago(x.timestamp, now) : "–"}</td>
                        <td>{c ? <CoinCell c={c} size={26} /> : <Addr a={x.coin} />}</td>
                        <td><Chip tone={x.isBuy ? "up" : "down"}>{x.isBuy ? t("Buy") : t("Sell")}</Chip></td>
                        <td className="n">{c ? <>{quoteAmount(x.quoteAmount, c.quote)}<span className="v-sub">{usd(units(x.quoteAmount, quoteDecimals(c.quote)) * (c.quoteSymbol === "USDC" ? 1 : okb))}</span></> : "–"}</td>
                        <td className="n">{fmtTokens(x.tokenAmount)}</td>
                        <td className="n v-mute">{c ? quoteAmount(x.tax, c.quote) : "–"}</td>
                        <td><TxLink hash={x.txHash} /></td>
                      </tr>
                    );
                  })}</tbody>
                </table>
              )
            ) : data.claims.length === 0 ? <Empty icon="gift" title={t("Nothing claimed yet")} text={t("Claims of holder pay and creator tax show up here.")} /> : (
              <table className="v-table">
                <thead><tr><th>{t("When")}</th><th>{t("What")}</th><th className="n">{t("Amount")}</th><th /></tr></thead>
                <tbody>{data.claims.map((c) => (
                  <tr key={c.id}><td className="mono v-mute">{now ? ago(c.timestamp, now) : "–"}</td><td><Chip tone={c.kind === "DIVIDEND" ? "up" : "terra"}>{KIND[c.kind]}</Chip></td><td className="n v-up">{quoteAmount(c.amount, c.quote)}</td><td><TxLink hash={c.txHash} /></td></tr>
                ))}</tbody>
              </table>
            )}
          </div>
        )}
      </section>
    </>
  );
}
