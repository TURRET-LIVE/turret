import type { Metadata } from "next";
import { Ranks } from "@/components/app/pages/Ranks";

export const metadata: Metadata = { title: "Ranks" };

export default function Page() {
  return <Ranks />;
}
