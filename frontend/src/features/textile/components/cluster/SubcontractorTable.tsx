import React from "react";
import { Lock } from "lucide-react";
import { resolveText, type UiDictionary } from "../../i18n";
import type { LanguageCode, SubcontractorUnit } from "../../types";
import { StatusBadge } from "../shared/StatusBadge";

interface SubcontractorTableProps {
  lang: LanguageCode;
  t: UiDictionary;
  subcontractors: SubcontractorUnit[];
}

export function SubcontractorTable({
  lang,
  t,
  subcontractors,
}: SubcontractorTableProps): React.JSX.Element {
  return (
    <div className="enterprise-card rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">{t.cluster.clusterTitle}</h2>
          <p className="text-xs text-slate-500 font-medium mt-0.5">{t.cluster.clusterSub}</p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full bg-[#D1FAE5] text-[#065F46]">
          <Lock className="h-3.5 w-3.5" />
          {t.cluster.isolatedBadge}
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold text-slate-500">
              <th className="py-3 px-4">{t.cluster.colFactory}</th>
              <th className="py-3 px-3">{t.cluster.colOrder}</th>
              <th className="py-3 px-3">{t.cluster.colLoad}</th>
              <th className="py-3 px-3">{t.cluster.colQuality}</th>
              <th className="py-3 px-3">{t.cluster.colDelay}</th>
              <th className="py-3 px-4 text-right">{t.cluster.colStatus}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0] text-xs">
            {subcontractors.map((sub) => (
              <tr key={sub.id} className="hover:bg-[#F8FAFC] transition">
                <td className="py-3.5 px-4">
                  <div className="font-bold text-slate-900">{sub.name}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {sub.city} · {resolveText(sub.isolatedNote, lang)}
                  </div>
                </td>
                <td className="py-3.5 px-3 font-mono font-bold text-slate-800 whitespace-nowrap">
                  {sub.activeOrderCode}
                </td>
                <td className="py-3.5 px-3 font-mono font-semibold text-slate-800 tabular-nums whitespace-nowrap">
                  {sub.capacityPct}%
                </td>
                <td className="py-3.5 px-3 font-mono font-semibold text-slate-800 tabular-nums whitespace-nowrap">
                  {sub.qualityPct}%
                </td>
                <td className="py-3.5 px-3 font-semibold tabular-nums whitespace-nowrap">
                  {sub.delayDays > 0 ? (
                    <span className="text-[#991B1B]">
                      +{sub.delayDays} {t.daysSuffix}
                    </span>
                  ) : (
                    <span className="text-[#065F46]">{t.overview.onTrack}</span>
                  )}
                </td>
                <td className="py-3.5 px-4 text-right whitespace-nowrap">
                  <StatusBadge status={sub.status} label={t.trafficLabels[sub.status]} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
