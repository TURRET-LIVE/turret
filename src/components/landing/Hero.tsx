"use client";
import { useEffect, useRef, useState } from "react";
import { Icon, Logo } from "@/components/Icon";
import { T, useLang } from "@/components/Lang";
import { Roll, useLive } from "@/components/Live";
import { Lines, useEntrance } from "@/components/Reveal";
import { EASE_OUT, finePointer, reducedMotion, setCookie, vars } from "@/lib/dom";
import { LINKS } from "@/lib/links";
import { MOOD_BAR, MOOD_COOKIE, MOODS, type Mood } from "@/lib/mood";
import { kick, onFrame } from "@/lib/ticker";
import { Jump } from "./Jump";

const PHOTO: Record<Mood, string> = { day: "tower-day", dusk: "tower-gold", night: "tower-night" };
const COINS = [
  { n: "uniswap", c: "u", z: 1.5, s: "clamp(84px,7.4vw,152px)", x: "46.5%", y: "60%", t: "7s", dl: "0s" },
  { n: "usdc", c: "c", z: 0.8, s: "clamp(66px,5.6vw,116px)", x: "53%", y: "13%", t: "9s", dl: "-3s" },
  { n: "okb", c: "o", z: 1.2, s: "clamp(78px,6.8vw,140px)", x: "88.5%", y: "15%", t: "8s", dl: "-5s" },
] as const;

