"use client";
import { Logo } from "@/components/Icon";
import { T, useLang } from "@/components/Lang";
import { LINKS } from "@/lib/links";
import { Jump } from "./Jump";
import { Brand } from "./Nav";

export function Footer() {
  const { t } = useLang();
  return (
    <footer className="foot">
      <div className="foot__top">
        <div className="foot__brand"><Brand /><p className="t">{t("risk")}</p></div>
        <div className="foot__cols">
          <div className="foot__col"><T k="fc1" />
            <Jump href={LINKS.launch}><T k="n1" /></Jump><Jump href={LINKS.coins}><T k="n2" /></Jump><Jump href={LINKS.guard}><T k="n3" /></Jump><Jump href={LINKS.creators}><T k="n4" /></Jump>
          </div>
          <div className="foot__col"><T k="fc2" />
            <Jump href={LINKS.docs}><T k="n5" /></Jump><Jump href={LINKS.terms}><T k="terms" /></Jump><Jump href={LINKS.x}>X</Jump>
          </div>
          <div className="foot__col"><T k="fc3" />
            <div className="foot__logos">
              <span className="lg"><Logo n="okxWallet" />OKX Wallet</span>
              <span className="lg"><Logo n="rabby" />Rabby</span>
              <span className="lg"><Logo n="metamask" />MetaMask</span>
              <span className="lg"><Logo n="walletconnect" />WalletConnect</span>
              <span className="lg"><Logo n="oklink" />OKLink</span>
              <span className="lg"><Logo n="geckoterminal" />GeckoTerminal</span>
            </div>
          </div>
        </div>
      </div>
      <div className="foot__bot"><span>© 2026 TURRET · X Layer (196)</span><span>Photo: Vadym Alyekseyenko / Unsplash</span></div>
    </footer>
  );
}
