import React from "react";
import { Lock } from "lucide-react";
import type { MinimalDictionary } from "../../i18n";
import type { DashboardData } from "../../types";
import { StatusPill } from "../shared/StatusPill";

interface ClusterPageProps {
  t: MinimalDictionary;
  data: DashboardData;
}

export function ClusterPage({ t, data }: ClusterPageProps): React.JSX.Element {
  return (
    <div className="space-y-6">
      {/* Workforce Availability */}
      <section className="surface-card rounded-xl p-5 sm:p-6">
        <div className="pb-4 border-b border-[#E8E8EC]">
          <h2 className="text-sm font-semibold text-[#111318]">{t.cluster.staffTitle}</h2>
          <p className="text-xs text-[#8A90A0] mt-0.5">{t.cluster.staffSub}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-5">
          {data.skills.map((skill) => {
            const presentPct = Math.min(
              100,
              Math.round((skill.presentCount / Math.max(1, skill.requiredCount)) * 100)
            );
            return (
              <div
                key={skill.skillCode}
                className="rounded-lg border border-[#E8E8EC] bg-[#FAFAFA] p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-[#111318]">
                    {skill.skillLabelUz}
                  </span>
                  <StatusPill status={skill.status} label={t.status[skill.status]} />
                </div>

                <div className="flex items-baseline justify-between text-xs font-mono tabular-nums">
                  <span className="text-[#111318]">
                    {skill.presentCount} / {skill.requiredCount} {t.cluster.presentWord}
                  </span>
                  {skill.deficitCount > 0 ? (
                    <span className="font-semibold text-[#B42318]">
                      -{skill.deficitCount} {t.cluster.missingWord}
                    </span>
                  ) : (
                    <span className="text-[#0F5132]">100%</span>
                  )}
                </div>

                <div className="h-1.5 bg-[#E8E8EC] rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      skill.deficitCount >= 2
                        ? "bg-[#B42318]"
                        : skill.deficitCount === 1
                          ? "bg-[#B54708]"
                          : "bg-[#0F5132]"
                    }`}
                    style={{ width: `${presentPct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Closed Cluster-Subcontractor Partner Network */}
      <section className="surface-card rounded-xl overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-[#E8E8EC] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[#111318]">{t.cluster.partnersTitle}</h2>
            <p className="text-xs text-[#8A90A0] mt-0.5">{t.cluster.partnersSub}</p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EEF7F2] border border-[#CBEAD9] text-xs font-medium text-[#0F5132]">
            <Lock className="h-3.5 w-3.5" />
            <span>{t.cluster.privacyBadge}</span>
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E8E8EC] bg-[#FAFAFA] text-[11px] font-medium text-[#8A90A0]">
                <th className="py-2.5 pl-6 pr-3">{t.cluster.colPartner}</th>
                <th className="py-2.5 px-3">{t.cluster.colSpec}</th>
                <th className="py-2.5 px-3 text-right">{t.cluster.colCapacity}</th>
                <th className="py-2.5 px-3">{t.cluster.colQuality}</th>
                <th className="py-2.5 pl-3 pr-6 text-right">{t.cluster.colPrice}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F1F4]">
              {data.subcontractors.map((partner) => (
                <tr key={partner.partnerId} className="hover:bg-[#FAFAFA] transition">
                  <td className="py-3.5 pl-6 pr-3">
                    <div className="text-[13px] font-semibold text-[#111318]">{partner.name}</div>
                    <div className="text-xs text-[#8A90A0]">{partner.district}</div>
                  </td>
                  <td className="py-3.5 px-3 text-xs text-[#5A6070]">{partner.specialty}</td>
                  <td className="py-3.5 px-3 text-right font-mono text-xs font-semibold text-[#0F5132] tabular-nums whitespace-nowrap">
                    +{partner.freeDailyCapacityQty} {t.cluster.perDay}
                  </td>
                  <td className="py-3.5 px-3 text-xs text-[#111318]">{partner.qualityScore}</td>
                  <td className="py-3.5 pl-3 pr-6 text-right font-mono text-xs font-semibold text-[#111318] tabular-nums">
                    ${partner.costPerUnitUsd.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
