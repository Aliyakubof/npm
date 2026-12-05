import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  ExternalLink,
  FileCheck2,
  Loader2,
  Play,
  RefreshCw,
} from "lucide-react";
import { useLanguage } from "../../../context/LanguageContext";
import { useTour } from "../../../context/TourContext";
import type { ToastNotice } from "../../textile/types";
import { fetchAgentPlan, runAutopilotAgent } from "../api";
import type { AgentPlanData, AgentRunResult } from "../types";
import { CopyButton } from "./CopyButton";

interface AgentAutopilotCardProps {
  refreshVersion: number;
  onActionCompleted?: () => void;
  onNotice?: (tone: ToastNotice["tone"], text: string) => void;
}

export function AgentAutopilotCard({
  refreshVersion,
  onActionCompleted,
  onNotice,
}: AgentAutopilotCardProps): React.JSX.Element {
  const { lang, t } = useLanguage();
  const { getTourCardClass } = useTour();
  const [loadingPlan, setLoadingPlan] = useState<boolean>(true);
  const [planError, setPlanError] = useState<string>("");
  const [plan, setPlan] = useState<AgentPlanData | null>(null);
  const [running, setRunning] = useState<boolean>(false);
  const [result, setResult] = useState<AgentRunResult | null>(null);
  const [visibleStepsCount, setVisibleStepsCount] = useState<number>(0);
  const stepTimerRef = useRef<number | null>(null);

  const loadPlan = useCallback(async () => {
    setLoadingPlan(true);
    setPlanError("");
    try {
      const data = await fetchAgentPlan();
      setPlan(data);
    } catch (err) {
      setPlanError(err instanceof Error ? err.message : t.opportunities.agent.runError);
    } finally {
      setLoadingPlan(false);
    }
  }, [t.opportunities.agent.runError]);

  useEffect(() => {
    void loadPlan();
  }, [loadPlan, refreshVersion]);

  useEffect(() => {
    return () => {
      if (stepTimerRef.current !== null) {
        window.clearInterval(stepTimerRef.current);
      }
    };
  }, []);

  async function handleRunAgent(): Promise<void> {
    if (running) {
      return;
    }
    if (stepTimerRef.current !== null) {
      window.clearInterval(stepTimerRef.current);
      stepTimerRef.current = null;
    }
    setRunning(true);
    setResult(null);
    setVisibleStepsCount(0);

    try {
      const res = await runAutopilotAgent(lang);
      setResult(res);
      setVisibleStepsCount(1);
      onActionCompleted?.();
      if (res.telegramError) {
        onNotice?.("warning", res.telegramError);
      } else if (res.sentLive) {
        onNotice?.("success", t.opportunities.agent.postedConfirmed(res.telegramChannel));
      } else {
        onNotice?.("success", t.opportunities.agent.runSuccess);
      }

      let shown = 1;
      stepTimerRef.current = window.setInterval(() => {
        shown += 1;
        setVisibleStepsCount(shown);
        if (shown >= res.steps.length && stepTimerRef.current !== null) {
          window.clearInterval(stepTimerRef.current);
          stepTimerRef.current = null;
        }
      }, 220);
    } catch (err) {
      onNotice?.(
        "warning",
        err instanceof Error ? err.message : t.opportunities.agent.runError
      );
    } finally {
      setRunning(false);
    }
  }

  return (
    <section
      data-tour="opp-agent"
      className={`bg-white border border-[#E2E8F0] border-l-4 border-l-[#10B981] rounded-xl p-4 sm:p-5 shadow-xs space-y-4 ${getTourCardClass(
        "opp-agent"
      )}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <span
            aria-hidden="true"
            className="h-9 w-9 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-[#059669] flex items-center justify-center shrink-0"
          >
            <Bot className="h-4 w-4" />
          </span>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[15px] sm:text-[16px] font-bold text-[#0F172A]">
                {t.opportunities.agent.badge}
              </h2>
              {result?.passportReady && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#ECFDF5] border border-[#A7F3D0] text-[11px] font-semibold text-[#065F46]">
                  <FileCheck2 aria-hidden="true" className="h-3 w-3" />
                  <span>{t.opportunities.agent.passportReadyBadge}</span>
                </span>
              )}
            </div>

            {loadingPlan && !plan ? (
              <div className="flex items-center gap-1.5 text-xs text-[#64748B]">
                <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin text-[#10B981]" />
                <span>{t.loading}</span>
              </div>
            ) : planError ? (
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#B91C1C]">
                <AlertCircle aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                <span>{planError}</span>
                <button
                  type="button"
                  onClick={() => void loadPlan()}
                  className="inline-flex items-center gap-1 font-semibold underline cursor-pointer"
                >
                  <RefreshCw aria-hidden="true" className="h-3 w-3" />
                  <span>{t.retry}</span>
                </button>
              </div>
            ) : (
              plan && (
                <p className="text-xs sm:text-[13px] text-[#475569] leading-relaxed">
                  {plan.summary[lang]}
                </p>
              )
            )}
          </div>
        </div>

        <button
          type="button"
          disabled={running || loadingPlan}
          onClick={() => void handleRunAgent()}
          className="w-full sm:w-auto min-h-[40px] px-4 py-2 rounded-lg bg-[#10B981] hover:bg-[#059669] active:translate-y-px text-white text-xs font-semibold shadow-xs inline-flex items-center justify-center gap-2 transition-[background-color,transform] duration-150 cursor-pointer disabled:opacity-50 shrink-0"
        >
          {running ? (
            <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
          ) : (
            <Play aria-hidden="true" className="h-3.5 w-3.5 fill-current" />
          )}
          <span>
            {running
              ? t.opportunities.agent.runningBtn
              : result
                ? t.opportunities.agent.rerunBtn
                : t.opportunities.agent.runBtn}
          </span>
        </button>
      </div>

      {result && (
        <div className="rounded-xl bg-[#ECFDF5]/70 border border-[#A7F3D0] p-3.5 sm:p-4 space-y-3 animate-panel-swap">
          {result.sentLive && (
            <div className="rounded-lg bg-white border border-[#10B981] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#065F46]">
                <CheckCircle2 aria-hidden="true" className="h-4 w-4 text-[#10B981] shrink-0" />
                <span>{t.opportunities.agent.postedConfirmed(result.telegramChannel)}</span>
              </span>
              <a
                href={result.postUrl ?? result.telegramUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#059669] hover:underline shrink-0"
              >
                <span>{t.opportunities.agent.viewPostLink}</span>
                <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
              </a>
            </div>
          )}

          {result.telegramError && (
            <div
              role="alert"
              className="rounded-lg bg-[#FFFBEB] border border-[#FDE68A] px-3 py-2 flex items-start gap-2 text-xs font-medium text-[#B45309]"
            >
              <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{result.telegramError}</span>
            </div>
          )}

          <ol className="space-y-2">
            {result.steps.slice(0, visibleStepsCount).map((step) => (
              <li
                key={step.stepId}
                className="flex flex-wrap items-start justify-between gap-2 text-xs bg-white rounded-lg border border-[#A7F3D0] px-3 py-2.5 animate-panel-swap"
              >
                <div className="flex items-start gap-2 min-w-0 flex-1">
                  {step.done ? (
                    <CheckCircle2
                      aria-hidden="true"
                      className="h-4 w-4 text-[#10B981] shrink-0 mt-0.5"
                    />
                  ) : (
                    <AlertCircle
                      aria-hidden="true"
                      className="h-4 w-4 text-[#B45309] shrink-0 mt-0.5"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="font-semibold text-[#0F172A]">{step.message[lang]}</div>
                    <div className="text-[#475569] mt-0.5">{step.detail[lang]}</div>
                  </div>
                </div>

                {step.stepId === "publish-telegram" && (
                  <a
                    href={result.postUrl ?? result.telegramUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#ECFDF5] border border-[#A7F3D0] text-[11px] font-semibold text-[#065F46] hover:bg-white transition-colors shrink-0"
                  >
                    <span>
                      {result.sentLive && result.postUrl
                        ? t.opportunities.agent.viewPostLink
                        : t.opportunities.agent.openChannelHandle(result.telegramChannel)}
                    </span>
                    <ExternalLink aria-hidden="true" className="h-3 w-3" />
                  </a>
                )}
              </li>
            ))}
          </ol>

          {visibleStepsCount >= result.steps.length && (
            <div className="rounded-lg bg-white border border-[#A7F3D0] p-3 space-y-2 animate-panel-swap">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#065F46]">
                  {t.opportunities.agent.pq407PreviewTitle}
                </span>
                <CopyButton
                  text={result.pq407DraftPreview}
                  copyLabel={t.opportunities.copyBtn}
                  copiedLabel={t.opportunities.copiedBtn}
                  onCopied={() => onNotice?.("success", t.opportunities.copiedToast)}
                />
              </div>
              <pre className="whitespace-pre-wrap break-words overflow-x-auto font-sans text-xs text-[#0F172A] leading-relaxed">
                {result.pq407DraftPreview}
              </pre>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
