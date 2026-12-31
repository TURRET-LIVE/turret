"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { formatUnits, parseUnits, toFunctionSelector, type Hex } from "viem";
import { chainNow, useNow } from "@/lib/app/api";
import { erc20Abi, quoterAbi, XL } from "@/lib/app/chain";
import { amount as fmtAmount, bps, isNative, quoteDecimals, tokens as fmtTokens, units, usd } from "@/lib/app/format";
import { useT } from "@/lib/app/i18n";
import { buildSwap, poolKeyOf, withSlippage, zeroForOne } from "@/lib/app/swap";
import type { Coin } from "@/lib/app/types";
import { Ic } from "./icons";
import { usePermit2, type Permit } from "./permit";
import { toast } from "./toast";
import { Btn, CoinImg, QuoteLogo, Seg, Tip } from "./ui";
import { errorText, useTx, useWallet, xlayer } from "./wallet";

const SNIPE = toFunctionSelector("error SnipeLimit(uint256,uint256)").slice(2);
export const GAS_RESERVE = 2_000_000_000_000_000n; // 0.002 OKB

export const trim = (s: string, dp: number) => {
  const [a, b = ""] = s.split(".");
  const f = b.slice(0, dp).replace(/0+$/, "");
  return f ? `${a}.${f}` : a!;
};

export function parseAmount(text: string, decimals: number): bigint {
  const s = text.replace(",", ".").trim();
  if (!/^\d*\.?\d*$/.test(s) || s === "" || s === ".") return 0n;
  try {
    return parseUnits(s as `${number}`, decimals);
  } catch {
    return 0n;
  }
}

export function useBalances(c: Pick<Coin, "address" | "quote">, extra?: Hex) {
  const { pub, address } = useWallet();
  const [bal, setBal] = useState<{ quote: bigint; token: bigint; extra: bigint } | null>(null);
  const load = useCallback(async () => {
    if (!address) return setBal(null);
    try {
      const [q, tk, ex] = await Promise.all([
        isNative(c.quote) ? pub.getBalance({ address }) : pub.readContract({ abi: erc20Abi, address: c.quote, functionName: "balanceOf", args: [address] }),
        pub.readContract({ abi: erc20Abi, address: c.address, functionName: "balanceOf", args: [address] }),
        extra ? pub.readContract({ abi: erc20Abi, address: extra, functionName: "balanceOf", args: [address] }) : Promise.resolve(0n),
      ]);
      setBal({ quote: q, token: tk, extra: ex });
    } catch {
      /* keep the last balances */
    }
  }, [pub, address, c.quote, c.address, extra]);
  useEffect(() => {
    void load();
    const id = setInterval(() => { if (!document.hidden) void load(); }, 9000);
    return () => clearInterval(id);
  }, [load]);
  return { bal, reload: load };
}

