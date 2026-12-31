"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Hex } from "viem";
import { useApi, useNow } from "@/lib/app/api";
import { erc20Abi, hookAbi, XL } from "@/lib/app/chain";
import { ago, bps, dateTime, price as fmtPrice, quoteAmount, quoteDecimals, short, tokens as fmtTokens, units, usd } from "@/lib/app/format";
import { useT, type TFn } from "@/lib/app/i18n";
import { OFFICIAL_COIN, standingOf } from "@/lib/app/official";
import { useTone } from "@/lib/app/tone";
import type { Candle, Coin, CoinDetail, GuardFill, Holder, ScanResult, Stats, Trade } from "@/lib/app/types";
import { watch } from "@/lib/app/watch";
import { vars } from "@/lib/dom";
import { Chart, toBars, type Bar } from "../Chart";
import { CoinTags, coinHref, Standing, useFresh, WatchStar } from "../coinbits";
import { GuardForm } from "../GuardForm";
import { Ic } from "../icons";
import { Ticket } from "../Ticket";
import { toast } from "../toast";
import { Addr, Btn, Chip, CoinImg, Copy, Empty, Modal, Panel, Pct, QuoteLogo, Seg, Sk, Stat, Switch, Tabs, Tick, TxLink } from "../ui";
import { useTx, useWallet, xlayer } from "../wallet";

const TFS: [number, string][] = [[60, "1m"], [300, "5m"], [900, "15m"], [3600, "1h"], [14400, "4h"], [86400, "1d"]];

function AlertModal({ c, open, onClose }: { c: Coin; open: boolean; onClose: () => void }) {
  const t = useT();
  const [side, setSide] = useState<"above" | "below">("above");
  const [text, setText] = useState("");
  const n = Number(text.replace(/[$,\s]/g, ""));
  const save = () => {
    if (!(n > 0)) return;
    watch.addAlert({ coin: c.address, symbol: c.symbol, side, mcapUsd: n });
    if (typeof Notification !== "undefined" && Notification.permission === "default") void Notification.requestPermission();
    toast({ kind: "ok", title: t("Alert saved"), text: t("We'll tell you while TURRET is open in this browser.") });
    setText("");
    onClose();
  };
  return (
    <Modal open={open} onClose={onClose} title={t("Tell me when ${s} moves", { s: c.symbol })} width={400}>
      <Seg grow label={t("Direction")} value={side} onChange={setSide} items={[{ value: "above", label: t("Goes above") }, { value: "below", label: t("Falls below") }]} />
      <div className="tk-amount">
        <div className="tk-amount-top"><span>{t("Market cap")}</span><span>{t("Now")} <b className="mono">{usd(c.mcapUsd)}</b></span></div>
        <div className="tk-amount-row"><input inputMode="decimal" placeholder={String(Math.round(c.mcapUsd * (side === "above" ? 2 : 0.7)))} aria-label={t("Market cap")} value={text} onChange={(e) => { if (/^\d*[.,]?\d*$/.test(e.target.value)) setText(e.target.value); }} /><span className="tk-unit">USD</span></div>
      </div>
      <p className="v-hint"><Ic n="bell" />{t("Alerts live in this browser only. For an order that acts by itself, even when you're away, use Guard.")}</p>
      <Btn kind="ink" size="l" block disabled={!(n > 0)} onClick={save}>{t("Save alert")}</Btn>
    </Modal>
  );
}

