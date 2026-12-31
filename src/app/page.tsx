import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Landing } from "@/components/landing/Landing";
import { tr } from "@/lib/i18n";
import { asMood, INTRO_COOKIE, MOOD_COOKIE } from "@/lib/mood";
import { requestLang } from "@/lib/request";

const site = process.env.NEXT_PUBLIC_SITE_URL?.trim();
export async function generateMetadata(): Promise<Metadata> {
  const lang = await requestLang(), title = tr(lang, "title"), description = tr(lang, "sub");
  return {
    ...(site ? { metadataBase: new URL(site) } : {}),
    title,
    description,
    openGraph: { siteName: "TURRET", type: "website", title, description },
  };
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const jar = await cookies();
  const intro = !jar.has(INTRO_COOKIE) || (await searchParams).intro !== undefined;
  return <Landing intro={intro} mood={asMood(jar.get(MOOD_COOKIE)?.value)} />;
}
