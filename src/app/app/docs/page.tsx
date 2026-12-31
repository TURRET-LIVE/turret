import type { Metadata } from "next";
import { Docs } from "@/components/app/pages/Docs";

export const metadata: Metadata = { title: "Docs" };

export default function Page() {
  return <Docs />;
}
