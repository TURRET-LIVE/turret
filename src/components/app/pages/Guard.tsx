"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Hex } from "viem";
import { api, useApi, useNow } from "@/lib/app/api";
import { XL } from "@/lib/app/chain";
import { ago, clock, quoteAmount, quoteDecimals, tokens as fmtTokens, units, usd } from "@/lib/app/format";
import { nonceSlot } from "@/lib/app/guard";
import { cancelOrder, dropSession, myOrders, nonceAbi, openSession, savedSession } from "@/lib/app/guardx";
import { useT, type TFn } from "@/lib/app/i18n";
import type { Coin, GuardConfig, GuardFill, GuardOrder, GuardStats, Portfolio } from "@/lib/app/types";
import { type Aim, Area, full, useLine } from "../Area";
import { Ago, CoinCell, useOkb } from "../coinbits";
import { BlockNow, Tinted } from "../front";
import { GuardForm } from "../GuardForm";
import { Ic } from "../icons";
import { NO_PIC } from "../Rail";
import { toast } from "../toast";
import { Addr, Btn, Chip, CoinImg, Empty, PageHead, Panel, Pct, Sk, Stat, Tabs, Tip, TxLink } from "../ui";
import { errorText, useTx, useWallet, xlayer } from "../wallet";

/** Before there is a coin to draw: a made-up market cap, marked as an example, with the lines each kind of order would add. */
const SKY = "#2f6a88";
const EXAMPLE = [21, 22.5, 26, 25, 29, 33, 31, 30, 34, 38, 36, 33, 31.5, 34, 37, 41, 39, 40, 43, 41.5, 40].map((k) => k * 1000);
type Look = "profit" | "stop" | "both" | "dip";
const EXAMPLE_AIMS: Record<Look, Aim[]> = { profit: [{ v: 52_000, tone: "up" }], stop: [{ v: 28_000, tone: "down" }], both: [{ v: 52_000, tone: "up" }, { v: 28_000, tone: "down" }], dip: [{ v: 30_000, tone: "sky" }] };

