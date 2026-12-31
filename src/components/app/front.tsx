"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { useLive } from "@/components/Live";
import { useApi, useNow } from "@/lib/app/api";
import { ago, bps, quoteDecimals, units, usd } from "@/lib/app/format";
import { useT } from "@/lib/app/i18n";
import { isOfficial, OFFICIAL_COIN, standingOf } from "@/lib/app/official";
import { useTone } from "@/lib/app/tone";
import type { Coin } from "@/lib/app/types";
import { vars } from "@/lib/dom";
import { Area, full, useLine } from "./Area";
import { coinHref, Standing } from "./coinbits";
import { Ic } from "./icons";
import { NO_PIC } from "./Rail";
import { Chip, Copy, Pct, QuoteLogo, Sk, Tick } from "./ui";

export const Pair = ({ s }: { s: string }) => <span className="k-pair"><QuoteLogo symbol={s} />{s}</span>;
export const Bar = ({ v }: { v: number }) => <span className="k-bar"><i style={{ transform: `scaleX(${Math.min(1, Math.max(0, v))})` }} /></span>;

/** The live block, for the picture beside a headline. */
export function BlockNow() {
  const t = useT();
  const { block } = useLive();
  return <><i className="k-beat" />{t("Block")} <b>{block || "–"}</b></>;
}

/** A card in the colour of the coin's own picture, or in a colour of ours while there is no coin. */
export function Tinted({ src, tone, className, href, children }: { src?: string | null; tone?: string; className: string; href?: string; children: ReactNode }) {
  const own = useTone(src), st = vars({ "--c": tone ?? own });
  return href ? <Link className={className} style={st} href={href}>{children}</Link> : <article className={className} style={st}>{children}</article>;
}

/** Who gets the tax, in shares of 100. Read from the coin itself, so it stays right if TURRET's own share changes. */
export function taxParts(c: Pick<Coin, "platformBps" | "dividend" | "holderBps" | "burnBps">) {
  const platform = c.platformBps / 100, rest = 100 - platform;
  const holders = c.dividend ? (rest * c.holderBps) / 10_000 : 0, burn = c.dividend ? (rest * c.burnBps) / 10_000 : 0;
  return { creator: rest - holders - burn, holders, burn, platform };
}

export function TaxSplit({ parts }: { parts: [string, number][] }) {
  const on = parts.filter(([, v]) => v > 0);
  return (
    <>
      <span className="k-split">{on.map(([n, v]) => <i key={n} style={{ flex: v }} />)}</span>
      <ul className="k-parts">{on.map(([n, v]) => <li key={n}>{n}<b>{v % 1 ? v.toFixed(1) : v}%</b></li>)}</ul>
    </>
  );
}

/** The address of TURRET's own coin, whole where there is room, cut in the middle where there is not. */
function OfficialAddress() {
  const t = useT();
  const a = OFFICIAL_COIN!;
  return <p className="k-ca"><b>{t("CA")}</b><span className="mono" title={a}><i>{a.slice(0, -10)}</i>{a.slice(-10)}</span><Copy text={a} label={t("Copy the contract address")} /></p>;
}

/** The coin in front: its picture, its numbers, who its tax pays, and its line. */
export function Feature({ c, tag }: { c: Coin; tag?: string }) {
  const t = useT();
  const now = useNow(10);
  const pts = useLine(c);
  const p = taxParts(c);
  return (
    <Tinted src={c.image} className="k-feat">
      <Link className="k-feat-pic" href={coinHref(c)} tabIndex={-1} aria-hidden="true"><img src={c.image ?? NO_PIC} alt="" /></Link>
      <div className="k-feat-id">
        <h2><Link href={coinHref(c)}>{c.name}</Link></h2>
        <p className="k-line"><span>${c.symbol}</span><Pair s={c.quoteSymbol} /><span>{now ? ago(c.createdAt, now) : ""}</span><Standing c={c} />{tag ? <em>{tag}</em> : null}</p>
        <p className="k-cap"><b><Tick v={c.mcapUsd}>{full(c.mcapUsd)}</Tick></b><Pct v={c.change24h} /></p>
        <dl><div><dt>{t("24h volume")}</dt><dd>{usd(c.volume24hUsd)}</dd></div><div><dt>{t("Holders")}</dt><dd>{c.holders.toLocaleString("en-US")}</dd></div><div><dt>{t("Trade tax")}</dt><dd>{bps(c.taxBps)}</dd></div></dl>
        {isOfficial(c.address) ? <OfficialAddress /> : null}
      </div>
      <div className="k-feat-side">
        <h3>{t("Who the {x} tax pays", { x: bps(c.taxBps) })}</h3>
        <TaxSplit parts={[[t("Creator"), p.creator], [t("Holders"), p.holders], [t("Buy and burn"), p.burn], ["TURRET", p.platform]]} />
        <Link className="v-btn v-btn--block" data-kind="deep" href={coinHref(c)}>{t("Trade {s}", { s: c.symbol })}</Link>
      </div>
      <Area pts={pts} id={c.address} />
    </Tinted>
  );
}

