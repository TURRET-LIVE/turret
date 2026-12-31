"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useNow } from "@/lib/app/api";
import { usd } from "@/lib/app/format";
import { useT } from "@/lib/app/i18n";
import type { Coin, TapeTrade } from "@/lib/app/types";
import { reducedMotion, vars } from "@/lib/dom";
import type { Mood } from "@/lib/mood";
import { Ago, coinHref } from "./coinbits";
import { Pct } from "./ui";

/** The sky the frame picked for this visit (null until the browser has told us the hour). */
export const MoodCtx = createContext<Mood | null>(null);
export const NAME_ID = "tw-name";
export const NO_PIC = "/assets/coin-none.svg";
const PHOTO: Record<Mood, string> = { day: "tower-day", dusk: "tower-gold", night: "tower-night" };

/* The windows sit on the photo's own curve: a cylinder seen from below, drawn in the photo's 860 x 900 space. */
const XC = 429, R = 410, ROWS = [298, 464, 629, 797], STEP = 16, COLS = [-4, -3, -2, -1, 0, 1, 2, 3, 4];
const sag = (y: number) => 225 - 0.2 * y; // how far each ring of concrete drops from the middle to the edge
type Win = { key: string; style: CSSProperties };
const WINS: Win[] = ROWS.flatMap((y0, r) => COLS.map((c) => {
  const a = (c * STEP * Math.PI) / 180, x = XC + R * Math.sin(a), y = y0 + sag(y0) * (1 - Math.cos(a));
  const slope = (sag(y0) * Math.sin(a)) / (R * Math.cos(a));
  return {
    key: `${r},${c}`,
    style: {
      left: `${((x / 860) * 100).toFixed(2)}%`, top: `${((y / 900) * 100).toFixed(2)}%`,
      ...vars({ "--sx": Math.cos(a).toFixed(3), "--sk": `${((Math.atan(slope) * 180) / Math.PI).toFixed(2)}deg`, "--sh": (0.08 + Math.max(0, c + 1) * 0.12).toFixed(2) }),
    },
  };
}));
const AT = new Map(WINS.map((w) => [w.key, w]));
/* Which window the 1st, 2nd, 3rd… coin gets: the middle of the tower first, the edges last. A coin keeps its window. */
const ORDER = [
  "1,0", "0,-1", "2,1", "1,-2", "0,2", "2,-1", "3,2", "1,2", "2,-3", "3,-1", "0,1", "1,-1",
  "2,0", "3,0", "0,0", "1,1", "2,2", "0,-2", "3,1", "1,-3", "2,-2", "3,-2", "0,-3", "1,3",
  "2,3", "3,-3", "0,3", "3,3", "1,-4", "2,-4", "0,-4", "3,-4", "1,4", "2,4", "0,4", "3,4",
];
export const TOWER_COINS = ORDER.length;

/** `list` is newest first; `total` is how many coins exist. The newest coins fill the tower, one window is always kept free. */
function place(list: Coin[], total: number) {
  const n = Math.max(total, list.length), room = n >= ORDER.length ? ORDER.length - 1 : ORDER.length;
  const shown = list.slice(0, room), slot = new Map<string, string>();
  shown.forEach((c, i) => slot.set(c.address, ORDER[(n - 1 - i) % ORDER.length]!));
  return { shown, slot, next: ORDER[n % ORDER.length]! };
}

type Pop = { id: string; coin: string; usd: number; buy: boolean };
/** New trades rise from their coin's window as they happen. The first list a visitor gets is history, so it stays quiet. */
function usePops(trades: TapeTrade[] | undefined): Pop[] {
  const [pops, setPops] = useState<Pop[]>([]);
  const seen = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!trades) return;
    if (!seen.current) { seen.current = new Set(trades.map((x) => x.id)); return; }
    const fresh = trades.filter((x) => !seen.current!.has(x.id)).slice(0, 3);
    trades.forEach((x) => seen.current!.add(x.id));
    if (!fresh.length || reducedMotion()) return;
    setPops((p) => [...p, ...fresh.map((x) => ({ id: x.id, coin: x.coin as string, usd: x.quoteUsd, buy: x.isBuy }))].slice(-4));
    setTimeout(() => setPops((p) => p.filter((x) => !fresh.some((f) => f.id === x.id))), 2400);
  }, [trades]);
  return pops;
}