/** What this wallet holds of the coin, and anything it can claim. */
function Mine({ detail, okb }: { detail: CoinDetail; okb: number }) {
  const t = useT();
  const { pub, address, d } = useWallet();
  const tx = useTx();
  const c = detail.coin;
  const [mine, setMine] = useState<{ bal: bigint; owed: bigint } | null>(null);
  const now = useNow(10);
  useEffect(() => {
    if (!address) return setMine(null);
    let on = true;
    void Promise.all([
      pub.readContract({ abi: erc20Abi, address: c.address, functionName: "balanceOf", args: [address] }),
      c.dividend ? pub.readContract({ abi: erc20Abi, address: c.address, functionName: "dividendOf", args: [address] }).catch(() => 0n) : Promise.resolve(0n),
    ]).then(([bal, owed]) => { if (on) setMine({ bal, owed }); }).catch(() => { /* keep the last numbers */ });
    return () => { on = false; };
  }, [pub, address, c.address, c.dividend, now, tx.step]);
  if (!address) return null;
  const isCreator = address.toLowerCase() === c.creator.toLowerCase();
  const fees = isCreator && detail.unclaimed.creatorFees ? BigInt(detail.unclaimed.creatorFees) : 0n;
  if (!mine || (mine.bal === 0n && mine.owed === 0n && !isCreator)) return null;
  const k = c.quoteSymbol === "USDC" ? 1 : okb;
  const dec = quoteDecimals(c.quote);
  const claim = (fn: "claimDividends" | "claimCreatorFees", title: string) =>
    tx.run(title, (cl) => cl.writeContract({ account: cl.account!, chain: xlayer, abi: hookAbi, address: d.hook, functionName: fn, args: [c.address] }), t("It's in your wallet"));
  return (
    <Panel icon="wallet" title={t("Yours")}>
      <dl className="v-kv">
        <div><dt>{t("You hold")}</dt><dd>{fmtTokens(mine.bal)} {c.symbol} <span className="v-mute">· {usd(units(mine.bal, 18) * c.priceUsd)}</span></dd></div>
        {c.dividend ? <div><dt>{t("Your share of the tax")}</dt><dd className="v-up">{quoteAmount(mine.owed, c.quote)} <span className="v-mute">· {usd(units(mine.owed, dec) * k)}</span></dd></div> : null}
        {isCreator ? <div><dt>{t("Your creator tax")}</dt><dd className="v-up">{quoteAmount(fees, c.quote)} <span className="v-mute">· {usd(units(fees, dec) * k)}</span></dd></div> : null}
      </dl>
      <div className="cp-claims">
        {c.dividend ? <Btn kind="buy" size="s" icon="gift" step={tx.step} disabled={mine.owed === 0n} onClick={() => void claim("claimDividends", t("Claim your share"))}>{t("Claim your share")}</Btn> : null}
        {isCreator ? <Btn kind="terra" size="s" icon="coins" step={tx.step} disabled={fees === 0n} onClick={() => void claim("claimCreatorFees", t("Claim creator tax"))}>{t("Claim creator tax")}</Btn> : null}
        {isCreator ? <Btn kind="line" size="s" icon="edit" href="/app/creators">{t("Manage")}</Btn> : null}
      </div>
    </Panel>
  );
}

