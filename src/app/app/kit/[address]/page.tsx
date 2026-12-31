import type { Metadata } from "next";
import { Kit } from "@/components/app/pages/Kit";

export const metadata: Metadata = { title: "Launch Kit" };

export default async function Page({ params }: { params: Promise<{ address: string }> }) {
  return <Kit address={(await params).address} />;
}
