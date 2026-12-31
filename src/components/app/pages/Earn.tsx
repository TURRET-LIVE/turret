"use client";
import { useApi } from "@/lib/app/api";
import { hookAbi } from "@/lib/app/chain";
import { bps, quoteAmount, units, usd } from "@/lib/app/format";
import { useT } from "@/lib/app/i18n";
import type { Coin, Portfolio, Stats } from "@/lib/app/types";
import { vars } from "@/lib/dom";
import { full } from "../Area";
import { CoinCell, coinHref, useOkb, WatchStar } from "../coinbits";
import { Bar, paidToHolders, taxParts } from "../front";
import { Ic } from "../icons";
import { Btn, Empty, PageHead, Panel, Pct, QuoteLogo, Sk } from "../ui";
import { useTx, useWallet, xlayer } from "../wallet";

function Claim({ coin, amount }: { coin: Coin; amount: bigint }) {
  const t = useT();
  const { d } = useWallet();
  const tx = useTx();
  return (
    <Btn kind="buy" size="s" icon="gift" step={tx.step} disabled={amount === 0n} onClick={() => void tx.run(t("Claim from ${s}", { s: coin.symbol }), (cl) => cl.writeContract({ account: cl.account!, chain: xlayer, abi: hookAbi, address: d.hook, functionName: "claimDividends", args: [coin.address] }), t("It's in your wallet"))}>
      {t("Claim")}
    </Btn>
  );
}

