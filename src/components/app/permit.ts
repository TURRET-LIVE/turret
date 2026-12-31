"use client";
import { useState } from "react";
import { maxUint256, type Hex } from "viem";
import { chainNow } from "@/lib/app/api";
import { XL, erc20Abi, permit2Abi } from "@/lib/app/chain";
import { useT } from "@/lib/app/i18n";
import { MAX160, permitTypedData, type PermitSingle } from "@/lib/app/swap";
import { toast } from "./toast";
import { errorText, useTx, useWallet, xlayer } from "./wallet";

export type Stage = "" | "approve" | "permit" | "swap";
export type Permit = { permit: PermitSingle; signature: Hex };

export function usePermit2(tx: ReturnType<typeof useTx>) {
  const t = useT();
  const w = useWallet();
  const { pub, address } = w;
  const [stage, setStage] = useState<Stage>("");
  async function allow(tokenIn: Hex, label: string, amountIn: bigint): Promise<{ permit?: Permit } | null> {
    if (!address) return null;
    const allowance = await pub.readContract({ abi: erc20Abi, address: tokenIn, functionName: "allowance", args: [address, XL.permit2 as Hex] });
    if (allowance < amountIn) {
      setStage("approve");
      const r = await tx.run(t("Approve {s}", { s: label }), (cl) =>
        cl.writeContract({ account: cl.account!, chain: xlayer, abi: erc20Abi, address: tokenIn, functionName: "approve", args: [XL.permit2 as Hex, maxUint256] }),
      );
      if (!r) return null;
    }
    const [pAmount, pExp, pNonce] = await pub.readContract({ abi: permit2Abi, address: XL.permit2 as Hex, functionName: "allowance", args: [address, tokenIn, XL.universalRouter as Hex] });
    const tNow = chainNow();
    if (pAmount >= amountIn && pExp >= tNow + 600) return {};
    const code = await pub.getCode({ address });
    if (code && code !== "0x") {
      setStage("approve");
      const r = await tx.run(t("Allow trading"), (cl) =>
        cl.writeContract({ account: cl.account!, chain: xlayer, abi: permit2Abi, address: XL.permit2 as Hex, functionName: "approve", args: [tokenIn, XL.universalRouter as Hex, MAX160, tNow + 30 * 86400] }),
      );
      return r ? {} : null;
    }
    setStage("permit");
    const cl = await w.signer();
    if (!cl) return null;
    const p: PermitSingle = { details: { token: tokenIn, amount: MAX160, expiration: tNow + 30 * 86400, nonce: pNonce }, spender: XL.universalRouter as Hex, sigDeadline: BigInt(tNow + 1800) };
    const id = toast({ kind: "wallet", title: t("Allow trading"), text: t("Sign the message in your wallet (no gas)") });
    try {
      const signature = await cl.signTypedData({ account: cl.account!, ...permitTypedData(xlayer.id, p) });
      toast({ id, kind: "ok", title: t("Allow trading"), text: t("Signed") });
      return { permit: { permit: p, signature } };
    } catch (e) {
      toast({ id, kind: "fail", title: t("Allow trading"), text: errorText(e) });
      return null;
    }
  }
  return { stage, setStage, allow };
}
