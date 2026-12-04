import React from "react";
import { formatInteger, resolveText, type UiDictionary } from "../../i18n";
import type { LanguageCode, TextileOrder, TrafficLight } from "../../types";
import { StatusBadge } from "../shared/StatusBadge";

type FilterValue = "ALL" | TrafficLight;

interface OrdersTableProps {
  lang: LanguageCode;
  t: UiDictionary;
  orders: TextileOrder[];
  selectedOrderId: string;
  modifiedOrderId: string | null;
  filter: FilterValue;
  onFilterChange: (filter: FilterValue) => void;
  onSelectOrder: (orderId: string) => void;
}

const FILTERS: FilterValue[] = ["ALL", "RED", "YELLOW", "GREEN"];

export function OrdersTable({
  lang,
  t,
  orders,
  selectedOrderId,
  modifiedOrderId,
  filter,
  onFilterChange,
  onSelectOrder,
}: OrdersTableProps): React.JSX.Element {
  const visible =
    filter === "ALL" ? orders : orders.filter((order) => order.status === filter);

  return (
    <div className="enterprise-card rounded-xl overflow-hidden">
      <div className="px-5 py-3.5 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {FILTERS.map((f) => {
            const active = filter === f;
            const label = f === "ALL" ? t.orders.filterAll : t.trafficLabels[f];
            return (
              <button
                key={f}
                type="button"
                onClick={() => onFilterChange(f)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  active
                    ? "bg-[#10B981] text-white"
                    : "bg-[#F8FAFC] text-slate-600 hover:text-slate-900 border border-[#E2E8F0]"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
        <span className="text-xs font-mono font-semibold text-slate-500 tabular-nums">
          {visible.length}
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold text-slate-500">
              <th className="py-3 px-4">{t.orders.colOrder}</th>
              <th className="py-3 px-3">{t.orders.colModelType}</th>
              <th className="py-3 px-3">{t.orders.colDelay}</th>
              <th className="py-3 px-3 text-right">{t.orders.colRisk}</th>
              <th className="py-3 px-4 text-right">{t.orders.colStatus}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0] text-xs">
            {visible.map((order) => {
              const selected = order.id === selectedOrderId;
              const isSimulatedRow = order.id === modifiedOrderId;
              return (
                <tr
                  key={order.id}
                  onClick={() => onSelectOrder(order.id)}
                  className={`transition cursor-pointer ${
                    selected
                      ? "bg-[#ECFDF5]"
                      : "hover:bg-[#F8FAFC]"
                  }`}
                >
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-slate-900 whitespace-nowrap">
                        {order.code}
                      </span>
                      {isSimulatedRow && (
                        <span className="h-2 w-2 rounded-full bg-[#10B981] shrink-0" />
                      )}
                      <span className="font-semibold text-slate-700 truncate max-w-[155px]">
                        {resolveText(order.modelName, lang)}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                      {order.lineName} · {formatInteger(order.targetQty)} {t.pcsSuffix}
                    </div>
                  </td>

                  <td className="py-3 px-3 font-mono whitespace-nowrap">
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-bold mr-1.5">
                      {order.orderType}
                    </span>
                    <span className="text-slate-600 tabular-nums">
                      {order.smvMinutes} {t.smvUnit}
                    </span>
                  </td>

                  <td className="py-3 px-3 font-semibold whitespace-nowrap tabular-nums">
                    {order.forecastDelayDays > 0 ? (
                      <span className="text-[#991B1B]">
                        +{order.forecastDelayDays} {t.daysSuffix}
                      </span>
                    ) : (
                      <span className="text-[#065F46]">{t.orders.onTrack}</span>
                    )}
                  </td>

                  <td className="py-3 px-3 text-right font-mono font-bold whitespace-nowrap tabular-nums text-slate-900">
                    ${formatInteger(order.moneyAtRiskUsd)}
                  </td>

                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <StatusBadge status={order.status} label={t.trafficLabels[order.status]} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
