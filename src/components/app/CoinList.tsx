"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type MouseEvent } from "react";
import { api, useApi, useNow } from "@/lib/app/api";
import { useDraft } from "@/lib/app/draft";
import { ago, bps, tickerFrom, usd } from "@/lib/app/format";
import { useT } from "@/lib/app/i18n";
import type { Coin } from "@/lib/app/types";
import { useWatch } from "@/lib/app/watch";
import { coinHref, Standing, WatchStar } from "./coinbits";
import { GradCell, LineMark, Pair } from "./front";
import { Ic } from "./icons";
import { useStartCap } from "./Maker";
import { NO_PIC } from "./Rail";
import { Btn, Pct, Select, Sk } from "./ui";

type Tab = "trending" | "new" | "all" | "dividend" | "graduated" | "boosted" | "watch";
type Sort = "trending" | "new" | "mcap" | "volume" | "ath";
const PAGE = 40;

/** Every coin in one table. The front page and "All coins" share it; the second one can also be sorted. */
export function CoinList({ lead = [], tagOf, payers, sortable }: { lead?: Coin[]; tagOf?: (c: Coin) => string | undefined; payers?: number; sortable?: boolean }) {
  const t = useT();
  const router = useRouter();
  const now = useNow(10);
  const { coins: starred } = useWatch();
  const draft = useDraft();
  const start = useStartCap(draft.usdc);
  const [tab, setTab] = useState<Tab>(sortable ? "all" : "trending");
  const [sort, setSort] = useState<Sort>("trending");
  const [pair, setPair] = useState<"all" | "okb" | "usdc">("all");
  const [more, setMore] = useState<Coin[]>([]);
  const [loading, setLoading] = useState(false);
  const [end, setEnd] = useState(false);

  const watching = tab === "watch";
  const by = sortable ? sort : tab === "new" ? "new" : tab === "dividend" || tab === "graduated" ? "mcap" : "trending";
  const only = tab === "dividend" || tab === "graduated" || tab === "boosted" ? tab : "all";
  const base = watching ? "/coins?sort=mcap&limit=200" : `/coins?sort=${by}&filter=${only}${pair === "all" ? "" : `&quote=${pair}`}&limit=${PAGE}`;
  const { data, error } = useApi<Coin[]>(base, 8000);
  useEffect(() => { setMore([]); setEnd(false); }, [base]);

  const inPair = (c: Coin) => pair === "all" || c.quoteSymbol.toLowerCase() === pair;
  const first = tab === "trending" ? lead.filter(inPair) : [];
  const seen = new Set<string>();
  const rows = !data ? null : [...first, ...data, ...more].filter((c) => {
    if (seen.has(c.address) || (watching && !(inPair(c) && starred.some((a) => a.toLowerCase() === c.address.toLowerCase())))) return false;
    seen.add(c.address);
    return true;
  });
  const full = !!data && data.length >= PAGE && !end && !watching;
  const own = !!rows && !full && rows.length < 10 && (tab === "trending" || tab === "new" || tab === "all");
  const loadMore = async () => {
    setLoading(true);
    try {
      const next = await api<Coin[]>(`${base}&offset=${(data?.length ?? 0) + more.length}`);
      setMore((m) => [...m, ...next]);
      if (next.length < PAGE) setEnd(true);
    } catch { /* the button stays: try again */ } finally { setLoading(false); }
  };
  const open = (href: string) => (e: MouseEvent) => { if (!(e.target as HTMLElement).closest("a,button")) router.push(href); };

  const tabs: [Tab, string, number?][] = sortable
    ? [["all", t("All")], ["dividend", t("Pays holders"), payers], ["graduated", t("Graduated")], ["boosted", t("Boosted")], ["watch", t("Watchlist"), starred.length]]
    : [["trending", t("Trending")], ["new", t("New")], ["dividend", t("Pays holders"), payers], ["graduated", t("Graduated")], ["watch", t("Watchlist"), starred.length]];
  const nothing = error && !data ? t("We can't reach the data right now. Give it a moment.") : tab === "graduated" ? t("No coin has reached $60K yet. The first one gets its badge here.")
    : watching ? t("Tap the star on any coin to keep it here.") : tab === "boosted" ? t("Every top place is free right now.") : tab === "dividend" ? t("No coin shares its tax yet") : t("No coins here yet.");
  const yourName = draft.name.trim();

  return (
    <section className="k-list" id="coins">
      <div className="k-bar-top">
        <div className="k-tabs" role="group" aria-label={t("Which coins")}>
          {tabs.map(([v, label, n]) => <button key={v} type="button" aria-pressed={v === tab} onClick={() => setTab(v)}>{label}{n ? <i>{n}</i> : null}</button>)}
        </div>
        <div className="k-tabs k-tabs--small">
          <span role="group" aria-label={t("Pair coin")}>{(["all", "okb", "usdc"] as const).map((p) => <button key={p} type="button" aria-pressed={p === pair} onClick={() => setPair(p)}>{p === "all" ? t("All pairs") : <Pair s={p.toUpperCase()} />}</button>)}</span>
          {sortable ? <Select align="right" label={t("Sort by")} value={sort} onChange={setSort} items={[
            { value: "trending", label: t("Most traded now") }, { value: "new", label: t("Newest") }, { value: "mcap", label: t("Biggest market cap") }, { value: "volume", label: t("Most volume ever") }, { value: "ath", label: t("Closest to its top") },
          ]} /> : null}
        </div>
      </div>
      <div className="k-table">
        <table>
          <thead><tr><th className="n num">#</th><th>{t("Coin")}</th><th className="w-pair">{t("Pair")}</th><th className="n">{t("Market cap")}</th><th className="n w-s">{t("24h")}</th><th className="w-chart">{t("Chart")}</th><th className="n w-m">{t("Volume")}</th><th className="n w-m">{t("Holders")}</th><th className="n w-l">{t("Tax")}</th><th className="n w-l">{t("Age")}</th><th className="w-l">{t("To Graduated")}</th><th aria-label={t("Watchlist")} /></tr></thead>
          <tbody>
            {!rows && !error ? Array.from({ length: 6 }, (_, i) => <tr key={i} className="k-wait"><td colSpan={12}><Sk h={22} /></td></tr>) : null}
            {rows?.map((c, i) => (
              <tr key={c.address} onClick={open(coinHref(c))}>
                <td className="n num">{i + 1}</td>
                <td className="k-coin"><Link href={coinHref(c)}>
                  <img src={c.image ?? NO_PIC} alt="" loading="lazy" />
                  <span><b>{c.name}</b><small>${c.symbol}<Standing c={c} />{tagOf?.(c) ? <em className="t-ink">{tagOf(c)}</em> : null}{c.dividend && c.holderBps > 0 ? <em className="t-up">{t("Pays holders")}</em> : null}{c.dividend && c.burnBps > 0 ? <em className="t-terra">{t("Burns")}</em> : null}</small></span>
                </Link></td>
                <td className="w-pair"><Pair s={c.quoteSymbol} /></td>
                <td className="n"><b>{usd(c.mcapUsd)}</b><span className="only-s"><Pct v={c.change24h} /></span></td>
                <td className="n w-s"><Pct v={c.change24h} /></td>
                <td className="w-chart"><LineMark data={c.spark} down={c.change24h < 0} w={92} h={30} /></td>
                <td className="n w-m">{usd(c.volume24hUsd)}</td>
                <td className="n w-m">{c.holders.toLocaleString("en-US")}</td>
                <td className="n w-l">{bps(c.taxBps)}</td>
                <td className="n w-l">{now ? ago(c.createdAt, now) : ""}</td>
                <td className="w-l"><GradCell c={c} /></td>
                <td className="k-st"><WatchStar coin={c.address} /></td>
              </tr>
            ))}
            {own ? (
              <tr className="k-you" onClick={open("/app/launch")}>
                <td className="n num">{rows.length + 1}</td>
                <td className="k-coin"><Link href="/app/launch"><img src={draft.pic ?? NO_PIC} alt="" /><span><b>{yourName || t("Your coin")}</b><small>${tickerFrom(draft.name) || "TICKER"}</small></span></Link></td>
                <td className="w-pair"><Pair s={draft.usdc ? "USDC" : "OKB"} /></td>
                <td className="n"><b>{start ? usd(start) : "–"}</b></td>
                <td className="n w-s v-mute">{t("New")}</td><td className="w-chart" /><td className="n w-m v-mute">$0</td><td className="n w-m v-mute">0</td><td className="n w-l">{draft.tax}%</td><td className="n w-l v-mute">0m</td>
                <td className="k-lnk" colSpan={2}><Link href="/app/launch">{t("Launch it")}<Ic n="right" /></Link></td>
              </tr>
            ) : null}
            {(rows && !rows.length && !own) || (error && !data) ? <tr className="k-nil"><td colSpan={12}>{nothing}</td></tr> : null}
          </tbody>
        </table>
      </div>
      {watching ? <p className="k-after"><Link href="/app/watchlist"><Ic n="bell" />{t("Set a price alert on a coin you watch")}</Link></p> : null}
      {full ? <p className="k-after"><Btn kind="soft" busy={loading} onClick={() => void loadMore()}>{t("Show more")}</Btn></p> : null}
    </section>
  );
}
