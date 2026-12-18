"use client";

import { Languages } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "./LanguageProvider";
import type { Language } from "@/lib/i18n";

export default function LanguageSwitcher() {
  const { language, setLanguage, t } = useTranslation();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    // Enable after hydration so a selection cannot be lost before handlers attach.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setReady(true);
  }, []);
  return (
    <label className="btn btn-secondary btn-sm gap-1.5 px-2">
      <Languages size={14} aria-hidden="true" />
      <span className="sr-only">{t("Language")}</span>
      <select
        value={language}
        disabled={!ready}
        onChange={(event) => setLanguage(event.target.value as Language)}
        className="min-w-0 cursor-pointer bg-[var(--surface)] text-xs text-[var(--text)]"
      >
        <option value="zh-CN" lang="zh-CN">简体中文</option>
        <option value="en" lang="en">English</option>
      </select>
    </label>
  );
}
