"use client";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { vars } from "@/lib/dom";
import type { Key } from "@/lib/i18n";
import { useLang } from "./Lang";

export function useEntrance(on: boolean) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!on) return;
    const id = setTimeout(() => setDone(true), 1900);
    return () => clearTimeout(id);
  }, [on]);
  return on ? (done ? " in done" : " in") : "";
}

function useSeen(ref: React.RefObject<HTMLElement | null>, watch: boolean) {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!watch || seen || !ref.current) return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setSeen(true); io.disconnect(); } }, { threshold: 0.22, rootMargin: "0px 0px -8% 0px" });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [ref, watch, seen]);
  return seen;
}

export function Reveal({ as = "div", className = "", ...rest }: { as?: "div" | "section"; className?: string; id?: string; style?: CSSProperties; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null), Tag = as as "div";
  return <Tag ref={ref} className={className + useEntrance(useSeen(ref, true))} {...rest} />;
}

export function Lines({ as = "h2", k, className, base = 0, step = 90, on }: { as?: "h1" | "h2"; k: Key; className: string; base?: number; step?: number; on?: boolean }) {
  const ref = useRef<HTMLHeadingElement>(null), Tag = as;
  const { t } = useLang();
  const seen = useSeen(ref, on === undefined);
  return (
    <Tag ref={ref} data-reveal="" className={`${className} t${useEntrance(on ?? seen)}`}>
      {t(k).split("|").map((l, i) => (
        <span className="ln" key={i}><span style={vars({ "--d": `${base + i * step}ms` })}>{l}</span></span>
      ))}
    </Tag>
  );
}
