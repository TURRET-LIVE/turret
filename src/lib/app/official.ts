import { getAddress, isAddress, type Hex } from "viem";

const raw = (process.env.NEXT_PUBLIC_TURRET_COIN ?? "").trim();
export const OFFICIAL_COIN: Hex | null = isAddress(raw) ? getAddress(raw) : null;
export const isOfficial = (address: string) => !!OFFICIAL_COIN && address.toLowerCase() === OFFICIAL_COIN.toLowerCase();
