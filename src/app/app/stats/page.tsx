import type { Metadata } from "next";
import { StatsPage } from "@/components/app/pages/StatsPage";

export const metadata: Metadata = { title: "Stats" };

export default function Page() {
  return <StatsPage />;
}
