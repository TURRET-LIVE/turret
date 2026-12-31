"use client";
import { useEffect, useMemo, useRef } from "react";
import { Logo } from "@/components/Icon";
import { T, useLang } from "@/components/Lang";
import { Reveal } from "@/components/Reveal";
import { clamp, reducedMotion } from "@/lib/dom";
import { onFrame } from "@/lib/ticker";

const INLINE = { x: ["xlayer", "sq"], u: ["uniswap", ""], o: ["okb", ""], c: ["usdc", ""] } as const;
type Word = { logo?: keyof typeof INLINE; text: string };

/** "a {x}X Layer" → words, where a logo rides with the word after it so the two never split over a line. */
function split(say: string, zh: boolean): Word[] {
  const out: Word[] = [];
  let logo: Word["logo"];
  for (const part of say.split(/(\{\w\})/)) {
    const m = /^\{(\w)\}$/.exec(part);
    if (m) { logo = m[1] as Word["logo"]; continue; }
    for (const text of part.split(zh ? "_" : /(?<=\s)/)) {
      if (!text) continue;
      out.push({ logo, text });
      logo = undefined;
    }
  }
  return out;
}

/** What TURRET is, in one paragraph: the words light up as you scroll through them. */
export function Statement() {
  const { lang, t } = useLang();
  const p = useRef<HTMLParagraphElement>(null);
  const words = useMemo(() => split(t("say"), lang === "zh"), [t, lang]);

  useEffect(() => {
    const el = p.current!, spans = [...el.children];
    let lit = -1;
    const light = () => {
      let n = spans.length;
      if (!reducedMotion()) {
        const r = el.getBoundingClientRect(), vh = innerHeight;
        n = Math.round(clamp((vh * 0.86 - r.top) / (r.height + vh * 0.32), 0, 1) * n);
      }
      if (n === lit) return;
      lit = n;
      spans.forEach((s, i) => s.classList.toggle("on", i < n));
    };
    return onFrame(light);
  }, [words]);

  return (
    <section className="say" id="say">
      <p className="say__p t" ref={p}>
        {words.map((w, i) => (
          <span className="w" key={`${lang}${i}`}>{w.logo && <Logo n={INLINE[w.logo][0]} className={INLINE[w.logo][1]} />}{w.text}</span>
        ))}
      </p>
      <Reveal className="tape fo">
        <span><b>0 OKB</b> <T k="s1" /></span>
        <span><b>1</b> <T k="s2" /></span>
        <span><b>1,000,000,000</b> <T k="s3" /></span>
        <span><b>1, 3, 5%</b> <T k="s4" /></span>
        <span><b className="t">{t("s5b")}</b> <T k="s5" /></span>
      </Reveal>
    </section>
  );
}
