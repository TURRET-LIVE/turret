import type { Metadata } from "next";
import { Watchlist } from "@/components/app/pages/Watchlist";

export const metadata: Metadata = { title: "Watchlist" };

export default function Page() {
  return <Watchlist />;
}
