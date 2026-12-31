"use client";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useApi } from "@/lib/app/api";
import { usd } from "@/lib/app/format";
import { useT } from "@/lib/app/i18n";
import type { Coin, Leaderboard, Stats } from "@/lib/app/types";
import { CoinCell, coinHref, Standing } from "../coinbits";
import { LineMark, SectionHead, Tinted } from "../front";
import { Ic } from "../icons";
import { NO_PIC } from "../Rail";
import { Addr, Btn, PageHead, Pct, Seg, Sk } from "../ui";
import { useWallet } from "../wallet";

/** One of the three steps. A step nobody stands on yet leads to the launch form. */
function Step({ c, place }: { c: Coin | undefined; place: 1 | 2 | 3 }) {
  const t = useT();
  const name = [t("1st"), t("2nd"), t("3rd")][place - 1];
  if (!c) {
    return (
      <Link className="r-step r-free" data-place={place} href="/app/launch">
        <span className="r-pic"><Ic n="plus" /></span>
        <em>{name}</em><b>{t("This place is free")}</b><span className="r-sub">{place === 1 ? t("Launch a coin and take it.") : t("Waiting for a coin")}</span>
      </Link>
    );
  }
  return (
    <Tinted src={c.image} className={`r-step r-step--${place}`} href={coinHref(c)}>
      <img className="r-pic" src={c.image ?? NO_PIC} alt="" />
      <em>{name}</em><b>{c.name}</b><span className="r-sub">${c.symbol} <Standing c={c} /></span>
      <strong>{usd(c.mcapUsd)}</strong><Pct v={c.change24h} />
      <LineMark data={c.spark} down={c.change24h < 0} />
    </Tinted>
  );
}

type Row = { address: string; value: string; note: string; v: number };
/** People in order, each with a bar against the one in front. Empty places are shown as empty, so the board is never blank. */
function Board({ title, by, rows, none, act }: { title: string; by: string; rows: Row[] | undefined; none: string; act: ReactNode }) {
  const t = useT();
  const { address } = useWallet();
  const top = rows?.[0]?.v || 1;
  return (
    <section className="v-panel r-board">
      <header className="v-panel-head"><b>{title}</b><span className="v-panel-right">{by}</span></header>
      <ol className="v-panel-body">
        {!rows ? Array.from({ length: 5 }, (_, i) => <li key={i}><Sk h={24} /></li>) : rows.map((r, i) => (
          <li key={r.address} data-me={address?.toLowerCase() === r.address.toLowerCase() || undefined}>
            <i className="r-fill" style={{ transform: `scaleX(${Math.max(0.02, r.v / top)})` }} />
            <span className="r-n">{i + 1}</span><Addr a={r.address} /><small>{r.note}</small><b>{r.value}</b>
          </li>
        ))}
        {rows && rows.length < 5 ? Array.from({ length: 5 - rows.length }, (_, i) => <li key={i} className="r-open"><span className="r-n">{rows.length + i + 1}</span><span>{t("Free")}</span></li>) : null}
      </ol>
      {rows?.length === 0 ? <p className="r-none"><span>{none}</span>{act}</p> : null}
    </section>
  );
}

export function Ranks() {
  const t = useT();
  const [days, setDays] = useState(7);
  const { data } = useApi<Leaderboard>(`/leaderboard?days=${days}`, 30000);
  const { data: top } = useApi<Coin[]>("/coins?sort=mcap&limit=10", 20000);
  const { data: stats } = useApi<Stats>("/stats", 20000);
  const rest = top?.slice(3) ?? [];
  return (
    <>
      <PageHead title={t("Who's doing well")} sub={t("The biggest coins, the creators who earned the most and the traders who moved the most. All counted from the chain.")} art="dusk" fact={<><Ic n="coins" />{t("Coins live")} <b>{stats ? stats.coins.toLocaleString("en-US") : "–"}</b></>}>
        <Btn kind="terra" size="l" icon="plus" href="/app/launch">{t("Launch a coin")}</Btn>
      </PageHead>
      <section className="r-stage" aria-label={t("Biggest coins")}>
        {!top ? [1, 2, 3].map((p) => <span key={p} className="r-step" data-place={p}><Sk h={150} r={14} /></span>) : ([1, 2, 3] as const).map((p) => <Step key={p} place={p} c={top[p - 1]} />)}
      </section>
      {rest.length ? (
        <div className="r-rest">
          {rest.map((c, i) => <div key={c.address}><span className="r-n">{i + 4}</span><CoinCell c={c} size={36} /><span className="r-end"><b>{usd(c.mcapUsd)}</b><Pct v={c.change24h} /></span></div>)}
        </div>
      ) : null}
      <SectionHead title={t("People")}>
        <Seg size="s" label={t("Period")} value={days} onChange={setDays} items={[{ value: 1, label: t("Today") }, { value: 7, label: t("7 days") }, { value: 30, label: t("30 days") }]} />
      </SectionHead>
      <div className="p-two">
        <Board title={t("Top creators")} by={t("by tax earned")} none={t("No one on the board yet. It could be you.")} act={<Btn kind="terra" size="s" href="/app/launch">{t("Launch a coin")}</Btn>}
          rows={data?.creators.map((r) => ({ address: r.address, value: usd(r.earnedUsd), v: r.earnedUsd, note: r.coins === 1 ? t("1 coin") : t("{n} coins", { n: r.coins }) }))} />
        <Board title={t("Top traders")} by={t("by volume")} none={t("Quiet for now. The first trade will land here.")} act={<Btn kind="ink" size="s" href="/app/coins">{t("Browse coins")}</Btn>}
          rows={data?.traders.map((r) => ({ address: r.address, value: usd(r.volumeUsd), v: r.volumeUsd, note: r.trades === 1 ? t("1 trade") : t("{n} trades", { n: r.trades }) }))} />
      </div>
    </>
  );
}
