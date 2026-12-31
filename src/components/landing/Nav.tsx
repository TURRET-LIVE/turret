"use client";
import { useEffect, useState } from "react";
import { Icon, Logo } from "@/components/Icon";
import { LangSwitch, T, useLang } from "@/components/Lang";
import { Roll, useLive } from "@/components/Live";
import { useEntrance } from "@/components/Reveal";
import { vars } from "@/lib/dom";
import type { Key } from "@/lib/i18n";
import { LINKS } from "@/lib/links";
import { onFrame } from "@/lib/ticker";
import { Jump } from "./Jump";

const ITEMS: [Key, string][] = [["n1", LINKS.launch], ["n2", LINKS.coins], ["n3", LINKS.guard], ["n4", LINKS.creators], ["n5", LINKS.docs]];

export function Brand() {
  return <Jump className="brand" href="#top" label="TURRET"><img src="/assets/mark.svg" alt="" width={34} height={34} /><span>TURRET</span></Jump>;
}

export function Nav({ on }: { on: boolean }) {
  const { t } = useLang();
  const { okb } = useLive();
  const [open, setOpen] = useState(false);
  const [bar, setBar] = useState({ solid: false, away: false });

  useEffect(() => {
    let heroH = 0, edge = 0, lastY = 0;
    const measure = () => {
      heroH = document.getElementById("top")?.offsetHeight ?? 0;
      // the bar turns solid before it reaches the sky switch at the foot of the photo (on a phone: as soon as text runs under it)
      edge = innerWidth < 700 ? 12 : (document.querySelector<HTMLElement>(".stage")?.offsetHeight ?? 0) - 160;
    };
    measure();
    addEventListener("resize", measure);
    const off = onFrame((y) => {
      const past = y > heroH + 240, step = y - lastY;
      setBar((b) => {
        const solid = y > edge;
        const away = past && step > 6 ? true : !past || step < -6 ? false : b.away;
        return solid === b.solid && away === b.away ? b : { solid, away };
      });
      lastY = y;
    });
    return () => { off(); removeEventListener("resize", measure); };
  }, []);

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [open]);

  return (
    <>
      <header className={`nav fo${useEntrance(on)}${bar.solid ? " solid" : ""}${bar.away && !open ? " away" : ""}${open ? " menu" : ""}`} style={vars({ "--d": "500ms" })}>
        <Brand />
        <nav className="nav__links" aria-label="Main">
          {ITEMS.map(([k, href]) => <Jump key={k} href={href} className="t">{t(k)}</Jump>)}
        </nav>
        <div className="nav__right">
          {okb && <span className="px mono"><Logo n="okb" /><em>OKB</em><Roll value={okb} /></span>}
          <LangSwitch />
          <Jump className="btn btn--plaster" href={LINKS.app}><T k="open" /></Jump>
          <button className="burger" type="button" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}><Icon n="menu" /></button>
        </div>
      </header>
      <div className={`sheet${open ? " open" : ""}`}>
        {ITEMS.map(([k, href]) => <Jump key={k} href={href} className="t" onGo={() => setOpen(false)}>{t(k)}</Jump>)}
      </div>
    </>
  );
}
