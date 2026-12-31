"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLang } from "@/components/Lang";
import { useApi } from "@/lib/app/api";
import { bps, short } from "@/lib/app/format";
import { useT } from "@/lib/app/i18n";
import { reducedMotion } from "@/lib/dom";
import type { Coin, CoinDetail } from "@/lib/app/types";
import { Ic } from "../icons";
import { toast } from "../toast";
import { Btn, CoinImg, Copy, Empty, Panel, Seg, Sk } from "../ui";

type Look = "paper" | "night" | "terra";
const LOOKS: Record<Look, { bg: string; ink: string; soft: string; chip: string; chipInk: string; accent: string }> = {
  paper: { bg: "#ffffff", ink: "#12171b", soft: "#6b757b", chip: "#f1f3f4", chipInk: "#12171b", accent: "#ad5730" },
  night: { bg: "#0a1016", ink: "#ffffff", soft: "#9aa7b0", chip: "#18232d", chipInk: "#ffffff", accent: "#cf8256" },
  terra: { bg: "#ad5730", ink: "#ffffff", soft: "#f3d9cb", chip: "#974a27", chipInk: "#ffffff", accent: "#12171b" },
};
const W = 1200, H = 675;

const load = (src: string) => new Promise<HTMLImageElement | null>((res) => {
  const im = new Image();
  im.onload = () => res(im);
  im.onerror = () => res(null);
  im.src = src;
});

/** Draws the share picture: the coin, its facts and where to find it. Everything comes from the coin's own data. */
async function draw(cv: HTMLCanvasElement, c: Coin, look: Look, host: string, words: { live: string; tax: string; holders: string; locked: string }) {
  const L = LOOKS[look];
  cv.width = W; cv.height = H;
  const g = cv.getContext("2d")!;
  const css = getComputedStyle(document.documentElement);
  const fd = css.getPropertyValue("--f-d").trim() || "sans-serif", fm = css.getPropertyValue("--f-m").trim() || "monospace";
  await document.fonts?.ready;
  const [pic, mark, xl] = await Promise.all([c.image ? load(c.image) : null, load("/assets/mark.svg"), load("/assets/logos/xlayer.png")]);

  g.fillStyle = L.bg; g.fillRect(0, 0, W, H);
  // a quiet frame, like a printed card
  g.strokeStyle = look === "paper" ? "#e3e6e9" : "rgba(255,255,255,0.16)"; g.lineWidth = 2; g.strokeRect(28, 28, W - 56, H - 56);

  // the coin's picture, cropped to a rounded square
  const S = 330, px = 84, py = 150;
  g.save();
  g.beginPath(); g.roundRect(px, py, S, S, 44); g.clip();
  if (pic) {
    const r = Math.max(S / pic.width, S / pic.height), w = pic.width * r, h = pic.height * r;
    g.drawImage(pic, px + (S - w) / 2, py + (S - h) / 2, w, h);
  } else { g.fillStyle = L.chip; g.fillRect(px, py, S, S); }
  g.restore();

  const tx = px + S + 64;
  g.textBaseline = "alphabetic";
  g.fillStyle = L.accent; g.font = `500 26px ${fm}`;
  g.fillText(words.live.toUpperCase(), tx, 196);
  // the name shrinks until it fits
  let size = 96;
  g.fillStyle = L.ink;
  do { g.font = `600 ${size}px ${fd}`; size -= 4; } while (g.measureText(c.name).width > W - tx - 84 && size > 40);
  g.fillText(c.name, tx, 300);
  g.fillStyle = L.soft; g.font = `500 44px ${fm}`;
  g.fillText(`$${c.symbol}`, tx, 362);

  // facts as tags
  const tags = [words.tax.replace("{x}", bps(c.taxBps))];
  if (c.dividend && c.holderBps > 0) tags.push(words.holders.replace("{x}", bps(c.holderBps)));
  tags.push(words.locked);
  let cx = tx;
  g.font = `500 26px ${fm}`;
  for (const tag of tags) {
    const w = g.measureText(tag).width + 36;
    if (cx + w > W - 70) break;
    g.fillStyle = L.chip; g.beginPath(); g.roundRect(cx, 404, w, 52, 12); g.fill();
    g.fillStyle = L.chipInk; g.fillText(tag, cx + 18, 440);
    cx += w + 12;
  }

  // the foot: who we are, the chain, the link
  g.strokeStyle = look === "paper" ? "#e3e6e9" : "rgba(255,255,255,0.16)"; g.beginPath(); g.moveTo(84, 548); g.lineTo(W - 84, 548); g.stroke();
  if (mark) { g.save(); g.beginPath(); g.roundRect(84, 572, 48, 48, 11); g.clip(); g.drawImage(mark, 84, 572, 48, 48); g.restore(); }
  g.fillStyle = L.ink; g.font = `600 30px ${fd}`;
  g.fillText("TURRET", 146, 607);
  const tw = g.measureText("TURRET").width;
  if (xl) { g.save(); g.beginPath(); g.roundRect(146 + tw + 26, 580, 32, 32, 8); g.clip(); g.drawImage(xl, 146 + tw + 26, 580, 32, 32); g.restore(); }
  g.fillStyle = L.soft; g.font = `500 24px ${fm}`;
  g.fillText("X Layer", 146 + tw + 68, 605);
  g.textAlign = "right";
  g.fillText(`${host}/app/coin/${short(c.address, 6, 4)}`, W - 84, 605);
  g.textAlign = "left";
}

