import React from "react";
import { Menu, RotateCcw } from "lucide-react";
import type { MinimalDictionary } from "../../i18n";
import type { LanguageCode, PageId } from "../../types";

interface TopBarProps {
  activePage: PageId;
  lang: LanguageCode;
  t: MinimalDictionary;
  busy: boolean;
  liveApiReady: boolean;
  onLanguageChange: (lang: LanguageCode) => void;
  onResetDemo: () => void;
  onOpenMobileMenu: () => void;
}

const LANGS: LanguageCode[] = ["uz", "ru", "en"];

export function TopBar({
  activePage,
  lang,
  t,
  busy,
  liveApiReady,
  onLanguageChange,
  onResetDemo,
  onOpenMobileMenu,
}: TopBarProps): React.JSX.Element {
  const meta = t.nav[activePage];

  return (
    <header className="sticky top-0 z-30 h-14 bg-[#FAFAFA]/90 backdrop-blur-sm border-b border-[#E8E8EC] px-4 sm:px-8 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation"
          className="lg:hidden h-8 w-8 inline-flex items-center justify-center rounded-md border border-[#E8E8EC] bg-white text-[#111318] cursor-pointer shrink-0"
        >
          <Menu className="h-4 w-4" />
        </button>

        <div className="min-w-0 flex items-baseline gap-3">
          <h1 className="text-[15px] font-semibold text-[#111318] truncate">{meta.title}</h1>
          <span className="hidden md:inline text-xs text-[#8A90A0] truncate">{meta.subtitle}</span>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-[#5A6070] px-2.5 py-1 rounded-full bg-white border border-[#E8E8EC]">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              liveApiReady ? "bg-[#0F5132]" : "bg-[#B54708]"
            }`}
          />
          <span>{liveApiReady ? t.liveSync : t.offlineSafe}</span>
        </span>

        <div
          role="group"
          aria-label="Language"
          className="inline-flex items-center rounded-md bg-white border border-[#E8E8EC] p-0.5"
        >
          {LANGS.map((code) => {
            const active = lang === code;
            return (
              <button
                key={code}
                type="button"
                aria-pressed={active}
                onClick={() => onLanguageChange(code)}
                className={`px-2 py-0.5 rounded text-[11px] font-medium uppercase transition cursor-pointer ${
                  active
                    ? "bg-[#111318] text-white"
                    : "text-[#5A6070] hover:text-[#111318]"
                }`}
              >
                {code}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onResetDemo}
          disabled={busy}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white hover:bg-[#F4F5F7] border border-[#E8E8EC] text-xs font-medium text-[#111318] transition cursor-pointer disabled:opacity-50"
        >
          <RotateCcw className={`h-3.5 w-3.5 text-[#5A6070] ${busy ? "animate-spin" : ""}`} />
          <span className="hidden sm:inline">{busy ? t.resetting : t.resetDemo}</span>
        </button>
      </div>
    </header>
  );
}