export function Ticket({ c, okbUsd }: { c: Coin; okbUsd: number }) {
  const t = useT();
  const w = useWallet();
  const { pub, address, d } = w;
  const now = useNow(1);
  const tx = useTx();
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [text, setText] = useState("");
  const [slip, setSlip] = useState(300);
  const [quote, setQuote] = useState<{ key: string; out: bigint | null; error: string | null } | null>(null);
  const { stage, setStage, allow } = usePermit2(tx);
  const { bal, reload } = useBalances(c);

  const isBuy = side === "buy";
  const native = isNative(c.quote);
  const qDec = quoteDecimals(c.quote);
  const inDec = isBuy ? qDec : 18;
  const usdPerQuote = native ? okbUsd : 1;
  const key = useMemo(() => poolKeyOf(c.address, c.quote, d.hook), [c.address, c.quote, d.hook]);
  const amountIn = useMemo(() => parseAmount(text, inDec), [text, inDec]);
  const have = bal ? (isBuy ? bal.quote : bal.token) : null;
  const spendable = have === null ? null : isBuy && native ? (have > GAS_RESERVE ? have - GAS_RESERVE : 0n) : have;

  const reqId = useRef(0);
  useEffect(() => {
    const k = `${side}:${amountIn}`;
    if (amountIn === 0n) return setQuote(null);
    const id = ++reqId.current;
    const timer = setTimeout(async () => {
      try {
        const { result } = await pub.simulateContract({
          abi: quoterAbi, address: XL.quoter as Hex, functionName: "quoteExactInputSingle",
          args: [{ poolKey: key, zeroForOne: zeroForOne(key, c.quote, isBuy), exactAmount: amountIn, hookData: "0x" }],
        });
        if (id === reqId.current) setQuote({ key: k, out: result[0], error: null });
      } catch (e) {
        if (id !== reqId.current) return;
        const raw = JSON.stringify(e, (_k, v) => (typeof v === "bigint" ? v.toString() : v));
        setQuote({ key: k, out: null, error: raw.includes(SNIPE) ? t("This coin is brand new: for its first 2 minutes one trade can take at most 1% of the supply. Try a smaller amount.") : t("We can't price that amount right now. Try a smaller one.") });
      }
    }, 220);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [side, amountIn, key, pub, c.quote, now - (now % 6)]);

  const out = quote && quote.key === `${side}:${amountIn}` ? quote.out : null;
  const minOut = out !== null ? withSlippage(out, slip) : null;
  const outDec = isBuy ? 18 : qDec;
  const inUsd = isBuy ? units(amountIn, qDec) * usdPerQuote : units(amountIn, 18) * c.priceUsd;
  const outUsd = out === null ? null : isBuy ? units(out, 18) * c.priceUsd : units(out, qDec) * usdPerQuote;

  const quick = isBuy ? (native ? ["0.1", "0.5", "1"] : ["10", "50", "100"]) : ["25%", "50%", "75%"];
  const setQuick = (q: string) => {
    if (q === "max" || q.endsWith("%")) {
      if (spendable === null) return w.openModal();
      const part = q === "max" ? spendable : (spendable * BigInt(parseInt(q))) / 100n;
      setText(trim(formatUnits(part, inDec), isBuy ? 6 : 2));
    } else setText(q);
  };

  const snipeWindow = c.antiSnipe && now > 0 && now - Number(c.createdAt) < 120;
  const short = spendable !== null && amountIn > 0n && amountIn > (isBuy && native ? have! : spendable);
  const sym = isBuy ? c.quoteSymbol : `$${c.symbol}`;
  const label = !address ? t("Connect wallet")
    : amountIn === 0n ? t("Type an amount")
    : short ? t("Not enough {s}", { s: sym })
    : stage === "approve" ? t("Approving…")
    : stage === "permit" ? t("One quick signature. It costs nothing.")
    : isBuy ? t("Buy {s}", { s: `$${c.symbol}` }) : t("Sell {s}", { s: `$${c.symbol}` });

  async function submit() {
    if (!address) return w.openModal();
    if (amountIn === 0n || minOut === null || short) return;
    const tokenIn = (isBuy ? c.quote : c.address) as Hex;
    try {
      let permit: Permit | undefined;
      if (!(isBuy && native)) {
        const ok = await allow(tokenIn, sym, amountIn);
        if (!ok) return setStage("");
        permit = ok.permit;
      }
      setStage("swap");
      const call = buildSwap({ key, quote: c.quote, isBuy, amountIn, minOut, deadline: BigInt(chainNow() + 1200), permit });
      const outText = isBuy ? `${fmtTokens(out)} $${c.symbol}` : fmtAmount(units(out, qDec), c.quoteSymbol);
      const r = await tx.run(
        isBuy ? t("Buy {s}", { s: `$${c.symbol}` }) : t("Sell {s}", { s: `$${c.symbol}` }),
        async (cl) => {
          // The hook's work differs a little from block to block (tax payouts, buy backs), so a bare estimate can
          // fall short. Ask for 30% more room; unused gas is never charged. No estimate = the wallet decides.
          const gas = await pub.estimateGas({ account: cl.account!.address, to: call.to, data: call.data, value: call.value }).then((g) => (g * 13n) / 10n).catch(() => undefined);
          return cl.sendTransaction({ account: cl.account!, chain: xlayer, to: call.to, data: call.data, value: call.value, gas });
        },
        t("You got about {x}", { x: outText }),
      );
      if (r) {
        setText("");
        void reload();
        setTimeout(() => void reload(), 2500);
      }
    } catch (e) {
      toast({ kind: "fail", title: t("That trade didn't go through"), text: errorText(e) });
    } finally {
      setStage("");
    }
  }

  return (
    <div className="tk" data-side={side}>
      <Seg grow label={t("Side")} value={side} onChange={(s) => { setSide(s); setText(""); }} items={[{ value: "buy", label: t("Buy") }, { value: "sell", label: t("Sell") }]} />
      <div className="tk-amount">
        <div className="tk-amount-top">
          <span>{isBuy ? t("You pay") : t("You sell")}</span>
          <button type="button" onClick={() => setQuick("max")} title={t("Use all of it")}>
            {t("You have")} <b className="mono">{have === null ? "–" : isBuy ? fmtAmount(units(have, qDec)) : fmtTokens(have)}</b>
          </button>
        </div>
        <div className="tk-amount-row">
          <input inputMode="decimal" autoComplete="off" spellCheck={false} placeholder="0" aria-label={t("Amount")} value={text} onChange={(e) => { if (/^\d*[.,]?\d*$/.test(e.target.value)) setText(e.target.value); }} />
          <span className="tk-unit">{isBuy ? <QuoteLogo symbol={c.quoteSymbol} size={20} /> : <CoinImg src={c.image} size={22} />}{isBuy ? c.quoteSymbol : c.symbol}</span>
        </div>
        <div className="tk-amount-top"><span className="mono">{amountIn > 0n ? `≈ ${usd(inUsd, { compact: false })}` : " "}</span></div>
      </div>
      <div className="tk-quick">
        {quick.map((q) => <button key={q} type="button" onClick={() => setQuick(q)}>{q}</button>)}
        <button type="button" onClick={() => setQuick("max")}>{t("Max")}</button>
      </div>
      <dl className="v-kv">
        <div>
          <dt>{t("You get")}</dt>
          <dd>
            {amountIn === 0n ? "–" : out === null ? (quote?.error ? "–" : <i className="v-spin" style={{ width: 12, height: 12 }} />) : isBuy ? `${fmtTokens(out)} ${c.symbol}` : fmtAmount(units(out, outDec), c.quoteSymbol)}
            {outUsd !== null && amountIn > 0n ? <span className="v-mute"> · {usd(outUsd, { compact: false })}</span> : null}
          </dd>
        </div>
        <div><dt>{t("At the very least")}<Tip text={t("If the price moves and you would get less than this, nothing happens and you keep your money.")} /></dt><dd>{minOut === null || amountIn === 0n ? "–" : isBuy ? `${fmtTokens(minOut)} ${c.symbol}` : fmtAmount(units(minOut, outDec), c.quoteSymbol)}</dd></div>
        <div><dt>{t("Trade tax")}<Tip text={t("Set once at launch and never changed. It is taken in {q}, not in the coin, and the amounts above already include it.", { q: c.quoteSymbol })} /></dt><dd>{bps(c.taxBps)}</dd></div>
        <div><dt>{t("Price may move by")}</dt><dd><Seg size="s" label={t("Slippage")} value={slip} onChange={setSlip} items={[100, 300, 500].map((s) => ({ value: s, label: `${s / 100}%` }))} /></dd></div>
      </dl>
      {quote?.error && amountIn > 0n ? <p className="v-hint" data-err><Ic n="info" />{quote.error}</p> : null}
      {snipeWindow && !quote?.error ? <p className="v-hint"><Ic n="shield" />{t("First 2 minutes: one trade can buy at most 1% of the supply, so nobody grabs it all.")}</p> : null}
      <Btn kind={!address ? "ink" : isBuy ? "buy" : "sell"} size="l" block step={stage === "swap" || stage === "approve" ? tx.step : "idle"} busy={stage === "permit"} disabled={!!address && (amountIn === 0n || short || (out === null && amountIn > 0n))} onClick={() => void submit()}>
        {label}
      </Btn>
    </div>
  );
}
