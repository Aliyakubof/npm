import React, { useCallback, useEffect, useState } from "react";
import { AlertCircle, Loader2, RefreshCw, Sparkles, Users } from "lucide-react";
import { useLanguage } from "../../../context/LanguageContext";
import { useTour } from "../../../context/TourContext";
import { fmtNum } from "../../textile/i18n";
import type { ToastNotice } from "../../textile/types";
import { fetchSkillsGap, generateJobPost } from "../api";
import type { JobPostResult, SkillsGapData } from "../types";
import { CopyButton } from "./CopyButton";

interface SkillsGapCardProps {
  onNotice?: (tone: ToastNotice["tone"], text: string) => void;
}

export function SkillsGapCard({ onNotice }: SkillsGapCardProps): React.JSX.Element {
  const { lang, t } = useLanguage();
  const { getTourCardClass } = useTour();
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");
  const [data, setData] = useState<SkillsGapData | null>(null);
  const [generatingSkill, setGeneratingSkill] = useState<string | null>(null);
  const [postsBySkill, setPostsBySkill] = useState<Record<string, JobPostResult>>({});

  const loadSkills = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetchSkillsGap();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.opportunities.skills.loadError);
    } finally {
      setLoading(false);
    }
  }, [t.opportunities.skills.loadError]);

  useEffect(() => {
    void loadSkills();
  }, [loadSkills]);

  async function handlePreparePost(skillCode: string): Promise<void> {
    setGeneratingSkill(skillCode);
    try {
      const res = await generateJobPost(skillCode, lang);
      setPostsBySkill((prev) => ({ ...prev, [skillCode]: res }));
    } catch (err) {
      onNotice?.(
        "warning",
        err instanceof Error ? err.message : t.opportunities.skills.postError
      );
    } finally {
      setGeneratingSkill(null);
    }
  }

  return (
    <section
      data-tour="opp-skills"
      className={`bg-white border border-[#E2E8F0] rounded-xl p-5 sm:p-6 shadow-xs space-y-4 ${getTourCardClass(
        "opp-skills"
      )}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3.5 border-b border-[#E2E8F0]">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="h-9 w-9 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-[#059669] flex items-center justify-center shrink-0"
          >
            <Users className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-[16px] font-bold text-[#0F172A]">
              {t.opportunities.skills.title}
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">{t.opportunities.skills.subtitle}</p>
          </div>
        </div>

        {data && data.totalMissingWorkers > 0 && (
          <div className="px-3 py-1.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-semibold text-[#B91C1C] tabular-nums">
            -{fmtNum(data.totalDailyLostUnits)} {t.opportunities.skills.unitsPerDay} ·{" "}
            {fmtNum(data.totalDailyLossUzs)} {t.opportunities.skills.uzsPerDay}
          </div>
        )}
      </div>

      {loading && (
        <div className="py-10 flex items-center justify-center gap-2 text-xs font-medium text-[#64748B]">
          <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin text-[#10B981]" />
          <span>{t.loading}</span>
        </div>
      )}

      {!loading && error && (
        <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 text-xs font-medium text-[#B91C1C]">
            <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadSkills()}
            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white border border-[#FECACA] text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
            <span>{t.retry}</span>
          </button>
        </div>
      )}

      {!loading && !error && data && data.items.length === 0 && (
        <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] px-4 py-5 text-sm font-medium text-[#065F46]">
          {t.opportunities.skills.allFull}
        </div>
      )}

      {!loading && !error && data && data.items.length > 0 && (
        <div className="space-y-3">
          {data.items.map((item) => {
            const generated = postsBySkill[item.skillCode];
            const isBusy = generatingSkill === item.skillCode;
            return (
              <div
                key={item.skillCode}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[14px] font-semibold text-[#0F172A]">
                        {item.skillLabel[lang]}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-xs font-semibold text-[#B91C1C] tabular-nums">
                        {t.opportunities.skills.missingBadge(item.missingCount)}
                      </span>
                    </div>
                    <p className="text-xs text-[#475569] tabular-nums">
                      {t.opportunities.skills.impactSummary(
                        item.presentCount,
                        item.requiredCount,
                        item.dailyCapacityLossPct,
                        fmtNum(item.dailyLostUnits),
                        fmtNum(item.dailyLossUzs)
                      )}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handlePreparePost(item.skillCode)}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-xs font-medium shadow-xs inline-flex items-center gap-1.5 transition-colors duration-150 cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    {isBusy ? (
                      <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {isBusy ? t.opportunities.skills.preparingBtn : t.opportunities.skills.prepareBtn}
                    </span>
                  </button>
                </div>

                {generated && (
                  <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-3.5 space-y-2.5 animate-panel-swap">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#065F46]">
                        {t.opportunities.skills.draftTitle}
                      </span>
                      <CopyButton
                        text={generated.postText}
                        copyLabel={t.opportunities.copyBtn}
                        copiedLabel={t.opportunities.copiedBtn}
                        onCopied={() => onNotice?.("success", t.opportunities.copiedToast)}
                      />
                    </div>
                    <pre className="whitespace-pre-wrap font-sans text-xs text-[#0F172A] leading-relaxed bg-white rounded-lg border border-[#A7F3D0] p-3">
                      {generated.postText}
                    </pre>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
