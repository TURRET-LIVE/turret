"use client";
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { EASE_OUT, reducedMotion } from "@/lib/dom";

type Live = { block: string; gas: string; okb: string };
const EMPTY: Live = { block: "", gas: "", okb: "" };
const LiveCtx = createContext<Live>(EMPTY);
export const useLive = () => useContext(LiveCtx);

/** Asks our own /api/live every 3 seconds while the tab is visible. */
export function LiveProvider({ on, children }: { on: boolean; children: ReactNode }) {
  const [live, setLive] = useState(EMPTY);
  useEffect(() => {
    if (!on) return;
    let alive = true, busy = false;
    const poll = async () => {
      if (document.hidden || busy) return;
      busy = true;
      try {
        const j: { block: number | null; gasGwei: number | null; okbUsd: number | null } = await (await fetch("/api/live")).json();
        if (alive) setLive({
          block: j.block === null ? "" : j.block.toLocaleString("en-US"),
          gas: j.gasGwei === null ? "" : `${j.gasGwei.toFixed(j.gasGwei < 1 ? 3 : 2)} gwei`,
          okb: j.okbUsd === null ? "" : `$${j.okbUsd.toFixed(2)}`,
        });
      } catch { } finally { busy = false; }
    };
    poll();
    const id = setInterval(poll, 3000);
    document.addEventListener("visibilitychange", poll);
    return () => { alive = false; clearInterval(id); document.removeEventListener("visibilitychange", poll); };
  }, [on]);
  return <LiveCtx.Provider value={live}>{children}</LiveCtx.Provider>;
}

export function Roll({ value }: { value: string }) {
  const ref = useRef<HTMLSpanElement>(null), prev = useRef("");
  useLayoutEffect(() => {
    const old = prev.current;
    prev.current = value;
    if (!old || old.length !== value.length || reducedMotion()) return;
    [...(ref.current?.children ?? [])].forEach((d, i) => {
      if (old[i] !== value[i]) d.firstElementChild?.animate([{ transform: "translateY(85%)", opacity: 0.2 }, { transform: "none", opacity: 1 }], { duration: 420, easing: EASE_OUT });
    });
  }, [value]);
  return (
    <b className="roll">
      <span className="sr">{value}</span>
      <span ref={ref} aria-hidden="true">{[...(value || "–")].map((c, i) => <span className="od" key={i}><i>{c}</i></span>)}</span>
    </b>
  );
}
