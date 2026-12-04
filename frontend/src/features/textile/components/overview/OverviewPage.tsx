import React from "react";
import { AlertCircle, CheckCircle2, ChevronRight, Send } from "lucide-react";
import { fmtNum, type MinimalDictionary } from "../../i18n";
import type { DashboardData, PageId } from "../../types";
import { StatusPill } from "../shared/StatusPill";

interface OverviewPageProps {
  t: MinimalDictionary;
  data: DashboardData;
  onNavigate: (page: PageId, orderId?: string) => void;
}

export function OverviewPage({
  t,
  data,
  onNavigate,
}: OverviewPageProps): React.JSX.Element {
  const topAlert = data.balanceAlerts[0] ?? null;
  const maxMoney = Math.max(
    1,
    ...data.cashflow30d.map((w) => Math.max(w.projectedInflowUsd, w.outflowUsd))
  );

  return (
    <div className="space-y-6">
      {/* Unified Quiet Metric Strip (Single Hairline Surface, Zero Card Clutter) */}
      <section className="surface-card rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#E8E8EC]">
        <div className="p-5">
          <div className="text-xs font-medium text-[#5A6070]">{t.overview.metricRisk}</div>
          <div className="mt-2 text-2xl sm:text-[28px] font-semibold font-mono tracking-tight text-[#B42318] tabular-nums">
            ${fmtNum(data.kpi.totalMoneyAtRiskUsd)}
          </div>
          <div className="mt-1 text-xs text-[#8A90A0]">{t.overview.metricRiskSub}</div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-[#5A6070]">{t.overview.metricGap}</div>
          <div className="mt-2 text-2xl sm:text-[28px] font-semibold font-mono tracking-tight text-[#111318] tabular-nums">
            {data.kpi.totalPripiskaUnits}{" "}
            <span className="text-sm font-sans font-normal text-[#8A90A0]">{t.pcs}</span>
          </div>
          <div className="mt-1 text-xs text-[#8A90A0]">{t.overview.metricGapSub}</div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-[#5A6070]">{t.overview.metricCash}</div>
          <div className="mt-2 text-2xl sm:text-[28px] font-semibold font-mono tracking-tight text-[#B54708] tabular-nums">
            {data.kpi.peakCashGapUzsMln.toFixed(1)}{" "}
            <span className="text-sm font-sans font-normal text-[#8A90A0]">{t.mlnUzs}</span>
          </div>
          <div className="mt-1 text-xs text-[#8A90A0] truncate">{data.kpi.peakCashGapWeek}</div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-[#5A6070]">{t.overview.metricStaff}</div>
          <div className="mt-2 text-2xl sm:text-[28px] font-semibold font-mono tracking-tight text-[#0F5132] tabular-nums">
            {data.kpi.overallEfficiencyPct}%
          </div>
          <div className="mt-1 text-xs text-[#8A90A0]">{t.overview.metricStaffSub}</div>
        </div>
      </section>

      {/* Single Calm Priority Problem Callout */}
      {topAlert ? (
        <section className="rounded-xl bg-[#FEF3F2] border border-[#FECDCA] px-5 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <AlertCircle className="h-5 w-5 text-[#B42318] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[#7A271A]">
                {topAlert.orderId} · {topAlert.orderName}
              </div>
              <p className="text-[13px] text-[#912018] mt-0.5 leading-relaxed max-w-3xl">
                {topAlert.messageUz}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate("brigadir")}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white hover:bg-[#FFF5F5] border border-[#FECDCA] text-xs font-medium text-[#7A271A] transition cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{t.overview.sendReportCta}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate("orders", topAlert.orderId)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F5132] hover:bg-[#0B3D26] text-white text-xs font-medium transition cursor-pointer"
            >
              <span>{t.overview.alertButton}</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>
      ) : (
        <section className="rounded-xl bg-[#EEF7F2] border border-[#CBEAD9] px-5 py-4 flex items-center gap-3">
          <CheckCircle2 className="h-5 w-5 text-[#0F5132] shrink-0" />
          <div>
            <div className="text-sm font-semibold text-[#0F5132]">{t.overview.allClearTitle}</div>
            <div className="text-xs text-[#2B6648] mt-0.5">{t.overview.allClearDesc}</div>
          </div>
        </section>
      )}

      {/* Two-Column Calm Split: Truthful 4-Week Cashflow + Attention Orders */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Real 4-Week Inflow vs 15-Day Payroll */}
        <section className="xl:col-span-7 surface-card rounded-xl p-5 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-[#E8E8EC]">
            <div>
              <h2 className="text-sm font-semibold text-[#111318]">{t.overview.cashTitle}</h2>
              <p className="text-xs text-[#8A90A0] mt-0.5">{t.overview.cashSub}</p>
            </div>
            <div className="flex items-center gap-4 text-[11px] text-[#5A6070]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-sm bg-[#0F5132]" />
                {t.overview.inflowLabel}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-sm bg-[#D0D5DD]" />
                {t.overview.outflowLabel}
              </span>
            </div>
          </div>

          <div className="mt-5 space-y-4">
            {data.cashflow30d.map((week) => {
              const inflowW = Math.max(4, Math.round((week.projectedInflowUsd / maxMoney) * 100));
              const outflowW = Math.max(4, Math.round((week.outflowUsd / maxMoney) * 100));
              return (
                <div key={week.weekLabel} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-[#111318]">{week.weekLabel}</span>
                    {week.isCashGap ? (
                      <span className="font-mono text-[11px] font-semibold text-[#B54708] bg-[#FFFAEB] border border-[#FEDF89] px-2 py-0.5 rounded-full tabular-nums">
                        {t.overview.gapTag}: {week.cashGapUzsMln.toFixed(1)} {t.mlnUzs}
                      </span>
                    ) : (
                      <span className="font-mono text-[11px] text-[#0F5132] tabular-nums">
                        +${fmtNum(week.netBalanceUsd)}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-2 bg-[#F4F5F7] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#0F5132] rounded-full transition-all duration-300"
                          style={{ width: `${inflowW}%` }}
                        />
                      </div>
                      <span className="w-16 text-right font-mono text-[11px] text-[#111318] tabular-nums">
                        ${fmtNum(week.projectedInflowUsd)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-2 bg-[#F4F5F7] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#D0D5DD] rounded-full transition-all duration-300"
                          style={{ width: `${outflowW}%` }}
                        />
                      </div>
                      <span className="w-16 text-right font-mono text-[11px] text-[#8A90A0] tabular-nums">
                        ${fmtNum(week.outflowUsd)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Attention Orders */}
        <section className="xl:col-span-5 surface-card rounded-xl p-5 sm:p-6">
          <div className="flex items-center justify-between pb-4 border-b border-[#E8E8EC]">
            <h2 className="text-sm font-semibold text-[#111318]">{t.overview.ordersTitle}</h2>
            <button
              type="button"
              onClick={() => onNavigate("orders")}
              className="text-xs font-medium text-[#0F5132] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>{t.overview.viewAll}</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="divide-y divide-[#F0F1F4]">
            {data.orders.slice(0, 5).map((order) => (
              <button
                key={order.id}
                type="button"
                onClick={() => onNavigate("orders", order.id)}
                className="w-full py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#FAFAFA] px-2 -mx-2 rounded-lg transition cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-[#111318]">
                      {order.id}
                    </span>
                    <span className="text-[13px] font-medium text-[#111318] truncate">
                      {order.productName}
                    </span>
                  </div>
                  <div className="text-xs text-[#8A90A0] mt-0.5 tabular-nums">
                    {order.lineId} ·{" "}
                    {order.projectedDelayDays > 0
                      ? `${order.projectedDelayDays} ${t.days} kechikish`
                      : t.onTime}
                    {order.balanceDiscrepancyQty > 0
                      ? ` · ${order.balanceDiscrepancyQty} ${t.pcs} farq`
                      : ""}
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="font-mono text-xs font-semibold text-[#111318] tabular-nums">
                    ${fmtNum(order.moneyAtRiskUsd)}
                  </span>
                  <StatusPill status={order.status} label={t.status[order.status]} />
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
