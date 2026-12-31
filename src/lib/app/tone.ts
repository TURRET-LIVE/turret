"use client";
// The colour of a coin comes from its own picture: the strongest hue in it, kept dark enough to carry white text.
import { useEffect, useState } from "react";

export const NEUTRAL = "#5d676d";
const done = new Map<string, string>();
const busy = new Map<string, Promise<string>>();
const SIZE = 24;

function pick(px: Uint8ClampedArray): string {
  const hues = Array.from({ length: 12 }, () => ({ w: 0, h: 0, s: 0, l: 0 }));
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3]! < 128) continue;
    const r = px[i]! / 255, g = px[i + 1]! / 255, b = px[i + 2]! / 255;
    const hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo, l = (hi + lo) / 2;
    if (d < 0.08) continue;
    const s = d / (1 - Math.abs(2 * l - 1));
    const h = 60 * (hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4);
    const w = d * d, bin = hues[Math.floor(h / 30) % 12]!;
    bin.w += w; bin.h += h * w; bin.s += s * w; bin.l += l * w;
  }
  const top = hues.reduce((a, b) => (b.w > a.w ? b : a));
  if (top.w < 0.6) return NEUTRAL; // a grey, black or white picture has no colour to lend
  const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
  return `hsl(${Math.round(top.h / top.w)} ${Math.round(clamp(top.s / top.w, 0.35, 0.78) * 100)}% ${Math.round(clamp(top.l / top.w, 0.24, 0.46) * 100)}%)`;
}

function toneOf(src: string): Promise<string> {
  const hit = done.get(src);
  if (hit) return Promise.resolve(hit);
  let p = busy.get(src);
  if (!p) {
    p = new Promise<string>((ok) => {
      const img = new Image();
      img.onload = () => {
        try {
          const cv = document.createElement("canvas");
          cv.width = cv.height = SIZE;
          const g = cv.getContext("2d", { willReadFrequently: true })!;
          g.drawImage(img, 0, 0, SIZE, SIZE);
          ok(pick(g.getImageData(0, 0, SIZE, SIZE).data));
        } catch { ok(NEUTRAL); }
      };
      img.onerror = () => ok(NEUTRAL);
      img.src = src;
    }).then((c) => { done.set(src, c); busy.delete(src); return c; });
    busy.set(src, p);
  }
  return p;
}

/** The picture's colour, neutral until it has been read. */
export function useTone(src: string | null | undefined): string {
  const [c, set] = useState(() => (src && done.get(src)) || NEUTRAL);
  useEffect(() => {
    if (!src) { set(NEUTRAL); return; }
    let on = true;
    void toneOf(src).then((v) => { if (on) set(v); });
    return () => { on = false; };
  }, [src]);
  return c;
}
