"use client";
import { useEffect, useEffectEvent, useRef } from "react";
import { EASE_IN_OUT, reducedMotion, setCookie, vars } from "@/lib/dom";
import { INTRO_COOKIE, type Mood } from "@/lib/mood";

const MIN = 1500, MAX = 2800, ROWS = 7; // milliseconds; courses of the little tower

/** The first-visit preloader: a tower is laid course by course while fonts and the hero photo load. */
export function Intro({ mood, onLift, onGone }: { mood: Mood; onLift: () => void; onGone: () => void }) {
  const pre = useRef<HTMLDivElement>(null), inner = useRef<HTMLDivElement>(null), num = useRef<HTMLDivElement>(null), tower = useRef<HTMLDivElement>(null);
  const lift = useEffectEvent(onLift), gone = useEffectEvent(onGone);

  useEffect(() => {
    const el = pre.current!, rows = [...tower.current!.children].reverse();
    let alive = true, raf = 0, timer: ReturnType<typeof setTimeout> | undefined;
    const leave = () => {
      if (!alive) return;
      setCookie(INTRO_COOKIE, "1");
      const calm = reducedMotion();
      const out = el.animate(
        calm ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: "translateY(0)" }, { transform: "translateY(-100%)" }],
        calm ? { duration: 300, fill: "forwards" } : { duration: 950, easing: EASE_IN_OUT, fill: "forwards" },
      );
      if (!calm) inner.current!.animate([{ transform: "translateY(0)" }, { transform: "translateY(46%)" }], { duration: 950, easing: EASE_IN_OUT, fill: "forwards" });
      out.finished.then(() => { if (alive) gone(); }, () => {});
      lift();
    };
    if (reducedMotion()) {
      timer = setTimeout(leave, 250);
      return () => { alive = false; clearTimeout(timer); };
    }

    let done = 1; // the page itself is here
    const hit = () => { done++; };
    document.fonts.ready.then(hit, hit);
    const img = document.querySelector<HTMLImageElement>(`.t-${mood}`);
    (img ? img.decode() : Promise.resolve()).then(hit, hit);

    const t0 = performance.now();
    let shown = 0, last = -1, prev = t0;
    const step = (now: number) => {
      const el = now - t0, real = el > MAX ? 1 : done / 3;
      const goal = Math.min(100, Math.max(real * 100, Math.min(86, (el / 3600) * 86)), (el / MIN) * 100);
      shown += (goal - shown) * (1 - Math.pow(0.86, (now - prev) / 16.7)); // same speed at any frame rate
      prev = now;
      if (goal - shown < 0.6) shown = goal;
      const n = Math.max(0, Math.round(shown));
      if (n !== last) {
        last = n;
        num.current!.textContent = String(n);
        rows.forEach((r, i) => r.classList.toggle("on", n >= ((i + 1) / ROWS) * 100));
      }
      if (n < 100) raf = requestAnimationFrame(step);
      else timer = setTimeout(leave, 260);
    };
    raf = requestAnimationFrame((now) => { el.classList.add("ready"); step(now); });
    return () => { alive = false; cancelAnimationFrame(raf); clearTimeout(timer); };
  }, [mood]);

  return (
    <div className="pre" ref={pre} aria-hidden="true">
      <div className="pre__in" ref={inner}>
        <div className="pre__mid">
          <div className="pre__tower" ref={tower}>
            <i className="crown"><b /><b /><b /></i>
            {Array.from({ length: ROWS - 1 }, (_, i) => <i key={i} />)}
          </div>
          <div className="pre__word">{[..."TURRET"].map((c, i) => <span key={i} style={vars({ "--i": String(i) })}>{c}</span>)}</div>
        </div>
        <div className="pre__num" ref={num}>0</div>
        <div className="pre__meta">X Layer<br />Chain 196</div>
      </div>
    </div>
  );
}
