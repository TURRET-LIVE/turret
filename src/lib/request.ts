import { cookies, headers } from "next/headers";
import { LANG_COOKIE, type Lang } from "./i18n";

export async function requestLang(): Promise<Lang> {
  const saved = (await cookies()).get(LANG_COOKIE)?.value;
  if (saved) return saved === "zh" ? "zh" : "en";
  return ((await headers()).get("accept-language") ?? "").toLowerCase().startsWith("zh") ? "zh" : "en";
}
