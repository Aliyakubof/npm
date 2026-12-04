import React from "react";
import { Menu, RotateCcw } from "lucide-react";
import type { UiDictionary } from "../../i18n";
import type { LanguageCode, PageId } from "../../types";

interface TopBarProps {
  activePage: PageId;
  lang: LanguageCode;
  t: UiDictionary;
  busy: boolean;
  onLanguageChange: (lang: LanguageCode) => void;
  onResetDemo: () => void;
  onOpenMobileMenu: () => void;
}

const LANGUAGES: { code: LanguageCode; label: string }[] = [
  { code: "uz", label: "UZ" },
  { code: "ru", label: "RU" },
  { code: "en", label: "EN" },
];

export function TopBar({
  activePage,
  lang,
  t,
  busy,
  onLanguageChange,
  onResetDemo,
  onOpenMobileMenu,
}: TopBarProps): React.JSX.Element {
  const pageMeta = t.pages[activePage];

  return (
    <header className="sticky top-0 z-30 h-16 bg-white border-b border-[#E2E8F0] px-4 sm:px-6 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open menu"
          className="lg:hidden h-9 w-9 inline-flex items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
        >
          <Menu className="h-4 w-4" />
        </button>
        <div className="min-w-0">
          <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate leading-tight">
            {pageMeta.title}
          </h1>
          <p className="text-xs text-slate-500 font-medium truncate">{pageMeta.subtitle}</p>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <div
          role="group"
          aria-label="Language switcher"
          className="flex items-center p-0.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]"
        >
          {LANGUAGES.map((item) => {
            const active = lang === item.code;
            return (
              <button
                key={item.code}
                type="button"
                aria-pressed={active}
                onClick={() => onLanguageChange(item.code)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981] ${
                  active
                    ? "bg-[#10B981] text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onResetDemo}
          disabled={busy}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-[#ECFDF5] text-slate-700 hover:text-[#065F46] border border-[#E2E8F0] hover:border-[#A7F3D0] text-xs font-semibold transition cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981]"
        >
          <RotateCcw className={`h-3.5 w-3.5 text-[#10B981] ${busy ? "animate-spin" : ""}`} />
          <span className="hidden sm:inline">{busy ? t.resetting : t.resetDemo}</span>
        </button>
      </div>
    </header>
  );
}
