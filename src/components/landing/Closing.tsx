"use client";
import { useEffect, useRef } from "react";
import { Icon } from "@/components/Icon";
import { T, useLang } from "@/components/Lang";
import { Lines, Reveal } from "@/components/Reveal";
import { clamp, reducedMotion, vars } from "@/lib/dom";
import { LINKS } from "@/lib/links";
import { onFrame } from "@/lib/ticker";
import { Jump } from "./Jump";

export function Closing() {
  const { t } = useLang();
  const frame = useRef<HTMLDivElement>(null), img = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (reducedMotion()) return;
    return onFrame(() => {
      const r = frame.current!.getBoundingClientRect();
      if (r.top < innerHeight && r.bottom > 0) img.current!.style.transform = `translate3d(0, ${(clamp(r.top / innerHeight, -1, 1) * -5 - 5).toFixed(2)}%, 0)`;
    });
  }, []);
  return (
    <Reveal as="section" className="close" id="close">
      <div className="close__img" ref={frame}><img ref={img} src="/assets/hero/rise.webp" alt="The same stone tower seen from below" loading="lazy" decoding="async" /></div>
      <div>
        <Lines className="h2" k="c_h" />
        <p className="lead fr t" style={vars({ "--d": "200ms" })}>{t("c_p")}</p>
        <div className="close__cta fr" style={vars({ "--d": "300ms" })}>
          <Jump className="btn btn--plaster" href={LINKS.launch}><T k="cta1" /><Icon n="arrow" /></Jump>
          <Jump className="link" href={LINKS.docs}><T k="docs" /></Jump>
        </div>
      </div>
    </Reveal>
  );
}
