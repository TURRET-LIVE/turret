"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { parseEventLogs, parseUnits, type Hex } from "viem";
import { api, useApi } from "@/lib/app/api";
import { erc20Abi, launcherAbi, NATIVE } from "@/lib/app/chain";
import { amount as fmtAmount, units, usd, tickerFrom } from "@/lib/app/format";
import { readDraft, setDraft } from "@/lib/app/draft";
import { useT } from "@/lib/app/i18n";
import { useTone } from "@/lib/app/tone";
import type { Stats, Terms } from "@/lib/app/types";
import { vars } from "@/lib/dom";
import { TaxSplit } from "../front";
import { Ic, type IconName } from "../icons";
import { toast } from "../toast";
import { Btn, Field, Modal, QuoteLogo, Seg, Switch } from "../ui";
import { errorText, useWallet, xlayer } from "../wallet";

const bytes = (s: string) => new TextEncoder().encode(s).length;
const CATS = ["meme", "ai", "defi", "other"] as const;
type Step = "wait" | "on" | "done" | "fail";

/** One setting: a line that says what it is now, and opens when you want to change it. */
function Fold({ icon, tone, title, state, err, children }: { icon: IconName; tone: string; title: string; state: string; err?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="ln-set" data-open={open || undefined}>
      <button type="button" className="ln-set-top" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <i data-tone={tone}><Ic n={icon} /></i><span><b>{title}</b><small className={err ? "v-field-err" : undefined}>{state}</small></span><Ic n="down" />
      </button>
      {open ? <div className="ln-set-in">{children}</div> : null}
    </div>
  );
}

