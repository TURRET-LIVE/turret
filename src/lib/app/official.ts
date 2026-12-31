import { getAddress, isAddress, type Hex } from "viem";

const raw = (process.env.NEXT_PUBLIC_TURRET_COIN || "0x8Fb82cB67F486fdC8b8d5DD4E3fB42Bb3d88449a").trim();
export const OFFICIAL_COIN: Hex | null = isAddress(raw) ? getAddress(raw) : null;
export const isOfficial = (address: string) => !!OFFICIAL_COIN && address.toLowerCase() === OFFICIAL_COIN.toLowerCase();

// signs that read as a letter of the name: digits, Greek and Cyrillic
const LOOKS: Record<string, string> = { "3": "e", "7": "t", "т": "t", "τ": "t", "е": "e", "ε": "e", "υ": "u", "г": "r" };
const plain = (s: string) => [...s.normalize("NFKD").toLowerCase()].map((x) => LOOKS[x] ?? x).join("").replace(/[^a-z0-9]/g, "");
const OUR_X = /(?:^|[/.])(?:x|twitter)\.com\/turretobelisk(?![a-z0-9_])/i;

/** "official": our coin, by address. "other": carries the TURRET name or our X account, but it is not our coin. */
export function standingOf(c: { address: string; name: string; symbol: string; links?: { x?: string } | null }): "official" | "other" | null {
  if (isOfficial(c.address)) return "official";
  if (!OFFICIAL_COIN) return null;
  return plain(c.name).includes("turret") || plain(c.symbol).includes("turret") || OUR_X.test(c.links?.x ?? "") ? "other" : null;
}