export function LineMark({ data, down, w = 96, h = 40 }: { data: number[] | undefined; down?: boolean; w?: number; h?: number }) {
  if (!data || data.length < 2) return <svg className="k-spark" viewBox={`0 0 ${w} ${h}`} aria-hidden="true" />;
  const hi = Math.max(...data), lo = Math.min(...data), span = hi - lo;
  const d = `M${data.map((v, i) => `${((i / (data.length - 1)) * w).toFixed(1)} ${(span > 0 ? 3 + (1 - (v - lo) / span) * (h - 6) : h / 2).toFixed(1)}`).join("L")}`;
  return <svg className={`k-spark ${down ? "v-down" : "v-up"}`} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true"><path className="k-fill" d={`${d}L${w} ${h}L0 ${h}Z`} /><path d={d} /></svg>;
}

export function MiniCoin({ c, tag }: { c: Coin; tag?: string }) {
  return (
    <Tinted src={c.image} className="k-mini" href={coinHref(c)}>
      <img src={c.image ?? NO_PIC} alt="" />
      <span className="k-mini-t"><b>{c.name}</b><small>${c.symbol} <Standing c={c} />{tag ? <em>{tag}</em> : null}<Pair s={c.quoteSymbol} /></small></span>
      <span className="k-mini-v"><b>{usd(c.mcapUsd)}</b><Pct v={c.change24h} /></span>
      <LineMark data={c.spark} down={c.change24h < 0} />
    </Tinted>
  );
}

/** The free place: terracotta, always leads to the launch form. */
export function YourCard({ title, text }: { title?: string; text?: string }) {
  const t = useT();
  return (
    <Link className="k-mini k-yours" href="/app/launch">
      <span className="k-plus"><Ic n="plus" /></span>
      <span className="k-mini-t"><b>{title ?? t("Your coin here")}</b><small>{text ?? t("It shows up the moment you launch it.")}</small></span>
    </Link>
  );
}

/** A few words on one of our own reliefs (bricks, battlements, coins). */
export function Relief({ pic, title, children }: { pic: "bricks" | "walls" | "coins"; title: string; children: ReactNode }) {
  return <div className="k-how" style={{ backgroundImage: `linear-gradient(90deg, rgb(0 0 0 / 0.2), transparent 72%), url(/assets/cards/${pic}.webp)` }}><h3>{title}</h3><p>{children}</p></div>;
}

export function HowCards() {
  const t = useT();
  return (
    <>
      <Relief pic="bricks" title={t("Launch")}>{t("A name, a picture and one signature. You pay only the gas.")}</Relief>
      <Relief pic="walls" title={t("Trade")}>{t("Your coin trades on Uniswap v4 from the first second.")}</Relief>
      <Relief pic="coins" title={t("Earn")}>{t("Every buy and sell pays the tax to you. Claim it any time.")}</Relief>
    </>
  );
}

export const paidToHolders = (c: Coin, okb: number) => units(c.holdersEarned, quoteDecimals(c.quote)) * (c.quoteSymbol === "USDC" ? 1 : okb);

/** A coin that pays its holders: what it has paid so far and how much of its tax goes to them. */
export function PayCard({ c, okb }: { c: Coin; okb: number }) {
  const t = useT();
  const share = taxParts(c).holders;
  return (
    <Tinted src={c.image} className="k-pay" href={coinHref(c)}>
      <img src={c.image ?? NO_PIC} alt="" /><span><b>{c.name}</b><small>${c.symbol} <Standing c={c} /></small></span><strong>{usd(paidToHolders(c, okb))}</strong>
      <Bar v={share / 100} />
      <small>{t("{x}% of the tax", { x: share % 1 ? share.toFixed(1) : share })}</small><small>{t("paid so far")}</small>
    </Tinted>
  );
}

export const SectionHead = ({ title, href, more, children }: { title: string; href?: string; more?: string; children?: ReactNode }) => (
  <div className="k-head"><h2>{title}</h2>{href ? <Link href={href}>{more}<Ic n="right" /></Link> : children}</div>
);

/** A paid place, said on the card itself. A coin that has to say whose it is says that first. */
export function useLeadTag() {
  const t = useT();
  return (c: Coin) => (c.boostedUntil && !standingOf(c) ? t("Boosted") : undefined);
}

export const GradCell = ({ c }: { c: Coin }) => {
  const t = useT();
  const tone = useTone(c.image);
  return c.graduated ? <Chip tone="gold" icon="trophy">{t("Graduated")}</Chip> : <span className="k-grad" style={vars({ "--c": tone })}><Bar v={c.progress / 100} />{c.progress.toFixed(0)}%</span>;
};

/** Three coins people are trading, for pages that would otherwise end early. */
export function TrendingRow() {
  const t = useT();
  const { data } = useApi<Coin[]>("/coins?sort=trending&limit=3", 20000);
  return (
    <>
      <SectionHead title={t("Trending")} href="/app/coins" more={t("See all")} />
      <div className="p-three">
        {!data ? [0, 1, 2].map((i) => <Sk key={i} h={118} r={20} />) : data.map((c) => <MiniCoin key={c.address} c={c} />)}
        {data && data.length < 3 ? <YourCard title={data.length ? t("Your next coin here") : t("Your first coin here")} /> : null}
      </div>
    </>
  );
}
