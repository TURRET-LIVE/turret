"use client";
import { useEffect, useMemo, useState } from "react";
import { formatUnits, maxUint256, parseUnits, type Hex } from "viem";
import { api, refresh, useApi, useNow } from "@/lib/app/api";
import { CHAIN_ID, erc20Abi, XL } from "@/lib/app/chain";
import { amount as fmtAmount, isNative, quoteDecimals, tokens as fmtTokens, units, usd } from "@/lib/app/format";
import { GUARD_SUPPLY, guardOut, guardPayToken, guardTypedData, marketCapOf, minOutAt, sqrtPriceAt, type GuardPool, type GuardTerms } from "@/lib/app/guard";
import { newNonce, readPool, wokbAbi } from "@/lib/app/guardx";
import { useT } from "@/lib/app/i18n";
import type { Coin, GuardConfig } from "@/lib/app/types";
import type { Aim } from "./Area";
import { Ic } from "./icons";
import { parseAmount, trim, useBalances } from "./Ticket";
import { toast } from "./toast";
import { Btn, CoinImg, QuoteLogo, Seg, Tip } from "./ui";
import { errorText, useTx, useWallet, xlayer } from "./wallet";

type Kind = "dip" | "profit" | "stop" | "both";
type One = "dip" | "profit" | "stop";
const QUICK: Record<One, [string, number][]> = {
  dip: [["−20%", 0.8], ["−35%", 0.65], ["−50%", 0.5]],
  profit: [["1.5x", 1.5], ["2x", 2], ["3x", 3], ["5x", 5]],
  stop: [["−15%", 0.85], ["−25%", 0.75], ["−40%", 0.6]],
};

/**
 * Places an automatic order. The wallet signs one free message per order; the coins stay in the wallet until the
 * order runs. Used on the coin page (Auto tab) and on the Guard page.
 */
