"use client";
import type { ReactNode } from "react";
import { reducedMotion } from "@/lib/dom";

/** A link inside the landing. It scrolls without touching the address, so a reload still opens at the hero. */
export function Jump({ href, className, label, onGo, children }: { href: string; className?: string; label?: string; onGo?: () => void; children: ReactNode }) {
  return (
    <a
      href={href}
      className={className}
      aria-label={label}
      onClick={(e) => {
        if (!href.startsWith("#")) return;
        e.preventDefault();
        onGo?.();
        if (href.length > 1) document.getElementById(href.slice(1))?.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" });
      }}
    >
      {children}
    </a>
  );
}