function Line({ data }: { data: number[] | undefined }) {
  if (!data || data.length < 2) return <span className="tw-spark" />;
  const lo = Math.min(...data), hi = Math.max(...data), span = hi - lo || 1;
  const pt = data.map((v, i) => `${((i / (data.length - 1)) * 260).toFixed(1)} ${(58 - ((v - lo) / span) * 52).toFixed(1)}`).join("L");
  return <svg className="tw-spark" viewBox="0 0 260 64" preserveAspectRatio="none" aria-hidden="true"><path d={`M${pt}L260 64L0 64Z`} /><path d={`M${pt}`} /></svg>;
}

/** The top of the app: the tower is the page. One window per coin; the next dark window waits for yours. */
export function Tower({ coins, total, trades, down }: { coins: Coin[] | undefined; total: number; trades: TapeTrade[] | undefined; down: boolean }) {
  const t = useT();
  const router = useRouter();
  const mood = useContext(MoodCtx);
  const now = useNow(20);
  const [name, setName] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const [phase, setPhase] = useState<"dark" | "waking" | "awake">("dark");
  const held = useRef(0);
  const delays = useRef(new Map<string, number>());
  const pops = usePops(trades);
  const { shown, slot, next } = useMemo(() => place(coins ?? [], total), [coins, total]);
  const byKey = useMemo(() => new Map(shown.map((c) => [slot.get(c.address)!, c])), [shown, slot]);
  const clean = name.trim();
  const at = shown.find((c) => c.address === picked) ?? shown[0] ?? null;
  const ready = coins !== undefined;

  // the tower wakes up once per visit: windows come on in launch order, the gaps shrinking as it goes
  useEffect(() => {
    if (!ready) return;
    const calm = reducedMotion(), n = shown.length;
    shown.forEach((c, i) => delays.current.set(c.address, calm ? 0 : Math.round(260 + 520 * (1 - Math.pow(1 - (n - 1 - i) / Math.max(n, 1), 1.6)))));
    const id = requestAnimationFrame(() => setPhase("waking"));
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);
  useEffect(() => {
    if (phase !== "waking") return;
    const id = setTimeout(() => setPhase("awake"), 1500);
    return () => clearTimeout(id);
  }, [phase]);

  // left alone, the light walks from coin to coin
  const live = useRef({ shown, at, clean });
  useEffect(() => { live.current = { shown, at, clean }; });
  useEffect(() => {
    if (reducedMotion()) return;
    const id = setInterval(() => {
      const s = live.current;
      if (Date.now() < held.current || document.hidden || s.shown.length < 2 || s.clean || !s.at || window.scrollY > window.innerHeight * 0.6) return;
      const i = s.shown.findIndex((c) => c.address === s.at!.address);
      setPicked(s.shown[(i + 1) % s.shown.length]!.address);
    }, 4800);
    return () => clearInterval(id);
  }, []);
  const hold = (address: string) => { held.current = Date.now() + 9000; setPicked(address); };

  // what the panel beside the tower shows; it changes with a short blur so two texts never overlap
  const want = clean ? "mine" : !ready ? (down ? "down" : "wait") : at ? `coin:${at.address}` : "empty";
  const [view, setView] = useState(want);
  const [out, setOut] = useState(false);
  useEffect(() => {
    if (want === view) { setOut(false); return; }
    if (view === "wait" || reducedMotion()) { setView(want); return; }
    setOut(true);
    const id = setTimeout(() => { setView(want); setOut(false); }, 130);
    return () => clearTimeout(id);
  }, [want, view]);
  const c = view.startsWith("coin:") ? shown.find((x) => x.address === view.slice(5)) ?? null : null;
  const nextWin = AT.get(next);

  return (
    <section className="tw-hero">
      <div className="tw-sky" aria-hidden="true"><i data-m="day" /><i data-m="dusk" /><i data-m="night" /></div>
      <div className="tw-copy">
        <h1>{t("What are we launching today?")}</h1>
        <p>{t("Every coin launched here lights a window in the tower.")}</p>
        <form onSubmit={(e) => { e.preventDefault(); router.push(clean ? `/app/launch?name=${encodeURIComponent(clean.slice(0, 32))}` : "/app/launch"); }}>
          <input id={NAME_ID} value={name} maxLength={32} placeholder={t("Name your coin")} aria-label={t("Name your coin")} autoComplete="off" enterKeyHint="go" onChange={(e) => setName(e.target.value)} />
          <button type="submit" className="v-btn" data-kind="terra" data-size="l">{t("Launch it")}</button>
        </form>
      </div>

      <div className="tw-tower">
        {mood ? <img className="tw-photo" src={`/assets/hero/${PHOTO[mood]}.webp`} srcSet={`/assets/hero/${PHOTO[mood]}-sm.webp 860w, /assets/hero/${PHOTO[mood]}.webp 1433w`} sizes="(max-width: 640px) 104vw, (max-width: 1099px) 86vw, 44vw" alt="" width={860} height={900} decoding="async" fetchPriority="high" /> : null}
        <div className="tw-wins" data-lit={phase !== "dark" || undefined}>
          {WINS.map((w) => {
            const coin = byKey.get(w.key);
            if (!coin) {
              const isNext = ready && w.key === next;
              return <span key={w.key} className="tw-win" data-next={isNext || undefined} data-mine={(isNext && !!clean) || undefined} style={w.style} aria-hidden="true"><span className="tw-glow" /><span className="tw-pane" /></span>;
            }
            const on = !clean && at?.address === coin.address;
            return (
              <button
                key={w.key} type="button" className="tw-win" data-coin="" data-on={on || undefined} aria-label={`${coin.name}, ${usd(coin.mcapUsd)}`}
                style={phase === "waking" ? { ...w.style, ...vars({ "--d": `${delays.current.get(coin.address) ?? 0}ms` }) } : w.style}
                onPointerEnter={(e) => { if (e.pointerType === "mouse") hold(coin.address); }}
                onClick={() => { if (on && picked === coin.address) router.push(coinHref(coin)); else hold(coin.address); }}
              >
                <span className="tw-glow" /><span className="tw-pane"><img src={coin.image ?? NO_PIC} alt="" /></span>
              </button>
            );
          })}
          {clean && nextWin ? <span className="tw-tag" style={{ left: nextWin.style.left, top: nextWin.style.top }}>{clean}</span> : null}
          {pops.map((p) => {
            const key = [...slot].find(([a]) => a.toLowerCase() === p.coin.toLowerCase())?.[1];
            const w = key ? AT.get(key) : undefined;
            return w ? <span key={p.id} className="tw-pop" data-buy={p.buy || undefined} style={{ left: w.style.left, top: w.style.top }}>{p.buy ? "+" : "−"}{usd(p.usd)}</span> : null;
          })}
        </div>
      </div>

      <aside className="tw-look" data-out={out || undefined} data-kind={view.split(":")[0]}>
        {view === "mine" ? (
          <><h2>{clean || name}</h2><p className="tw-look-sub">{t("This window is yours")}</p><p className="tw-look-p">{t("Add a picture next. It takes about a minute.")}</p></>
        ) : view === "empty" ? (
          <><h2>{t("The first window is waiting")}</h2><p className="tw-look-p">{t("Launch the first coin on TURRET and the tower lights up.")}</p></>
        ) : view === "down" ? (
          <><h2>{t("We can't reach the data right now")}</h2><p className="tw-look-p">{t("Give it a moment. It will show up by itself.")}</p></>
        ) : c ? (
          <>
            <img className="tw-look-pic" src={c.image ?? NO_PIC} alt="" width={112} height={112} />
            <h2>{c.name}</h2>
            <p className="tw-look-sub"><span className="mono">${c.symbol}</span>{now ? <> · <Ago ts={c.createdAt} now={now} /></> : null}</p>
            <p className="tw-look-cap"><b>{usd(c.mcapUsd)}</b><Pct v={c.change24h} /></p>
            <span className="tw-look-line" data-dir={c.change24h < 0 ? "down" : "up"}><Line data={c.spark} /></span>
            <p className="tw-look-p">{t("{x}% trade tax", { x: c.taxBps / 100 })} · {c.holders === 1 ? t("1 holder") : t("{n} holders", { n: c.holders.toLocaleString("en-US") })}{c.dividend ? <> · {t("Pays holders")}</> : null}</p>
            <Link className="tw-go" href={coinHref(c)}>{t("Trade {s}", { s: c.symbol })}</Link>
          </>
        ) : null}
      </aside>
    </section>
  );
}
