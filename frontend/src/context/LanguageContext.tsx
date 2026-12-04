import React, { createContext, useContext, useEffect, useState } from "react";
import {
  TRANSLATIONS,
  translateText,
  type AppTranslations,
  type Lang,
} from "../i18n/translations";

const STORAGE_KEY = "tekstil_lang";
const LEGACY_STORAGE_KEY = "tekstil_copilot_lang";

interface LanguageContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: AppTranslations;
  tr: (text: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function readInitialLang(): Lang {
  try {
    const saved =
      window.localStorage.getItem(STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (saved === "uz" || saved === "ru" || saved === "en") {
      return saved;
    }
  } catch {
    // Ignore storage access errors
  }
  return "uz";
}

export function LanguageProvider({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  const [lang, setLangState] = useState<Lang>(readInitialLang);

  useEffect(() => {
    document.documentElement.lang = lang;
    const t = TRANSLATIONS[lang];
    document.title = `${t.appName} — ${t.defaultFactory}`;
  }, [lang]);

  function setLang(nextLang: Lang): void {
    setLangState(nextLang);
    try {
      window.localStorage.setItem(STORAGE_KEY, nextLang);
    } catch {
      // Ignore storage access errors
    }
  }

  const value: LanguageContextValue = {
    lang,
    setLang,
    t: TRANSLATIONS[lang],
    tr: (text: string) => translateText(text, lang),
  };

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used within LanguageProvider");
  }
  return ctx;
}
