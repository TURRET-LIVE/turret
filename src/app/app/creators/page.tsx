import type { Metadata } from "next";
import { Creators } from "@/components/app/pages/Creators";

export const metadata: Metadata = { title: "Creators" };

export default function Page() {
  return <Creators />;
}