export function Earn() {
  const t = useT();
  const w = useWallet();
  const okb = useOkb();
  const { data: stats } = useApi<Stats>("/stats", 20000);
  const { data: coins } = useApi<Coin[]>("/coins?filter=dividend&sort=volume&limit=100", 10000);
  const { data: mine } = useApi<Portfolio>(w.address ? `/portfolio/${w.address}` : null, 10000);
  const paying = (mine?.positions ?? []).filter((p) => p.coin.dividend);
  // a rough yearly rate from the last 24 hours: tax share of the day's volume, against the coin's size
  const rate = (c: Coin) => (c.mcapUsd > 0 ? ((c.volume24hUsd * (c.taxBps / 10_000) * (1 - c.platformBps / 10_000) * (c.holderBps / 10_000)) / c.mcapUsd) * 365 * 100 : 0);

  const steps: [string, string][] = [[t("Hold"), t("Buy a coin that shares its tax. Nothing to stake, nothing to lock.")], [t("Collect"), t("Each trade adds OKB or USDC to your side, by how much you hold.")], [t("Claim"), t("Take it any time in one transaction. It doesn't expire.")]];
  return (
    <>
      <PageHead title={t("Coins that pay you for holding")} sub={t("Some creators share their trade tax with holders. It arrives in OKB or USDC, by how much you hold, and you claim it whenever you like.")} art="coins" fact={<><Ic n="coins" />{t("Coins that pay")} <b>{stats ? stats.dividendCoins : "–"}</b></>} />
      <section className="k-feat p-sum" style={vars({ "--c": "#14774a" })}>
        <div className="p-sum-main">
          <h2>{t("Paid to holders so far")}</h2>
          <p className="k-cap"><b>{stats ? full(stats.holdersEarnedUsd) : "–"}</b><small>{stats ? t("by {n} of {m} coins", { n: stats.dividendCoins, m: stats.coins }) : null}</small></p>
          <ul className="e-steps">{steps.map(([b, x]) => <li key={b}><b>{b}</b>{x}</li>)}</ul>
        </div>
        <div className="k-feat-side">
          <h3>{t("Yours to claim")}</h3>
          <p className="e-mine">{w.address ? (mine ? usd(mine.dividendsUsd) : "–") : "$0"}</p>
          <p className="p-quiet">{w.address ? (paying.length ? t("from {n} coins you hold", { n: paying.length }) : t("You don't hold a coin that pays yet.")) : t("Connect a wallet to see what is waiting for you.")}</p>
          <dl className="p-cash"><div><dt><Ic n="flame" />{t("Burned by buy backs")}</dt><dd>{stats ? usd(stats.burnEarnedUsd) : "–"}</dd></div></dl>
          {w.address ? null : <Btn kind="deep" block icon="wallet" onClick={w.openModal}>{t("Connect a wallet")}</Btn>}
        </div>
      </section>

      {w.address && paying.length ? (
        <Panel flush icon="gift" title={t("Waiting for you")} right={t("from the coins you hold")}>
          <div className="v-scroll">
            <table className="v-table">
              <thead><tr><th>{t("Coin")}</th><th className="n">{t("You hold")}</th><th className="n">{t("Worth")}</th><th className="n">{t("Yours to claim")}</th><th /></tr></thead>
              <tbody>{paying.map((p) => {
                const owed = p.dividendOwed ? BigInt(p.dividendOwed) : 0n;
                return (
                  <tr key={p.coin.address}>
                    <td><CoinCell c={p.coin} /></td>
                    <td className="n">{(units(p.balance, 18)).toLocaleString("en-US", { maximumFractionDigits: 0 })}</td>
                    <td className="n">{usd(p.valueUsd)}</td>
                    <td className="n v-up">{quoteAmount(owed, p.coin.quote)} <span className="v-mute">· {usd(p.dividendOwedUsd ?? 0)}</span></td>
                    <td className="n"><Claim coin={p.coin} amount={owed} /></td>
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
        </Panel>
      ) : null}

      <Panel flush icon="coins" title={t("Every coin that pays its holders")} right={t("most traded first")}>
        <div className="v-scroll">
          <table className="v-table">
            <thead><tr><th /><th>{t("Coin")}</th><th>{t("Paid in")}</th><th className="n">{t("Tax")}</th><th>{t("Share to holders")}</th><th className="n">{t("Paid so far")}</th><th className="n">{t("Pace")}</th><th className="n">{t("Market cap")}</th><th className="n">{t("24h")}</th><th /></tr></thead>
            <tbody>
              {!coins ? Array.from({ length: 5 }, (_, i) => <tr key={i}><td colSpan={10}><Sk h={22} /></td></tr>)
                : coins.length === 0 ? <tr><td colSpan={10}><Empty icon="coins" title={t("No coin shares its tax yet")} text={t("Open “Share the tax” when you launch, and your coin is listed here.")}><Btn kind="terra" size="s" icon="launch" href="/app/launch">{t("Launch a coin")}</Btn></Empty></td></tr>
                : coins.map((c) => (
                  <tr key={c.address}>
                    <td><WatchStar coin={c.address} /></td>
                    <td><CoinCell c={c} /></td>
                    <td><span className="v-row" style={{ gap: 5, flexWrap: "nowrap" }}><QuoteLogo symbol={c.quoteSymbol} />{c.quoteSymbol}</span></td>
                    <td className="n">{bps(c.taxBps)}</td>
                    <td><span className="k-grad e-share"><Bar v={taxParts(c).holders / 100} />{Number(taxParts(c).holders.toFixed(1))}%</span></td>
                    <td className="n v-up">{usd(paidToHolders(c, okb))}</td>
                    <td className="n" title={t("If the last 24 hours repeated all year. A pace, not a promise.")}>{rate(c) > 0 ? `${rate(c) >= 1000 ? Math.round(rate(c)).toLocaleString("en-US") : rate(c).toFixed(1)}%` : "–"}</td>
                    <td className="n">{usd(c.mcapUsd)}</td>
                    <td className="n"><Pct v={c.change24h} /></td>
                    <td><Btn kind="line" size="s" href={coinHref(c)}>{t("Buy")}</Btn></td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <p className="v-hint"><Ic n="info" />{t("“Pace” is simple maths: what holders would get in a year if every day looked like the last 24 hours. Trading goes up and down, so the real number will differ.")}</p>
    </>
  );
}
