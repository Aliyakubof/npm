import React, { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Phone,
  RefreshCw,
  Send,
  UserCheck,
  UserPlus,
  UserX,
  Users,
} from "lucide-react";
import { useLanguage } from "../../../context/LanguageContext";
import { useTour } from "../../../context/TourContext";
import { fmtNum } from "../../textile/i18n";
import type { ToastNotice } from "../../textile/types";
import {
  fetchCandidates,
  fetchSkillsGap,
  generateJobPost,
  updateCandidateStatus,
} from "../api";
import type {
  CandidateRecord,
  CandidateStatus,
  CandidateStatusAction,
  JobPostResult,
  SkillsGapData,
} from "../types";
import { CopyButton } from "./CopyButton";

interface SkillsGapCardProps {
  refreshVersion: number;
  telegramChannel?: string;
  onStaffHired?: () => void;
  onNotice?: (tone: ToastNotice["tone"], text: string) => void;
}

const STATUS_BADGE_CLASSES: Record<CandidateStatus, string> = {
  NEW: "bg-[#F8FAFC] border-[#CBD5E1] text-[#334155]",
  INTERVIEW: "bg-[#FFFBEB] border-[#FDE68A] text-[#B45309]",
  HIRED: "bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]",
  REJECTED: "bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]",
};

