import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { BOOT_COOKIE } from "@/lib/app/boot";
import { Shell } from "@/components/app/Shell";
import { getDeployment } from "@/lib/app/server";
import "./app.css";

export const metadata: Metadata = {
  title: { default: "TURRET app", template: "%s · TURRET" },
  description: "Launch a coin on X Layer, trade it, and let Guard watch the price for you.",
};
export const viewport: Viewport = { themeColor: "#ffffff" };
export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const d = getDeployment();
  if (!d) {
    return (
      <div className="tapp" style={{ display: "grid", placeItems: "center", gridTemplateColumns: "1fr", padding: 24 }}>
        <div className="v-empty">
          <b>TURRET is taking a short break.</b>
          <p>Please come back in a moment.</p>
        </div>
      </div>
    );
  }
  // the gate opens once per browser session
  const boot = process.env.NODE_ENV === "development" || !(await cookies()).has(BOOT_COOKIE); // on every load while developing, so it can be looked at
  return <Shell d={d} boot={boot}>{children}</Shell>;
}
