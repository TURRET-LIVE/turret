"use client";
import { useCallback } from "react";
import { useLang } from "@/components/Lang";
import { ZH } from "./zh";

export type TFn = (s: string, vars?: Record<string, string | number>) => string;

export function useT(): TFn {
  const { lang } = useLang();
  return useCallback(
    (s, vars) => {
      let out = lang === "zh" ? (ZH[s] ?? s) : s;
      if (vars) for (const k in vars) out = out.replaceAll(`{${k}}`, String(vars[k]));
      return out;
    },
    [lang],
  );
}

export const plural = (t: TFn, n: number, one: string, many: string) => t(n === 1 ? one : many, { n: n.toLocaleString("en-US") });

export const trNow: TFn = (s, vars) => {
  let out = typeof document !== "undefined" && document.documentElement.lang.startsWith("zh") ? (ZH[s] ?? s) : s;
  if (vars) for (const k in vars) out = out.replaceAll(`{${k}}`, String(vars[k]));
  return out;
};