export function SkillsGapCard({
  refreshVersion,
  telegramChannel,
  onStaffHired,
  onNotice,
}: SkillsGapCardProps): React.JSX.Element {
  const { lang, t } = useLanguage();
  const { getTourCardClass } = useTour();
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");
  const [data, setData] = useState<SkillsGapData | null>(null);
  const [candidates, setCandidates] = useState<CandidateRecord[]>([]);
  const [refreshingCands, setRefreshingCands] = useState<boolean>(false);
  const [postingSkill, setPostingSkill] = useState<string | null>(null);
  const [updatingCandId, setUpdatingCandId] = useState<number | null>(null);
  const [postsBySkill, setPostsBySkill] = useState<Record<string, JobPostResult>>({});

  const loadSkillsAndCandidates = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [skillsRes, candsRes] = await Promise.all([
        fetchSkillsGap(),
        fetchCandidates(),
      ]);
      setData(skillsRes);
      setCandidates(candsRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.opportunities.skills.loadError);
    } finally {
      setLoading(false);
    }
  }, [t.opportunities.skills.loadError]);

  useEffect(() => {
    void loadSkillsAndCandidates();
  }, [loadSkillsAndCandidates, refreshVersion]);

  async function handleRefreshCandidatesOnly(): Promise<void> {
    if (refreshingCands) {
      return;
    }
    setRefreshingCands(true);
    try {
      const fresh = await fetchCandidates();
      setCandidates(fresh);
    } catch (err) {
      onNotice?.(
        "warning",
        err instanceof Error ? err.message : t.opportunities.skills.loadError
      );
    } finally {
      setRefreshingCands(false);
    }
  }

  async function handlePostToTelegram(skillCode: string): Promise<void> {
    setPostingSkill(skillCode);
    try {
      const res = await generateJobPost(skillCode, lang);
      setPostsBySkill((prev) => ({ ...prev, [skillCode]: res }));
      if (res.telegramError) {
        onNotice?.("warning", res.telegramError);
      } else {
        onNotice?.(
          "success",
          res.sentLive
            ? t.opportunities.skills.postedConfirmed(res.telegramChannel)
            : t.opportunities.skills.postedDemoBadge
        );
      }
    } catch (err) {
      onNotice?.(
        "warning",
        err instanceof Error ? err.message : t.opportunities.skills.postError
      );
    } finally {
      setPostingSkill(null);
    }
  }

  async function handleStatusTransition(
    cand: CandidateRecord,
    nextStatus: CandidateStatusAction
  ): Promise<void> {
    if (updatingCandId !== null) {
      return;
    }
    setUpdatingCandId(cand.id);
    try {
      const res = await updateCandidateStatus(cand.id, nextStatus);
      setCandidates((prev) =>
        prev.map((item) => (item.id === cand.id ? res.candidate : item))
      );
      onNotice?.(
        nextStatus === "REJECTED" ? "info" : "success",
        res.message[lang]
      );
      if (res.skillUpdated) {
        const freshGap = await fetchSkillsGap();
        setData(freshGap);
        onStaffHired?.();
      }
    } catch (err) {
      onNotice?.(
        "warning",
        err instanceof Error ? err.message : t.opportunities.skills.statusUpdateError
      );
    } finally {
      setUpdatingCandId(null);
    }
  }

  return (
    <section
      data-tour="opp-skills"
      className={`bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-6 shadow-xs space-y-4 ${getTourCardClass(
        "opp-skills"
      )}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pb-3.5 border-b border-[#E2E8F0]">
        <div className="flex items-start gap-3 min-w-0">
          <span
            aria-hidden="true"
            className="h-9 w-9 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-[#059669] flex items-center justify-center shrink-0"
          >
            <Users className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h2 className="text-[16px] font-bold text-[#0F172A]">
              {t.opportunities.skills.title}
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">
              {t.opportunities.skills.subtitle}
            </p>
          </div>
        </div>

        {data && data.totalMissingWorkers > 0 && (
          <div className="self-start sm:self-auto px-3 py-1.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-semibold text-[#B91C1C] tabular-nums shrink-0">
            -{fmtNum(data.totalDailyLostUnits)} {t.opportunities.skills.unitsPerDay} ·{" "}
            {fmtNum(data.totalDailyLossUzs)} {t.opportunities.skills.uzsPerDay}
          </div>
        )}
      </div>

      {loading && !data && (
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
            onClick={() => void loadSkillsAndCandidates()}
            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white border border-[#FECACA] text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
            <span>{t.retry}</span>
          </button>
        </div>
      )}

      {!error && data && data.items.length === 0 && (
        <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] px-4 py-4 text-sm font-medium text-[#065F46] flex items-center gap-2">
          <CheckCircle2 aria-hidden="true" className="h-4 w-4 text-[#10B981] shrink-0" />
          <span>{t.opportunities.skills.allFull}</span>
        </div>
      )}

      {!error && data && data.items.length > 0 && (
        <div className="space-y-3">
          {data.items.map((item) => {
            const generated = postsBySkill[item.skillCode];
            const isBusy = postingSkill === item.skillCode;
            return (
              <div
                key={item.skillCode}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 sm:p-4 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[14px] font-semibold text-[#0F172A]">
                        {item.skillLabel[lang]}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-xs font-semibold text-[#B91C1C] tabular-nums">
                        {t.opportunities.skills.missingBadge(item.missingCount)}
                      </span>
                    </div>
                    <p className="text-xs text-[#475569] tabular-nums leading-relaxed">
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
                    onClick={() => void handlePostToTelegram(item.skillCode)}
                    className="w-full sm:w-auto min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-xs font-medium shadow-xs inline-flex items-center justify-center gap-1.5 transition-colors duration-150 cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    {isBusy ? (
                      <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send aria-hidden="true" className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {isBusy
                        ? t.opportunities.skills.preparingBtn
                        : telegramChannel
                          ? t.opportunities.skills.telegramPostChannelBtn(telegramChannel)
                          : t.opportunities.skills.telegramPostBtn}
                    </span>
                  </button>
                </div>

                {generated && (
                  <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-3.5 space-y-2.5 animate-panel-swap">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {generated.sentLive ? (
                          <>
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#065F46]">
                              <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5 text-[#10B981]" />
                              <span>
                                {t.opportunities.skills.postedConfirmed(generated.telegramChannel)}
                              </span>
                            </span>
                            <a
                              href={generated.postUrl ?? generated.telegramUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-white border border-[#10B981] text-[11px] font-semibold text-[#059669] hover:underline"
                            >
                              <span>{t.opportunities.skills.viewPostLink}</span>
                              <ExternalLink aria-hidden="true" className="h-3 w-3" />
                            </a>
                          </>
                        ) : (
                          <>
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#065F46]">
                              <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5 text-[#10B981]" />
                              <span>{t.opportunities.skills.postedDemoBadge}</span>
                            </span>
                            <a
                              href={generated.telegramUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-[#A7F3D0] text-[11px] font-semibold text-[#059669] hover:underline"
                            >
                              <span>
                                {t.opportunities.skills.openChannelHandle(generated.telegramChannel)}
                              </span>
                              <ExternalLink aria-hidden="true" className="h-3 w-3" />
                            </a>
                          </>
                        )}
                      </div>
                      <CopyButton
                        text={generated.postText}
                        copyLabel={t.opportunities.copyBtn}
                        copiedLabel={t.opportunities.copiedBtn}
                        onCopied={() => onNotice?.("success", t.opportunities.copiedToast)}
                      />
                    </div>
                    {generated.telegramError && (
                      <div
                        role="alert"
                        className="rounded-lg bg-[#FFFBEB] border border-[#FDE68A] px-3 py-2 flex items-start gap-2 text-xs font-medium text-[#B45309]"
                      >
                        <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0 mt-0.5" />
                        <span>{generated.telegramError}</span>
                      </div>
                    )}
                    <pre className="whitespace-pre-wrap break-words overflow-x-auto font-sans text-xs text-[#0F172A] leading-relaxed bg-white rounded-lg border border-[#A7F3D0] p-3">
                      {generated.postText}
                    </pre>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Real SQLite Candidates Pipeline */}
      {!error && data && (
        <div className="pt-3 border-t border-[#E2E8F0] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#475569]">
                {t.opportunities.skills.candidatesTitle} ({candidates.length})
              </h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                {t.opportunities.skills.candidatesSub}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={refreshingCands}
                onClick={() => void handleRefreshCandidatesOnly()}
                className="min-h-[32px] px-2.5 py-1 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-xs font-medium text-[#475569] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw
                  aria-hidden="true"
                  className={`h-3 w-3 text-[#10B981] ${refreshingCands ? "animate-spin" : ""}`}
                />
                <span>{t.opportunities.skills.refreshCandidates}</span>
              </button>

              <a
                href="/apply"
                target="_blank"
                rel="noreferrer"
                className="min-h-[32px] px-2.5 py-1 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] hover:bg-white text-xs font-semibold text-[#059669] inline-flex items-center gap-1 transition-colors"
              >
                <span>{t.opportunities.skills.openApplyFormLink}</span>
                <ExternalLink aria-hidden="true" className="h-3 w-3" />
              </a>
            </div>
          </div>

          {candidates.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-4 py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-[#64748B]">
              <span>{t.opportunities.skills.emptyCandidates}</span>
              <a
                href="/apply"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#059669] hover:underline shrink-0"
              >
                <span>{t.opportunities.skills.openApplyFormLink}</span>
                <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
              </a>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {candidates.map((cand) => {
                const isBusy = updatingCandId === cand.id;
                const badgeCls = STATUS_BADGE_CLASSES[cand.status];
                return (
                  <article
                    key={cand.id}
                    className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 ${
                      cand.status === "HIRED"
                        ? "bg-[#ECFDF5]/50 border-[#A7F3D0]"
                        : "bg-white border-[#E2E8F0]"
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[14px] font-bold text-[#0F172A] truncate">
                            {cand.fullName}
                          </div>
                          <a
                            href={`tel:${cand.phone.replace(/\s+/g, "")}`}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#059669] hover:underline tabular-nums mt-0.5"
                          >
                            <Phone aria-hidden="true" className="h-3 w-3" />
                            <span>{cand.phone}</span>
                          </a>
                        </div>

                        <span
                          className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold shrink-0 ${badgeCls}`}
                        >
                          {t.opportunities.skills.statuses[cand.status]}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569]">
                        <span className="px-2 py-0.5 rounded bg-[#F8FAFC] border border-[#E2E8F0] font-medium text-[#0F172A]">
                          {cand.skillLabel[lang]}
                        </span>
                        <span className="tabular-nums">
                          {t.opportunities.skills.experienceYears(cand.experienceYears)}
                        </span>
                      </div>

                      {cand.note && (
                        <p className="text-xs text-[#64748B] leading-snug">{cand.note}</p>
                      )}
                    </div>

                    {cand.status === "NEW" && (
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E2E8F0]">
                        <button
                          type="button"
                          disabled={updatingCandId !== null}
                          onClick={() => void handleStatusTransition(cand, "INTERVIEW")}
                          className="flex-1 min-h-[36px] px-3 py-1.5 rounded-lg border border-[#F59E0B] bg-[#FFFBEB] hover:bg-[#FEF3C7] text-[#B45309] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {isBusy ? (
                            <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Phone aria-hidden="true" className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {isBusy
                              ? t.opportunities.skills.updatingStatusBtn
                              : t.opportunities.skills.toInterviewBtn}
                          </span>
                        </button>

                        <button
                          type="button"
                          disabled={updatingCandId !== null}
                          onClick={() => void handleStatusTransition(cand, "REJECTED")}
                          className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#FEF2F2] hover:border-[#FECACA] text-[#64748B] hover:text-[#B91C1C] text-xs font-medium inline-flex items-center justify-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <UserX aria-hidden="true" className="h-3.5 w-3.5" />
                          <span>{t.opportunities.skills.rejectBtn}</span>
                        </button>
                      </div>
                    )}

                    {cand.status === "INTERVIEW" && (
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E2E8F0]">
                        <button
                          type="button"
                          disabled={updatingCandId !== null}
                          onClick={() => void handleStatusTransition(cand, "HIRED")}
                          className="flex-1 min-h-[36px] px-3 py-1.5 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-xs font-semibold shadow-xs inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {isBusy ? (
                            <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <UserPlus aria-hidden="true" className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {isBusy
                              ? t.opportunities.skills.updatingStatusBtn
                              : t.opportunities.skills.hirePlusOneBtn}
                          </span>
                        </button>

                        <button
                          type="button"
                          disabled={updatingCandId !== null}
                          onClick={() => void handleStatusTransition(cand, "REJECTED")}
                          className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#FEF2F2] hover:border-[#FECACA] text-[#64748B] hover:text-[#B91C1C] text-xs font-medium inline-flex items-center justify-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <UserX aria-hidden="true" className="h-3.5 w-3.5" />
                          <span>{t.opportunities.skills.rejectBtn}</span>
                        </button>
                      </div>
                    )}

                    {cand.status === "HIRED" && (
                      <div className="pt-2 border-t border-[#A7F3D0]/70 inline-flex items-center gap-1.5 text-xs font-semibold text-[#065F46]">
                        <UserCheck aria-hidden="true" className="h-3.5 w-3.5 text-[#10B981]" />
                        <span>{t.opportunities.skills.statuses.HIRED} (+1)</span>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
