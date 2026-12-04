import React from "react";
import {
  Factory,
  LayoutDashboard,
  MessageSquareText,
  PackageCheck,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import type { UiDictionary } from "../../i18n";
import { getCanonicalPath } from "../../router";
import type { PageId } from "../../types";

interface SidebarProps {
  activePage: PageId;
  t: UiDictionary;
  redOrdersCount: number;
  liveAiEnabled: boolean;
  collapsed: boolean;
  mobileOpen: boolean;
  onToggleCollapse: () => void;
  onSelectPage: (page: PageId) => void;
  onCloseMobile: () => void;
}

const NAV_ITEMS: { id: PageId; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "overview", icon: LayoutDashboard },
  { id: "brigadir", icon: MessageSquareText },
  { id: "orders", icon: PackageCheck },
  { id: "cluster", icon: Users },
];

export function Sidebar({
  activePage,
  t,
  redOrdersCount,
  liveAiEnabled,
  collapsed,
  mobileOpen,
  onToggleCollapse,
  onSelectPage,
  onCloseMobile,
}: SidebarProps): React.JSX.Element {
  function handleNavClick(
    e: React.MouseEvent<HTMLAnchorElement>,
    page: PageId
  ): void {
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
          className="fixed inset-0 bg-slate-900/25 z-40 lg:hidden"
        />
      )}

      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen shrink-0 bg-white border-r border-[#E2E8F0] flex flex-col justify-between transition-all duration-300 ${
          collapsed ? "w-64 lg:w-20" : "w-64"
        } ${mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}
      >
        <div className="flex flex-col min-h-0 flex-1">
          {/* Brand & Collapse Toggle */}
          <div
            className={`h-16 border-b border-[#E2E8F0] px-4 flex items-center shrink-0 ${
              collapsed ? "lg:justify-center" : "justify-between"
            }`}
          >
            {(!collapsed || mobileOpen) && (
              <a
                href={getCanonicalPath("overview")}
                onClick={(e) => handleNavClick(e, "overview")}
                className={`flex items-center gap-2.5 min-w-0 ${collapsed ? "lg:hidden" : ""}`}
              >
                <div className="h-8 w-8 rounded-lg bg-[#10B981] text-white flex items-center justify-center shrink-0">
                  <Factory className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 leading-tight truncate">
                    {t.brandName}
                  </div>
                  <div className="text-[11px] font-medium text-slate-500 truncate">
                    {t.brandSub}
                  </div>
                </div>
              </a>
            )}

            <button
              type="button"
              onClick={onToggleCollapse}
              title={collapsed ? t.expandSidebar : t.collapseSidebar}
              aria-label={collapsed ? t.expandSidebar : t.collapseSidebar}
              className="hidden lg:inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#ECFDF5] text-slate-600 hover:text-[#059669] transition cursor-pointer shrink-0"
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
              aria-label="Close navigation"
              className="lg:hidden h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Navigation */}
          <div className="p-3 flex-1 overflow-y-auto overflow-x-visible">
            {!collapsed && (
              <div className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {t.navLabel}
              </div>
            )}

            <nav className="space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activePage === item.id;
                const href = getCanonicalPath(item.id);
                const label = t.pages[item.id].title;

                return (
                  <a
                    key={item.id}
                    href={href}
                    aria-current={active ? "page" : undefined}
                    onClick={(e) => handleNavClick(e, item.id)}
                    className={`group relative flex items-center rounded-lg text-[13px] font-semibold transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981] ${
                      collapsed
                        ? "lg:justify-center lg:px-0 lg:py-2.5 px-3 py-2.5 justify-between"
                        : "justify-between px-3 py-2.5"
                    } ${
                      active
                        ? "bg-[#10B981] text-white shadow-sm"
                        : "text-slate-600 hover:bg-[#ECFDF5] hover:text-[#065F46]"
                    }`}
                  >
                    <span
                      className={`flex items-center gap-2.5 min-w-0 ${
                        collapsed ? "lg:justify-center" : ""
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? "text-white" : "text-slate-500 group-hover:text-[#059669]"
                        }`}
                      />
                      <span className={`truncate ${collapsed ? "lg:hidden" : ""}`}>
                        {label}
                      </span>
                    </span>

                    {item.id === "orders" && redOrdersCount > 0 && (
                      <span
                        className={`text-[11px] font-mono font-bold px-1.5 py-0.5 rounded-full tabular-nums shrink-0 ${
                          collapsed ? "lg:hidden" : ""
                        } ${
                          active
                            ? "bg-white/25 text-white"
                            : "bg-[#FEE2E2] text-[#991B1B]"
                        }`}
                      >
                        {redOrdersCount}
                      </span>
                    )}

                    {/* Collapsed Tooltip */}
                    {collapsed && (
                      <span className="hidden lg:block pointer-events-none opacity-0 group-hover:opacity-100 absolute left-full ml-3 px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold whitespace-nowrap shadow-md z-50 transition-opacity duration-150">
                        {label}
                        {item.id === "orders" && redOrdersCount > 0 ? ` (${redOrdersCount})` : ""}
                      </span>
                    )}
                  </a>
                );
              })}
            </nav>
          </div>
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-[#E2E8F0] shrink-0">
          <div
            title={liveAiEnabled ? t.statusOnline : t.statusOfflineSafe}
            className={`rounded-lg bg-[#ECFDF5] border border-[#D1FAE5] px-2.5 py-2 flex items-center text-xs font-semibold text-[#065F46] ${
              collapsed ? "lg:justify-center gap-0" : "gap-2"
            }`}
          >
            <ShieldCheck className="h-4 w-4 text-[#10B981] shrink-0" />
            <span className={`truncate ${collapsed ? "lg:hidden" : ""}`}>
              {liveAiEnabled ? t.statusOnline : t.statusOfflineSafe}
            </span>
          </div>
        </div>
      </aside>
    </>
  );
}
