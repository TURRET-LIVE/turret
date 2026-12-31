import type { Metadata } from "next";
import { Guard } from "@/components/app/pages/Guard";

export const metadata: Metadata = { title: "Guard" };

export default function Page() {
  return <Guard />;
}
