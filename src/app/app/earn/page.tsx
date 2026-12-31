import type { Metadata } from "next";
import { Earn } from "@/components/app/pages/Earn";

export const metadata: Metadata = { title: "Earn" };

export default function Page() {
  return <Earn />;
}
