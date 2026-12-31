"use client";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { useApi } from "@/lib/app/api";
import { XL } from "@/lib/app/chain";
import { units, usd } from "@/lib/app/format";
import { useT } from "@/lib/app/i18n";
import type { GuardConfig, Stats, Terms } from "@/lib/app/types";
import { Ic, type IconName } from "../icons";
import { BlockNow } from "../front";
import { Btn, Copy, PageHead } from "../ui";
import { useWallet } from "../wallet";

function Sec({ id, icon, title, children }: { id: string; icon: IconName; title: string; children: ReactNode }) {
  return (
    <section className="dc-sec" id={id}>
      <h2><Ic n={icon} />{title}</h2>
      {children}
    </section>
  );
}
function QA({ q, children }: { q: string; children: ReactNode }) {
  return (
    <details className="dc-qa">
      <summary>{q}<Ic n="down" /></summary>
      <div>{children}</div>
    </details>
  );
}

export function Docs() {
  const t = useT();
  const { d } = useWallet();
  const { data: terms } = useApi<Terms>("/terms", 60000);
  const { data: stats } = useApi<Stats>("/stats", 60000);
  const { data: guard } = useApi<GuardConfig>("/guard/config", 60000);
  const [at, setAt] = useState("start");
  const okb = stats?.okbUsd ?? 0;
  const q = terms?.quotes.find((x) => x.symbol === "OKB");
  const lo = q?.mcapLow ? usd(units(q.mcapLow, 18) * okb) : "–", hi = q?.mcapHigh ? usd(units(q.mcapHigh, 18) * okb) : "–";
  const share = (terms?.platformShareBps ?? 0) / 100;
  const fee = guard ? guard.feeBps / 100 : 0.5;

  const toc: [string, IconName, string][] = [
    ["start", "home", t("Start here")], ["launch", "launch", t("Launch a coin")], ["tax", "coins", t("The trade tax")], ["earn", "gift", t("Coins that pay holders")],
    ["trade", "swap", t("Buy and sell")], ["guard", "shield", "TURRET Guard"], ["boost", "bolt", t("Boost")], ["watch", "bell", t("Watchlist and alerts")],
    ["costs", "scale", t("What it costs")], ["contracts", "link", t("Contracts")], ["faq", "info", t("Good to know")],
  ];
  useEffect(() => {
    const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) setAt(e.target.id); }, { rootMargin: "-20% 0px -70% 0px" });
    document.querySelectorAll(".dc-sec").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const rows: [string, string | undefined][] = [
    [t("Launcher"), terms?.contracts.launcher ?? d.launcher], [t("Hook (tax and payouts)"), terms?.contracts.hook ?? d.hook], [t("Boost"), terms?.contracts.boost ?? d.boost],
    ["TURRET Guard", guard?.enabled ? guard.guard : undefined], ["Uniswap v4 PoolManager", terms?.contracts.poolManager], ["Permit2", guard?.permit2],
  ];

  return (
    <>
      <PageHead title={t("How TURRET works")} sub={t("The short version of everything. No small print hidden elsewhere: the numbers on this page are read from the contracts.")} art="ledge" fact={<BlockNow />} />
      <div className="dc">
        <nav className="dc-toc" aria-label={t("On this page")}>
          {toc.map(([id, icon, label]) => <a key={id} href={`#${id}`} aria-current={at === id ? "true" : undefined}><Ic n={icon} />{label}</a>)}
        </nav>
        <div className="dc-body">
          <Sec id="start" icon="home" title={t("Start here")}>
            <p className="dc-lead">{t("TURRET is a place to start a coin on X Layer. You bring a picture, a name and a ticker. One transaction later the coin trades on Uniswap v4, and a small tax on every trade pays you.")}</p>
            <ul className="dc-cards">
              <li data-pic="bricks"><b>{t("Launch")}</b><span>{t("About a minute. You pay only the network gas.")}</span><Link href="/app/launch">{t("Launch a coin")}<Ic n="arrow" /></Link></li>
              <li data-pic="coins"><b>{t("Trade")}</b><span>{t("Buy and sell any coin with OKB or USDC, straight from your wallet.")}</span><Link href="/app/coins">{t("Browse coins")}<Ic n="arrow" /></Link></li>
              <li data-pic="walls"><b>{t("Guard")}</b><span>{t("Optional automatic orders: take profit, stop loss, buy the dip.")}</span><Link href="/app/guard">{t("Open Guard")}<Ic n="arrow" /></Link></li>
            </ul>
            <p>{t("You need a wallet that works on X Layer, such as OKX Wallet, Rabby or MetaMask, and a little OKB for gas. There is no account, no email and no deposit. Your coins stay in your wallet.")}</p>
          </Sec>

          <Sec id="launch" icon="launch" title={t("Launch a coin")}>
            <p>{t("The form asks for a picture, a name, a ticker and a trade tax. Everything else is optional and already has a sensible setting.")}</p>
            <table className="dc-table">
              <tbody>
                <tr><th>{t("Supply")}</th><td>{t("1,000,000,000 coins, all created at launch. No more can ever be made.")}</td></tr>
                <tr><th>{t("Where it trades")}</th><td>{t("A Uniswap v4 pool against OKB or USDC, from the first block.")}</td></tr>
                <tr><th>{t("Liquidity")}</th><td>{t("Locked in the contract for good. Nobody can pull it, not the creator and not TURRET.")}</td></tr>
                <tr><th>{t("Starting market cap")}</th><td>{t("You pick one of two: about {a} or about {b} (for OKB pairs, at today's OKB price).", { a: lo, b: hi })}</td></tr>
                <tr><th>{t("Trade tax")}</th><td>{t("{list}. Fixed at launch, for ever.", { list: (terms?.limits.taxBps ?? [100, 300, 500]).map((b) => `${b / 100}%`).join(", ") })}</td></tr>
                <tr><th>{t("Sniper limit")}</th><td>{t("Optional. For the first {m} minutes one transaction can buy at most {p}% of the supply.", { m: Math.round((terms?.limits.snipeWindowSeconds ?? 120) / 60), p: terms?.limits.snipeMaxShare ?? 1 })}</td></tr>
                <tr><th>{t("Your first buy")}</th><td>{t("Optional, in the same transaction as the launch, so nobody gets in ahead of you. It is capped and shown openly on the coin page.")}</td></tr>
              </tbody>
            </table>
            <p>{t("After launch you land on the Launch Kit: a share picture and posts, ready for X. The name, ticker and picture can't change later. Links and description can, with a free signature on the My coins page.")}</p>
          </Sec>

          <Sec id="tax" icon="coins" title={t("The trade tax")}>
            <p>{t("Every buy and every sell pays the coin's tax, in the pair coin (OKB or USDC), never in the coin itself. So nothing gets dumped on the chart to pay anyone.")}</p>
            <p>{t("The creator decides at launch where the tax goes, and that split is fixed too:")}</p>
            <ul className="dc-list">
              <li><span className="cp-dot" data-tone="terra" /><span><b>{t("The creator")}</b> {t("keeps whatever isn't shared. Claim it on the My coins page whenever you like.")}</span></li>
              <li><span className="cp-dot" data-tone="up" /><span><b>{t("Holders")}</b> {t("can get a share, paid by how much they hold.")}</span></li>
              <li><span className="cp-dot" data-tone="gold" /><span><b>{t("Burn")}</b> {t("can get a share, used to buy the coin back and destroy it.")}</span></li>
              <li><span className="cp-dot" data-tone="ink" /><span><b>TURRET</b> {share === 0 ? t("takes nothing right now: its share of the tax is 0%.") : t("takes {x}% of the tax.", { x: share })}</span></li>
            </ul>
            <p className="v-hint"><Ic n="info" />{t("TURRET's share can never be more than {max}% of the tax. Raising it takes {h} hours of public notice and only counts for coins launched after the change. A coin keeps the share it launched with.", { max: (terms?.limits.maxPlatformBps ?? 2000) / 100, h: Math.round((terms?.limits.increaseDelaySeconds ?? 172800) / 3600) })} <Link href="/app/terms">{t("See the live rules")}</Link></p>
          </Sec>

          <Sec id="earn" icon="gift" title={t("Coins that pay holders")}>
            <p>{t("If a creator shares the tax, holding the coin earns you OKB or USDC. Each trade adds a little to what you can claim, in proportion to how much of the coin you hold. There is nothing to stake and nothing to lock.")}</p>
            <p>{t("Your claimable amount shows on the coin page, on Earn and in your Portfolio. Claiming is one transaction and you can wait as long as you like; it doesn't expire. Coins sitting in the trading pool earn nothing, so the pay goes to real holders.")}</p>
            <Btn kind="buy" size="s" icon="gift" href="/app/earn">{t("See coins that pay")}</Btn>
          </Sec>

          <Sec id="trade" icon="swap" title={t("Buy and sell")}>
            <p>{t("Pick a coin, type an amount and press the button. You see what you'll get before you sign, and the least you'll accept. If the price moves past your limit while the transaction is on its way, it simply doesn't go through.")}</p>
            <ul className="dc-list">
              <li><Ic n="check" /><span>{t("Buying with OKB is one transaction.")}</span></li>
              <li><Ic n="check" /><span>{t("Selling, or buying with USDC, needs a one-time approval for that coin first. After that it's a free signature each time.")}</span></li>
              <li><Ic n="check" /><span>{t("Trades go through Uniswap's own router. TURRET never holds your coins.")}</span></li>
            </ul>
            <p>{t("“Graduated” is a badge a coin gets when its market cap first reaches about $60K. Nothing moves and nothing changes; it's a milestone, shown as a progress bar until then.")}</p>
          </Sec>

          <Sec id="guard" icon="shield" title="TURRET Guard">
            <p className="dc-lead">{t("Guard is an optional extra. It places a trade for you when a coin reaches the market cap you chose, so you don't have to watch the chart.")}</p>
            <table className="dc-table">
              <tbody>
                <tr><th>{t("Take profit")}</th><td>{t("Sell some of your coin when it climbs to your target.")}</td></tr>
                <tr><th>{t("Stop loss")}</th><td>{t("Sell if it falls to a level you set, to keep what's left.")}</td></tr>
                <tr><th>{t("Both")}</th><td>{t("A take-profit and a stop on the same coins. When one runs, the other is void automatically.")}</td></tr>
                <tr><th>{t("Buy the dip")}</th><td>{t("Buy with WOKB or USDC when the coin drops to your price.")}</td></tr>
              </tbody>
            </table>
            <p>{t("How it stays safe: you sign a message that names the coin, the amount, the least you must get back and an end date. Your coins stay in your wallet until the moment the order runs. The Guard contract checks every one of those limits on chain, so the order can only ever do what you signed. Cancel any time, free.")}</p>
            <p>{t("What it can't promise: a fast-moving price can jump past your level, and a stop loss sells into a falling market, so you may get less than the trigger price (never less than the minimum you signed; below that, the order waits). Orders are private until they run.")}</p>
            <p className="v-hint"><Ic n="info" />{t("Guard takes {x}% of an order, only when it runs. Placing and cancelling are free.", { x: fee })}{guard?.enabled ? ` ${t("Per order: {a} to {b} OKB, or {c} to {d} USDC. Up to {n} open orders per wallet, each open for at most {days} days.", { a: units(guard.minOrder.okb, 18), b: units(guard.maxOrder.okb, 18), c: units(guard.minOrder.usdc, 6), d: units(guard.maxOrder.usdc, 6).toLocaleString("en-US"), n: guard.maxOpenPerWallet, days: guard.maxDays })}` : ""}</p>
          </Sec>

          <Sec id="boost" icon="bolt" title={t("Boost")}>
            <p>{t("A boost puts a coin at the front of the coin list for a few hours. Creators, or anyone who likes the coin, can pay for one in OKB on the My coins page. If every place is taken, the boost waits in line and starts by itself.")}</p>
            <p>{t("A boost changes where a coin is shown, nothing else. It doesn't touch the price, the pool or the tax, and it can't be refunded once paid.")}</p>
          </Sec>

          <Sec id="watch" icon="bell" title={t("Watchlist and alerts")}>
            <p>{t("Tap the star on any coin to keep it on your Watchlist. Add an alert and this browser tells you when the coin's market cap goes above or below a number you choose. It's saved on your device only, so it works without an account, and alerts ring while TURRET is open in a tab.")}</p>
            <p>{t("An alert only tells you. If you want the trade itself to happen while you're away, use Guard.")}</p>
          </Sec>

          <Sec id="costs" icon="scale" title={t("What it costs")}>
            <table className="dc-table">
              <tbody>
                <tr><th>{t("Launching a coin")}</th><td>{t("Free. You pay the network gas.")}</td></tr>
                <tr><th>{t("Trading")}</th><td>{t("The coin's own tax (1%, 3% or 5%) and the network gas. No extra TURRET fee on top.")}</td></tr>
                <tr><th>{t("Claiming")}</th><td>{t("Free. You pay the network gas.")}</td></tr>
                <tr><th>TURRET Guard</th><td>{t("{x}% of an order, only when it runs.", { x: fee })}</td></tr>
                <tr><th>{t("Boost")}</th><td>{t("A fixed OKB price per plan, shown before you pay.")}</td></tr>
              </tbody>
            </table>
            <p>{t("Gas on X Layer is paid in OKB and is usually a small fraction of a cent.")}</p>
          </Sec>

          <Sec id="contracts" icon="link" title={t("Contracts")}>
            <p>{t("Everything TURRET does is done by these contracts on X Layer (chain 196). You can read them on the explorer.")}</p>
            <ul className="dc-contracts">
              {rows.filter((r) => r[1]).map(([label, a]) => (
                <li key={label}><span>{label}</span><a className="mono" href={`${XL.explorer}/address/${a}`} target="_blank" rel="noreferrer">{a}</a><Copy text={a!} label={t("Copy address")} /></li>
              ))}
            </ul>
          </Sec>

          <Sec id="faq" icon="info" title={t("Good to know")}>
            <QA q={t("Can a creator take the liquidity out?")}><p>{t("No. The pool's liquidity is placed by the launch contract and there is no function to remove it. That is true for every coin here.")}</p></QA>
            <QA q={t("Can the tax be raised after launch?")}><p>{t("No. The tax and the way it's split are written at launch and nothing can change them, not the creator and not TURRET.")}</p></QA>
            <QA q={t("Do I have to use Guard?")}><p>{t("No. It's an extra for people who want it. Launching, buying and selling work exactly the same without it.")}</p></QA>
            <QA q={t("Why does my first sell ask for an approval?")}><p>{t("To sell, the router has to be allowed to move that coin. You approve once per coin through Permit2, a shared contract from Uniswap; after that each sell is a signature plus the trade.")}</p></QA>
            <QA q={t("Does a coin's price only go up?")}><p>{t("No. These are freely traded coins and most are very small. Prices move fast in both directions and a coin can lose most of its value. Only use money you can afford to lose.")}</p></QA>
            <QA q={t("Who runs TURRET?")}><p>{t("TURRET is an independent project built on X Layer and Uniswap v4. It isn't run by OKX or Uniswap Labs.")}</p></QA>
          </Sec>
        </div>
      </div>
    </>
  );
}
