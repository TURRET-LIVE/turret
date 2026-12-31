import type { Metadata } from "next";
import { Portfolio } from "@/components/app/pages/Portfolio";

export const metadata: Metadata = { title: "Portfolio" };

export default function Page() {
  return <Portfolio />;
}
