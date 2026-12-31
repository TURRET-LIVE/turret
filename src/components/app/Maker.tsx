"use client";
import { useRouter } from "next/navigation";
import { useApi } from "@/lib/app/api";
import { setDraft, useDraft } from "@/lib/app/draft";
import { tickerFrom, units } from "@/lib/app/format";
import { useT } from "@/lib/app/i18n";
import { useTone } from "@/lib/app/tone";
import type { Terms } from "@/lib/app/types";
import { vars } from "@/lib/dom";
import { full } from "./Area";
import { useOkb } from "./coinbits";
import { Pair } from "./front";
import { Ic } from "./icons";
import { toast } from "./toast";
import { Btn, Seg } from "./ui";

export const NAME_ID = "maker-name";
const TRY = ["koi", "neko", "tsuru", "tora", "onigiri", "okami", "dawn", "harbor"];

/** Where the smaller of the two starting market caps stands today, in USD. */
export function useStartCap(usdc: boolean): number {
  const { data } = useApi<Terms>("/terms", 60000);
  const okb = useOkb();
  const q = data?.quotes.find((x) => x.symbol === (usdc ? "USDC" : "OKB"));
  return q?.mcapLow ? units(q.mcapLow, usdc ? 6 : 18) * (usdc ? 1 : okb) : 0;
}

/** Nobody has launched yet: the front page is a coin to try on. Everything chosen here goes along to the form. */
export function Maker() {
  const t = useT();
  const router = useRouter();
  const m = useDraft();
  const tone = useTone(m.pic);
  const start = useStartCap(m.usdc);
  const { data: terms } = useApi<Terms>("/terms", 60000);
  const mine = 1 - (terms?.platformShareBps ?? 0) / 10_000;
  const name = m.name.trim();
  const pick = (f: File | undefined) => {
    if (!f) return;
    if (!/^image\/(png|jpeg|webp|gif)$/.test(f.type)) return toast({ kind: "fail", title: t("That file isn't a picture we can use"), text: t("PNG, JPG, WEBP or GIF works.") });
    setDraft({ file: f, pic: URL.createObjectURL(f) });
  };
  return (
    <form className="k-feat k-make" style={vars({ "--c": m.pic ? tone : "#b9552a" })} onSubmit={(e) => { e.preventDefault(); router.push("/app/launch"); }}>
      <label className="k-feat-pic k-drop">
        <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" aria-label={t("Coin picture")} onChange={(e) => pick(e.target.files?.[0])} />
        <span><Ic n="image" />{t("Add a picture")}</span>
        {m.pic ? <img src={m.pic} alt="" /> : null}
      </label>
      <div className="k-feat-id">
        <input className="k-name" id={NAME_ID} value={m.name} maxLength={32} placeholder={t("Name your coin")} aria-label={t("Name your coin")} autoComplete="off" spellCheck={false} onChange={(e) => setDraft({ name: e.target.value })} />
        <p className="k-line"><span>${tickerFrom(m.name) || "TICKER"}</span><Pair s={m.usdc ? "USDC" : "OKB"} /></p>
        <p className="k-cap"><b>{start ? full(start) : "–"}</b><small>{t("starting market cap")}</small></p>
        <dl><div><dt>{t("Supply")}</dt><dd>{t("1 billion")}</dd></div><div><dt>{t("Cost to launch")}</dt><dd>{t("Gas only")}</dd></div><div><dt>{t("Liquidity")}</dt><dd>{t("Locked")}</dd></div></dl>
      </div>
      <div className="k-feat-side">
        <h3>{t("You earn {x}% of every trade", { x: Number((m.tax * mine).toFixed(2)) })}</h3>
        <Seg grow label={t("Trade tax")} value={m.tax} onChange={(tax) => setDraft({ tax })} items={[1, 3, 5].map((v) => ({ value: v, label: `${v}%` }))} />
        <h3>{t("Paired with")}</h3>
        <Seg grow label={t("Paired with")} value={m.usdc ? "USDC" : "OKB"} onChange={(s) => setDraft({ usdc: s === "USDC" })} items={["OKB", "USDC"].map((s) => ({ value: s, label: <Pair s={s} /> }))} />
        <Btn kind="terra" type="submit" block>{name ? t("Launch {s}", { s: name.slice(0, 14) }) : t("Launch it")}</Btn>
      </div>
      <div className="k-tries">
        <h3>{t("No picture yet? Try one on.")}<small>{t("Only to see how it looks. You add your own when you launch.")}</small></h3>
        <div>{TRY.map((s) => { const src = `/assets/try/${s}.svg`; return <button key={s} type="button" aria-label={t("Try the {x} picture", { x: s })} aria-pressed={m.pic === src} onClick={() => setDraft({ file: null, pic: src })}><img src={src} alt="" /></button>; })}</div>
      </div>
    </form>
  );
}
