import React, { useState } from "react";
import { DollarSign, Users, Wallet } from "lucide-react";
import { formatInteger, type UiDictionary } from "../../i18n";
import type {
  LanguageCode,
  SimulationOutcome,
  SimulationParams,
  TextileDashboardData,
  TrafficLight,
} from "../../types";
import { KpiCard } from "../shared/KpiCard";
import { OrdersTable } from "./OrdersTable";
import { WhatIfPanel } from "./WhatIfPanel";

interface OrdersPageProps {
  lang: LanguageCode;
  t: UiDictionary;
  baselineData: TextileDashboardData;
  activeData: TextileDashboardData;
  simParams: SimulationParams;
  simOutcome: SimulationOutcome;
  onChangeSimParams: (next: SimulationParams) => void;
  onResetWhatIf: () => void;
}

export function OrdersPage({
  lang,
  t,
  baselineData,
  activeData,
  simParams,
  simOutcome,
  onChangeSimParams,
  onResetWhatIf,
}: OrdersPageProps): React.JSX.Element {
  const [filter, setFilter] = useState<"ALL" | TrafficLight>("ALL");

  const selectedOrder =
    activeData.orders.find((o) => o.id === simParams.orderId) ?? activeData.orders[0];

  const riskDelta = activeData.totalMoneyAtRiskUsd - baselineData.totalMoneyAtRiskUsd;
  const cashDelta = Number(
    (activeData.payrollShortfallMlnUzs - baselineData.payrollShortfallMlnUzs).toFixed(1)
  );
  const loadDelta = activeData.avgWorkforceLoadPct - baselineData.avgWorkforceLoadPct;

  function renderDeltaBadge(delta: number, suffix = "", prefix = ""): React.ReactNode {
    if (delta === 0) {
      return null;
    }
    const positive = delta > 0;
    return (
      <span
        className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded-full tabular-nums ${
          positive
            ? "bg-[#FEE2E2] text-[#991B1B]"
            : "bg-[#D1FAE5] text-[#065F46]"
        }`}
      >
        {positive ? "+" : "-"}
        {prefix}
        {Math.abs(delta)}
        {suffix}
      </span>
    );
  }

  return (
    <div className="space-y-5">
      {/* Live KPI Cards synced directly with What-If state */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <KpiCard
          label={t.orders.kpiRisk}
          value={`$${formatInteger(activeData.totalMoneyAtRiskUsd)}`}
          hint={t.overview.kpiRiskHint}
          tone="rose"
          icon={<DollarSign className="h-4 w-4" />}
          deltaBadge={renderDeltaBadge(riskDelta, "", "$")}
        />
        <KpiCard
          label={t.orders.kpiCashFlow}
          value={`${activeData.payrollShortfallMlnUzs} ${t.currencyMlnUzs}`}
          hint={`${t.overview.kpiCashHintPrefix} ${activeData.nextPayrollDays} ${t.daysSuffix}`}
          tone="amber"
          icon={<Wallet className="h-4 w-4" />}
          deltaBadge={renderDeltaBadge(cashDelta, ` ${t.currencyMlnUzs}`)}
        />
        <KpiCard
          label={t.orders.kpiWorkforceLoad}
          value={`${activeData.avgWorkforceLoadPct}%`}
          hint={t.overview.kpiLoadHint}
          tone="emerald"
          icon={<Users className="h-4 w-4" />}
          deltaBadge={renderDeltaBadge(loadDelta, "%")}
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-7">
          <OrdersTable
            lang={lang}
            t={t}
            orders={activeData.orders}
            selectedOrderId={selectedOrder.id}
            modifiedOrderId={simOutcome.isModified ? selectedOrder.id : null}
            filter={filter}
            onFilterChange={setFilter}
            onSelectOrder={(orderId) =>
              onChangeSimParams({ ...simParams, orderId, activeScenarioId: null })
            }
          />
        </div>

        <div className="xl:col-span-5">
          <WhatIfPanel
            lang={lang}
            t={t}
            orders={activeData.orders}
            order={selectedOrder}
            params={simParams}
            outcome={simOutcome}
            onChangeParams={onChangeSimParams}
            onResetWhatIf={onResetWhatIf}
          />
        </div>
      </div>
    </div>
  );
}
