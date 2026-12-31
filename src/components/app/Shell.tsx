"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { isAddress } from "viem";
import { LangSwitch } from "@/components/Lang";
import { LiveProvider } from "@/components/Live";
import { api, useApi } from "@/lib/app/api";
import type { Deployment } from "@/lib/app/chain";
import { short, usd } from "@/lib/app/format";
import { useT } from "@/lib/app/i18n";
import type { Coin } from "@/lib/app/types";
import { useWatch, watch } from "@/lib/app/watch";
import { Boot } from "./Boot";
import { Standing } from "./coinbits";
import { Ic, type IconName } from "./icons";
import { Rail } from "./Rail";
import { toast, Toaster } from "./toast";
import { Btn, CoinImg, Copy, Modal, Pct } from "./ui";
import { useWallet, WalletProvider } from "./wallet";

const under = (path: string, href: string) => path === href || path.startsWith(`${href}/`);
type Item = { href: string; label: string; icon: IconName; on: boolean };

/** Every page in one row: the market, then what is yours, then the guide. */
function useNav(path: string): (Item | null)[] {
  const t = useT();
  const one = (href: string, icon: IconName, label: string): Item => ({ href, icon, label, on: under(path, href) });
  return [
    { href: "/app", icon: "coins", label: t("Coins"), on: path === "/app" || ["/app/coins", "/app/coin", "/app/watchlist"].some((h) => under(path, h)) },
    one("/app/ranks", "trophy", t("Ranks")), one("/app/activity", "swap", t("Activity")), null,
    one("/app/portfolio", "wallet", t("Portfolio")), one("/app/creators", "user", t("My coins")), one("/app/earn", "gift", t("Holder pay")), one("/app/guard", "shield", t("Guard")), null,
    one("/app/docs", "book", t("Docs")),
  ];
}

// ------------------------------------------------------------------ search

