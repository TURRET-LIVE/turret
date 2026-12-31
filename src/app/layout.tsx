import type { Viewport } from "next";
import { Jost, Noto_Sans_SC, Red_Hat_Mono, Red_Hat_Text } from "next/font/google";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { LangProvider } from "@/components/Lang";
import { htmlLang } from "@/lib/i18n";
import { asMood, MOOD_BAR, MOOD_COOKIE } from "@/lib/mood";
import { requestLang } from "@/lib/request";
import "./globals.css";

const jost = Jost({ subsets: ["latin"], variable: "--font-jost", display: "swap" });
const text = Red_Hat_Text({ subsets: ["latin"], variable: "--font-rh-text", display: "swap" });
const mono = Red_Hat_Mono({ subsets: ["latin"], variable: "--font-rh-mono", display: "swap" });
const sc = Noto_Sans_SC({ weight: ["400", "500"], variable: "--font-noto-sc", display: "swap", preload: false });

const NOSCRIPT =
  ".js .pre{display:none}.js .fr,.js .fo,.js .w,.js .hero:not(.in) .tower{opacity:1!important;transform:none!important}" +
  ".js [data-reveal] .ln>span{transform:none!important}.js .close__img{clip-path:none!important}body{overflow:auto!important}";

export async function generateViewport(): Promise<Viewport> {
  return { themeColor: MOOD_BAR[asMood((await cookies()).get(MOOD_COOKIE)?.value)] };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const lang = await requestLang();
  return (
    <html lang={htmlLang(lang)} className={`js ${jost.variable} ${text.variable} ${mono.variable} ${sc.variable}`} suppressHydrationWarning>
      <body>
        <noscript dangerouslySetInnerHTML={{ __html: `<style>${NOSCRIPT}</style>` }} />
        <LangProvider initial={lang}>{children}</LangProvider>
      </body>
    </html>
  );
}
