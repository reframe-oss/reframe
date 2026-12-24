"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { LANGUAGE_STORAGE_KEY, translate, type Language } from "@/lib/i18n";

const LanguageContext = createContext({
  language: "en" as Language,
  setLanguage: (_language: Language) => {},
  t: <T,>(value: T): T => value,
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  // Match static HTML during hydration, then restore the browser preference.
  const [language, updateLanguage] = useState<Language>("en");

  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem(LANGUAGE_STORAGE_KEY); } catch { /* Storage can be blocked. */ }
    const preferred = saved === "en" || saved === "zh-CN"
      ? saved : navigator.language.toLowerCase().startsWith("zh") ? "zh-CN" : "en";
    // Browser storage and navigator are unavailable during static rendering.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    updateLanguage(preferred);
    const sync = (event: StorageEvent) => {
      if (event.key === LANGUAGE_STORAGE_KEY && (event.newValue === "en" || event.newValue === "zh-CN")) {
        updateLanguage(event.newValue);
      }
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  useEffect(() => { document.documentElement.lang = language; }, [language]);

  const setLanguage = useCallback((next: Language) => {
    updateLanguage(next);
    try { localStorage.setItem(LANGUAGE_STORAGE_KEY, next); } catch { /* Switching still works without persistence. */ }
  }, []);
  const t = useCallback(<T,>(value: T) => translate(value, language), [language]);
  const value = useMemo(() => ({ language, setLanguage, t }), [language, setLanguage, t]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export const useTranslation = () => useContext(LanguageContext);

/** Allows static layout copy to subscribe without turning the layout into a client component. */
export function LocalizedText({ children }: { children: string }) {
  const { t } = useTranslation();
  return t(children);
}
