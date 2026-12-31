import type { Metadata } from "next";
import { Coins } from "@/components/app/pages/Coins";

export const metadata: Metadata = { title: "All coins" };

export default function Page() {
  return <Coins />;
}