export function Hero({ on, initialMood }: { on: boolean; initialMood: Mood }) {
  const { t } = useLang();
  const live = useLive();
  const [mood, setMood] = useState(initialMood);
  const hero = useRef<HTMLElement>(null), stage = useRef<HTMLDivElement>(null), stars = useRef<HTMLDivElement>(null);
  const tower = useRef<HTMLDivElement>(null), towerIn = useRef<HTMLDivElement>(null), coins = useRef<HTMLDivElement>(null);

  // the tower rises as the curtain lifts
  useEffect(() => {
    if (!on || reducedMotion()) return;
    const a = tower.current!.animate(
      [{ transform: "translateY(15%)", opacity: 0 }, { opacity: 1, offset: 0.28 }, { transform: "none", opacity: 1 }],
      { duration: 1600, delay: 120, easing: EASE_OUT, fill: "backwards" },
    );
    return () => a.cancel();
  }, [on]);

  // tower and coins drift with the pointer and the scroll
  useEffect(() => {
    if (reducedMotion()) return;
    const st = stage.current!, items = [...coins.current!.children] as HTMLElement[];
    let px = 0, py = 0, cx = 0, cy = 0, heroH = 0;
    const measure = () => { heroH = hero.current!.offsetHeight; };
    const off = onFrame((y) => {
      cx += (px - cx) * 0.07;
      cy += (py - cy) * 0.07;
      if (y < heroH) {
        towerIn.current!.style.transform = `translate3d(${(-cx * 9).toFixed(2)}px, ${(-cy * 5 + y * 0.16).toFixed(2)}px, 0)`;
        items.forEach((c, i) => { const z = COINS[i].z; c.style.transform = `translate3d(${(-cx * 16 * z).toFixed(2)}px, ${(-cy * 11 * z - y * 0.1 * z).toFixed(2)}px, 0)`; });
      }
      return Math.abs(px - cx) > 0.002 || Math.abs(py - cy) > 0.002;
    });
    const move = (e: PointerEvent) => {
      const r = st.getBoundingClientRect();
      px = ((e.clientX - r.left) / r.width) * 2 - 1;
      py = ((e.clientY - r.top) / r.height) * 2 - 1;
      kick();
    };
    const rest = () => { px = 0; py = 0; kick(); };
    measure();
    addEventListener("resize", measure);
    if (finePointer()) { st.addEventListener("pointermove", move); st.addEventListener("pointerleave", rest); }
    return () => { off(); removeEventListener("resize", measure); st.removeEventListener("pointermove", move); st.removeEventListener("pointerleave", rest); };
  }, []);

  // two star layers, drawn as one box-shadow each; seeded, so a resize never reshuffles the sky
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => {
      let s = 7;
      const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
      const w = e.contentRect.width, h = e.contentRect.height * 0.82;
      ([...stars.current!.children] as HTMLElement[]).forEach((el, k) => {
        el.style.boxShadow = Array.from({ length: k ? 46 : 64 }, () =>
          `${(rnd() * w) | 0}px ${(rnd() * h) | 0}px 0 ${rnd() < 0.14 ? 0.6 : 0}px rgba(255,255,255,${(0.3 + rnd() * 0.7).toFixed(2)})`).join(",");
      });
    });
    ro.observe(stars.current!);
    return () => ro.disconnect();
  }, []);

  const pick = (m: Mood) => {
    setMood(m);
    setCookie(MOOD_COOKIE, m, 31536000);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", MOOD_BAR[m]);
  };

  return (
    <section className={`hero${useEntrance(on)}`} id="top" ref={hero} data-mood={mood}>
      <div className="stage" ref={stage}>
        <div className="sky" aria-hidden="true">
          <div className="sky__l sky--day" /><div className="sky__l sky--dusk" /><div className="sky__l sky--night" />
          <div className="sky__sun" />
          <div className="stars" ref={stars}><i /><i /></div>
          <div className="sky__shade" />
        </div>
        <div className="tower" ref={tower}>
          <div className="tower__in" ref={towerIn}>
            {/* the chosen sky loads first; the other two follow once the hero is on screen */}
            {MOODS.filter((m) => on || m === initialMood).map((m) => (
              <img
                key={m} className={`tower__img t-${m}`} width={1433} height={1500} decoding="async" fetchPriority={m === initialMood ? "high" : "low"}
                src={`/assets/hero/${PHOTO[m]}.webp`} srcSet={`/assets/hero/${PHOTO[m]}-sm.webp 860w, /assets/hero/${PHOTO[m]}.webp 1433w`} sizes="(max-width: 699px) 98vw, 58vw"
                alt={m === mood ? "A round stone tower with one small window, under a clear sky" : ""}
              />
            ))}
            <div className="tower__glint"><i /></div>
            <div className="tower__lamp" />
          </div>
        </div>
        <div className="coins fo" ref={coins} aria-hidden="true" style={vars({ "--d": "1100ms" })}>
          {COINS.map((c) => <span key={c.n} className={`coin coin--${c.c}`} style={vars({ "--s": c.s, "--x": c.x, "--y": c.y, "--t": c.t, "--dl": c.dl })}><Logo n={c.n} /></span>)}
        </div>
        <div className="grain" aria-hidden="true" />

        <div className="copy">
          <div className="eyebrow fo" style={vars({ "--d": "350ms" })}>
            <Logo n="xlayer" /><span>X Layer</span><span className="sep">/</span><span className="dot" aria-hidden="true" />
            <span><T k="blk" /> <Roll value={live.block} /></span>
          </div>
          <Lines as="h1" className="h1" k="h1" base={330} step={110} on={on} />
          <p className="hero__sub fr t" style={vars({ "--d": "620ms" })}>{t("sub")}</p>
          <div className="hero__cta fr" style={vars({ "--d": "720ms", "--rise": "8px" })}>
            <Jump className="btn btn--plaster" href={LINKS.launch}><T k="cta1" /><Icon n="arrow" /></Jump>
            <Jump className="link" href="#say"><T k="cta2" /></Jump>
          </div>
          <p className="hero__note fo t" style={vars({ "--d": "900ms" })}>{t("note")}</p>
        </div>

        <div className="mood fo" role="group" aria-label="Sky" style={vars({ "--d": "1000ms" })}>
          <span className="mood__thumb" aria-hidden="true" />
          {MOODS.map((m, i) => (
            <button key={m} type="button" aria-label={t((["m1", "m2", "m3"] as const)[i])} aria-pressed={mood === m} onClick={() => pick(m)}>
              <Icon n={m} /><T k={(["m1", "m2", "m3"] as const)[i]} />
            </button>
          ))}
        </div>
      </div>

      <div className="rail fo" style={vars({ "--d": "650ms" })}>
        <div className="stats">
          <span className="stat"><T k="blk" /><Roll value={live.block} /></span>
          <span className="stat"><span>Gas</span><Roll value={live.gas} /></span>
          <span className="stat"><span><Logo n="okb" />OKB</span><Roll value={live.okb} /></span>
        </div>
        <div className="built">
          <T k="built" />
          <span className="lg"><Logo n="xlayer" />X Layer</span>
          <span className="lg"><Logo n="uniswap" />Uniswap v4</span>
          <span className="lg lg--okb"><Logo n="okb" className="round" />OKB</span>
          <span className="lg"><Logo n="usdc" className="round" />USDC</span>
          <span className="lg"><Logo n="okxWallet" />OKX Wallet</span>
          <span className="lg"><Logo n="rabby" />Rabby</span>
          <span className="lg"><Logo n="metamask" />MetaMask</span>
        </div>
      </div>
    </section>
  );
}
