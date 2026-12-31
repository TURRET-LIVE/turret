import type { Hex } from "./chain";

export type Coin = {
  address: Hex; creator: Hex; quote: Hex; poolId: Hex; name: string; symbol: string; metadataUri: string;
  createdAt: string; startMcap: string; firstBuy: string;
  taxBps: number; platformBps: number; dividend: boolean; holderBps: number; burnBps: number; antiSnipe: boolean;
  startPriceE18: string; priceE18: string; athPriceE18: string;
  volume: string; trades: number; buys: number; sells: number; taxTotal: string;
  creatorEarned: string; holdersEarned: string; burnEarned: string; platformEarned: string; buybackSpent: string; tokensBurned: string;
  graduatedAt: string | null; lastTradeAt: string;
  quoteSymbol: "OKB" | "USDC"; spark: number[]; change24h: number; volume24h: string; trades24h: number; holders: number;
  mcap: string; mcapUsd: number; priceUsd: number; volumeUsd: number; volume24hUsd: number; creatorEarnedUsd: number;
  graduated: boolean; progress: number; boostedUntil: string | null;
  image: string | null; description: string; category: string; links: Partial<Record<"website" | "x" | "telegram", string>>;
  profileEditedAt?: number | null;
};

export type Trade = {
  id: string; coin: Hex; trader: Hex; isBuy: boolean; quoteAmount: string; tokenAmount: string; tax: string; priceE18: string;
  timestamp: string; blockNumber: string; txHash: Hex; firstBuy: boolean;
};
export type TapeTrade = Trade & { quoteUsd: number; coinInfo: { address: Hex; name: string; symbol: string; quote: Hex; image: string | null } };

export type Candle = { t: number; open: string; high: string; low: string; close: string; volume: string; trades: number };
export type Holder = { address: Hex; balance: string; share: number; tag?: "creator" | "burned" | "pool" | "contract"; dividendOwed: string | null };
export type BoostRow = { id: string; coin: Hex; buyer: Hex; slot: number; planId: number; start: string; end: string; price: string; timestamp: string; txHash: Hex; coinInfo?: Coin | null };

export type CoinDetail = {
  coin: Coin;
  unclaimed: { creatorFees: string | null; holderReserve: string | null; burnReserve: string | null };
  boosts: BoostRow[];
};

export type Stats = {
  okbUsd: number; coins: number; dividendCoins: number; boostRevenue: string; boostRevenueUsd: number; trades: number; holderPositions: number;
  volumeUsd: number; taxUsd: number; creatorEarnedUsd: number; holdersEarnedUsd: number; burnEarnedUsd: number; platformEarnedUsd: number;
  volume24hUsd: number; trades24h: number; series: { t: number; volumeUsd: number; launches: number }[];
  perQuote: { id: string; coins: number; trades: number; volume: string; taxTotal: string; creatorEarned: string; holdersEarned: string; burnEarned: string; platformEarned: string }[];
};

export type Terms = {
  now: string; platformShareBps: number; scheduled: { bps: number; effectiveAt: string } | null; paused: boolean;
  treasury: Hex | null; keeper: Hex | null;
  quotes: { quote: Hex; symbol: string; enabled: boolean | null; mcapLow: string | null; mcapHigh: string | null; firstBuyLow: string | null; firstBuyHigh: string | null }[];
  limits: { maxPlatformBps: number; increaseDelaySeconds: number; taxBps: number[]; snipeWindowSeconds: number; snipeMaxShare: number };
  history: { id: string; kind: "CHANGED" | "SCHEDULED" | "CANCELLED"; bps: number; effectiveAt: string | null; timestamp: string; txHash: Hex }[];
  contracts: { launcher: Hex; hook: Hex; boost: Hex; poolManager: Hex };
};

export type Boosts = {
  now: string; active: BoostRow[]; queued: BoostRow[];
  plans: { id: number; duration: number; price: string }[]; next: { slot: number; start: string } | null;
};

export type Leaderboard = {
  since: string;
  traders: { address: Hex; volumeUsd: number; trades: number }[];
  creators: { address: Hex; earnedUsd: number; coins: number }[];
};

export type Portfolio = {
  okbUsd: number; totalUsd: number; dividendsUsd: number;
  positions: { coin: Coin; balance: string; value: string; valueUsd: number; dividendOwed: string | null; dividendOwedUsd: number | null }[];
  trades: Trade[];
  claims: Claim[];
};
export type Claim = { id: string; coin: Hex | null; quote: Hex; who: Hex; kind: "CREATOR" | "PLATFORM" | "DIVIDEND" | "BUYBACK"; amount: string; tokens: string | null; timestamp: string; txHash: Hex };
export type CreatorView = {
  okbUsd: number; earnedUsd: number; unclaimedUsd: number;
  coins: (Coin & { unclaimed: string | null; unclaimedUsd: number | null })[];
  claims: Claim[];
};

export type ScanStatus = "pass" | "warn" | "unknown" | "info";
export type ScanResult = {
  address: Hex; scannedAt: number;
  token: { name: string | null; symbol: string | null; decimals: number | null; totalSupply: string | null; isContract: boolean };
  turret: boolean;
  market: { priceUsd: number | null; fdvUsd: number | null; liquidityUsd: number | null; volume24hUsd: number | null; pools: { address: string; name: string; dex: string; reserveUsd: number; createdAt: string | null }[] };
  holders: { count: number | null; top10Pct: number | null; source: string | null };
  lookalikes: { address: string; name: string; symbol: string; source: string }[];
  checks: { id: string; group: "contract" | "liquidity" | "holders" | "activity" | "names"; status: ScanStatus; title: string; detail: string }[];
  summary: { warn: number; unknown: number; pass: number };
};

// ---- TURRET Guard (orders and fills)
export type GuardKind = "dip" | "profit" | "stop";
export type GuardConfig = {
  enabled: boolean; chainId: number; guard: Hex; permit2: Hex; wokb: Hex; usdc: Hex; feeBps: number; maxDays: number; maxOpenPerWallet: number;
  minOrder: { okb: string; usdc: string }; maxOrder: { okb: string; usdc: string }; running: boolean;
};
export type GuardOrder = {
  id: Hex; wallet: Hex; kind: GuardKind; coin: Hex; tokenIn: Hex; amountIn: string; minOut: string; stopMarketCap: string; targetMarketCap: string;
  feeBps: number; nonce: string; deadline: number; createdAt: number;
  status: { state: "open" | "waiting" | "sending" | "executed" | "closed"; reason?: "balance" | "approval" | "cancelled" | "other-order-ran" | "expired" | "failed"; at: number; txHash?: Hex };
};
export type GuardFill = {
  id: string; coin: Hex; quote: Hex; wallet: Hex; kind: GuardKind; amountIn: string; amountOut: string; fee: string; timestamp: string; txHash: Hex;
  name: string; symbol: string; valueUsd: number; image?: string | null;
};
export type GuardStats = { orders: number; volumeUsd: number; feesUsd: number; perQuote: { quote: Hex; orders: number; wallets: number; volume: string; fees: string }[] };