export function Launch() {
  const t = useT();
  const router = useRouter();
  const w = useWallet();
  const { pub, d, address } = w;
  const { data: terms } = useApi<Terms>("/terms", 30000);
  const { data: stats } = useApi<Stats>("/stats", 30000);

  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const [name, setName] = useState("");
  const [symbol, setSymbol] = useState("");
  const [ownTicker, setOwnTicker] = useState(false);
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<(typeof CATS)[number]>("meme");
  const [links, setLinks] = useState({ website: "", x: "", telegram: "" });
  const [holderPct, setHolderPct] = useState(0);
  const [burnPct, setBurnPct] = useState(0);
  const dividend = holderPct > 0;
  const [usdc, setUsdc] = useState(false);
  const [tier, setTier] = useState<0 | 1>(0);
  const [tax, setTax] = useState(3);
  const [antiSnipe, setAntiSnipe] = useState(true);
  const [firstBuy, setFirstBuy] = useState("");
  const [touched, setTouched] = useState(false);
  const [open, setOpen] = useState(false);
  const [steps, setSteps] = useState<Step[]>(["wait", "wait", "wait", "wait"]);
  const [failure, setFailure] = useState<string | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const top = useRef<HTMLElement>(null);

  // the coin tried on at the front page walks in here; a name typed in the search box arrives as ?name=
  useEffect(() => {
    const was = readDraft(), n = new URLSearchParams(location.search).get("name");
    setName((n ?? was.name).slice(0, 32));
    setTax(was.tax);
    setUsdc(was.usdc);
    setFile(was.file);
  }, []);
  useEffect(() => {
    if (!file) return setPreview(null);
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const tone = useTone(preview);
  const ticker = ownTicker ? symbol : tickerFrom(name);

  const quote = usdc ? d.usdc : NATIVE;
  const sym = usdc ? "USDC" : "OKB";
  const dec = usdc ? 6 : 18;
  const okb = stats?.okbUsd ?? 0;
  const k = usdc ? 1 : okb;
  const cfg = terms?.quotes.find((q) => q.quote.toLowerCase() === quote.toLowerCase());
  const mcaps = [units(cfg?.mcapLow, dec), units(cfg?.mcapHigh, dec)];
  const caps = [units(cfg?.firstBuyLow, dec), units(cfg?.firstBuyHigh, dec)];
  const mcap = mcaps[tier] ?? 0, cap = caps[tier] ?? 0;
  const platform = (terms?.platformShareBps ?? 0) / 100;
  const rest = 100 - platform;
  const holders = dividend ? (rest * holderPct) / 100 : 0;
  const burn = dividend ? (rest * burnPct) / 100 : 0;
  const creator = rest - holders - burn;
  const fb = Number(firstBuy.replace(",", ".")) || 0;
  const fbShare = fb > 0 && mcap > 0 ? (fb / (mcap + fb)) * 100 : 0;

  const errs = {
    image: !file ? t("Add a picture so people recognise your coin") : file.size > 5 * 1024 * 1024 ? t("That picture is over 5 MB. A smaller one, please.") : "",
    name: !name.trim() ? t("Your coin needs a name") : bytes(name.trim()) > 32 ? t("Keep the name to 32 characters") : "",
    symbol: !ticker.trim() ? t("Add a ticker, like KOI") : bytes(ticker.trim()) > 10 ? t("Keep the ticker to 10 characters") : "",
    firstBuy: fb > cap + 1e-12 ? t("The most you can buy at launch here is {x}", { x: fmtAmount(cap, sym) }) : "",
  };
  const firstError = Object.values(errs).find(Boolean) ?? "";
  const show = (e: string) => (touched && e ? e : undefined);

  const pick = (f: File | undefined | null) => {
    if (!f) return;
    if (!/^image\/(png|jpeg|webp|gif)$/.test(f.type)) return toast({ kind: "fail", title: t("That file isn't a picture we can use"), text: t("PNG, JPG, WEBP or GIF works.") });
    setFile(f);
  };
  // holders and burn share one 100%, and the contract only burns when holders get a share too:
  // moving one slider moves the other, so the split is always valid
  const shareHolders = (v: number) => { setHolderPct(v); setBurnPct((b) => (v === 0 ? 0 : Math.min(b, 100 - v))); };
  const shareBurn = (v: number) => { setBurnPct(v); if (v > 0) setHolderPct((h) => Math.min(Math.max(h, 5), 100 - v)); };
  const setStep = (i: number, s: Step) => setSteps((p) => p.map((x, n) => (n === i ? s : x)));

  async function launch() {
    if (!address) return w.openModal();
    setTouched(true);
    if (errs.image || errs.name || errs.symbol) top.current?.scrollIntoView({ block: "center" });
    if (firstError) return toast({ kind: "fail", title: t("Almost there"), text: firstError });
    if (terms?.paused) return toast({ kind: "fail", title: t("New launches are on a short pause. Try again soon.") });
    setOpen(true);
    setFailure(null);
    setSteps(["on", "wait", "wait", "wait"]);
    let at = 0;
    try {
      const fd = new FormData();
      fd.append("image", file!);
      const up = await api<{ image: string }>("/upload", { method: "POST", body: fd });
      setStep(0, "done");
      at = 1; setStep(1, "on");
      const site = links.website.trim();
      const meta = await api<{ uri: string }>("/metadata", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: name.trim(), symbol: ticker.trim(), description: description.trim(), category, image: up.image, links: { ...links, website: site && !/^https?:\/\//i.test(site) ? `https://${site}` : site } }),
      });
      setStep(1, "done");
      at = 2; setStep(2, "on");
      const cl = await w.signer();
      if (!cl) throw new Error(t("Connect a wallet first"));
      const first = fb > 0 ? parseUnits(String(fb) as `${number}`, dec) : 0n;
      if (usdc && first > 0n) {
        const allowance = await pub.readContract({ abi: erc20Abi, address: d.usdc, functionName: "allowance", args: [address, d.launcher] });
        if (allowance < first) {
          const h = await cl.writeContract({ account: cl.account!, chain: xlayer, abi: erc20Abi, address: d.usdc, functionName: "approve", args: [d.launcher, first] });
          await pub.waitForTransactionReceipt({ hash: h, pollingInterval: 700 });
        }
      }
      const args = [{ name: name.trim(), symbol: ticker.trim(), metadataURI: meta.uri, quote, tier, taxBps: tax * 100, dividend, holderBps: dividend ? holderPct * 100 : 0, burnBps: dividend ? burnPct * 100 : 0, antiSnipe, firstBuy: first }] as const;
      const value = usdc ? 0n : first;
      await pub.simulateContract({ account: cl.account!, abi: launcherAbi, address: d.launcher, functionName: "launch", args, value });
      const hash = await cl.writeContract({ account: cl.account!, chain: xlayer, abi: launcherAbi, address: d.launcher, functionName: "launch", args, value });
      setStep(2, "done");
      at = 3; setStep(3, "on");
      const receipt = await pub.waitForTransactionReceipt({ hash, pollingInterval: 700 });
      if (receipt.status !== "success") throw new Error(t("The network turned the transaction down"));
      const [log] = parseEventLogs({ abi: launcherAbi, eventName: "Launched", logs: receipt.logs });
      setStep(3, "done");
      setDraft({ name: "", tax: 3, usdc: false, file: null, pic: null });
      const token = log?.args.token as Hex | undefined;
      // straight to the Launch Kit: the coin is live, the next job is telling people
      setTimeout(() => router.push(token ? `/app/kit/${token}?new=1` : "/app/creators"), 700);
    } catch (e) {
      setStep(at, "fail");
      setFailure(errorText(e));
    }
  }

  const busy = open && !failure;
  const stepText: [string, string][] = [
    [t("Saving your picture"), t("Kept by TURRET under its own fingerprint")],
    [t("Writing down the details"), t("Name, ticker and links, fixed once you launch")],
    [t("Your wallet, please"), usdc && fb > 0 ? t("Approve USDC, then launch") : t("One transaction. You pay only the network gas.")],
    [t("Going live on X Layer"), t("In a locked Uniswap v4 pool")],
  ];
  const pct = (n: number) => `${Math.max(n, 0).toFixed(n % 1 ? 1 : 0)}%`;
  const kinds = { meme: t("Meme"), ai: "AI", defi: "DeFi", other: t("Other") };
  const linked = Object.values(links).filter((v) => v.trim()).length;
  const start = mcap ? usd(mcap * k) : "–";
  const splitText = dividend ? [`${t("You")} ${pct(creator)}`, `${t("Holders")} ${pct(holders)}`, burn > 0 ? `${t("Burn")} ${pct(burn)}` : ""].filter(Boolean).join(" · ") : t("You get {x}", { x: pct(creator) });

  return (
    <>
    <form className="ln-page" onSubmit={(e) => { e.preventDefault(); void launch(); }}>
      <h1>{t("What are we launching today?")}</h1>
      <div className="ln-form">
        <section className="ln-card" ref={top}>
          <h2>{t("Your coin")}</h2>
          <div className="ln-up">
            <div
              className="ln-drop" data-over={over || undefined} data-has={preview ? "" : undefined} data-err={show(errs.image) ? "" : undefined} role="button" tabIndex={0} aria-label={t("Coin picture")}
              onClick={() => picker.current?.click()} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); picker.current?.click(); } }}
              onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files[0]); }}
            >
              {preview ? <img src={preview} alt="" /> : <Ic n="image" />}
              <input ref={picker} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={(e) => pick(e.target.files?.[0])} />
            </div>
            <p><b>{preview ? t("Looks good. Tap it to change.") : t("Add a picture")}</b><small>{t("Tap or drop a file. PNG, JPG, WEBP or GIF, up to 5 MB.")}</small>{show(errs.image) ? <small className="v-field-err">{errs.image}</small> : null}</p>
          </div>
          <div className="ln-names">
            <Field label={t("Name")} error={show(errs.name)}>
              <input className="v-input" value={name} maxLength={40} placeholder={t("Koi Pond")} autoComplete="off" onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label={t("Ticker")} error={show(errs.symbol)}>
              <input className="v-input" value={ticker} maxLength={12} placeholder="KOI" autoComplete="off" spellCheck={false} onChange={(e) => { setOwnTicker(true); setSymbol(e.target.value.toUpperCase().replace(/[\s$]/g, "")); }} />
            </Field>
          </div>
          <Field label={t("Description")} right={t("optional")}>
            <textarea className="v-input" value={description} maxLength={280} rows={3} placeholder={t("What is it, and why should anyone care?")} onChange={(e) => setDescription(e.target.value)} />
          </Field>
        </section>

        <section className="ln-card">
          <h2>{t("Trade tax")}<small>{t("Taken on every buy and sell. It can't be changed later.")}</small></h2>
          <div className="ln-opts" data-n="3" role="group" aria-label={t("Trade tax")}>
            {[1, 3, 5].map((v) => <button key={v} type="button" className="ln-opt" aria-pressed={tax === v} onClick={() => setTax(v)}><span><b>{v}%</b><small>{t("{x} per $1,000 traded", { x: `$${v * 10}` })}</small></span></button>)}
          </div>
        </section>

        <section className="ln-card">
          <h2>{t("Paired with")}<small>{t("What people pay with, and what your tax arrives in.")}</small></h2>
          <div className="ln-opts" role="group" aria-label={t("Paired with")}>
            {([["OKB", t("X Layer's own coin"), false], ["USDC", t("Digital dollar"), true]] as const).map(([s, note, v]) => (
              <button key={s} type="button" className="ln-opt" aria-pressed={usdc === v} onClick={() => { if (usdc !== v) { setUsdc(v); setFirstBuy(""); } }}><QuoteLogo symbol={s} size={32} /><span><b>{s}</b><small>{note}</small></span></button>
            ))}
          </div>
        </section>

        <section className="ln-card">
          <h2>{t("Settings")}<small>{t("Fine as they are. Open one only if you want to change it.")}</small></h2>
          <div className="ln-sets">
            <Fold icon="link" tone="sky" title={t("Links")} state={linked ? t("{n} added", { n: linked }) : t("Website, X, Telegram")}>
              <div className="ln-links">
                {([["website", "globe", t("Website")], ["x", "xcom", "X"], ["telegram", "telegram", "Telegram"]] as const).map(([key, icon, label]) => (
                  <span key={key}><Ic n={icon} /><input className="v-input" value={links[key]} placeholder={label} aria-label={label} autoComplete="off" onChange={(e) => setLinks({ ...links, [key]: e.target.value })} /></span>
                ))}
              </div>
            </Fold>
            <Fold icon="wallet" tone="terra" title={t("Your first buy")} err={!!errs.firstBuy} state={errs.firstBuy || (fb > 0 ? `${fmtAmount(fb, sym)} · ${t("about {p}% of the supply", { p: fbShare.toFixed(1) })}` : t("Off · up to {x}", { x: fmtAmount(cap, sym) }))}>
              <div className="v-inwrap"><input className="v-input mono" inputMode="decimal" value={firstBuy} placeholder="0" autoComplete="off" aria-label={t("Your first buy")} onChange={(e) => { if (/^\d*[.,]?\d*$/.test(e.target.value)) setFirstBuy(e.target.value); }} /><span><QuoteLogo symbol={sym} />{sym}</span></div>
              <p>{t("Bought together with the launch, so nobody can get in before you.")}</p>
            </Fold>
            <Fold icon="gift" tone="up" title={t("Share the tax")} state={splitText}>
              <div className="ln-split">
                <label><span>{t("To holders")}<b className="mono">{holderPct}%</b></span><input className="ln-range" type="range" min={0} max={100} step={5} value={holderPct} onChange={(e) => shareHolders(Number(e.target.value))} /></label>
                <label><span>{t("To buy back and burn")}<b className="mono">{burnPct}%</b></span><input className="ln-range" type="range" min={0} max={95} step={5} value={burnPct} onChange={(e) => shareBurn(Number(e.target.value))} /></label>
              </div>
              <p>{t("Holders are paid in {q}, by how much they hold. Burning needs at least 5% for holders.", { q: sym })}</p>
            </Fold>
            <Fold icon="chart" tone="gold" title={t("Starting market cap")} state={start}>
              <Seg grow label={t("Starting market cap")} value={tier} onChange={setTier} items={[{ value: 0 as const, label: mcaps[0] ? usd(mcaps[0] * k) : "–" }, { value: 1 as const, label: mcaps[1] ? usd(mcaps[1] * k) : "–" }]} />
            </Fold>
            <Fold icon="coin" tone="ink" title={t("Kind of coin")} state={kinds[category]}>
              <Seg grow label={t("Kind of coin")} value={category} onChange={setCategory} items={CATS.map((c) => ({ value: c, label: kinds[c] }))} />
            </Fold>
            <div className="ln-set">
              <div className="ln-set-top"><i data-tone="sky"><Ic n="shield" /></i><span><b>{t("2-minute sniper limit")}</b><small>{t("One trade can buy at most 1% of the supply")}</small></span><Switch on={antiSnipe} onChange={setAntiSnipe} label={t("2-minute sniper limit")} /></div>
            </div>
          </div>
        </section>
      </div>

      <aside className="ln-side">
        <section className="ln-card ln-prev" style={vars({ "--c": preview ? tone : "#b9512a" })}>
          <h2>{t("Preview")}</h2>
          <div className="ln-prev-pic">{preview ? <img src={preview} alt="" /> : <Ic n="image" />}</div>
          <div className="ln-prev-id"><b>{name.trim() || t("Your coin")}</b><small>${ticker || "TICKER"}</small></div>
          <dl>
            <div><dt>{t("Paired with")}</dt><dd><QuoteLogo symbol={sym} size={18} />{sym}</dd></div>
            <div><dt>{t("Trade tax")}</dt><dd>{tax}%</dd></div>
            <div><dt>{t("Starts at")}</dt><dd>{start}</dd></div>
          </dl>
          <div className="ln-prev-tax">
            <h3>{t("Who the {x} tax pays", { x: `${tax}%` })}</h3>
            <TaxSplit parts={[[t("You"), creator], [t("Holders"), holders], [t("Buy and burn"), burn], ["TURRET", platform]]} />
          </div>
        </section>
        <Btn kind="terra" size="l" block type="submit" icon={address ? "launch" : "wallet"} busy={busy}>{address ? t("Launch {s}", { s: ticker ? `$${ticker}` : t("my coin") }) : t("Connect a wallet to launch")}</Btn>
        <p className="ln-gas">{t("You pay only the network gas{x}. No launch fee.", { x: fb > 0 ? t(" and your first buy of {y}", { y: fmtAmount(fb, sym) }) : "" })}</p>
      </aside>

    </form>

      <Modal open={open} onClose={() => { if (!busy) setOpen(false); }} title={failure ? t("That didn't go through") : t("Launching {s}", { s: `$${ticker}` })} width={440}>
        <ol className="ln-steps">
          {stepText.map(([title, note], i) => (
            <li key={i} data-step={steps[i]}>
              <span className="ln-step-ic">{steps[i] === "on" ? <i className="v-spin" /> : steps[i] === "done" ? <Ic n="check" /> : steps[i] === "fail" ? <Ic n="x" /> : <i />}</span>
              <span><b>{title}</b><small>{note}</small></span>
            </li>
          ))}
        </ol>
        {failure ? (
          <>
            <p className="v-hint" data-err><Ic n="info" />{failure}</p>
            <div className="v-row"><Btn kind="ink" onClick={() => void launch()}>{t("Try again")}</Btn><Btn kind="line" onClick={() => setOpen(false)}>{t("Back to the form")}</Btn></div>
          </>
        ) : <p className="v-hint"><Ic n="info" />{t("Keep this tab open. It takes a few seconds.")}</p>}
      </Modal>
    </>
  );
}
