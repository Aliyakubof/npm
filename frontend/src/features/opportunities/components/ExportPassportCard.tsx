import React, { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  FileDown,
  Globe,
  Loader2,
  Mail,
  MessageCircle,
  RefreshCw,
  X,
} from "lucide-react";
import { useLanguage } from "../../../context/LanguageContext";
import { useTour } from "../../../context/TourContext";
import { fmtNum } from "../../textile/i18n";
import type { ToastNotice } from "../../textile/types";
import { downloadFactoryPassport, fetchBuyerBrief } from "../api";
import type { BuyerBriefData } from "../types";
import { CopyButton } from "./CopyButton";

interface ExportPassportCardProps {
  refreshVersion: number;
  onNotice?: (tone: ToastNotice["tone"], text: string) => void;
}

export function ExportPassportCard({
  refreshVersion,
  onNotice,
}: ExportPassportCardProps): React.JSX.Element {
  const { t } = useLanguage();
  const { getTourCardClass } = useTour();
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");
  const [brief, setBrief] = useState<BuyerBriefData | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState<boolean>(false);
  const [showcaseOpen, setShowcaseOpen] = useState<boolean>(false);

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
  }, [loadBrief, refreshVersion]);

  useEffect(() => {
    if (!showcaseOpen) {
      return;
    }
    function handleEsc(e: KeyboardEvent): void {
      if (e.key === "Escape") {
        setShowcaseOpen(false);
      }
    }
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [showcaseOpen]);

  async function handleDownloadPassport(): Promise<void> {
    if (downloadingPdf) {
      return;
    }
    setDownloadingPdf(true);
    try {
      await downloadFactoryPassport("en");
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

  const emailSubject = brief
    ? `Knitwear Production Capacity — ${brief.factoryName} (${fmtNum(
        brief.totalDailyCapacityUnits
      )} pcs/day)`
    : "Knitwear Production Capacity";
  const whatsappUrl = brief
    ? `https://wa.me/?text=${encodeURIComponent(brief.buyerLetterEn)}`
    : "#";
  const mailtoUrl = brief
    ? `mailto:?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(
        brief.buyerLetterEn
      )}`
    : "#";

  return (
    <>
      <section
        data-tour="opp-export"
        className={`bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-6 shadow-xs space-y-4 ${getTourCardClass(
          "opp-export"
        )}`}
      >
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pb-3.5 border-b border-[#E2E8F0]">
          <div className="flex items-start gap-3 min-w-0">
            <span
              aria-hidden="true"
              className="h-9 w-9 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-[#059669] flex items-center justify-center shrink-0"
            >
              <Globe className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-[16px] font-bold text-[#0F172A]">
                {t.opportunities.export.title}
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">
                {t.opportunities.export.subtitle}
              </p>
            </div>
          </div>

          <div className="w-full sm:w-auto flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={loading || !brief}
              onClick={() => setShowcaseOpen(true)}
              className="min-h-[40px] px-3.5 py-2 rounded-lg border border-[#10B981] bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#065F46] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors duration-150 cursor-pointer disabled:opacity-50"
            >
              <Eye aria-hidden="true" className="h-4 w-4 text-[#059669]" />
              <span>{t.opportunities.export.showcaseBtn}</span>
            </button>

            <button
              type="button"
              disabled={downloadingPdf || loading}
              onClick={() => void handleDownloadPassport()}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-xs font-medium shadow-xs inline-flex items-center justify-center gap-2 transition-colors duration-150 cursor-pointer disabled:opacity-50"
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

            <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#065F46]">
                    {t.opportunities.export.buyerLetterTitle}
                  </div>
                  <p className="text-xs text-[#065F46]/80">
                    {t.opportunities.export.buyerLetterSub}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition-colors"
                  >
                    <MessageCircle aria-hidden="true" className="h-3.5 w-3.5" />
                    <span>{t.opportunities.export.whatsappBtn}</span>
                  </a>

                  <a
                    href={mailtoUrl}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#0F172A] text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Mail aria-hidden="true" className="h-3.5 w-3.5 text-[#059669]" />
                    <span>{t.opportunities.export.emailBtn}</span>
                  </a>

                  <CopyButton
                    text={brief.buyerLetterEn}
                    copyLabel={t.opportunities.copyBtn}
                    copiedLabel={t.opportunities.copiedBtn}
                    onCopied={() => onNotice?.("success", t.opportunities.copiedToast)}
                  />
                </div>
              </div>

              <pre className="whitespace-pre-wrap break-words overflow-x-auto font-sans text-xs text-[#0F172A] leading-relaxed bg-white rounded-lg border border-[#A7F3D0] p-3.5">
                {brief.buyerLetterEn}
              </pre>
            </div>
          </div>
        )}
      </section>

      {/* Clean English B2B Buyer Showcase Modal (strictly verified buyer facts) */}
      {showcaseOpen && brief && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="b2b-showcase-title"
          className="fixed inset-0 z-[70] bg-[#0F172A]/55 flex items-center justify-center p-3 sm:p-6"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowcaseOpen(false);
            }
          }}
        >
          <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-white border border-[#E2E8F0] rounded-2xl shadow-2xl animate-panel-swap">
            <div className="sticky top-0 z-10 bg-white px-4 sm:px-6 py-4 border-b border-[#E2E8F0] flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#059669]">
                  <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>Verified Supplier Showcase · B2B Buyer View</span>
                </div>
                <h3
                  id="b2b-showcase-title"
                  className="text-lg font-bold text-[#0F172A] mt-0.5 truncate"
                >
                  {brief.factoryName} — {brief.region}, Uzbekistan
                </h3>
                <p className="text-xs text-[#64748B] mt-0.5 truncate">
                  {brief.specialization} · {brief.contactPhone}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowcaseOpen(false)}
                aria-label={t.opportunities.export.modalClose}
                className="h-8 w-8 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#475569] inline-flex items-center justify-center cursor-pointer shrink-0"
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 sm:p-6 space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-3">
                  <div className="text-[11px] font-medium text-[#065F46]">Daily Output</div>
                  <div className="mt-1 text-base font-bold text-[#0F172A] tabular-nums">
                    {fmtNum(brief.totalDailyCapacityUnits)} pcs/day
                  </div>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                  <div className="text-[11px] font-medium text-[#64748B]">Active Orders</div>
                  <div className="mt-1 text-base font-bold text-[#0F172A] tabular-nums">
                    {brief.activeOrdersCount} lines
                  </div>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                  <div className="text-[11px] font-medium text-[#64748B]">On-Time Rate</div>
                  <div className="mt-1 text-base font-bold text-[#059669] tabular-nums">
                    {brief.onTimePct.toFixed(1)}%
                  </div>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                  <div className="text-[11px] font-medium text-[#64748B]">Floor Team</div>
                  <div className="mt-1 text-base font-bold text-[#0F172A] tabular-nums">
                    {brief.totalPresentWorkers} / {brief.totalRequiredWorkers}
                  </div>
                </div>
              </div>

              {brief.coreProductsEn.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wide text-[#64748B]">
                    Core Knitwear Categories
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {brief.coreProductsEn.map((prod) => (
                      <span
                        key={prod}
                        className="px-2.5 py-1 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-medium text-[#065F46]"
                      >
                        {prod}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wide text-[#64748B]">
                  Active Production Lines (Live SQLite Capacity)
                </div>
                <div className="border border-[#E2E8F0] rounded-xl overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse min-w-[460px]">
                    <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569]">
                      <tr>
                        <th className="py-2.5 px-3 font-semibold">Line</th>
                        <th className="py-2.5 px-3 font-semibold">Product Line</th>
                        <th className="py-2.5 px-3 font-semibold">Model</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Volume</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Daily Cap.</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0] text-[#0F172A]">
                      {brief.showcaseLines.map((line) => (
                        <tr key={line.orderId}>
                          <td className="py-2.5 px-3 font-semibold tabular-nums whitespace-nowrap">
                            {line.lineId}
                          </td>
                          <td className="py-2.5 px-3">{line.productNameEn}</td>
                          <td className="py-2.5 px-3">
                            <span className="px-2 py-0.5 rounded bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] font-medium">
                              {line.businessModel}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums">
                            {fmtNum(line.totalQty)} pcs
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-[#059669] tabular-nums">
                            {fmtNum(line.dailyCapacityQty)}/d
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="sticky bottom-0 bg-[#F8FAFC] px-4 sm:px-6 py-3.5 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={downloadingPdf}
                  onClick={() => void handleDownloadPassport()}
                  className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <FileDown aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>{t.opportunities.export.passportBtn}</span>
                </button>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#ECFDF5] text-[#065F46] text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <MessageCircle aria-hidden="true" className="h-3.5 w-3.5 text-[#10B981]" />
                  <span>{t.opportunities.export.whatsappBtn}</span>
                </a>
                <a
                  href={mailtoUrl}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#0F172A] text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <Mail aria-hidden="true" className="h-3.5 w-3.5 text-[#64748B]" />
                  <span>{t.opportunities.export.emailBtn}</span>
                </a>
              </div>

              <button
                type="button"
                onClick={() => setShowcaseOpen(false)}
                className="min-h-[36px] px-3.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F1F5F9] text-xs font-medium text-[#0F172A] cursor-pointer"
              >
                {t.opportunities.export.modalClose}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
