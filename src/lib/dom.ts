import type { CSSProperties } from "react";

export const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
export const EASE_IN_OUT = "cubic-bezier(0.77, 0, 0.175, 1)";

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const finePointer = () => matchMedia("(hover: hover) and (pointer: fine)").matches;

export const vars = (v: Record<`--${string}`, string>) => v as CSSProperties;

export function setCookie(name: string, value: string, maxAge?: number) {
  document.cookie = `${name}=${value}; path=/; samesite=lax${maxAge ? `; max-age=${maxAge}` : ""}`;
}

export function whileVisible(el: Element, threshold: number, cb: (on: boolean) => void): () => void {
  let seen = false, last: boolean | null = null;
  const tell = () => { const on = seen && !document.hidden; if (on !== last) { last = on; cb(on); } };
  const io = new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; tell(); }, { threshold });
  io.observe(el);
  document.addEventListener("visibilitychange", tell);
  return () => { io.disconnect(); document.removeEventListener("visibilitychange", tell); };
}

/** Sizes a canvas to its box (max 2x pixels) and returns its context with CSS pixel units. */
export function fitCanvas(cv: HTMLCanvasElement): [CanvasRenderingContext2D, number, number] {
  const d = Math.min(devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight;
  const W = Math.round(w * d), H = Math.round(h * d);
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const c = cv.getContext("2d")!;
  c.setTransform(d, 0, 0, d, 0, 0);
  c.clearRect(0, 0, w, h);
  return [c, w, h];
}

export const shortHex = () => {
  const p = () => Math.random().toString(16).slice(2, 6).padEnd(4, "0");
  return `0x${p()}…${p()}`;
};
