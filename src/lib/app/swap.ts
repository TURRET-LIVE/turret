import { encodeAbiParameters, encodeFunctionData, parseAbiParameters, type Hex } from "viem";
import { NATIVE, XL, routerAbi } from "./chain";

export type PoolKey = { currency0: Hex; currency1: Hex; fee: number; tickSpacing: number; hooks: Hex };

export function poolKeyOf(token: Hex, quote: Hex, hook: Hex): PoolKey {
  const tokenIs0 = token.toLowerCase() < quote.toLowerCase();
  return { currency0: tokenIs0 ? token : quote, currency1: tokenIs0 ? quote : token, fee: 0, tickSpacing: 200, hooks: hook };
}

export const zeroForOne = (key: PoolKey, quote: Hex, isBuy: boolean) => (key.currency0.toLowerCase() === quote.toLowerCase()) === isBuy;

const CMD_PERMIT2_PERMIT = "0a";
const CMD_V4_SWAP = "10";
const ACTIONS = "0x060c0f" as Hex;

const swapParams = parseAbiParameters(
  "((address currency0, address currency1, uint24 fee, int24 tickSpacing, address hooks) poolKey, bool zeroForOne, uint128 amountIn, uint128 amountOutMinimum, uint256 minHopPriceX36, bytes hookData)",
);
const currencyAmount = parseAbiParameters("address currency, uint256 amount");
const v4Input = parseAbiParameters("bytes actions, bytes[] params");
const permitInput = parseAbiParameters(
  "((address token, uint160 amount, uint48 expiration, uint48 nonce) details, address spender, uint256 sigDeadline) permit, bytes signature",
);

export type PermitSingle = {
  details: { token: Hex; amount: bigint; expiration: number; nonce: number };
  spender: Hex;
  sigDeadline: bigint;
};

export function permitTypedData(chainId: number, permit: PermitSingle) {
  return {
    domain: { name: "Permit2", chainId, verifyingContract: XL.permit2 as Hex },
    types: {
      PermitSingle: [
        { name: "details", type: "PermitDetails" },
        { name: "spender", type: "address" },
        { name: "sigDeadline", type: "uint256" },
      ],
      PermitDetails: [
        { name: "token", type: "address" },
        { name: "amount", type: "uint160" },
        { name: "expiration", type: "uint48" },
        { name: "nonce", type: "uint48" },
      ],
    },
    primaryType: "PermitSingle" as const,
    message: permit,
  };
}

export type SwapArgs = {
  key: PoolKey;
  quote: Hex;
  isBuy: boolean;
  amountIn: bigint;
  minOut: bigint;
  deadline: bigint;
  permit?: { permit: PermitSingle; signature: Hex };
};

export function buildSwap(a: SwapArgs): { to: Hex; data: Hex; value: bigint } {
  const zfo = zeroForOne(a.key, a.quote, a.isBuy);
  const currencyIn = zfo ? a.key.currency0 : a.key.currency1;
  const currencyOut = zfo ? a.key.currency1 : a.key.currency0;
  const params = [
    encodeAbiParameters(swapParams, [{ poolKey: a.key, zeroForOne: zfo, amountIn: a.amountIn, amountOutMinimum: a.minOut, minHopPriceX36: 0n, hookData: "0x" }]),
    encodeAbiParameters(currencyAmount, [currencyIn, a.amountIn]),
    encodeAbiParameters(currencyAmount, [currencyOut, a.minOut]),
  ];
  const swapInput = encodeAbiParameters(v4Input, [ACTIONS, params]);
  let commands = "0x";
  const inputs: Hex[] = [];
  if (a.permit) {
    commands += CMD_PERMIT2_PERMIT;
    inputs.push(encodeAbiParameters(permitInput, [a.permit.permit, a.permit.signature]));
  }
  commands += CMD_V4_SWAP;
  inputs.push(swapInput);
  return {
    to: XL.universalRouter as Hex,
    data: encodeFunctionData({ abi: routerAbi, functionName: "execute", args: [commands as Hex, inputs, a.deadline] }),
    value: currencyIn.toLowerCase() === NATIVE ? a.amountIn : 0n,
  };
}

export const withSlippage = (out: bigint, bps: number) => (out * BigInt(10_000 - bps)) / 10_000n;

/** Permit2's largest allowance. */
export const MAX160 = (1n << 160n) - 1n;
