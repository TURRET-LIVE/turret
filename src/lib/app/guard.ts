/**
 * TURRET Guard: what a wallet signs, and the arithmetic to turn "sell at $20K market cap" into signed numbers.
 * Pure viem (no Node, no browser APIs): the web, the server, the robot and the tests all use this one file.
 */
import { encodeAbiParameters, hashTypedData, keccak256, parseAbiParameters, type Hex } from 'viem';

export const BPS = 10_000n;
export const GUARD_FEE_BPS = 50; // 0.5%, on the OKB/USDC side; part of what the wallet signs
export const GUARD_SUPPLY = 1_000_000_000n * 10n ** 18n;
export const GUARD_MAX_DAYS = 90;
export const PERMIT2: Hex = '0x000000000022D473030F116dDEE9F6B43aC78BA3';
const NATIVE = '0x0000000000000000000000000000000000000000';
const Q96 = 1n << 96n;

/** dip = buy when it falls, profit = sell when it rises, stop = sell when it falls. */
export type GuardKind = 'dip' | 'profit' | 'stop';

/** The signed terms of one order. */
export type GuardTerms = {
  coin: Hex;
  /** The coin for a sell; WOKB or USDC for a buy. */
  tokenIn: Hex;
  amountIn: bigint;
  /** Least that must arrive in the wallet, after trade tax and fee. */
  minOut: bigint;
  /** Stop loss only: runs at or below this market cap (quote units); 0 otherwise. */
  stopMarketCap: bigint;
  feeBps: number;
  /** Permit2 nonce. Two orders with the same nonce: when one runs, the other is void. */
  nonce: bigint;
  deadline: bigint; // unix seconds
};

const TYPES = {
  PermitWitnessTransferFrom: [
    { name: 'permitted', type: 'TokenPermissions' },
    { name: 'spender', type: 'address' },
    { name: 'nonce', type: 'uint256' },
    { name: 'deadline', type: 'uint256' },
    { name: 'witness', type: 'GuardOrder' },
  ],
  TokenPermissions: [
    { name: 'token', type: 'address' },
    { name: 'amount', type: 'uint256' },
  ],
  GuardOrder: [
    { name: 'coin', type: 'address' },
    { name: 'minOut', type: 'uint256' },
    { name: 'stopMarketCap', type: 'uint256' },
    { name: 'feeBps', type: 'uint16' },
  ],
} as const;

/** EIP-712 message for signTypedData (Permit2's own domain; the Guard contract is the only possible spender). */
export function guardTypedData(chainId: number, guard: Hex, t: GuardTerms) {
  return {
    domain: { name: 'Permit2', chainId, verifyingContract: PERMIT2 },
    types: TYPES,
    primaryType: 'PermitWitnessTransferFrom' as const,
    message: {
      permitted: { token: t.tokenIn, amount: t.amountIn },
      spender: guard,
      nonce: t.nonce,
      deadline: t.deadline,
      witness: { coin: t.coin, minOut: t.minOut, stopMarketCap: t.stopMarketCap, feeBps: t.feeBps },
    },
  };
}

/** Order id: the signed message plus the wallet, so two wallets can never collide. */
export const guardOrderId = (chainId: number, guard: Hex, wallet: Hex, t: GuardTerms): Hex =>
  keccak256(encodeAbiParameters(parseAbiParameters('address, bytes32'), [wallet, hashTypedData(guardTypedData(chainId, guard, t))]));

export const guardKind = (t: Pick<GuardTerms, 'coin' | 'tokenIn' | 'stopMarketCap'>): GuardKind =>
  t.tokenIn.toLowerCase() !== t.coin.toLowerCase() ? 'dip' : t.stopMarketCap > 0n ? 'stop' : 'profit';

/** The ERC-20 a buy pays with: WOKB on OKB coins (Permit2 cannot move native OKB), USDC on USDC coins. */
export const guardPayToken = (quote: string, wokb: Hex): Hex => (quote.toLowerCase() === NATIVE ? wokb : (quote as Hex));

/** Arguments of TurretGuard.execute, except the executor's own minimum. */
export const guardCall = (t: GuardTerms, wallet: Hex, signature: Hex) =>
  [
    { coin: t.coin, minOut: t.minOut, stopMarketCap: t.stopMarketCap, feeBps: t.feeBps },
    { permitted: { token: t.tokenIn, amount: t.amountIn }, nonce: t.nonce, deadline: t.deadline },
    wallet,
    signature,
  ] as const;