/** Pick the coin an order is for: what the wallet holds first, then everything else, with a search box. */
function CoinPick({ value, onChange, coins, held }: { value: Coin | null; onChange: (c: Coin) => void; coins: Coin[] | undefined; held: Set<string> }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Coin[] | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", out);
    return () => document.removeEventListener("pointerdown", out);
  }, [open]);
  useEffect(() => {
    const term = q.trim();
    if (!term) return setHits(null);
    let on = true;
    const id = setTimeout(() => { void api<Coin[]>(`/coins?q=${encodeURIComponent(term)}&limit=12`).then((r) => { if (on) setHits(r); }).catch(() => { if (on) setHits([]); }); }, 180);
    return () => { on = false; clearTimeout(id); };
  }, [q]);
  const list = hits ?? [...(coins ?? [])].sort((a, b) => Number(held.has(b.address.toLowerCase())) - Number(held.has(a.address.toLowerCase())));
  return (
    <div className="gd-pick" ref={box} data-open={open || undefined}>
      <button type="button" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {value ? <><CoinImg src={value.image} size={30} /><span><b>{value.name}</b><small>${value.symbol} · {usd(value.mcapUsd)}</small></span></> : <span><b>{t("Pick a coin")}</b></span>}
        <Ic n="down" />
      </button>
      {open ? (
        <div className="v-pop gd-pick-pop">
          <label className="cs-find"><Ic n="search" /><input autoFocus value={q} placeholder={t("Filter by name or ticker")} aria-label={t("Filter by name or ticker")} onChange={(e) => setQ(e.target.value)} /></label>
          <ul role="listbox" aria-label={t("Pick a coin")}>
            {list.length === 0 ? <li className="gd-pick-none">{t("We couldn't find that one.")}</li> : list.map((c) => (
              <li key={c.address} role="option" aria-selected={value?.address === c.address} onClick={() => { onChange(c); setOpen(false); setQ(""); }}>
                <CoinImg src={c.image} size={26} /><span><b>{c.name}</b> <small>${c.symbol}</small></span>
                {held.has(c.address.toLowerCase()) ? <Chip tone="up">{t("You hold it")}</Chip> : null}
                <span className="mono">{usd(c.mcapUsd)}</span><Pct v={c.change24h} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

const statusText = (t: TFn, o: GuardOrder): [string, "up" | "sky" | "gold" | "down" | undefined] => {
  const s = o.status;
  if (s.state === "open") return [t("Watching"), "sky"];
  if (s.state === "waiting") return [s.reason === "approval" ? t("Paused: approval is missing") : t("Paused: not enough balance"), "gold"];
  if (s.state === "sending") return [t("Running now"), "sky"];
  if (s.state === "executed") return [t("Done"), "up"];
  if (s.reason === "cancelled") return [t("Cancelled"), undefined];
  if (s.reason === "other-order-ran") return [t("Its pair ran instead"), undefined];
  if (s.reason === "expired") return [t("Ran out of time"), undefined];
  return [t("Couldn't run"), "down"];
};
const isOpen = (o: GuardOrder) => o.status.state === "open" || o.status.state === "waiting" || o.status.state === "sending";

function Orders({ coins, okb }: { coins: Coin[] | undefined; okb: number }) {
  const t = useT();
  const w = useWallet();
  const tx = useTx();
  const { address } = w;
  const now = useNow(5);
  const [orders, setOrders] = useState<GuardOrder[] | null>(null);
  const [need, setNeed] = useState(false);
  const [signing, setSigning] = useState(false);
  const [tab, setTab] = useState<"open" | "done">("open");
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!address) return;
    const s = savedSession(address);
    if (!s) { setNeed(true); setOrders(null); return; }
    try {
      setOrders((await myOrders(address, s)).orders);
      setNeed(false);
    } catch (e) {
      if (/sign in/i.test((e as Error).message)) { dropSession(address); setNeed(true); setOrders(null); }
    }
  }, [address]);
  useEffect(() => { setOrders(null); setNeed(false); void load(); }, [load]);
  useEffect(() => { if (now) void load(); }, [now, load]);

  const unlock = async () => {
    if (!address) return w.openModal();
    setSigning(true);
    try {
      const cl = await w.signer();
      if (!cl) return;
      await openSession(cl, address);
      await load();
    } catch (e) {
      toast({ kind: "fail", title: t("We couldn't open your orders"), text: errorText(e) });
    } finally {
      setSigning(false);
    }
  };
  const cancel = async (o: GuardOrder) => {
    const s = address ? savedSession(address) : null;
    if (!address || !s) return setNeed(true);
    setBusy(o.id);
    try {
      await cancelOrder(address, s, o.id);
      toast({ kind: "ok", title: t("Order cancelled"), text: t("Guard won't run it.") });
      await load();
    } catch (e) {
      toast({ kind: "fail", title: t("That order wasn't cancelled"), text: errorText(e) });
    } finally {
      setBusy(null);
    }
  };
  const revoke = (o: GuardOrder) => {
    const { word, mask } = nonceSlot(BigInt(o.nonce));
    void tx.run(t("Void the signature on chain"), (cl) => cl.writeContract({ account: cl.account!, chain: xlayer, abi: nonceAbi, address: XL.permit2 as Hex, functionName: "invalidateUnorderedNonces", args: [word, mask] }), t("That signature can never be used"));
  };

  if (!address) return <Empty icon="wallet" title={t("Connect a wallet to see your orders")}><Btn kind="ink" size="s" icon="wallet" onClick={w.openModal}>{t("Connect")}</Btn></Empty>;
  if (need) {
    return (
      <Empty icon="shield" title={t("Your orders are private")} text={t("Only your wallet can see them. A list of everyone's stops would tell people where to push the price.")}>
        <Btn kind="sky" icon="eye" busy={signing} onClick={() => void unlock()}>{t("Show my orders")}</Btn>
        <small className="v-mute" style={{ flexBasis: "100%" }}>{t("One quick signature. It costs nothing.")}</small>
      </Empty>
    );
  }
  if (!orders) return <div style={{ padding: 14 }}><Sk h={160} r={8} /></div>;
  const open = orders.filter(isOpen), done = orders.filter((o) => !isOpen(o));
  const shown = tab === "open" ? open : done;
  const coinOf = (a: string) => coins?.find((c) => c.address.toLowerCase() === a.toLowerCase());
  const KIND: Record<GuardOrder["kind"], [string, "up" | "sky" | "down"]> = { dip: [t("Buy the dip"), "sky"], profit: [t("Take profit"), "up"], stop: [t("Stop loss"), "down"] };
  return (
    <>
      <div className="gd-otabs"><Tabs label={t("Orders")} value={tab} onChange={setTab} items={[{ value: "open", label: t("Open"), count: open.length }, { value: "done", label: t("History"), count: done.length }]} /></div>
      {shown.length === 0 ? (
        <Empty icon="shield" title={tab === "open" ? t("No open orders") : t("Nothing here yet")} text={tab === "open" ? t("Place one in the form above. It takes one signature.") : t("Orders that ran, expired or were cancelled show up here.")} />
      ) : (
        <div className="v-scroll">
          <table className="v-table">
            <thead><tr><th>{t("Coin")}</th><th>{t("Order")}</th><th className="n">{t("Amount")}</th><th className="n">{t("Runs at")}</th><th className="n">{t("At least")}</th><th>{tab === "open" ? t("Open until") : t("When")}</th><th>{t("Status")}</th><th /></tr></thead>
            <tbody>
              {shown.map((o) => {
                const c = coinOf(o.coin);
                const dec = c ? quoteDecimals(c.quote) : 18;
                const k = c ? (c.quoteSymbol === "USDC" ? 1 : okb) : 0;
                const [label, tone] = statusText(t, o);
                const buy = o.kind === "dip";
                return (
                  <tr key={o.id}>
                    <td>{c ? <CoinCell c={c} size={26} /> : <Addr a={o.coin} />}</td>
                    <td><Chip tone={KIND[o.kind][1]}>{KIND[o.kind][0]}</Chip></td>
                    <td className="n">{buy ? `${quoteAmount(o.amountIn, c?.quote ?? "", false)} ${c?.quoteSymbol === "USDC" ? "USDC" : "WOKB"}` : `${fmtTokens(o.amountIn)} ${c?.symbol ?? ""}`}</td>
                    <td className="n">{o.targetMarketCap !== "0" && c ? usd(units(o.targetMarketCap, dec) * k) : "–"}</td>
                    <td className="n">{buy ? `${fmtTokens(o.minOut)} ${c?.symbol ?? ""}` : c ? quoteAmount(o.minOut, c.quote) : "–"}</td>
                    <td className="mono v-mute">{tab === "open" ? (now ? clock(Math.max(0, o.deadline - Math.floor(Date.now() / 1000))) : "–") : <Ago ts={o.status.at} now={Math.floor(Date.now() / 1000)} />}</td>
                    <td><Chip tone={tone}>{label}</Chip></td>
                    <td className="n">
                      {isOpen(o) ? <Btn kind="line" size="s" busy={busy === o.id} disabled={o.status.state === "sending"} onClick={() => void cancel(o)}>{t("Cancel")}</Btn>
                        : o.status.txHash ? <TxLink hash={o.status.txHash} />
                        : o.status.reason === "cancelled" && o.deadline > Date.now() / 1000 ? <span className="v-row" style={{ justifyContent: "flex-end", flexWrap: "nowrap" }}><Btn kind="soft" size="s" onClick={() => revoke(o)}>{t("Void on chain")}</Btn><Tip text={t("Cancelling here already stops Guard. This extra step also makes the signature itself unusable. It costs a little gas.")} /></span> : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export function Guard() {
  const t = useT();
  const { address } = useWallet();
  const now = useNow(5);
  const okb = useOkb();
  const { data: cfg } = useApi<GuardConfig>("/guard/config", 20000);
  const { data: gstats } = useApi<GuardStats>("/guard/stats", 30000);
  const { data: fills } = useApi<GuardFill[]>("/guard/fills?limit=12", 10000);
  const { data: coins } = useApi<Coin[]>("/coins?sort=trending&limit=200", 15000);
  const { data: mine } = useApi<Portfolio>(address ? `/portfolio/${address}` : null, 15000);
  const [picked, setPicked] = useState<Coin | null>(null);
  const [bump, setBump] = useState(0);
  const [aims, setAims] = useState<Aim[]>([]);
  const held = new Set((mine?.positions ?? []).map((p) => p.coin.address.toLowerCase()));

  // ?coin=0x… opens the form on that coin; otherwise start with something the wallet holds
  useEffect(() => {
    if (picked || !coins?.length) return;
    const want = new URLSearchParams(location.search).get("coin")?.toLowerCase();
    const first = coins.find((c) => c.address.toLowerCase() === want) ?? coins.find((c) => held.has(c.address.toLowerCase())) ?? coins[0]!;
    setPicked(first);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coins, mine]);
  const live = picked ? coins?.find((c) => c.address === picked.address) ?? picked : null;
  const pts = useLine(live);
  const closed = !!cfg && !cfg.enabled;
  const [look, setLook] = useState<Look>("both");
  const looks: [Look, string, string, string][] = [
    ["profit", t("Take profit"), t("Sell some of your coin when it climbs to your target."), "v-up"],
    ["stop", t("Stop loss"), t("Sell if it falls to a level you set, to keep what's left."), "v-down"],
    ["both", t("Both"), t("A take-profit and a stop on the same coins. When one runs, the other is void automatically."), ""],
    ["dip", t("Buy the dip"), t("Buy with WOKB or USDC when the coin drops to your price."), "gd-dip"],
  ];
  const KIND: Record<GuardFill["kind"], [string, "up" | "sky" | "down"]> = { dip: [t("Bought the dip"), "sky"], profit: [t("Took profit"), "up"], stop: [t("Stop loss"), "down"] };

  return (
    <>
      <PageHead title={t("Pick a price. Guard does the watching.")} sub={t("Take profit, stop a loss or buy a dip without staring at the chart. It's an extra: nobody has to use it, and buying and selling by hand works as always.")} art="walls" fact={<BlockNow />}>
        {cfg && !cfg.enabled ? <Chip tone="gold" icon="pause">{t("Opens soon")}</Chip> : cfg ? <Chip tone={cfg.enabled && cfg.running ? "up" : "gold"} icon={cfg.enabled && cfg.running ? "check" : "pause"}>{cfg.enabled && cfg.running ? t("Guard is awake") : t("Guard is resting")}</Chip> : null}
        {cfg?.enabled ? <Chip>{t("{x}% fee, only when an order runs", { x: cfg.feeBps / 100 })}</Chip> : null}
      </PageHead>

      <div className="gd-desk">
        {closed ? (
          <Tinted tone={SKY} className="gd-new">
            <h2>{t("Four orders, opening soon")}</h2>
            <div className="gd-kinds" role="group" aria-label={t("Kind of order")}>
              {looks.map(([k, name, note, cls]) => <button key={k} type="button" aria-pressed={look === k} onClick={() => setLook(k)}><b className={cls}>{name}</b>{note}</button>)}
            </div>
            <p className="gd-read">{t("Until then, buying and selling by hand works as always.")}</p>
            <Btn kind="deep" block href="/app/coins">{t("Browse coins")}</Btn>
          </Tinted>
        ) : <Tinted src={live?.image} tone={live ? undefined : SKY} className="gd-new">
          <h2>{t("New order")}</h2>
          {coins?.length ? <CoinPick value={live} onChange={setPicked} coins={coins} held={held} /> : null}
          {live ? <GuardForm key={live.address} c={live} okbUsd={okb} onPlaced={() => setBump((b) => b + 1)} onAim={setAims} /> : coins && !coins.length ? (
            <Empty icon="launch" title={t("No coins here yet. Your first one takes about a minute.")}><Btn kind="terra" size="s" icon="plus" href="/app/launch">{t("Launch a coin")}</Btn></Empty>
          ) : <Sk h={300} r={16} />}
        </Tinted>}
        <div className="gd-side">
          {closed || (coins && !coins.length) ? (
            <Tinted tone={SKY} className="gd-chart">
              <header><span><b>{t("What an order does")}</b><small>{looks.find(([k]) => k === look)![1]}</small></span><Chip>{t("Example")}</Chip></header>
              <Area pts={now ? EXAMPLE.map((v, i) => ({ t: now - (EXAMPLE.length - 1 - i) * 1500, v })) : []} id="example" aims={EXAMPLE_AIMS[look]} />
              <p className="gd-read">{t("The dashed line is where your order runs.")}</p>
            </Tinted>
          ) : live ? (
            <Tinted src={live.image} className="gd-chart">
              <header><img src={live.image ?? NO_PIC} alt="" /><span><b>{live.name}</b><small>${live.symbol}</small></span><p className="k-cap"><b>{full(live.mcapUsd)}</b><Pct v={live.change24h} /></p></header>
              <Area pts={pts} id={live.address} aims={aims} />
              <p className="gd-read">{aims.length ? t("The dashed line is where your order runs.") : t("Pick a price in the form and it shows up here as a line.")}</p>
            </Tinted>
          ) : null}
          <ul className="gd-facts">
            <li><Ic n="wallet" /><b>{t("Your coins stay with you")}</b><small>{t("Nothing is deposited. They leave your wallet only in the moment the order runs.")}</small></li>
            <li><Ic n="edit" /><b>{t("One signature, no gas")}</b><small>{t("You sign a message that says exactly what may happen: this coin, this amount, at least this much back.")}</small></li>
            <li><Ic n="target" /><b>{t("It can only do what you signed")}</b><small>{t("If the price isn't there, or you'd get less than your minimum, the contract refuses.")}</small></li>
            <li><Ic n="x" /><b>{t("Cancel any time")}</b><small>{t("Free, in one tap. Orders also end by themselves on the date you pick.")}</small></li>
          </ul>
        </div>
      </div>

      {closed ? null : <>
      <section className="v-panel" data-flush>
        <header className="v-panel-head"><b>{t("My orders")}</b>{cfg?.enabled ? <span className="v-panel-right">{t("up to {n} open at once", { n: cfg.maxOpenPerWallet })}</span> : null}</header>
        <Orders key={`${address}-${bump}`} coins={coins} okb={okb} />
      </section>
      <dl className="v-stats">
        <Stat label={t("Orders run")} tone="sky" value={gstats ? gstats.orders.toLocaleString("en-US") : "–"} />
        <Stat label={t("Traded through Guard")} value={gstats ? usd(gstats.volumeUsd) : "–"} />
        <Stat label={t("Largest order")} value={cfg?.enabled ? `${units(cfg.maxOrder.okb, 18)} OKB` : "–"} sub={cfg?.enabled ? `${units(cfg.maxOrder.usdc, 6).toLocaleString("en-US")} USDC` : undefined} tip={t("A cap per order while Guard is new. It will go up.")} />
        <Stat label={t("Longest order")} value={cfg?.enabled ? t("{n} days", { n: cfg.maxDays }) : "–"} />
      </dl>
      <Panel flush icon="clock" title={t("Orders that just ran")} right={t("everyone's, after the fact")}>
        {!fills ? <div style={{ padding: 14 }}><Sk h={120} r={8} /></div> : fills.length === 0 ? <Empty icon="shield" title={t("No automatic order has run yet")} text={t("Yours could be the first.")} /> : (
          <div className="v-scroll">
            <table className="v-table">
              <thead><tr><th>{t("When")}</th><th>{t("Coin")}</th><th>{t("Order")}</th><th className="n">{t("Value")}</th><th>{t("Wallet")}</th><th /></tr></thead>
              <tbody>{fills.map((f) => (
                <tr key={f.id}><td className="mono v-mute">{now ? ago(f.timestamp, now) : "–"}</td><td><CoinCell c={{ address: f.coin, name: f.name, symbol: f.symbol, image: f.image ?? null }} size={26} /></td><td><Chip tone={KIND[f.kind][1]}>{KIND[f.kind][0]}</Chip></td><td className="n">{usd(f.valueUsd)}</td><td><Addr a={f.wallet} /></td><td><TxLink hash={f.txHash} /></td></tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </Panel>
      </>}
    </>
  );
}
