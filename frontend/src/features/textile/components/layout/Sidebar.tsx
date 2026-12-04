import React from "react";
import {
  FileText,
  LayoutGrid,
  MessageCircle,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Presentation,
  Send,
  Users,
  X,
} from "lucide-react";
import type { MinimalDictionary } from "../../i18n";
import { getCanonicalPath } from "../../router";
import type { PageId, TelegramStatus } from "../../types";

interface SidebarProps {
  activePage: PageId;
  t: MinimalDictionary;
  redOrdersCount: number;
  telegram: TelegramStatus;
  collapsed: boolean;
  mobileOpen: boolean;
  onToggleCollapse: () => void;
  onSelectPage: (page: PageId) => void;
  onCloseMobile: () => void;
  onDownload: (kind: "pitch-deck" | "report-pdf") => void;
}

const NAV_ITEMS: { id: PageId; keyHint: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "overview", keyHint: "1", icon: LayoutGrid },
  { id: "orders", keyHint: "2", icon: Package },
  { id: "brigadir", keyHint: "3", icon: MessageCircle },
  { id: "cluster", keyHint: "4", icon: Users },
];

export function Sidebar({
  activePage,
  t,
  redOrdersCount,
  telegram,
  collapsed,
  mobileOpen,
  onToggleCollapse,
  onSelectPage,
  onCloseMobile,
  onDownload,
}: SidebarProps): React.JSX.Element {
  function handleClick(e: React.MouseEvent<HTMLAnchorElement>, page: PageId): void {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    onSelectPage(page);
    onCloseMobile();
  }

  return (
    <>
      {mobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 bg-[#111318]/20 backdrop-blur-[1px] z-40 lg:hidden"
        />
      )}

      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen shrink-0 bg-white border-r border-[#E8E8EC] flex flex-col justify-between transition-all duration-200 ${
          collapsed ? "w-60 lg:w-[68px]" : "w-60"
        } ${mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}
      >
        <div className="flex flex-col min-h-0 flex-1">
          {/* Quiet Brand Header */}
          <div
            className={`h-14 border-b border-[#E8E8EC] px-3.5 flex items-center shrink-0 ${
              collapsed ? "lg:justify-center" : "justify-between"
            }`}
          >
            {(!collapsed || mobileOpen) && (
              <a
                href={getCanonicalPath("overview")}
                onClick={(e) => handleClick(e, "overview")}
                className={`flex items-center gap-2.5 min-w-0 ${collapsed ? "lg:hidden" : ""}`}
              >
                <span className="h-7 w-7 rounded-md bg-[#0F5132] text-white flex items-center justify-center text-xs font-bold shrink-0">
                  T
                </span>
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold text-[#111318] leading-tight truncate">
                    {t.brandName}
                  </div>
                  <div className="text-[11px] text-[#8A90A0] truncate">{t.brandSub}</div>
                </div>
              </a>
            )}

            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="hidden lg:inline-flex h-7 w-7 items-center justify-center rounded-md text-[#8A90A0] hover:text-[#111318] hover:bg-[#F4F5F7] transition cursor-pointer shrink-0"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close menu"
              className="lg:hidden h-7 w-7 inline-flex items-center justify-center rounded-md text-[#5A6070] hover:bg-[#F4F5F7] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Primary Navigation */}
          <nav className="p-2.5 space-y-0.5 flex-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activePage === item.id;
              const label = t.nav[item.id].title;
              return (
                <a
                  key={item.id}
                  href={getCanonicalPath(item.id)}
                  aria-current={active ? "page" : undefined}
                  onClick={(e) => handleClick(e, item.id)}
                  title={collapsed ? label : undefined}
                  className={`group flex items-center rounded-lg text-[13px] transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132] ${
                    collapsed
                      ? "lg:justify-center lg:px-0 lg:py-2.5 px-3 py-2 justify-between"
                      : "justify-between px-3 py-2"
                  } ${
                    active
                      ? "bg-[#EEF7F2] text-[#0F5132] font-semibold"
                      : "text-[#5A6070] hover:bg-[#F6F7F9] hover:text-[#111318] font-medium"
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? "text-[#0F5132]" : "text-[#8A90A0] group-hover:text-[#111318]"
                      }`}
                    />
                    <span className={`truncate ${collapsed ? "lg:hidden" : ""}`}>{label}</span>
                  </span>

                  {!collapsed && item.id === "orders" && redOrdersCount > 0 ? (
                    <span className="text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded-full bg-[#FEF3F2] text-[#B42318] tabular-nums">
                      {redOrdersCount}
                    </span>
                  ) : !collapsed ? (
                    <span className="hidden lg:inline text-[10px] font-mono text-[#B0B6C3]">
                      {item.keyHint}
                    </span>
                  ) : null}
                </a>
              );
            })}
          </nav>
        </div>

        {/* Quiet Utility Footer: Live Telegram Bot + 1-Click Exports */}
        <div className="p-2.5 border-t border-[#E8E8EC] space-y-1.5 shrink-0">
          {telegram.botLink && (
            <a
              href={telegram.botLink}
              target="_blank"
              rel="noreferrer"
              title={`@${telegram.botUsername ?? "Textile_1_bot"}`}
              className={`flex items-center rounded-lg border border-[#CBEAD9] bg-[#EEF7F2]/70 hover:bg-[#EEF7F2] text-[#0F5132] text-xs font-medium transition ${
                collapsed ? "lg:justify-center p-2" : "justify-between px-2.5 py-2"
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <Send className="h-3.5 w-3.5 shrink-0" />
                <span className={`truncate ${collapsed ? "lg:hidden" : ""}`}>
                  @{telegram.botUsername}
                </span>
              </span>
              {!collapsed && (
                <span className="h-2 w-2 rounded-full bg-[#0F5132] shrink-0" />
              )}
            </a>
          )}

          {!collapsed && (
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onDownload("report-pdf")}
                className="flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md border border-[#E8E8EC] bg-white hover:bg-[#F6F7F9] text-[11px] font-medium text-[#5A6070] hover:text-[#111318] transition cursor-pointer"
              >
                <FileText className="h-3.5 w-3.5 text-[#8A90A0]" />
                <span>{t.exportPdf}</span>
              </button>
              <button
                type="button"
                onClick={() => onDownload("pitch-deck")}
                className="flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md border border-[#E8E8EC] bg-white hover:bg-[#F6F7F9] text-[11px] font-medium text-[#5A6070] hover:text-[#111318] transition cursor-pointer"
              >
                <Presentation className="h-3.5 w-3.5 text-[#8A90A0]" />
                <span>{t.exportPptx}</span>
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
