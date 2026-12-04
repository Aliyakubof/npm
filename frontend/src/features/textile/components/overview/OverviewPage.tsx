import React from "react";
import {
  AlertOctagon,
  ArrowRight,
  CheckCircle2,
  DollarSign,
  Users,
  Wallet,
} from "lucide-react";
import { formatInteger, resolveText, type UiDictionary } from "../../i18n";
import { getCanonicalPath } from "../../router";
import type { LanguageCode, PageId, TextileDashboardData } from "../../types";
import { KpiCard } from "../shared/KpiCard";
import { StatusBadge } from "../shared/StatusBadge";
import { RiskCashChart } from "./RiskCashChart";

interface OverviewPageProps {
  lang: LanguageCode;
  t: UiDictionary;
  data: TextileDashboardData;
  onNavigate: (page: PageId, orderId?: string) => void;
}

export function OverviewPage({
  lang,
  t,
  data,
  onNavigate,
}: OverviewPageProps): React.JSX.Element {
  const priorityOrders = data.orders.slice(0, 4);

  return (
    <div className="space-y-5">
      {/* 3 Clean Enterprise KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <KpiCard
          label={t.overview.kpiRiskLabel}
          value={`$${formatInteger(data.totalMoneyAtRiskUsd)}`}
          hint={t.overview.kpiRiskHint}
          tone="rose"
          icon={<DollarSign className="h-4 w-4" />}
        />
        <KpiCard
          label={t.overview.kpiCashLabel}
          value={`${data.payrollShortfallMlnUzs} ${t.currencyMlnUzs}`}
          hint={`${t.overview.kpiCashHintPrefix} ${data.nextPayrollDays} ${t.daysSuffix}`}
          tone="amber"
          icon={<Wallet className="h-4 w-4" />}
        />
        <KpiCard
          label={t.overview.kpiLoadLabel}
          value={`${data.avgWorkforceLoadPct}%`}
          hint={t.overview.kpiLoadHint}
          tone="emerald"
          icon={<Users className="h-4 w-4" />}
        />
      </div>

      {/* Single Clean Anomaly Banner */}
      {data.pripiskaAlert.active ? (
        <div className="rounded-xl bg-[#FEE2E2]/55 border border-[#FECACA] p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div className="h-9 w-9 rounded-lg bg-[#EF4444] text-white flex items-center justify-center shrink-0">
              <AlertOctagon className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-[#991B1B]">
                {resolveText(data.pripiskaAlert.headline, lang)}
              </h2>
              <p className="text-xs text-[#991B1B]/90 font-medium mt-0.5">
                {resolveText(data.pripiskaAlert.detail, lang)}
              </p>
            </div>
          </div>
          <a
            href={getCanonicalPath("orders")}
            onClick={(e) => {
              e.preventDefault();
              onNavigate(
                "orders",
                data.orders.find((o) => o.code === data.pripiskaAlert.orderCode)?.id
              );
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-xs font-semibold shadow-xs transition cursor-pointer shrink-0"
          >
            <span>{t.overview.alertAction}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </a>
        </div>
      ) : (
        <div className="rounded-xl bg-[#D1FAE5]/60 border border-[#A7F3D0] p-4 flex items-center gap-3">
          <CheckCircle2 className="h-5 w-5 text-[#059669] shrink-0" />
          <div>
            <div className="text-sm font-bold text-[#065F46]">{t.overview.alertClearTitle}</div>
            <div className="text-xs text-[#065F46]/90">{t.overview.alertClearDesc}</div>
          </div>
        </div>
      )}

      {/* Chart + Attention Orders */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7">
          <RiskCashChart points={data.riskTimeline} t={t} />
        </div>

        <div className="xl:col-span-5 enterprise-card rounded-xl p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900">{t.overview.topOrdersTitle}</h2>
            <a
              href={getCanonicalPath("orders")}
              onClick={(e) => {
                e.preventDefault();
                onNavigate("orders");
              }}
              className="text-xs font-semibold text-[#059669] hover:text-[#047857] inline-flex items-center gap-1 cursor-pointer"
            >
              <span>{t.overview.viewAllOrders}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </a>
          </div>

          <div className="divide-y divide-[#E2E8F0]">
            {priorityOrders.map((order) => (
              <button
                key={order.id}
                type="button"
                onClick={() => onNavigate("orders", order.id)}
                className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-[#F8FAFC] px-2 -mx-2 rounded-lg transition cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold text-slate-900 whitespace-nowrap">
                      {order.code}
                    </span>
                    <span className="text-xs font-semibold text-slate-700 truncate">
                      {resolveText(order.modelName, lang)}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                    {order.lineName} ·{" "}
                    {order.forecastDelayDays > 0
                      ? `+${order.forecastDelayDays} ${t.daysSuffix}`
                      : t.overview.onTrack}
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="text-xs font-mono font-bold text-slate-900 tabular-nums">
                    ${formatInteger(order.moneyAtRiskUsd)}
                  </span>
                  <StatusBadge status={order.status} label={t.trafficLabels[order.status]} />
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
