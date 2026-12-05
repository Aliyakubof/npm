import React, { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Award,
  ExternalLink,
  FileEdit,
  Loader2,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { useLanguage } from "../../../context/LanguageContext";
import { useTour } from "../../../context/TourContext";
import type { ToastNotice } from "../../textile/types";
import { fetchGrants, generateGrantDraft } from "../api";
import type { GrantDraftResult, GrantItem } from "../types";
import { CopyButton } from "./CopyButton";

interface GrantsCardProps {
  onNotice?: (tone: ToastNotice["tone"], text: string) => void;
}

export function GrantsCard({ onNotice }: GrantsCardProps): React.JSX.Element {
  const { lang, t } = useLanguage();
  const { getTourCardClass } = useTour();
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");
  const [grants, setGrants] = useState<GrantItem[]>([]);
  const [draftingId, setDraftingId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, GrantDraftResult>>({});

  const loadGrants = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const items = await fetchGrants();
      setGrants(items);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.opportunities.grants.loadError);
    } finally {
      setLoading(false);
    }
  }, [t.opportunities.grants.loadError]);

  useEffect(() => {
    void loadGrants();
  }, [loadGrants]);

  async function handleDraft(grantId: string): Promise<void> {
    setDraftingId(grantId);
    try {
      const res = await generateGrantDraft(grantId, lang);
      setDrafts((prev) => ({ ...prev, [grantId]: res }));
    } catch (err) {
      onNotice?.(
        "warning",
        err instanceof Error ? err.message : t.opportunities.grants.draftError
      );
    } finally {
      setDraftingId(null);
    }
  }

  return (
    <section
      data-tour="opp-grants"
      className={`bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-6 shadow-xs space-y-4 ${getTourCardClass(
        "opp-grants"
      )}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pb-3.5 border-b border-[#E2E8F0]">
        <div className="flex items-start gap-3 min-w-0">
          <span
            aria-hidden="true"
            className="h-9 w-9 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-[#059669] flex items-center justify-center shrink-0"
          >
            <Award className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h2 className="text-[16px] font-bold text-[#0F172A]">
              {t.opportunities.grants.title}
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">
              {t.opportunities.grants.subtitle}
            </p>
          </div>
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
            onClick={() => void loadGrants()}
            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white border border-[#FECACA] text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
            <span>{t.retry}</span>
          </button>
        </div>
      )}

      {!loading && !error && grants.length === 0 && (
        <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-4 py-6 text-center text-sm text-[#64748B]">
          {t.opportunities.grants.empty}
        </div>
      )}

      {!loading && !error && grants.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {grants.map((grant) => {
            const draft = drafts[grant.grantId];
            const isBusy = draftingId === grant.grantId;
            return (
              <article
                key={grant.grantId}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {!grant.isDemo ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#ECFDF5] border border-[#A7F3D0] text-[11px] font-semibold text-[#065F46]">
                        <ShieldCheck aria-hidden="true" className="h-3 w-3 text-[#10B981]" />
                        <span>{t.opportunities.grants.officialBadge}</span>
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-md bg-[#FFFBEB] border border-[#FDE68A] text-[11px] font-semibold text-[#B45309]">
                        {t.opportunities.grants.demoBadge}
                      </span>
                    )}
                    {grant.fitBadge && (
                      <span className="px-2 py-0.5 rounded-md bg-white border border-[#A7F3D0] text-[11px] font-semibold text-[#059669]">
                        {t.opportunities.grants.fitBadge}
                      </span>
                    )}
                  </div>

                  <h3 className="text-[14px] font-bold text-[#0F172A] leading-snug">
                    {grant.title[lang]}
                  </h3>

                  <div className="space-y-1.5 text-xs text-[#475569] leading-relaxed">
                    <p>
                      <span className="font-semibold text-[#0F172A]">
                        {t.opportunities.grants.benefitLabel}:{" "}
                      </span>
                      {grant.benefit[lang]}
                    </p>
                    <p>
                      <span className="font-semibold text-[#0F172A]">
                        {t.opportunities.grants.deadlineLabel}:{" "}
                      </span>
                      {grant.deadline[lang]}
                    </p>
                    <p>
                      <span className="font-semibold text-[#0F172A]">
                        {t.opportunities.grants.reqLabel}:{" "}
                      </span>
                      {grant.requirements[lang]}
                    </p>
                    <p className="text-[#065F46] font-medium">{grant.fitReason[lang]}</p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[#64748B]">
                    <span>
                      {t.opportunities.grants.verifiedLabel}: {grant.lastVerified}
                    </span>
                    <a
                      href={grant.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#059669] hover:underline"
                    >
                      <span>{t.opportunities.grants.sourceOpen}</span>
                      <ExternalLink aria-hidden="true" className="h-3 w-3" />
                    </a>
                  </div>
                </div>

                <div className="space-y-3 pt-2 border-t border-[#E2E8F0]">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleDraft(grant.grantId)}
                    className="w-full min-h-[38px] px-3.5 py-2 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-xs font-medium shadow-xs inline-flex items-center justify-center gap-1.5 transition-colors duration-150 cursor-pointer disabled:opacity-50"
                  >
                    {isBusy ? (
                      <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <FileEdit aria-hidden="true" className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {isBusy ? t.opportunities.grants.draftingBtn : t.opportunities.grants.draftBtn}
                    </span>
                  </button>

                  {draft && (
                    <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-3 space-y-2 animate-panel-swap">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#065F46]">
                          {t.opportunities.grants.draftTitle}
                        </span>
                        <CopyButton
                          text={draft.draftText}
                          copyLabel={t.opportunities.copyBtn}
                          copiedLabel={t.opportunities.copiedBtn}
                          onCopied={() => onNotice?.("success", t.opportunities.copiedToast)}
                        />
                      </div>
                      <pre className="whitespace-pre-wrap break-words overflow-x-auto font-sans text-xs text-[#0F172A] leading-relaxed bg-white rounded-lg border border-[#A7F3D0] p-2.5">
                        {draft.draftText}
                      </pre>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
