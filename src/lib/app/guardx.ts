"use client";
// TURRET Guard from the browser: read a pool, sign an order, keep the "show my orders" signature for this wallet.
import { parseAbi, type Hex, type PublicClient, type WalletClient } from "viem";
import { api } from "./api";
import { XL } from "./chain";
import { guardSessionMessage, type GuardPool } from "./guard";
import type { Coin, GuardOrder } from "./types";

export const stateAbi = parseAbi(["function getSlot0(bytes32) view returns (uint160, int24, uint24, uint24)", "function getLiquidity(bytes32) view returns (uint128)"]);
export const wokbAbi = parseAbi(["function deposit() payable", "function withdraw(uint256)"]);
export const nonceAbi = parseAbi(["function invalidateUnorderedNonces(uint256 wordPos, uint256 mask)"]);

/** The pool's price and depth right now, in the shape the Guard arithmetic wants. */
export async function readPool(pub: PublicClient, c: Pick<Coin, "address" | "quote" | "poolId" | "taxBps">): Promise<GuardPool> {
  const [[sqrtP], liquidity] = await Promise.all([
    pub.readContract({ abi: stateAbi, address: XL.stateView as Hex, functionName: "getSlot0", args: [c.poolId] }),
    pub.readContract({ abi: stateAbi, address: XL.stateView as Hex, functionName: "getLiquidity", args: [c.poolId] }),
  ]);
  return { sqrtP, liquidity, coinIs0: c.address.toLowerCase() < c.quote.toLowerCase(), taxBps: c.taxBps };
}

/** A Permit2 nonce nobody used before: 64 random bits. */
export function newNonce(): bigint {
  const b = crypto.getRandomValues(new Uint8Array(8));
  let n = 0n;
  for (const x of b) n = (n << 8n) | BigInt(x);
  return n + 1n;
}

type Session = { until: number; signature: Hex };
const key = (wallet: string) => `turret.guard.${wallet.toLowerCase()}`;

export function savedSession(wallet: string): Session | null {
  try {
    const s = JSON.parse(localStorage.getItem(key(wallet)) ?? "null") as Session | null;
    return s && s.until > Date.now() / 1000 + 120 ? s : null;
  } catch {
    return null;
  }
}

/** One free signature that lets this browser list and cancel the wallet's own orders for a week. */
export async function openSession(cl: WalletClient, wallet: Hex): Promise<Session> {
  const until = Math.floor(Date.now() / 1000) + 7 * 86_400;
  const signature = await cl.signMessage({ account: cl.account!, message: guardSessionMessage(wallet, until) });
  const s = { until, signature };
  try {
    localStorage.setItem(key(wallet), JSON.stringify(s));
  } catch {
    /* kept for this visit only */
  }
  return s;
}
export const dropSession = (wallet: string) => { try { localStorage.removeItem(key(wallet)); } catch { /* nothing to drop */ } };

export const sessionHeaders = (wallet: string, s: Session) => ({ "x-guard-wallet": wallet.toLowerCase(), "x-guard-until": String(s.until), "x-guard-signature": s.signature });

export const myOrders = (wallet: string, s: Session) => api<{ orders: GuardOrder[] }>("/guard/orders", { headers: sessionHeaders(wallet, s) });
export const cancelOrder = (wallet: string, s: Session, id: string) => api<{ order: GuardOrder }>(`/guard/orders/${id}/cancel`, { method: "POST", headers: sessionHeaders(wallet, s) });
