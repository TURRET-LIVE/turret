"use client";
import { useEffect, useRef, useState } from "react";
import { useLive } from "@/components/Live";
import { useApi } from "@/lib/app/api";
import { BOOT_COOKIE } from "@/lib/app/boot";
import { reducedMotion, setCookie, vars } from "@/lib/dom";
import { useT } from "@/lib/app/i18n";
import type { Coin, Stats } from "@/lib/app/types";
import { useWallet } from "./wallet";

const MIN_MS = 2300; // enough for the coins to be seen rolling in
const MAX_MS = 4600; // a slow network never keeps the gate shut
const FADE_MS = 620; // the gate melts away…
const SETTLE_MS = 1250, SETTLE_AT = 140; // …while the app, close and out of focus, moves back and comes into focus
const LOGOS = ["okb.svg", "xlayer.png", "usdc.svg", "uniswap.svg", "okx-wallet.svg", "rabby.svg"];
const PER_SIDE = 6;

/** One coin on its way to the gate: a known logo first, then a real TURRET coin once its picture is here. */
function Roller({ i, side, image }: { i: number; side: "l" | "r"; image?: string | null }) {
  const [shown, setShown] = useState(false);
  const logo = LOGOS[(i + (side === "r" ? 3 : 0)) % LOGOS.length];
  return (
    <span className="boot-roll" style={vars({ "--i": String(i + (side === "r" ? 0.5 : 0)) })}>
      <span className="boot-coin">
        <img src={`/assets/logos/${logo}`} alt="" />
        {image ? <img className="boot-coin-own" data-in={shown || undefined} src={image} alt="" onLoad={() => setShown(true)} /> : null}
      </span>
    </span>
  );
}

/**
 * The app's own opening, once per browser session: coins roll along the ground into the TURRET gate while three real
 * checks run (the chain, the coins, the wallets); then the gate fades and the app settles back from close and blurred
 * to sharp. Only opacity, transform and filter move, so the browser can animate it without waiting for the page.
 * The landing page has a different one (a tower being built).
 */
export function Boot() {
  const t = useT();
  const live = useLive();
  const { data: stats } = useApi<Stats>("/stats", 20000);
  const { data: coins } = useApi<Coin[]>("/coins?limit=12", 60000);
  const { options } = useWallet();
  const [phase, setPhase] = useState<"check" | "open" | "gone">("check");
  const [late, setLate] = useState(false); // wallets announce themselves within a moment or not at all
  const t0 = useRef(0);
  const root = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null);

  const facts = [
    { ok: !!live.block, value: live.block ?? "", label: t("X Layer block") },
    { ok: !!stats, value: stats ? stats.coins.toLocaleString("en-US") : "", label: t("Coins live") },
    { ok: options.length > 0 || late, value: String(options.length), label: t("Wallets found") },
  ];
  const done = facts.filter((f) => f.ok).length;
  const ready = done === facts.length;
  const images = (coins ?? []).map((c) => c.image).filter(Boolean);

  useEffect(() => {
    t0.current = performance.now();
    setCookie(BOOT_COOKIE, "1");
    const a = setTimeout(() => setLate(true), 900);
    const b = setTimeout(() => setPhase((p) => (p === "check" ? "open" : p)), MAX_MS);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, []);
  useEffect(() => {
    if (!ready || phase !== "check") return;
    const id = setTimeout(() => setPhase("open"), Math.max(260, (reducedMotion() ? 900 : MIN_MS) - (performance.now() - t0.current)));
    return () => clearTimeout(id);
  }, [ready, phase]);

  useEffect(() => {
    if (phase !== "open") return;
    let off = false, raf = 0, idle = 0;
    const runs: Animation[] = [];
    const end = () => { if (!off) setPhase("gone"); };
    const calm = reducedMotion();
    const spare = setTimeout(end, 2600); // if the tab is hidden the animation may never report back
    const go = () => {
      if (off) return;
      const melt = root.current!.animate([{ opacity: 1 }, { opacity: 0 }], { duration: calm ? 240 : FADE_MS, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "both" });
      runs.push(melt);
      if (calm) return void melt.finished.then(end, () => {});
      melt.finished.then(() => { if (root.current) root.current.style.visibility = "hidden"; }, () => {}); // unseen now, so stop drawing it
      runs.push(stage.current!.animate([{ transform: "scale(1)" }, { transform: "scale(0.9)" }], { duration: FADE_MS, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "both" }));
      const app = document.querySelector(".tapp");
      if (!app) return void melt.finished.then(end, () => {});
      const settle = app.animate(
        [{ transform: "scale(1.14)", filter: "blur(12px)" }, { transform: "scale(1)", filter: "blur(0px)" }],
        { duration: SETTLE_MS, delay: SETTLE_AT, easing: "cubic-bezier(0.45, 0, 0.1, 1)", fill: "both" },
      );
      runs.push(settle);
      settle.finished.then(end, () => {});
    };
    // start on a quiet moment, so the first frames are not spent waiting for the page to finish drawing
    const start = () => { raf = requestAnimationFrame(() => { raf = requestAnimationFrame(go); }); };
    if ("requestIdleCallback" in window) idle = requestIdleCallback(start, { timeout: 400 });
    else start();
    return () => {
      off = true;
      clearTimeout(spare);
      cancelAnimationFrame(raf);
      if (idle) cancelIdleCallback(idle);
      runs.forEach((a) => a.cancel());
    };
  }, [phase]);

  if (phase === "gone") return null;
  return (
    <div className="boot" ref={root} data-phase={phase} role="status" aria-label="TURRET">
      <div className="boot-stage" ref={stage}>
        <p className="boot-name">TURRET</p>
        {(["l", "r"] as const).map((side) => (
          <div key={side} className={`boot-lane boot-lane--${side}`} aria-hidden>
            {Array.from({ length: PER_SIDE }, (_, i) => <Roller key={i} i={i} side={side} image={images[i * 2 + (side === "r" ? 1 : 0)]} />)}
          </div>
        ))}
        <div className="boot-ground"><i style={{ transform: `scaleX(${done / facts.length})` }} /><i style={{ transform: `scaleX(${done / facts.length})` }} /></div>
        <dl className="boot-facts">
          {facts.map((f) => (
            <div key={f.label} data-ok={f.ok || undefined}>
              <dd>{f.ok ? f.value : <i className="v-spin" />}</dd>
              <dt>{f.label}</dt>
            </div>
          ))}
        </dl>
        <div className="boot-gate"><img src="/assets/mark.svg" alt="" /></div>
      </div>
    </div>
  );
}
