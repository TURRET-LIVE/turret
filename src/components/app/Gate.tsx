"use client";
import type { ReactNode } from "react";
import { useT } from "@/lib/app/i18n";
import { vars } from "@/lib/dom";
import { Ic, type IconName } from "./icons";
import { Btn } from "./ui";
import { useWallet } from "./wallet";

/** Pages about your own things, before a wallet is connected: what you will find here, and the one button that opens it. */
export function Gate({ tone, title, text, items, children }: { tone: string; title: string; text: string; items: [IconName, string, string][]; children?: ReactNode }) {
  const t = useT();
  const w = useWallet();
  return (
    <section className="p-gate" style={vars({ "--c": tone })}>
      <div className="p-gate-say">
        <h2>{title}</h2>
        <p>{text}</p>
        <div className="v-row"><Btn kind="deep" size="l" icon="wallet" onClick={w.openModal}>{t("Connect a wallet")}</Btn>{children}</div>
        <p className="p-gate-with">{["okx-wallet", "rabby", "metamask"].map((n) => <img key={n} src={`/assets/logos/${n}.svg`} alt="" width={26} height={26} />)}{t("OKX Wallet, Rabby, MetaMask and others")}</p>
      </div>
      <ul className="p-gate-list">
        {items.map(([icon, name, note]) => <li key={name}><i><Ic n={icon} /></i><span><b>{name}</b><small>{note}</small></span></li>)}
      </ul>
    </section>
  );
}
