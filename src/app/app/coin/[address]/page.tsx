import type { Metadata } from "next";
import { CoinPage } from "@/components/app/pages/CoinPage";

export const metadata: Metadata = { title: "Coin" };

export default async function Page({ params }: { params: Promise<{ address: string }> }) {
  return <CoinPage address={(await params).address} />;
}