function TradesTab({ c, okb }: { c: Coin; okb: number }) {
  const t = useT();
  const now = useNow(1);
  const { data } = useApi<Trade[]>(`/coins/${c.address}/trades?limit=60`, 4000);
  const fresh = useFresh((data ?? []).map((x) => x.id));
  const k = c.quoteSymbol === "USDC" ? 1 : okb;
  const dec = quoteDecimals(c.quote);
  if (!data) return <Sk h={220} r={8} />;
  if (data.length === 0) return <Empty icon="swap" title={t("No trades yet. Be the first one in.")} />;
  return (
    <div className="v-scroll">
      <table className="v-table">
        <thead><tr><th>{t("When")}</th><th>{t("Side")}</th><th className="n">${c.symbol}</th><th className="n">{c.quoteSymbol}</th><th className="n">{t("Value")}</th><th className="n">{t("Price")}</th><th>{t("Wallet")}</th><th /></tr></thead>
        <tbody>
          {data.map((x) => (
            <tr key={x.id} data-new={fresh(x.id) || undefined}>
              <td className="mono v-mute">{now ? ago(x.timestamp, now) : "–"}</td>
              <td><Chip tone={x.isBuy ? "up" : "down"}>{x.isBuy ? t("Buy") : t("Sell")}</Chip>{x.firstBuy ? <> <Chip tone="gold">{t("First buy")}</Chip></> : null}</td>
              <td className="n">{fmtTokens(x.tokenAmount)}</td>
              <td className="n">{quoteAmount(x.quoteAmount, c.quote, false)}</td>
              <td className="n">{usd(units(x.quoteAmount, dec) * k)}</td>
              <td className="n">{fmtPrice((Number(x.priceE18) / 1e18 / 10 ** dec) * k)}</td>
              <td><Addr a={x.trader} /></td>
              <td><TxLink hash={x.txHash} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function HoldersTab({ c }: { c: Coin }) {
  const t = useT();
  const { data } = useApi<Holder[]>(`/coins/${c.address}/holders`, 15000);
  const TAG: Record<NonNullable<Holder["tag"]>, string> = { creator: t("Creator"), burned: t("Burned"), pool: t("Trading pool"), contract: t("Contract") };
  if (!data) return <Sk h={220} r={8} />;
  if (data.length === 0) return <Empty icon="user" title={t("No holders yet")} />;
  return (
    <div className="v-scroll">
      <table className="v-table">
        <thead><tr><th>#</th><th>{t("Holder")}</th><th>{t("Share of supply")}</th><th className="n">${c.symbol}</th>{c.dividend ? <th className="n">{t("Waiting to be claimed")}</th> : null}</tr></thead>
        <tbody>
          {data.map((h, i) => (
            <tr key={h.address}>
              <td className="mono v-mute">{i + 1}</td>
              <td><Addr a={h.address} />{h.tag ? <> <Chip tone={h.tag === "creator" ? "terra" : h.tag === "burned" ? "gold" : undefined}>{TAG[h.tag]}</Chip></> : null}</td>
              <td><span className="cp-share"><i style={{ transform: `scaleX(${Math.min(1, h.share / 100)})` }} /><b className="mono">{h.share.toFixed(2)}%</b></span></td>
              <td className="n">{fmtTokens(h.balance)}</td>
              {c.dividend ? <td className="n">{h.dividendOwed ? quoteAmount(h.dividendOwed, c.quote) : "–"}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TaxTab({ detail, okb }: { detail: CoinDetail; okb: number }) {
  const t = useT();
  const c = detail.coin;
  const k = c.quoteSymbol === "USDC" ? 1 : okb;
  const dec = quoteDecimals(c.quote);
  const platform = c.platformBps / 100;
  const rest = 100 - platform;
  const holders = c.dividend ? (rest * c.holderBps) / 10_000 : 0;
  const burn = c.dividend ? (rest * c.burnBps) / 10_000 : 0;
  const creator = rest - holders - burn;
  const parts: [string, number, string, string, string][] = [
    [t("Creator"), creator, "terra", c.creatorEarned, t("Claimed whenever the creator likes.")],
    [t("Holders"), holders, "up", c.holdersEarned, t("Shared by everyone who holds the coin, by how much they hold.")],
    [t("Buy back and burn"), burn, "gold", c.burnEarned, t("Buys the coin back and destroys it.")],
    [t("TURRET"), platform, "ink", c.platformEarned, t("Runs the platform.")],
  ];
  return (
    <div className="cp-tax">
      <p className="cp-tax-lead">{t("Every buy and every sell pays a {x} tax in {q}. The coin itself is never taxed, minted or frozen. This split was set at launch and nobody can change it.", { x: bps(c.taxBps), q: c.quoteSymbol })}</p>
      <div className="cp-split" role="img" aria-label={t("How the tax is split")}>
        {parts.filter((p) => p[1] > 0).map(([name, share, tone]) => <i key={name} data-tone={tone} style={{ flexGrow: share }} />)}
      </div>
      <ul className="cp-parts">
        {parts.map(([name, share, tone, earned, note]) => (
          <li key={name} data-off={share === 0 || undefined}>
            <span className="cp-dot" data-tone={tone} />
            <span><b>{name}</b><small>{note}</small></span>
            <span className="mono">{share.toFixed(share % 1 ? 1 : 0)}%</span>
            <span className="mono">{usd(units(earned, dec) * k)}<small>{t("so far")}</small></span>
          </li>
        ))}
      </ul>
      {c.dividend && (detail.unclaimed.holderReserve || detail.unclaimed.burnReserve) ? (
        <dl className="v-kv cp-reserve">
          <div><dt>{t("Waiting for holders to claim")}</dt><dd>{quoteAmount(detail.unclaimed.holderReserve, c.quote)}</dd></div>
          <div><dt>{t("Waiting for the next buy back")}</dt><dd>{quoteAmount(detail.unclaimed.burnReserve, c.quote)}</dd></div>
          <div><dt>{t("Coins burned so far")}</dt><dd>{fmtTokens(c.tokensBurned)} {c.symbol}</dd></div>
        </dl>
      ) : null}
    </div>
  );
}

const STATUS: Record<string, [(t: TFn) => string, "up" | "gold" | undefined, "check" | "info" | "eye"]> = {
  pass: [(t) => t("Looks fine"), "up", "check"], warn: [(t) => t("Worth a look"), "gold", "eye"], unknown: [(t) => t("Couldn't check"), undefined, "info"], info: [(t) => t("Good to know"), undefined, "info"],
};

function SafetyTab({ c }: { c: Coin }) {
  const t = useT();
  const { data, error } = useApi<ScanResult>(`/scan/${c.address}`);
  if (error) return <Empty icon="info" title={t("The check didn't finish")} text={t("Give it a minute and open this tab again.")} />;
  if (!data) return <div className="cp-scan"><p className="v-hint"><i className="v-spin" />{t("Reading the contract, the pool and the holders…")}</p><Sk h={180} r={8} /></div>;
  return (
    <div className="cp-scan">
      <div className="v-row">
        {data.turret ? <Chip tone="ink" icon="check">{t("Launched on TURRET: the code is ours and the same for every coin")}</Chip> : null}
        <Chip tone="up">{t("{n} look fine", { n: data.summary.pass })}</Chip>
        <Chip tone="gold">{t("{n} worth a look", { n: data.summary.warn })}</Chip>
        <Chip>{t("{n} couldn't be checked", { n: data.summary.unknown })}</Chip>
      </div>
      <ul className="cp-checks">
        {data.checks.map((k) => {
          const [label, tone, icon] = STATUS[k.status] ?? STATUS.info!;
          return (
            <li key={k.id} data-status={k.status}>
              <span className="cp-check-ic"><Ic n={icon} /></span>
              <span><b>{k.title}</b><small>{k.detail}</small></span>
              <Chip tone={tone}>{label(t)}</Chip>
            </li>
          );
        })}
      </ul>
      <p className="v-hint"><Ic n="info" />{t("A check can only show what is there. “Couldn't check” means we don't know, not that something is wrong. Always decide for yourself.")}</p>
    </div>
  );
}

function AboutTab({ c }: { c: Coin }) {
  const t = useT();
  return (
    <div className="cp-about">
      <p>{c.description || t("The creator hasn't written anything about this coin yet.")}</p>
      <dl className="v-kv">
        <div><dt>{t("Contract")}</dt><dd><Addr a={c.address} head={8} tail={6} /></dd></div>
        <div><dt>{t("Creator")}</dt><dd><Addr a={c.creator} /></dd></div>
        <div><dt>{t("Launched")}</dt><dd>{dateTime(c.createdAt)}</dd></div>
        <div><dt>{t("Paired with")}</dt><dd><span className="v-row" style={{ justifyContent: "flex-end", gap: 5 }}><QuoteLogo symbol={c.quoteSymbol} />{c.quoteSymbol}</span></dd></div>
        <div><dt>{t("Starting market cap")}</dt><dd>{quoteAmount(c.startMcap, c.quote)}</dd></div>
        <div><dt>{t("Creator's first buy")}</dt><dd>{c.firstBuy === "0" ? t("None") : quoteAmount(c.firstBuy, c.quote)}</dd></div>
        <div><dt>{t("Supply")}</dt><dd>1,000,000,000</dd></div>
        <div><dt>{t("Liquidity")}</dt><dd>{t("Locked for good")}</dd></div>
        <div><dt>{t("First 2 minutes limit")}</dt><dd>{c.antiSnipe ? t("On") : t("Off")}</dd></div>
      </dl>
      <div className="v-row">
        <a className="v-btn" data-kind="line" data-size="s" href={`${XL.explorer}/token/${c.address}`} target="_blank" rel="noreferrer"><img src="/assets/logos/oklink.png" alt="" width={15} height={15} /><span>OKLink</span></a>
        <a className="v-btn" data-kind="line" data-size="s" href={`https://www.geckoterminal.com/x-layer/tokens/${c.address}`} target="_blank" rel="noreferrer"><img src="/assets/logos/geckoterminal.png" alt="" width={15} height={15} /><span>GeckoTerminal</span></a>
      </div>
    </div>
  );
}

function AutoTab({ c }: { c: Coin }) {
  const t = useT();
  const now = useNow(5);
  const { data } = useApi<GuardFill[]>(`/guard/fills?coin=${c.address}&limit=20`, 12000);
  const KIND: Record<GuardFill["kind"], [string, "up" | "sky" | "down"]> = { dip: [t("Bought the dip"), "sky"], profit: [t("Took profit"), "up"], stop: [t("Stop loss"), "down"] };
  if (!data) return <Sk h={160} r={8} />;
  if (data.length === 0) return <Empty icon="shield" title={t("No automatic order has run on this coin yet")} text={t("Open orders are private: only the wallet that placed them can see them.")} />;
  return (
    <div className="v-scroll">
      <table className="v-table">
        <thead><tr><th>{t("When")}</th><th>{t("Order")}</th><th className="n">{t("Value")}</th><th>{t("Wallet")}</th><th /></tr></thead>
        <tbody>{data.map((f) => (
          <tr key={f.id}><td className="mono v-mute">{now ? ago(f.timestamp, now) : "–"}</td><td><Chip tone={KIND[f.kind][1]}>{KIND[f.kind][0]}</Chip></td><td className="n">{usd(f.valueUsd)}</td><td><Addr a={f.wallet} /></td><td><TxLink hash={f.txHash} /></td></tr>
        ))}</tbody>
      </table>
    </div>
  );
}

export function CoinPage({ address }: { address: string }) {
  const t = useT();
  const now = useNow(1);
  const ok = /^0x[0-9a-fA-F]{40}$/.test(address);
  const { data: detail, error } = useApi<CoinDetail>(ok ? `/coins/${address}` : null, 5000);
  const { data: stats } = useApi<Stats>("/stats", 20000);
  const [tf, setTf] = useState(300);
  const [mcap, setMcap] = useState(true);
  const [log, setLog] = useState(false);
  const [hover, setHover] = useState<Bar | null>(null);
  const [box, setBox] = useState<"now" | "auto">("now");
  const [tab, setTab] = useState<"trades" | "holders" | "tax" | "safety" | "auto" | "about">("trades");
  const [alert, setAlert] = useState(false);
  const { data: candles } = useApi<Candle[]>(detail ? `/coins/${address}/candles?tf=${tf}&n=300` : null, 5000);
  const okb = stats?.okbUsd ?? 0;
  const c = detail?.coin;
  const dec = c ? quoteDecimals(c.quote) : 18;
  const k = c ? (c.quoteSymbol === "USDC" ? 1 : okb) : 0;
  const bars = useMemo(() => (candles && c ? toBars(candles, k / 10 ** dec, mcap, k / 10 ** dec) : []), [candles, c, k, dec, mcap]);

  const tone = useTone(c?.image);
  useEffect(() => { if (c) document.title = `${c.name} ($${c.symbol}) · TURRET`; }, [c?.name, c?.symbol]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!ok || (error && !detail)) {
    return (
      <Empty icon="search" title={t("We couldn't find that one. Want to launch it first?")} text={t("The address may be mistyped, or the coin wasn't launched on TURRET.")}>
        <Btn kind="terra" icon="launch" href="/app/launch">{t("Launch a coin")}</Btn>
        <Btn kind="line" href="/app/coins">{t("See every coin")}</Btn>
      </Empty>
    );
  }
  if (!c || !detail) return <div className="cp"><Sk h={76} r={10} /><Sk h={74} r={10} /><Sk h={460} r={10} /></div>;

  const last = bars[bars.length - 1];
  const shown = hover ?? last;
  const links = Object.entries(c.links ?? {}).filter(([, v]) => typeof v === "string" && /^https:\/\//.test(v));
  return (
    <div className="cp" style={vars({ "--c": tone })}>
      <header className="cp-head">
        <CoinImg src={c.image} size={92} />
        <div className="cp-id">
          <div className="cp-name"><h1>{c.name}</h1><span className="mono">${c.symbol}</span><Standing c={c} /><CoinTags c={c} max={6} /></div>
          <div className="cp-sub">
            <span className="mono">{short(c.address, 8, 6)}<Copy text={c.address} label={t("Copy the contract address")} /></span>
            <span>{t("by")} <Addr a={c.creator} /></span>
            <span className="mono">{now ? t("{x} ago", { x: ago(c.createdAt, now) }) : ""}</span>
            {links.map(([kind, href]) => (
              <a key={kind} className="cp-link" href={href} target="_blank" rel="noreferrer nofollow" aria-label={kind}><Ic n={kind === "x" ? "xcom" : kind === "telegram" ? "telegram" : "globe"} /></a>
            ))}
          </div>
        </div>
        <div className="cp-acts">
          <WatchStar coin={c.address} />
          <Btn kind="line" size="s" icon="bell" onClick={() => setAlert(true)}>{t("Alert")}</Btn>
          <Btn kind="line" size="s" icon="link" onClick={() => { void navigator.clipboard?.writeText(location.href).then(() => toast({ kind: "ok", title: t("Link copied") })); }}>{t("Share")}</Btn>
          <Btn kind="line" size="s" icon="image" href={`/app/kit/${c.address}`}>{t("Launch Kit")}</Btn>
        </div>
      </header>

      {standingOf(c) === "other" && OFFICIAL_COIN ? (
        <p className="v-note v-note--warn cp-other"><span>{t("This coin is not TURRET's own. The official one is")} <Link href={coinHref({ address: OFFICIAL_COIN })}>$TURRET <span className="mono">{short(OFFICIAL_COIN, 6, 6)}</span></Link></span></p>
      ) : null}

      <dl className="v-stats">
        <Stat label={t("Market cap")} value={<Tick v={c.mcapUsd}>{usd(c.mcapUsd)}</Tick>} sub={<Pct v={c.change24h} />} />
        <Stat label={t("Price")} value={<Tick v={c.priceUsd}>{fmtPrice(c.priceUsd)}</Tick>} sub={`${t("Top")} ${fmtPrice((Number(c.athPriceE18) / 1e18 / 10 ** dec) * k)}`} />
        <Stat label={t("24h volume")} value={usd(c.volume24hUsd)} sub={t("{n} trades", { n: c.trades24h.toLocaleString("en-US") })} />
        <Stat label={t("Holders")} value={c.holders.toLocaleString("en-US")} sub={t("{b} buys · {s} sells", { b: c.buys, s: c.sells })} />
        <Stat label={t("Tax paid out")} tone="terra" value={usd(units(c.taxTotal, dec) * k)} sub={t("{x} on every trade", { x: bps(c.taxBps) })} />
        <Stat label={c.graduated ? t("Graduated") : t("To Graduated")} tone={c.graduated ? "up" : undefined} tip={t("A coin is marked Graduated when its market cap first reaches about $60K. It is only a badge: nothing moves, nothing unlocks, trading stays the same.")}
          value={c.graduated ? <Ic n="check" /> : `${c.progress.toFixed(0)}%`} sub={c.graduated ? undefined : <span className="v-bar"><i style={{ transform: `scaleX(${c.progress / 100})` }} /></span>} />
      </dl>

      <div className="cp-grid">
        <div className="cp-left">
          <section className="v-panel cp-chartbox">
            <header className="cp-chart-top">
              <Seg size="s" label={t("Candle size")} value={tf} onChange={setTf} items={TFS.map(([v, l]) => ({ value: v, label: l }))} />
              <Seg size="s" label={t("Show")} value={mcap ? "m" : "p"} onChange={(v) => setMcap(v === "m")} items={[{ value: "m", label: t("Market cap") }, { value: "p", label: t("Price") }]} />
              <label className="cp-log"><Switch on={log} onChange={setLog} label={t("Log scale")} />{t("Log")}</label>
              {shown ? (
                <span className="cp-ohlc mono">
                  <span>O {mcap ? usd(shown.o) : fmtPrice(shown.o)}</span><span>H {mcap ? usd(shown.h) : fmtPrice(shown.h)}</span>
                  <span>L {mcap ? usd(shown.l) : fmtPrice(shown.l)}</span><span className={shown.c >= shown.o ? "v-up" : "v-down"}>C {mcap ? usd(shown.c) : fmtPrice(shown.c)}</span>
                </span>
              ) : null}
            </header>
            {bars.length ? <Chart bars={bars} tf={tf} mcap={mcap} log={log} onHover={setHover} /> : <div className="v-chart"><Sk h={380} r={0} /></div>}
          </section>
          <section className="v-panel">
            <div className="cp-tabs">
              <Tabs label={t("About this coin")} value={tab} onChange={setTab} items={[
                { value: "trades", label: t("Trades"), count: c.trades }, { value: "holders", label: t("Holders"), count: c.holders }, { value: "tax", label: t("Where the tax goes") },
                { value: "safety", label: t("Safety check") }, { value: "auto", label: t("Auto orders") }, { value: "about", label: t("About") },
              ]} />
            </div>
            <div className="cp-tabbody" data-pad={tab === "tax" || tab === "safety" || tab === "about" || undefined}>
              {tab === "trades" ? <TradesTab c={c} okb={okb} /> : tab === "holders" ? <HoldersTab c={c} /> : tab === "tax" ? <TaxTab detail={detail} okb={okb} />
                : tab === "safety" ? <SafetyTab c={c} /> : tab === "auto" ? <AutoTab c={c} /> : <AboutTab c={c} />}
            </div>
          </section>
        </div>
        <aside className="cp-right">
          <section className="v-panel cp-trade">
            <div className="cp-boxtabs" role="tablist" aria-label={t("How to trade")}>
              <button type="button" role="tab" aria-selected={box === "now"} onClick={() => setBox("now")}><Ic n="swap" />{t("Trade now")}</button>
              <button type="button" role="tab" aria-selected={box === "auto"} onClick={() => setBox("auto")}><Ic n="shield" />{t("Auto with Guard")}</button>
            </div>
            {box === "now" ? <Ticket c={c} okbUsd={okb} /> : <GuardForm c={c} okbUsd={okb} />}
          </section>
          <Mine detail={detail} okb={okb} />
          <Panel icon="coins" title={t("Where the tax goes")} right={<button type="button" onClick={() => setTab("tax")}>{t("Details")}</button>}>
            <MiniSplit c={c} />
          </Panel>
        </aside>
      </div>
      <AlertModal c={c} open={alert} onClose={() => setAlert(false)} />
    </div>
  );
}

function MiniSplit({ c }: { c: Coin }) {
  const t = useT();
  const platform = c.platformBps / 100;
  const rest = 100 - platform;
  const holders = c.dividend ? (rest * c.holderBps) / 10_000 : 0;
  const burn = c.dividend ? (rest * c.burnBps) / 10_000 : 0;
  const rows: [string, number, string][] = [[t("Creator"), rest - holders - burn, "terra"], [t("Holders"), holders, "up"], [t("Buy back and burn"), burn, "gold"], [t("TURRET"), platform, "ink"]];
  return (
    <div className="cp-mini">
      <div className="cp-split">{rows.filter((r) => r[1] > 0).map(([n, s, tone]) => <i key={n} data-tone={tone} style={{ flexGrow: s }} />)}</div>
      <ul>{rows.filter((r) => r[1] > 0).map(([n, s, tone]) => <li key={n}><span className="cp-dot" data-tone={tone} />{n}<b className="mono">{s.toFixed(s % 1 ? 1 : 0)}%</b></li>)}</ul>
    </div>
  );
}
