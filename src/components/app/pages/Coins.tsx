"use client";
import { useApi } from "@/lib/app/api";
import { useT } from "@/lib/app/i18n";
import type { Stats } from "@/lib/app/types";
import { CoinList } from "../CoinList";
import { BlockNow, useLeadTag } from "../front";
import { Btn, PageHead } from "../ui";

export function Coins() {
  const t = useT();
  const tag = useLeadTag();
  const { data: stats } = useApi<Stats>("/stats", 20000);
  return (
    <>
      <PageHead title={t("Every coin on TURRET")} sub={t("Sort them, filter them, star the ones you like. Every one has the same locked pool and a tax that never changes.")} art="tower" fact={<BlockNow />}>
        <Btn kind="terra" size="l" icon="plus" href="/app/launch">{t("Launch yours")}</Btn>
      </PageHead>
      <CoinList sortable tagOf={tag} payers={stats?.dividendCoins} />
    </>
  );
}