function burst(el: HTMLElement | null) {
  if (!el || reducedMotion()) return;
  const colors = ["#ad5730", "#2f6a88", "#e2b96b", "#12171b"];
  for (let i = 0; i < 28; i++) {
    const p = document.createElement("i");
    p.style.background = colors[i % colors.length]!;
    el.appendChild(p);
    const a = (i / 28) * Math.PI * 2 + Math.random() * 0.5, dist = 80 + Math.random() * 140;
    p.animate(
      [
        { transform: "translate(0,0) rotate(0deg) scale(1)", opacity: 1 },
        { transform: `translate(${Math.cos(a) * dist}px, ${Math.sin(a) * dist - 30}px) rotate(${Math.random() * 540}deg) scale(.6)`, opacity: 1, offset: 0.7 },
        { transform: `translate(${Math.cos(a) * dist * 1.1}px, ${Math.sin(a) * dist + 60}px) rotate(${Math.random() * 720}deg) scale(.3)`, opacity: 0 },
      ],
      { duration: 900 + Math.random() * 500, easing: "cubic-bezier(.23,1,.32,1)", fill: "forwards" },
    ).onfinish = () => p.remove();
  }
}

export function Kit({ address }: { address: string }) {
  const t = useT();
  const { lang } = useLang();
  const ok = /^0x[0-9a-fA-F]{40}$/.test(address);
  const { data, error } = useApi<CoinDetail>(ok ? `/coins/${address}` : null, 8000);
  const [look, setLook] = useState<Look>("paper");
  const [fresh, setFresh] = useState(false);
  const [origin, setOrigin] = useState("");
  const cv = useRef<HTMLCanvasElement>(null);
  const party = useRef<HTMLDivElement>(null);
  const c = data?.coin;

  useEffect(() => {
    setOrigin(location.origin);
    if (new URLSearchParams(location.search).has("new")) {
      setFresh(true);
      setTimeout(() => burst(party.current), 250);
    }
  }, []);

  const words = { live: t("Live on X Layer"), tax: t("{x} tax"), holders: t("{x} to holders"), locked: t("Liquidity locked") };
  const paint = useCallback(() => {
    if (cv.current && c) void draw(cv.current, c, look, location.host, words);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c?.address, c?.image, c?.name, look, lang]);
  useEffect(paint, [paint]);

  if (!ok || (error && !data)) return <Empty icon="search" title={t("We couldn't find that one. Want to launch it first?")}><Btn kind="terra" icon="launch" href="/app/launch">{t("Launch a coin")}</Btn></Empty>;
  if (!c) return <div className="kt"><Sk h={70} r={10} /><Sk h={420} r={10} /></div>;

  const url = `${origin}/app/coin/${c.address}`;
  const facts = [t("{x} tax", { x: bps(c.taxBps) }), c.dividend && c.holderBps > 0 ? t("{x} of it goes to holders", { x: bps(c.holderBps) }) : null, t("liquidity locked for good")].filter(Boolean).join(", ");
  const posts = [
    t("${s} is live on X Layer. {facts}. Come take a look:", { s: c.symbol, facts: facts[0]!.toUpperCase() + facts.slice(1) }),
    t("Just launched {n} (${s}) on @XLayerOfficial with TURRET. Fair start, no presale, liquidity locked. First trades are happening now:", { n: c.name, s: c.symbol }),
    c.dividend && c.holderBps > 0
      ? t("Hold ${s}, get paid. {x} of every trade's tax goes straight to holders in {q}. Live now on X Layer:", { s: c.symbol, x: bps(c.holderBps), q: c.quoteSymbol })
      : t("${s}: one billion coins, a locked pool and a {x} tax that never changes. That's the whole deal. Live on X Layer:", { s: c.symbol, x: bps(c.taxBps) }),
  ];
  const intent = (text: string) => `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
  const download = () => {
    cv.current?.toBlob((b) => {
      if (!b) return;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(b);
      a.download = `${c.symbol.toLowerCase()}-turret.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      toast({ kind: "ok", title: t("Picture saved"), text: t("Attach it to your post so the link gets noticed.") });
    }, "image/png");
  };

  return (
    <div className="kt">
      <header className="kt-head">
        <div className="kt-party" ref={party} aria-hidden="true" />
        <CoinImg src={c.image} size={60} />
        <div>
          <h1>{fresh ? t("{n} is live. Now let's tell people.", { n: c.name }) : t("Everything to share ${s}", { s: c.symbol })}</h1>
          <p>{t("A coin nobody hears about stays quiet. Here is a picture and a few posts, ready to go.")}</p>
        </div>
        <div className="kt-head-act"><Btn kind="ink" href={`/app/coin/${c.address}`} icon="arrow">{t("Open the coin page")}</Btn></div>
      </header>

      <div className="kt-grid">
        <Panel icon="image" title={t("Share picture")} right={<Seg size="s" label={t("Look")} value={look} onChange={setLook} items={[{ value: "paper", label: t("Light") }, { value: "night", label: t("Dark") }, { value: "terra", label: t("Clay") }]} />}>
          <div className="kt-card"><canvas ref={cv} width={W} height={H} aria-label={t("Share picture for {s}", { s: c.symbol })} /></div>
          <div className="v-row kt-card-act">
            <Btn kind="terra" icon="download" onClick={download}>{t("Download the picture")}</Btn>
            <span className="v-mute">1200 × 675 · PNG</span>
          </div>
        </Panel>

        <div className="kt-side">
          <Panel icon="link" title={t("Your link")}>
            <div className="kt-link"><span className="mono">{url}</span><Copy text={url} label={t("Copy the link")} /></div>
            <div className="kt-link"><span className="mono">{c.address}</span><Copy text={c.address} label={t("Copy the contract address")} /></div>
          </Panel>
          <Panel icon="xcom" title={t("Ready-made posts")} right={t("Tap one to post it on X")}>
            <ul className="kt-posts">
              {posts.map((p, i) => (
                <li key={i}>
                  <p>{p} <span className="v-mute">{url.replace(/^https?:\/\//, "")}</span></p>
                  <div className="v-row">
                    <a className="v-btn" data-kind="ink" data-size="s" href={intent(p)} target="_blank" rel="noreferrer"><Ic n="xcom" /><span>{t("Post on X")}</span></a>
                    <Copy text={`${p} ${url}`} label={t("Copy the text")} />
                  </div>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel icon="check" title={t("Good next moves")}>
            <ul className="kt-next">
              <li><Link href="/app/creators"><Ic n="edit" /><span><b>{t("Add your links")}</b><small>{t("Website, X and Telegram show on the coin page.")}</small></span><Ic n="right" /></Link></li>
              <li><Link href={`/app/coin/${c.address}`}><Ic n="shield" /><span><b>{t("Protect your own bag")}</b><small>{t("A take-profit or a stop with Guard, in one signature.")}</small></span><Ic n="right" /></Link></li>
              <li><Link href="/app/creators"><Ic n="bolt" /><span><b>{t("Boost it")}</b><small>{t("A place at the front of the coin list for a few hours.")}</small></span><Ic n="right" /></Link></li>
              <li><Link href="/app/creators"><Ic n="coins" /><span><b>{t("Claim your tax")}</b><small>{t("It builds up with every trade. Take it whenever you like.")}</small></span><Ic n="right" /></Link></li>
            </ul>
          </Panel>
        </div>
      </div>
    </div>
  );
}