function Search({ onLeave }: { onLeave: () => void }) {
  const t = useT();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [hits, setHits] = useState<Coin[] | null>(null);
  const [at, setAt] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const term = q.trim();

  useEffect(() => {
    if (!term) return setHits(null);
    let on = true;
    const id = setTimeout(() => {
      void api<Coin[]>(`/coins?q=${encodeURIComponent(term)}&limit=7`).then((r) => { if (on) { setHits(r); setAt(0); } }).catch(() => { if (on) setHits([]); });
    }, 180);
    return () => { on = false; clearTimeout(id); };
  }, [term]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.key === "/" && !/^(INPUT|TEXTAREA)$/.test(el?.tagName ?? "") && !el?.isContentEditable) { e.preventDefault(); input.current?.focus(); }
    };
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) { setOpen(false); onLeave(); } };
    document.addEventListener("keydown", key);
    document.addEventListener("pointerdown", out);
    return () => { document.removeEventListener("keydown", key); document.removeEventListener("pointerdown", out); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const go = (href: string) => { setOpen(false); setQ(""); input.current?.blur(); onLeave(); router.push(href); };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { setOpen(false); input.current?.blur(); onLeave(); }
    if (e.key === "ArrowDown") { e.preventDefault(); setAt((a) => Math.min((hits?.length ?? 1) - 1, a + 1)); }
    if (e.key === "ArrowUp") { e.preventDefault(); setAt((a) => Math.max(0, a - 1)); }
    if (e.key === "Enter") {
      if (hits?.[at]) go(`/app/coin/${hits[at]!.address}`);
      else if (isAddress(term)) go(`/app/coin/${term}`);
    }
  };
  return (
    <div className="v-search" ref={box} data-open={(open && !!term) || undefined}>
      <Ic n="search" />
      <input
        ref={input} value={q} placeholder={t("Search a coin")} aria-label={t("Search a coin, a ticker or paste an address")} autoComplete="off" spellCheck={false}
        onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onKeyDown={onKey}
      />
      <kbd>/</kbd>
      {open && term ? (
        <div className="v-search-pop">
          {hits === null ? <p className="v-search-note"><i className="v-spin" /> {t("Looking…")}</p> : hits.length === 0 ? (
            <div className="v-search-none">
              <b>{t("We couldn't find that one. Want to launch it first?")}</b>
              <Btn kind="terra" size="s" icon="launch" onClick={() => go(`/app/launch?name=${encodeURIComponent(term.slice(0, 32))}`)}>{t("Launch “{x}”", { x: term.slice(0, 24) })}</Btn>
            </div>
          ) : hits.map((c, i) => (
            <button key={c.address} type="button" className="v-search-row" data-at={i === at || undefined} onPointerEnter={() => setAt(i)} onClick={() => go(`/app/coin/${c.address}`)}>
              <CoinImg src={c.image} size={30} />
              <span><b>{c.name}</b><small>${c.symbol} · {short(c.address)} <Standing c={c} /></small></span>
              <span className="mono">{usd(c.mcapUsd)}</span>
              <Pct v={c.change24h} />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

// ------------------------------------------------------------------ wallet

function WalletButton() {
  const t = useT();
  const w = useWallet();
  const [menu, setMenu] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menu) return;
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setMenu(false); };
    document.addEventListener("pointerdown", out);
    return () => document.removeEventListener("pointerdown", out);
  }, [menu]);
  if (!w.address) return <Btn kind="ink" onClick={w.openModal}>{t("Connect")}</Btn>;
  return (
    <div className="v-wbtn" ref={box}>
      <button type="button" className="v-btn" data-kind="line" data-size="m" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu((m) => !m)}>
        <span className="v-wdot" /><span className="mono">{short(w.address, 4, 4)}</span>
      </button>
      {menu ? (
        <div className="v-pop v-wmenu" role="menu">
          <div className="v-wmenu-top"><small>{w.walletName}</small><span className="mono">{short(w.address, 8, 6)} <Copy text={w.address} /></span></div>
          <Link role="menuitem" href="/app/portfolio" onClick={() => setMenu(false)}><Ic n="wallet" />{t("Portfolio")}</Link>
          <Link role="menuitem" href="/app/creators" onClick={() => setMenu(false)}><Ic n="user" />{t("My coins")}</Link>
          <Link role="menuitem" href="/app/earn" onClick={() => setMenu(false)}><Ic n="coins" />{t("Holder pay")}</Link>
          <Link role="menuitem" href="/app/guard" onClick={() => setMenu(false)}><Ic n="shield" />{t("My auto orders")}</Link>
          <button role="menuitem" type="button" onClick={() => { setMenu(false); w.disconnect(); }}><Ic n="x" />{t("Disconnect")}</button>
        </div>
      ) : null}
    </div>
  );
}

const INSTALL: [string, string, string][] = [
  ["OKX Wallet", "/assets/logos/okx-wallet.svg", "https://web3.okx.com/download"],
  ["Rabby", "/assets/logos/rabby.svg", "https://rabby.io"],
  ["MetaMask", "/assets/logos/metamask.svg", "https://metamask.io/download"],
];

function WalletModal() {
  const t = useT();
  const w = useWallet();
  return (
    <Modal open={w.modal} onClose={w.closeModal} title={t("Connect a wallet")} width={420}>
      <p className="v-note">{t("Your coins stay in your own wallet. TURRET never holds them.")}</p>
      {w.options.length === 0 ? (
        <>
          <p className="v-note">{t("We didn't find a wallet in this browser. Any of these works on X Layer:")}</p>
          <div className="v-wlist">
            {INSTALL.map(([name, icon, href]) => (
              <a key={name} className="v-wopt" href={href} target="_blank" rel="noreferrer"><img src={icon} alt="" width={28} height={28} /><b>{name}</b><Ic n="ext" /></a>
            ))}
          </div>
        </>
      ) : (
        <div className="v-wlist">
          {w.options.map((o) => (
            <button key={o.id} type="button" className="v-wopt" disabled={!!w.connecting} onClick={() => void w.connect(o)}>
              {o.icon ? <img src={o.icon} alt="" width={28} height={28} /> : <span className="v-wglyph"><Ic n="wallet" /></span>}
              <b>{o.name}</b>
              {o.note ? <small>{o.note}</small> : null}
              {w.connecting === o.id ? <i className="v-spin" /> : <Ic n="right" />}
            </button>
          ))}
        </div>
      )}
      {w.d.network === "fork" ? <p className="v-note v-note--warn">{t("Local test network: these are test wallets with test OKB. Nothing here is real money.")}</p> : null}
    </Modal>
  );
}

// ------------------------------------------------------------------ price alerts (checked while the app is open)

function AlertWatcher() {
  const t = useT();
  const { alerts } = useWatch();
  const armed = alerts.filter((a) => !a.firedAt);
  const { data } = useApi<Coin[]>(armed.length ? "/coins?sort=mcap&limit=200" : null, 15000);
  useEffect(() => {
    if (!data) return;
    for (const a of armed) {
      const c = data.find((x) => x.address.toLowerCase() === a.coin.toLowerCase());
      if (!c) continue;
      if (a.side === "above" ? c.mcapUsd >= a.mcapUsd : c.mcapUsd <= a.mcapUsd) {
        watch.fire(a.id);
        const title = t("${s} is {side} {x}", { s: c.symbol, side: a.side === "above" ? t("above") : t("below"), x: usd(a.mcapUsd) });
        toast({ kind: "info", title, text: t("Market cap now {x}", { x: usd(c.mcapUsd) }) });
        if (typeof Notification !== "undefined" && Notification.permission === "granted") new Notification("TURRET", { body: title, icon: "/icon.svg" });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);
  return null;
}

// ------------------------------------------------------------------ the frame

/** The three pages where the work itself needs the right side: the trade box, the preview, the share kit. */
const ALONE = ["/app/coin", "/app/launch", "/app/kit"];

function Frame({ d, children }: { d: Deployment; children: ReactNode }) {
  const t = useT();
  const path = usePathname();
  const nav = useNav(path);
  const [find, setFind] = useState(false);
  // the bar's own Launch button comes in once the page's big one has scrolled away
  const [past, setPast] = useState(path !== "/app" && path !== "/app/launch");
  useEffect(() => {
    window.scrollTo(0, 0);
    setFind(false);
    const big = document.getElementById("big-launch");
    if (!big) return setPast(path !== "/app/launch");
    const io = new IntersectionObserver((es) => setPast(!es[es.length - 1]!.isIntersecting), { rootMargin: "-70px 0px 0px" });
    io.observe(big);
    return () => io.disconnect();
  }, [path]);
  useEffect(() => { if (find) document.querySelector<HTMLInputElement>(".v-search input")?.focus(); }, [find]);
  const alone = ALONE.some((h) => under(path, h));
  const dock: [string, IconName, string, boolean][] = [
    ["/app", "coins", t("Coins"), !!nav[0]?.on], ["/app/ranks", "trophy", t("Ranks"), under(path, "/app/ranks")], ["/app/launch", "plus", t("Launch"), under(path, "/app/launch")],
    ["/app/activity", "swap", t("Activity"), under(path, "/app/activity")], ["/app/portfolio", "wallet", t("Wallet"), ["/app/portfolio", "/app/creators", "/app/earn", "/app/guard"].some((h) => under(path, h))],
  ];
  const mine = dock[4]![3];
  return (
    <div className="tapp" data-past={past || undefined}>
      <header className="k-top" data-find={find || undefined}>
        <Link className="k-brand" href="/" title={t("Home")}>
          <img src="/assets/mark.svg" alt="" width={34} height={34} /><b>TURRET</b>
          {d.network === "fork" ? <em>{t("Test")}</em> : null}
        </Link>
        <nav className="k-menu" aria-label={t("Menu")}>
          {nav.map((it, i) => (it ? <Link key={it.href} href={it.href} aria-current={it.on ? "page" : undefined}><Ic n={it.icon} />{it.label}</Link> : <hr key={i} />))}
        </nav>
        <div className="k-end">
          <div className="k-findbox">
            <Search onLeave={() => setFind(false)} />
            <button type="button" className="k-findbtn" aria-label={t("Search")} aria-expanded={find} onClick={() => setFind(true)}><Ic n="search" /></button>
          </div>
          <LangSwitch />
          <WalletButton />
          <Link className="v-btn k-top-launch" data-kind="terra" href="/app/launch" tabIndex={past ? 0 : -1} aria-hidden={!past || undefined}><Ic n="plus" /><span>{t("Launch")}</span></Link>
        </div>
      </header>
      {/* on a phone the wallet's pages have no place in the bar: they share one row here */}
      {mine ? (
        <nav className="k-own" aria-label={t("Wallet")}>
          {nav.slice(4, 8).map((it) => it && <Link key={it.href} href={it.href} aria-current={it.on ? "page" : undefined}>{it.label}</Link>)}
        </nav>
      ) : null}
      <div className="k-cols" data-alone={alone || undefined}>
        <div className="k-col">
          <main className="v-page">{children}</main>
          <footer className="k-foot">
            <span><img src="/assets/logos/xlayer.png" alt="" width={18} height={18} />X Layer</span>
            <span><img src="/assets/logos/uniswap.svg" alt="" width={18} height={18} />Uniswap v4</span>
            <span className="k-foot-r">
              <Link href="/app/stats">{t("Stats")}</Link>
              <Link href="/app/docs">{t("Docs")}</Link>
              <Link href="/app/terms">{t("Terms")}</Link>
              <a href={`https://www.oklink.com/xlayer/address/${d.launcher}`} target="_blank" rel="noreferrer">{t("Contract")}</a>
              <Link href="/">{t("Home")}</Link>
            </span>
            <LangSwitch />
          </footer>
        </div>
        {alone ? null : <Rail show={path === "/app/activity" ? "coins" : "trades"} />}
      </div>
      <nav className="k-dock" aria-label={t("Menu")}>
        {dock.map(([href, icon, label, on]) => <Link key={href} href={href} className={icon === "plus" ? "k-go" : undefined} aria-current={on ? "page" : undefined}><i><Ic n={icon} /></i>{label}</Link>)}
      </nav>
      <WalletModal />
      <Toaster />
      <AlertWatcher />
    </div>
  );
}

export function Shell({ d, boot, children }: { d: Deployment; boot: boolean; children: ReactNode }) {
  return (
    <WalletProvider d={d}>
      <LiveProvider on>
        {boot ? <Boot /> : null}
        <Frame d={d}>{children}</Frame>
      </LiveProvider>
    </WalletProvider>
  );
}