export function GuardForm({ c, okbUsd, onPlaced, onAim }: { c: Coin; okbUsd: number; onPlaced?: () => void; onAim?: (aims: Aim[]) => void }) {
  const t = useT();
  const w = useWallet();
  const { pub, address } = w;
  const tx = useTx();
  const now = useNow(8);
  const { data: cfg } = useApi<GuardConfig>("/guard/config", 20000);
  const [kind, setKind] = useState<Kind>("profit");
  const [text, setText] = useState("");
  const [target, setTarget] = useState("");
  const [stopAt, setStopAt] = useState("");
  const [days, setDays] = useState(7);
  const [slack, setSlack] = useState(2000);
  const [pool, setPool] = useState<GuardPool | null>(null);
  const [stage, setStage] = useState<"" | "wrap" | "approve" | "sign">("");

  const native = isNative(c.quote);
  const qDec = quoteDecimals(c.quote);
  const usdPerQuote = native ? okbUsd : 1;
  const isBuy = kind === "dip";
  const inDec = isBuy ? qDec : 18;
  const payToken = cfg?.enabled ? guardPayToken(c.quote, cfg.wokb) : null;
  const paySymbol = native ? "WOKB" : "USDC";
  const { bal, reload } = useBalances(c, native && payToken ? payToken : undefined);
  const have = bal ? (isBuy ? (native ? bal.extra : bal.quote) : bal.token) : null;
  const amountIn = useMemo(() => parseAmount(text, inDec), [text, inDec]);

  useEffect(() => {
    let on = true;
    void readPool(pub, c).then((p) => { if (on) setPool(p); }).catch(() => { /* keep the last price */ });
    return () => { on = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub, c.poolId, now]);

  const cur = pool ? marketCapOf(pool.sqrtP, pool.coinIs0) : null;
  const curUsd = cur === null ? 0 : units(cur, qDec) * usdPerQuote;
  /** "$25000" typed by a person -> market cap in the pair coin's own units. */
  const toQuote = (s: string): bigint => {
    const n = Number(s.replace(/[$,\s]/g, ""));
    if (!Number.isFinite(n) || n <= 0 || usdPerQuote <= 0) return 0n;
    try {
      return parseUnits((n / usdPerQuote).toFixed(qDec === 6 ? 6 : 10) as `${number}`, qDec);
    } catch {
      return 0n;
    }
  };
  const tq = toQuote(target);
  const sq = toQuote(stopAt);
  const first: One = kind === "both" ? "profit" : kind;

  // the chart next to the form draws a line at each of these
  useEffect(() => {
    if (!onAim) return;
    const num = (s: string) => Number(s.replace(",", "."));
    const list: Aim[] = [{ v: num(target), tone: first === "profit" ? "up" : first === "stop" ? "down" : "sky" }];
    if (kind === "both") list.push({ v: num(stopAt), tone: "down" });
    onAim(list.filter((a) => a.v > 0));
  }, [onAim, target, stopAt, kind, first]);

  const outAt = (k: One, mcap: bigint) => (pool && mcap > 0n && amountIn > 0n && cfg?.enabled ? guardOut({ ...pool, sqrtP: sqrtPriceAt(mcap, pool.coinIs0) }, k === "dip", amountIn, cfg.feeBps) : null);
  const build = (k: One, mcap: bigint, nonce: bigint): GuardTerms => ({
    coin: c.address,
    tokenIn: k === "dip" ? payToken! : c.address,
    amountIn,
    minOut: minOutAt(pool!, mcap, k === "dip", amountIn, cfg!.feeBps, k === "stop" ? slack : 100),
    stopMarketCap: k === "stop" ? mcap : 0n,
    feeBps: cfg!.feeBps,
    nonce,
    deadline: BigInt(Math.floor(Date.now() / 1000) + days * 86_400),
  });

  // ---- what stops the order, said plainly
  const minV = cfg?.enabled ? BigInt(native ? cfg.minOrder.okb : cfg.minOrder.usdc) : 0n;
  const maxV = cfg?.enabled ? BigInt(native ? cfg.maxOrder.okb : cfg.maxOrder.usdc) : 0n;
  const valueOf = (k: One, mcap: bigint) => (!pool || !cfg?.enabled || amountIn === 0n || mcap === 0n ? 0n : k === "dip" ? amountIn : k === "stop" ? (amountIn * mcap) / GUARD_SUPPLY : build(k, mcap, 0n).minOut);
  const wrong = (k: One, mcap: bigint): string => {
    if (cur === null || mcap === 0n) return "";
    if (k === "profit" && mcap <= cur) return t("Pick a market cap above today's ({x}).", { x: usd(curUsd) });
    if (k !== "profit" && mcap >= cur) return t("Pick a market cap below today's ({x}).", { x: usd(curUsd) });
    const v = valueOf(k, mcap);
    if (v > 0n && v < minV) return t("That order is too small. The least is {x}.", { x: fmtAmount(units(minV, qDec), c.quoteSymbol) });
    if (v > maxV) return t("That order is above today's limit of {x} per order.", { x: fmtAmount(units(maxV, qDec), c.quoteSymbol) });
    return "";
  };
  const problem = wrong(first, tq) || (kind === "both" ? wrong("stop", sq) : "");
  const short = have !== null && amountIn > 0n && amountIn > have;
  const needWrap = isBuy && native && short && bal !== null && bal.quote > amountIn - (have ?? 0n);
  const filled = amountIn > 0n && tq > 0n && (kind !== "both" || sq > 0n);

  const setQuickAmount = (p: number) => {
    if (have === null) return w.openModal();
    setText(trim(formatUnits((have * BigInt(p)) / 100n, inDec), isBuy ? 6 : 2));
  };
  const setQuickTarget = (m: number, into: (s: string) => void) => { if (curUsd > 0) into(String(Math.round(curUsd * m))); };

  async function wrap() {
    if (!cfg?.enabled || have === null) return;
    setStage("wrap");
    const missing = amountIn - have;
    const r = await tx.run(t("Wrap {x} OKB", { x: fmtAmount(units(missing, 18)) }), (cl) => cl.writeContract({ account: cl.account!, chain: xlayer, abi: wokbAbi, address: cfg.wokb, functionName: "deposit", value: missing }), t("You now hold WOKB"));
    setStage("");
    if (r) void reload();
  }

  async function place() {
    if (!address) return w.openModal();
    if (!cfg?.enabled || !pool || !filled || problem || short) return;
    const tokenIn = (isBuy ? payToken! : c.address) as Hex;
    try {
      const allowance = await pub.readContract({ abi: erc20Abi, address: tokenIn, functionName: "allowance", args: [address, XL.permit2 as Hex] });
      if (allowance < amountIn) {
        setStage("approve");
        const r = await tx.run(t("Let Guard use your {s}", { s: isBuy ? paySymbol : `$${c.symbol}` }), (cl) => cl.writeContract({ account: cl.account!, chain: xlayer, abi: erc20Abi, address: tokenIn, functionName: "approve", args: [XL.permit2 as Hex, maxUint256] }), t("Done once for this coin"));
        if (!r) return;
      }
      setStage("sign");
      const cl = await w.signer();
      if (!cl) return;
      const nonce = newNonce();
      const list: [One, bigint][] = kind === "both" ? [["profit", tq], ["stop", sq]] : [[kind, tq]];
      const id = toast({ kind: "wallet", title: t("Place the order"), text: t("One quick signature. It costs nothing.") });
      try {
        for (const [k, mcap] of list) {
          const terms = build(k, mcap, nonce);
          const signature = await cl.signTypedData({ account: cl.account!, ...guardTypedData(CHAIN_ID, cfg.guard, terms) });
          await api("/guard/orders", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ wallet: address, coin: terms.coin, tokenIn: terms.tokenIn, amountIn: String(terms.amountIn), minOut: String(terms.minOut), stopMarketCap: String(terms.stopMarketCap), feeBps: terms.feeBps, nonce: String(terms.nonce), deadline: String(terms.deadline), targetMarketCap: String(mcap), signature }),
          });
        }
        toast({ id, kind: "ok", title: t("Order placed"), text: t("Guard is watching the price for you now.") });
        setText("");
        refresh("/guard");
        onPlaced?.();
      } catch (e) {
        toast({ id, kind: "fail", title: t("The order wasn't placed"), text: errorText(e) });
      }
    } catch (e) {
      toast({ kind: "fail", title: t("The order wasn't placed"), text: errorText(e) });
    } finally {
      setStage("");
    }
  }

  if (cfg && !cfg.enabled) {
    return <div className="gf"><p className="v-hint"><Ic n="shield" />{t("Guard isn't open yet. Buying and selling by hand works as always.")}</p></div>;
  }

  const outFirst = outAt(first, tq);
  const outStop = kind === "both" ? outAt("stop", sq) : null;
  const show = (k: One, v: bigint | null) => (v === null ? "–" : k === "dip" ? `${fmtTokens(v)} ${c.symbol}` : fmtAmount(units(v, qDec), c.quoteSymbol));
  const label = !address ? t("Connect wallet")
    : !filled ? t("Fill in the amount and the price")
    : short && !needWrap ? t("Not enough {s}", { s: isBuy ? paySymbol : `$${c.symbol}` })
    : stage === "approve" ? t("Approving…")
    : stage === "sign" ? t("One quick signature. It costs nothing.")
    : kind === "both" ? t("Place both orders") : t("Place the order");
  const targetField = (k: One, value: string, into: (s: string) => void, title: string) => (
    <div className="gf-field">
      <div className="tk-amount-top"><span>{title}</span><span>{t("Now")} <b className="mono">{cur === null ? "–" : usd(curUsd)}</b></span></div>
      <div className="tk-amount-row">
        <input inputMode="decimal" autoComplete="off" spellCheck={false} placeholder={curUsd ? String(Math.round(curUsd * QUICK[k][1]![1])) : "0"} aria-label={title} value={value} onChange={(e) => { if (/^\d*[.,]?\d*$/.test(e.target.value)) into(e.target.value); }} />
        <span className="tk-unit">{t("USD market cap")}</span>
      </div>
      <div className="tk-quick">{QUICK[k].map(([lab, m]) => <button key={lab} type="button" onClick={() => setQuickTarget(m, into)}>{lab}</button>)}</div>
    </div>
  );

  return (
    <div className="gf">
      <Seg grow size="s" label={t("Kind of order")} value={kind} onChange={(k) => { setKind(k); setText(""); setTarget(""); setStopAt(""); }} items={[
        { value: "profit", label: t("Take profit") }, { value: "stop", label: t("Stop loss") }, { value: "both", label: t("Both") }, { value: "dip", label: t("Buy the dip") },
      ]} />
      <p className="gf-what">
        {kind === "profit" ? t("Sells for you when the coin climbs to the market cap you pick.")
          : kind === "stop" ? t("Sells for you when the coin falls to the market cap you pick, so a drop can't take it all.")
          : kind === "both" ? t("A profit order and a stop order on the same coins. When one runs, the other is cancelled by itself.")
          : t("Buys for you when the coin falls to the market cap you pick.")}
      </p>
      <div className="gf-field">
        <div className="tk-amount-top">
          <span>{isBuy ? t("Spend") : t("Sell")}</span>
          <button type="button" onClick={() => setQuickAmount(100)}>{t("You have")} <b className="mono">{have === null ? "–" : isBuy ? fmtAmount(units(have, qDec)) : fmtTokens(have)}</b></button>
        </div>
        <div className="tk-amount-row">
          <input inputMode="decimal" autoComplete="off" spellCheck={false} placeholder="0" aria-label={t("Amount")} value={text} onChange={(e) => { if (/^\d*[.,]?\d*$/.test(e.target.value)) setText(e.target.value); }} />
          <span className="tk-unit">{isBuy ? <QuoteLogo symbol={c.quoteSymbol} size={20} /> : <CoinImg src={c.image} size={22} />}{isBuy ? paySymbol : c.symbol}</span>
        </div>
        <div className="tk-quick">{[25, 50, 75, 100].map((p) => <button key={p} type="button" onClick={() => setQuickAmount(p)}>{p === 100 ? t("Max") : `${p}%`}</button>)}</div>
      </div>
      {targetField(first, target, setTarget, kind === "dip" ? t("Buy when it falls to") : kind === "stop" ? t("Sell when it falls to") : t("Sell when it reaches"))}
      {kind === "both" ? targetField("stop", stopAt, setStopAt, t("Or sell when it falls to")) : null}
      <dl className="v-kv">
        <div><dt>{kind === "both" ? t("If the profit order runs, you get at least") : t("You get at least")}</dt><dd>{show(first, outFirst === null || !pool || tq === 0n ? null : build(first, tq, 0n).minOut)}</dd></div>
        {kind === "both" ? <div><dt>{t("If the stop runs, you get at least")}</dt><dd>{show("stop", outStop === null || !pool || sq === 0n ? null : build("stop", sq, 0n).minOut)}</dd></div> : null}
        {kind === "stop" || kind === "both" ? (
          <div>
            <dt>{t("Stop may sell up to")}<Tip text={t("In a fast drop the price can pass your stop before the order lands. This is how far below it Guard may still sell.")} /></dt>
            <dd><Seg size="s" label={t("Room below the stop")} value={slack} onChange={setSlack} items={[1000, 2000, 3000].map((s) => ({ value: s, label: t("{x}% lower", { x: s / 100 }) }))} /></dd>
          </div>
        ) : null}
        <div><dt>{t("Keep it open for")}</dt><dd><Seg size="s" label={t("Open for")} value={days} onChange={setDays} items={[1, 7, 30, 90].map((d) => ({ value: d, label: t("{n}d", { n: d }) }))} /></dd></div>
        <div><dt>{t("Guard fee")}<Tip text={t("Taken only when the order runs, from the {q} side. Placing and cancelling are free. The coin's own trade tax applies as on any trade.", { q: c.quoteSymbol })} /></dt><dd>{cfg ? `${cfg.feeBps / 100}%` : "–"}</dd></div>
      </dl>
      {problem ? <p className="v-hint" data-err><Ic n="info" />{problem}</p> : null}
      {isBuy && native ? <p className="v-hint"><Ic n="info" />{t("Automatic buys are paid in WOKB, the wrapped form of OKB (1 to 1). We wrap it for you in one tap.")}</p> : null}
      {cfg?.enabled && !cfg.running ? <p className="v-hint"><Ic n="pause" />{t("Guard is resting right now. You can still place orders; they start as soon as it is back.")}</p> : null}
      {needWrap ? (
        <Btn kind="line" size="l" block step={stage === "wrap" ? tx.step : "idle"} onClick={() => void wrap()}>{t("Wrap {x} OKB first", { x: fmtAmount(units(amountIn - (have ?? 0n), 18)) })}</Btn>
      ) : (
        <Btn kind={address ? "sky" : "ink"} size="l" block icon={address ? "shield" : undefined} step={stage === "approve" ? tx.step : "idle"} busy={stage === "sign"} disabled={!!address && (!filled || !!problem || short || !pool || !cfg)} onClick={() => void place()}>{label}</Btn>
      )}
      <p className="gf-foot"><Ic n="check" />{t("Your coins stay in your wallet until the order runs.")}</p>
    </div>
  );
}
