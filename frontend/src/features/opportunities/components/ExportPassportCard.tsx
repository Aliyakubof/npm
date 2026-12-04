import React, { useCallback, useEffect, useState } from "react";
import { AlertCircle, FileDown, Globe, Loader2, RefreshCw } from "lucide-react";
import { useLanguage } from "../../../context/LanguageContext";
import { useTour } from "../../../context/TourContext";
import { fmtNum } from "../../textile/i18n";
import type { ToastNotice } from "../../textile/types";
import { downloadFactoryPassport, fetchBuyerBrief } from "../api";
import type { BuyerBriefData } from "../types";
import { CopyButton } from "./CopyButton";

interface ExportPassportCardProps {
  onNotice?: (tone: ToastNotice["tone"], text: string) => void;
}

export function ExportPassportCard({ onNotice }: ExportPassportCardProps): React.JSX.Element {
  const { lang, t } = useLanguage();
  const { getTourCardClass } = useTour();
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");
  const [brief, setBrief] = useState<BuyerBriefData | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState<boolean>(false);

  const loadBrief = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetchBuyerBrief();
      setBrief(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.opportunities.export.loadError);
    } finally {
      setLoading(false);
    }
  }, [t.opportunities.export.loadError]);

  useEffect(() => {
    void loadBrief();
  }, [loadBrief]);

  async function handleDownloadPassport(): Promise<void> {
    if (downloadingPdf) {
      return;
    }
    setDownloadingPdf(true);
    try {
      // Export in selected UI language or English ("en" default supported by API)
      await downloadFactoryPassport(lang);
      onNotice?.("success", t.opportunities.export.pdfSuccess);
    } catch (err) {
      onNotice?.(
        "warning",
        err instanceof Error ? err.message : t.opportunities.export.pdfError
      );
    } finally {
      setDownloadingPdf(false);
    }
  }

  return (
    <section
      data-tour="opp-export"
      className={`bg-white border border-[#E2E8F0] rounded-xl p-5 sm:p-6 shadow-xs space-y-4 ${getTourCardClass(
        "opp-export"
      )}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3.5 border-b border-[#E2E8F0]">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="h-9 w-9 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-[#059669] flex items-center justify-center shrink-0"
          >
            <Globe className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-[16px] font-bold text-[#0F172A]">
              {t.opportunities.export.title}
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">{t.opportunities.export.subtitle}</p>
          </div>
        </div>

        <button
          type="button"
          disabled={downloadingPdf || loading}
          onClick={() => void handleDownloadPassport()}
          className="min-h-[40px] px-4 py-2 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-xs font-medium shadow-xs inline-flex items-center gap-2 transition-colors duration-150 cursor-pointer disabled:opacity-50 shrink-0"
        >
          {downloadingPdf ? (
            <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
          ) : (
            <FileDown aria-hidden="true" className="h-4 w-4" />
          )}
          <span>
            {downloadingPdf
              ? t.opportunities.export.downloadingBtn
              : t.opportunities.export.passportBtn}
          </span>
        </button>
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
            onClick={() => void loadBrief()}
            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white border border-[#FECACA] text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
            <span>{t.retry}</span>
          </button>
        </div>
      )}

      {!loading && !error && brief && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <div className="text-xs text-[#64748B]">{t.opportunities.export.capacityLabel}</div>
              <div className="mt-1 text-base font-bold text-[#0F172A] tabular-nums">
                {fmtNum(brief.totalDailyCapacityUnits)} {t.opportunities.export.pcsPerDay}
              </div>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <div className="text-xs text-[#64748B]">{t.opportunities.export.ordersLabel}</div>
              <div className="mt-1 text-base font-bold text-[#0F172A] tabular-nums">
                {brief.activeOrdersCount} {t.kpi.ordersCountUnit}
              </div>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <div className="text-xs text-[#64748B]">{t.opportunities.export.onTimeLabel}</div>
              <div className="mt-1 text-base font-bold text-[#059669] tabular-nums">
                {brief.onTimePct.toFixed(1)}%
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-[#065F46]">
                  {t.opportunities.export.buyerLetterTitle}
                </div>
                <p className="text-xs text-[#065F46]/80">
                  {t.opportunities.export.buyerLetterSub}
                </p>
              </div>
              <CopyButton
                text={brief.buyerLetterEn}
                copyLabel={t.opportunities.copyBtn}
                copiedLabel={t.opportunities.copiedBtn}
                onCopied={() => onNotice?.("success", t.opportunities.copiedToast)}
              />
            </div>

            <pre className="whitespace-pre-wrap font-sans text-xs text-[#0F172A] leading-relaxed bg-white rounded-lg border border-[#A7F3D0] p-3.5">
              {brief.buyerLetterEn}
            </pre>
          </div>
        </div>
      )}
    </section>
  );
}
