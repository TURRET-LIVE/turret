"use client";
import { useApi } from "@/lib/app/api";
import { useT } from "@/lib/app/i18n";
import { OFFICIAL_COIN } from "@/lib/app/official";
import type { Boosts, Coin, CoinDetail, Stats } from "@/lib/app/types";
import { reducedMotion } from "@/lib/dom";
import { useOkb } from "../coinbits";
import { CoinList } from "../CoinList";
import { BlockNow, Feature, HowCards, MiniCoin, PayCard, SectionHead, useLeadTag, YourCard } from "../front";
import { Maker, NAME_ID } from "../Maker";
import { Btn, Empty, PageHead, Sk } from "../ui";

/** The front of the app: launch, the coin everyone is on, and every coin under it. */
export function Home() {
  const t = useT();
  const okb = useOkb();
  const tag = useLeadTag();
  const { data: coins, error } = useApi<Coin[]>("/coins?sort=trending&filter=all&limit=40", 8000);
  const { data: stats } = useApi<Stats>("/stats", 20000);
  const { data: paying } = useApi<Coin[]>("/coins?filter=dividend&sort=volume&limit=4", 15000);
  // coins with a paid Boost, and TURRET's own coin if there is one, stand first
  const { data: boosts } = useApi<Boosts>("/boosts", 15000);
  const { data: official } = useApi<CoinDetail>(OFFICIAL_COIN ? `/coins/${OFFICIAL_COIN}` : null, 20000);
  const lead = [official?.coin, ...(boosts?.active ?? []).map((b) => b.coinInfo).slice(0, 3)].filter((c) => !!c).filter((c, i, a) => a.findIndex((x) => x.address === c.address) === i);
  const front = coins ? [...lead, ...coins.filter((c) => !lead.some((l) => l.address === c.address))].slice(0, 4) : null;
  const none = !!coins && front!.length === 0;
  const manyPay = (paying?.length ?? 0) > 1;
  const how = <div className="k-hows" id="how"><HowCards /></div>;

  return (
    <>
      <PageHead title={t("Launch a coin on X Layer.")} sub={t("Pick a name, add a picture, and it trades right away. You earn from every buy and sell.")} art="tower" fact={<BlockNow />}>
        <span id="big-launch"><Btn kind="terra" size="l" icon="plus" href={none ? undefined : "/app/launch"} onClick={none ? () => document.getElementById(NAME_ID)?.focus() : undefined}>{t("Launch a coin")}</Btn></span>
        <Btn kind="soft" size="l" onClick={() => document.getElementById("how")?.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "center" })}>{t("How it works")}</Btn>
      </PageHead>
      {!front ? (error ? <Empty icon="info" title={t("We can't reach the data right now")} text={t("Give it a moment. It will show up by itself.")} /> : <div className="k-front"><Sk h={424} r={22} /><Sk h={424} r={22} /></div>) : (
        <section className="k-front" aria-label={t("Coin in front")}>
          {none ? <><Maker /><div className="k-stack" id="how"><HowCards /></div></> : (
            <>
              <Feature key={front[0]!.address} c={front[0]!} tag={tag(front[0]!)} />
              <div className="k-stack">{front.slice(1).map((c) => <MiniCoin key={c.address} c={c} tag={tag(c)} />)}{front.length < 4 ? <YourCard /> : null}</div>
            </>
          )}
        </section>
      )}
      {manyPay ? <><SectionHead title={t("Paying their holders")} href="/app/earn" more={t("See all")} /><div className="k-pays">{paying!.map((c) => <PayCard key={c.address} c={c} okb={okb} />)}</div></> : front && !none ? how : null}
      <CoinList lead={lead} tagOf={tag} payers={stats?.dividendCoins} />
      {manyPay ? <><SectionHead title={t("How it works")} />{how}</> : null}
    </>
  );
}
