"use client";
// The visitor's watchlist and price alerts. They live in this browser only (localStorage): no account, no server.
import { useSyncExternalStore } from "react";
import type { Hex } from "./chain";

export type Alert = { id: string; coin: Hex; symbol: string; side: "above" | "below"; mcapUsd: number; createdAt: number; firedAt?: number };
type State = { coins: Hex[]; alerts: Alert[] };

const KEY = "turret.watch";
const EMPTY: State = { coins: [], alerts: [] };
let state: State = EMPTY;
let loaded = false;
const subs = new Set<() => void>();

function read(): State {
  if (loaded || typeof window === "undefined") return state;
  loaded = true;
  try {
    const j = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<State> | null;
    if (j) state = { coins: Array.isArray(j.coins) ? j.coins.slice(0, 200) : [], alerts: Array.isArray(j.alerts) ? j.alerts.slice(0, 100) : [] };
  } catch {
    /* a broken entry starts empty */
  }
  return state;
}
function write(next: State) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* private mode: keeps working for this visit */
  }
  subs.forEach((f) => f());
}
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key !== KEY) return;
    loaded = false;
    read();
    subs.forEach((f) => f());
  });
}

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export const watch = {
  toggle(coin: Hex) {
    const s = read();
    write({ ...s, coins: s.coins.some((c) => same(c, coin)) ? s.coins.filter((c) => !same(c, coin)) : [coin, ...s.coins] });
  },
  addAlert(a: Omit<Alert, "id" | "createdAt">) {
    const s = read();
    const alert: Alert = { ...a, id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, createdAt: Math.floor(Date.now() / 1000) };
    write({ coins: s.coins.some((c) => same(c, a.coin)) ? s.coins : [a.coin, ...s.coins], alerts: [alert, ...s.alerts] });
  },
  removeAlert(id: string) {
    const s = read();
    write({ ...s, alerts: s.alerts.filter((a) => a.id !== id) });
  },
  fire(id: string) {
    const s = read();
    write({ ...s, alerts: s.alerts.map((a) => (a.id === id ? { ...a, firedAt: Math.floor(Date.now() / 1000) } : a)) });
  },
};

export function useWatch() {
  const s = useSyncExternalStore((cb) => (subs.add(cb), () => subs.delete(cb)), read, () => EMPTY);
  return { ...s, has: (coin: string) => s.coins.some((c) => same(c, coin)) };
}
