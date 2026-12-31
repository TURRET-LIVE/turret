"use client";
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { reducedMotion, setCookie } from "@/lib/dom";
import { htmlLang, LANG_COOKIE, tr, type Key, type Lang } from "@/lib/i18n";

type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: (k: Key) => string };
const LangCtx = createContext<Ctx>({ lang: "en", setLang: () => {}, t: (k) => tr("en", k) });

export function LangProvider({ initial, children }: { initial: Lang; children: ReactNode }) {
  const [lang, set] = useState<Lang>(initial);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const setLang = useCallback((l: Lang) => {
    setCookie(LANG_COOKIE, l, 31536000);
    const apply = () => {
      set(l);
      document.documentElement.lang = htmlLang(l);
      // the app pages keep their own titles
      if (!location.pathname.startsWith("/app")) document.title = tr(l, "title");
    };
    clearTimeout(timer.current);
    if (reducedMotion()) return apply();
    document.body.classList.add("swapping");
    timer.current = setTimeout(() => {
      apply();
      requestAnimationFrame(() => document.body.classList.remove("swapping"));
    }, 190);
  }, []);

  const value = useMemo(() => ({ lang, setLang, t: (k: Key) => tr(lang, k) }), [lang, setLang]);
  return <LangCtx.Provider value={value}>{children}</LangCtx.Provider>;
}

export const useLang = () => useContext(LangCtx);

export function T({ k, className = "t" }: { k: Key; className?: string }) {
  return <span className={className}>{useLang().t(k)}</span>;
}

export function LangSwitch() {
  const { lang, setLang } = useLang();
  return (
    <div className="lang" role="group" aria-label="Language">
      <button type="button" aria-pressed={lang === "en"} onClick={() => setLang("en")}>EN</button>
      <button type="button" aria-pressed={lang === "zh"} onClick={() => setLang("zh")}>中文</button>
    </div>
  );
}
