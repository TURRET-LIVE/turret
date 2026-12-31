"use client";
import Link from "next/link";
import { useState } from "react";
import { api, refresh, useApi, useNow } from "@/lib/app/api";
import { boostAbi, hookAbi } from "@/lib/app/chain";
import { clock, quoteAmount, units, usd } from "@/lib/app/format";
import { useT } from "@/lib/app/i18n";
import { cleanLinks, cleanText, profileMessage } from "@/lib/app/profile";
import type { Boosts, Coin, CreatorView, Stats } from "@/lib/app/types";
import { vars } from "@/lib/dom";
import { full } from "../Area";
import { Ago, CoinCell, coinHref } from "../coinbits";
import { BlockNow, Pair, SectionHead, Tinted, YourCard } from "../front";
import { Gate } from "../Gate";
import { Ic } from "../icons";
import { NO_PIC } from "../Rail";
import { toast } from "../toast";
import { Btn, Chip, CoinImg, Empty, Field, Modal, PageHead, Pct, Sk, TxLink } from "../ui";
import { errorText, useTx, useWallet, xlayer } from "../wallet";

const planLabel = (seconds: number) => (seconds >= 86_400 && seconds % 86_400 === 0 ? `${seconds / 3600} h` : `${Math.round(seconds / 3600)} h`);

function ClaimBtn({ coin, amount }: { coin: Coin; amount: bigint }) {
  const t = useT();
  const { d } = useWallet();
  const tx = useTx();
  return (
    <Btn kind="terra" size="s" icon="coins" step={tx.step} disabled={amount === 0n} onClick={() => void tx.run(t("Claim tax from ${s}", { s: coin.symbol }), (cl) => cl.writeContract({ account: cl.account!, chain: xlayer, abi: hookAbi, address: d.hook, functionName: "claimCreatorFees", args: [coin.address] }), t("It's in your wallet"))}>
      {t("Claim")}
    </Btn>
  );
}

/** The coins that are boosted this minute, with the time each one has left. */
function TopNow() {
  const t = useT();
  const { data: boosts } = useApi<Boosts>("/boosts", 15000);
  const now = useNow(1);
  return (
    <>
      <SectionHead title={t("At the top right now")}><span className="v-mute">{boosts?.queued.length ? t("{n} in line", { n: boosts.queued.length }) : t("no one in line")}</span></SectionHead>
      {!boosts ? <Sk h={72} r={18} /> : (
        <div className="c-boosts">
          {boosts.active.map((b) => (
            <div key={b.id}>{b.coinInfo ? <CoinCell c={b.coinInfo} size={40} /> : <span className="mono">{b.coin.slice(0, 10)}…</span>}<Chip tone="sky" icon="clock">{now ? clock(Math.max(0, Number(b.end) - now)) : "–"}</Chip></div>
          ))}
          {boosts.active.length < 3 ? <p><Ic n="bolt" /><span><b>{t("A top place is free")}</b>{t("Boost one of your coins and it goes up straight away.")}</span></p> : null}
        </div>
      )}
    </>
  );
}

