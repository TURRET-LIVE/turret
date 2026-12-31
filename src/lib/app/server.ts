import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Deployment, Hex } from "./chain";

export const NETWORK: "fork" | "xlayer" = process.env.TURRET_NETWORK === "xlayer" ? "xlayer" : "fork";
export const RPC_URLS = (process.env.TURRET_RPC_URL || (NETWORK === "fork" ? "http://127.0.0.1:8566" : "https://rpc.xlayer.tech,https://xlayerrpc.okx.com,https://xlayer.drpc.org")).split(",").map((s) => s.trim()).filter(Boolean);

let cached: { at: number; d: Deployment | null } | null = null;

/** The contract addresses, from deployments/. Null when there is no file for this network. */
export function getDeployment(): Deployment | null {
  if (cached && Date.now() - cached.at < 15_000) return cached.d;
  const file = process.env.TURRET_DEPLOYMENT || join(process.cwd(), "deployments", NETWORK === "xlayer" ? "196.json" : "fork.json");
  let d: Deployment | null = null;
  try {
    if (existsSync(/*turbopackIgnore: true*/ file)) {
      const j = JSON.parse(readFileSync(/*turbopackIgnore: true*/ file, "utf8")) as Record<string, string>;
      const a = (k: string) => j[k] as Hex;
      if (j.launcher && j.hook && j.boost && j.usdc) d = { network: NETWORK, launcher: a("launcher"), hook: a("hook"), boost: a("boost"), usdc: a("usdc"), poolManager: a("poolManager") };
    }
  } catch {
    d = null;
  }
  cached = { at: Date.now(), d };
  return d;
}