/** Permit2 keeps nonces as bits: the word to read and the bit in it. Also the arguments of a cancel on chain. */
export const nonceSlot = (nonce: bigint) => ({ word: nonce >> 8n, mask: 1n << (nonce & 255n) });

// ------------------------------------------------------------------ reading one's own orders

export const SESSION_MAX_DAYS = 30;
/**
 * Signed once when a wallet opens its Guard page. Open orders are shown only to their owner: a public list of stop
 * losses would tell everyone where to push the price.
 */
export const guardSessionMessage = (wallet: string, until: number) =>
  [
    'TURRET Guard',
    'Show and cancel my automatic orders.',
    'This signature cannot move funds.',
    `Wallet: ${wallet.toLowerCase()}`,
    `Valid until: ${new Date(until * 1000).toISOString()}`,
  ].join('\n');

// ------------------------------------------------------------------ price arithmetic (exact integers)

const ceilDiv = (a: bigint, b: bigint) => (a + b - 1n) / b;

function isqrt(n: bigint): bigint {
  if (n < 2n) return n;
  let x = 1n << BigInt((n.toString(2).length + 1) >> 1);
  for (;;) {
    const y = (x + n / x) >> 1n;
    if (y >= x) return x;
    x = y;
  }
}

/** Market cap in quote units for the whole supply, the same number as TurretGuard.marketCap. */
export function marketCapOf(sqrtP: bigint, coinIs0: boolean): bigint {
  const priceX96 = (sqrtP * sqrtP) / Q96;
  if (priceX96 === 0n) return 0n;
  return coinIs0 ? (GUARD_SUPPLY * priceX96) / Q96 : (GUARD_SUPPLY * Q96) / priceX96;
}

/** The pool price (sqrtPriceX96) at a market cap. */
export const sqrtPriceAt = (mcap: bigint, coinIs0: boolean): bigint =>
  isqrt(coinIs0 ? (mcap * Q96 * Q96) / GUARD_SUPPLY : (GUARD_SUPPLY * Q96 * Q96) / mcap);

/** Output of an exact-input swap inside one liquidity range (every TURRET pool is a single locked range, LP fee 0). */
function poolOut(sqrtP: bigint, liquidity: bigint, amountIn: bigint, zeroForOne: boolean): bigint {
  if (amountIn <= 0n || liquidity === 0n || sqrtP === 0n) return 0n;
  if (zeroForOne) {
    const next = ceilDiv(liquidity * Q96 * sqrtP, liquidity * Q96 + amountIn * sqrtP);
    return (liquidity * (sqrtP - next)) / Q96;
  }
  const next = sqrtP + (amountIn * Q96) / liquidity;
  return (liquidity * Q96 * (next - sqrtP)) / next / sqrtP;
}

export type GuardPool = { sqrtP: bigint; liquidity: bigint; coinIs0: boolean; taxBps: number };

/** What the wallet would receive for `amountIn` at this pool price: after price impact, trade tax and Guard's fee. */
export function guardOut(pool: GuardPool, isBuy: boolean, amountIn: bigint, feeBps: number): bigint {
  const fee = BigInt(feeBps);
  const tax = BigInt(pool.taxBps);
  const zeroForOne = isBuy !== pool.coinIs0;
  if (isBuy) {
    const spend = amountIn - (amountIn * fee) / BPS;
    return poolOut(pool.sqrtP, pool.liquidity, spend - ceilDiv(spend * tax, BPS), zeroForOne);
  }
  const gross = poolOut(pool.sqrtP, pool.liquidity, amountIn, zeroForOne);
  const net = gross - ceilDiv(gross * tax, BPS);
  return net - (net * fee) / BPS;
}

/** The signed minimum for "run at this market cap", with room for `slackBps` of movement. */
export const minOutAt = (pool: GuardPool, mcap: bigint, isBuy: boolean, amountIn: bigint, feeBps: number, slackBps: number): bigint =>
  (guardOut({ ...pool, sqrtP: sqrtPriceAt(mcap, pool.coinIs0) }, isBuy, amountIn, feeBps) * (BPS - BigInt(slackBps))) / BPS;