function EditProfile({ coin, onClose }: { coin: Coin; onClose: () => void }) {
  const t = useT();
  const w = useWallet();
  const [links, setLinks] = useState({ website: coin.links.website ?? "", x: coin.links.x ?? "", telegram: coin.links.telegram ?? "" });
  const [description, setDescription] = useState(coin.description ?? "");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    const clean = cleanLinks(links);
    if (typeof clean === "string") return toast({ kind: "fail", title: t("One of the links needs another look"), text: clean });
    const text = cleanText(description);
    const cl = await w.signer();
    if (!cl) return;
    setBusy(true);
    const id = toast({ kind: "wallet", title: t("Save the profile"), text: t("One quick signature. It costs nothing.") });
    try {
      const timestamp = Math.floor(Date.now() / 1000);
      const signature = await cl.signMessage({ account: cl.account!, message: profileMessage(coin.address, { links: clean, description: text, timestamp }) });
      await api(`/profile/${coin.address}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ links: clean, description: text, timestamp, signature }) });
      toast({ id, kind: "ok", title: t("Profile saved"), text: t("It's on the coin page now.") });
      refresh("/coins");
      refresh("/creator");
      onClose();
    } catch (e) {
      toast({ id, kind: "fail", title: t("The profile wasn't saved"), text: errorText(e) });
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <div className="v-coin"><CoinImg src={coin.image} size={40} /><span><b>{coin.name}</b><small>${coin.symbol}</small></span></div>
      <Field label={t("Website")}><input className="v-input" value={links.website} placeholder="https://" autoComplete="off" onChange={(e) => setLinks({ ...links, website: e.target.value })} /></Field>
      <Field label="X"><input className="v-input" value={links.x} placeholder="@handle" autoComplete="off" onChange={(e) => setLinks({ ...links, x: e.target.value })} /></Field>
      <Field label="Telegram"><input className="v-input" value={links.telegram} placeholder="@handle" autoComplete="off" onChange={(e) => setLinks({ ...links, telegram: e.target.value })} /></Field>
      <Field label={t("Description")} right={`${description.length}/280`}><textarea className="v-input" value={description} maxLength={280} onChange={(e) => setDescription(e.target.value)} /></Field>
      <p className="v-hint"><Ic n="info" />{t("The name, ticker and picture were fixed at launch and can't be changed.")}</p>
      <Btn kind="ink" size="l" block busy={busy} onClick={() => void save()}>{t("Save the profile")}</Btn>
    </>
  );
}

function BoostBuy({ coin, onDone }: { coin: Coin; onDone: () => void }) {
  const t = useT();
  const now = useNow(1);
  const { d, pub, address, openModal } = useWallet();
  const tx = useTx();
  const { data } = useApi<Boosts>("/boosts", 10000);
  const { data: stats } = useApi<Stats>("/stats", 20000);
  const [plan, setPlan] = useState<number | null>(null);
  if (!data) return <Sk h={200} r={10} />;
  const plans = data.plans.filter((p) => p.price !== "0");
  const chosen = plans.find((p) => p.id === plan) ?? plans[0];
  const wait = data.next ? Number(data.next.start) - now : 0;
  if (!chosen) return <p className="v-hint"><Ic n="info" />{t("Boosts are switched off at the moment.")}</p>;
  const pay = async () => {
    if (!address) return openModal();
    const r = await tx.run(
      t("Boost ${s}", { s: coin.symbol }),
      async (cl) => {
        const [, price] = await pub.readContract({ abi: boostAbi, address: d.boost, functionName: "plans", args: [chosen.id] });
        return cl.writeContract({ account: cl.account!, chain: xlayer, abi: boostAbi, address: d.boost, functionName: "boost", args: [coin.address, chosen.id], value: price });
      },
      wait > 5 ? t("You're in line for the next free place") : t("Your coin is up at the top now"),
    );
    if (r) { refresh("/boosts"); onDone(); }
  };
  return (
    <>
      <div className="v-coin"><CoinImg src={coin.image} size={40} /><span><b>{coin.name}</b><small>${coin.symbol}</small></span></div>
      <div className="v-opts" style={{ ["--n" as string]: plans.length }}>
        {plans.map((p) => {
          const okb = units(p.price, 18);
          return (
            <button key={p.id} type="button" className="v-opt" aria-pressed={p.id === chosen.id} onClick={() => setPlan(p.id)}>
              <b>{planLabel(p.duration)}</b>
              <span className="mono">{okb} OKB{stats ? ` · ${usd(okb * stats.okbUsd)}` : ""}</span>
            </button>
          );
        })}
      </div>
      <p className="v-hint"><Ic n="clock" />{wait > 5 ? t("All the top places are taken. Yours starts in {x}.", { x: clock(wait) }) : t("A place is free: your boost starts right away.")}</p>
      <p className="v-hint"><Ic n="info" />{t("A boost only changes where the coin is shown on TURRET. It does nothing to the price, and it can't be refunded.")}</p>
      <Btn kind="sky" size="l" block icon="bolt" step={tx.step} onClick={() => void pay()}>{address ? t("Boost for {p} OKB", { p: units(chosen.price, 18) }) : t("Connect wallet")}</Btn>
    </>
  );
}

export function Creators() {
  const t = useT();
  const w = useWallet();
  const now = useNow(10);
  const { data, error } = useApi<CreatorView>(w.address ? `/creator/${w.address}` : null, 8000);
  const [edit, setEdit] = useState<Coin | null>(null);
  const [boost, setBoost] = useState<Coin | null>(null);

  if (!w.address) {
    return (
      <>
        <PageHead title={t("Your coins, your tax, your page")} sub={t("Everything for the coins you launched lives here.")} art="bricks" fact={<BlockNow />} />
        <Gate tone="#b9512a" title={t("Connect the wallet you launched with")} text={t("Your coins come up with what they earned, ready to claim.")} items={[
          ["coins", t("The tax is yours"), t("1%, 3% or 5% of every trade, paid in OKB or USDC. Claim it whenever you like.")],
          ["edit", t("Keep the page fresh"), t("Change your links and description any time, with a free signature.")],
          ["bolt", t("Get seen"), t("Boost a coin to the front of the coin list for a few hours.")],
          ["image", t("Share it well"), t("Every coin has a Launch Kit: a picture and posts, ready to go.")],
        ]}><Btn kind="terra" size="l" icon="plus" href="/app/launch">{t("Launch a coin")}</Btn></Gate>
        <TopNow />
      </>
    );
  }

  return (
    <>
      <PageHead title={t("Your coins, your tax, your page")} sub={t("Claim what your coins earned, keep their pages fresh and bring more people in.")} art="bricks" fact={<BlockNow />}>
        <Btn kind="terra" size="l" icon="plus" href="/app/launch">{data?.coins.length ? t("Launch another") : t("Launch a coin")}</Btn>
      </PageHead>
      <section className="k-feat p-sum" style={vars({ "--c": "#b9512a" })}>
        <div className="p-sum-main">
          <h2>{t("Ready to claim")}</h2>
          <p className="k-cap"><b>{data ? full(data.unclaimedUsd) : "–"}</b><small>{data ? (data.coins.length === 1 ? t("from 1 coin") : t("from {n} coins", { n: data.coins.length })) : null}</small></p>
          <dl><div><dt>{t("Earned so far")}</dt><dd>{data ? usd(data.earnedUsd) : "–"}</dd></div><div><dt>{t("Coins launched")}</dt><dd>{data ? data.coins.length : "–"}</dd></div><div><dt>{t("Holders")}</dt><dd>{data ? data.coins.reduce((n, c) => n + c.holders, 0).toLocaleString("en-US") : "–"}</dd></div></dl>
          <p className="p-sum-note">{t("Your tax waits for you. It doesn't expire.")}</p>
        </div>
        <div className="k-feat-side">
          <h3>{t("What you claimed")}</h3>
          {!data ? <Sk h={90} r={8} /> : data.claims.length === 0 ? <p className="p-quiet">{t("Nothing claimed yet. Your first claim shows up here.")}</p> : (
            <ul className="cr-claims">
              {data.claims.slice(0, 5).map((c) => (
                <li key={c.id}><span className="v-mute"><Ago ts={c.timestamp} now={now} /></span><b className="v-up">{quoteAmount(c.amount, c.quote)}</b><TxLink hash={c.txHash} /></li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <SectionHead title={t("My coins")} />
      {!data ? (error ? <Empty icon="info" title={t("We can't reach the data right now")} text={t("Give it a moment. It will show up by itself.")} /> : <Sk h={132} r={20} />) : (
        <div className="c-coins">
          {data.coins.map((c) => {
            const owed = c.unclaimed ? BigInt(c.unclaimed) : 0n;
            return (
              <Tinted key={c.address} src={c.image} className="c-coin">
                <Link className="c-id" href={coinHref(c)}><img src={c.image ?? NO_PIC} alt="" /><span><b>{c.name}</b><small>${c.symbol} <Pair s={c.quoteSymbol} /></small></span></Link>
                <dl>
                  <div><dt>{t("Market cap")}</dt><dd>{usd(c.mcapUsd)} <Pct v={c.change24h} /></dd></div>
                  <div><dt>{t("24h volume")}</dt><dd>{usd(c.volume24hUsd)}</dd></div>
                  <div><dt>{t("Holders")}</dt><dd>{c.holders.toLocaleString("en-US")}</dd></div>
                  <div><dt>{t("Earned")}</dt><dd>{usd(c.creatorEarnedUsd)}</dd></div>
                </dl>
                <div className="c-claim"><small>{t("Ready to claim")}</small><b>{quoteAmount(owed, c.quote)}</b><small>{usd(c.unclaimedUsd ?? 0)}</small><ClaimBtn coin={c} amount={owed} /></div>
                <div className="c-acts">
                  <Btn kind="soft" size="s" icon="edit" onClick={() => setEdit(c)}>{t("Edit page")}</Btn>
                  <Btn kind="soft" size="s" icon="bolt" onClick={() => setBoost(c)}>{c.boostedUntil ? t("Boost more") : t("Boost")}</Btn>
                  <Btn kind="soft" size="s" icon="image" href={`/app/kit/${c.address}`}>{t("Launch Kit")}</Btn>
                </div>
              </Tinted>
            );
          })}
          <YourCard title={data.coins.length ? t("Your next coin here") : t("Your first coin here")} text={data.coins.length ? undefined : t("This wallet hasn't launched one yet. It takes about a minute.")} />
        </div>
      )}

      <TopNow />

      <Modal open={!!edit} onClose={() => setEdit(null)} title={t("Edit the coin page")} width={460}>{edit ? <EditProfile coin={edit} onClose={() => setEdit(null)} /> : null}</Modal>
      <Modal open={!!boost} onClose={() => setBoost(null)} title={t("Boost")} width={480}>{boost ? <BoostBuy coin={boost} onDone={() => setBoost(null)} /> : null}</Modal>
    </>
  );
}
