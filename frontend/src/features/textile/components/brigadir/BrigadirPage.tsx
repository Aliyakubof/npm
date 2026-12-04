import React from "react";
import { MessageSquareText, Zap } from "lucide-react";
import { NAMANGAN_PRESETS } from "../../data/presets";
import { formatInteger, resolveText, type UiDictionary } from "../../i18n";
import type { BrigadirMessage, BrigadirPreset, IngestInput, LanguageCode } from "../../types";
import { StatusBadge } from "../shared/StatusBadge";
import { ChatComposer } from "./ChatComposer";
import { ChatFeed } from "./ChatFeed";

interface BrigadirPageProps {
  lang: LanguageCode;
  t: UiDictionary;
  messages: BrigadirMessage[];
  presets?: BrigadirPreset[];
  busy: boolean;
  onSendIngest: (input: IngestInput) => void;
}

export function BrigadirPage({
  lang,
  t,
  messages,
  presets,
  busy,
  onSendIngest,
}: BrigadirPageProps): React.JSX.Element {
  const presetList = presets && presets.length > 0 ? presets : NAMANGAN_PRESETS;
  const latestCopilot = [...messages]
    .reverse()
    .find((m) => m.sender === "copilot" && (m.parsedTags || m.pieceRate));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Clean Enterprise Chat Window */}
      <div className="lg:col-span-7 enterprise-card rounded-xl overflow-hidden flex flex-col h-[580px] lg:h-[calc(100vh-120px)] min-h-[480px] max-h-[700px]">
        <div className="bg-white border-b border-[#E2E8F0] px-5 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-[#ECFDF5] text-[#059669] flex items-center justify-center shrink-0">
              <MessageSquareText className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">{t.brigadir.botTitle}</h2>
              <p className="text-xs text-slate-500">{t.brigadir.botSub}</p>
            </div>
          </div>
          <span className="h-2.5 w-2.5 rounded-full bg-[#10B981]" />
        </div>

        <ChatFeed lang={lang} t={t} messages={messages} />
        <ChatComposer t={t} busy={busy} onSend={onSendIngest} />
      </div>

      {/* Presets & Latest Shift Summary */}
      <div className="lg:col-span-5 space-y-4">
        <div className="enterprise-card rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
            <Zap className="h-4 w-4 text-[#F59E0B]" />
            <span>{t.brigadir.presetsTitle}</span>
          </div>

          <div className="space-y-2">
            {presetList.map((preset) => (
              <button
                key={preset.id}
                type="button"
                disabled={busy}
                onClick={() => onSendIngest({ text: preset.message, presetId: preset.id })}
                className="w-full rounded-lg bg-white hover:bg-[#ECFDF5]/60 border border-[#E2E8F0] hover:border-[#A7F3D0] p-3 text-left transition cursor-pointer disabled:opacity-50"
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-xs font-bold text-slate-900">
                    {resolveText(preset.shortTag, lang)}
                  </span>
                  <StatusBadge status={preset.badgeType} label={preset.orderCode} />
                </div>
                <p className="text-xs text-slate-500 font-medium">
                  {resolveText(preset.label, lang)}
                </p>
              </button>
            ))}
          </div>
        </div>

        {latestCopilot && (
          <div className="enterprise-card rounded-xl p-5 space-y-3">
            <h3 className="text-xs font-bold text-slate-900">{t.brigadir.latestCardTitle}</h3>

            {latestCopilot.parsedTags && (
              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1.5 border-b border-[#E2E8F0]">
                  <span className="text-slate-500">{t.brigadir.lineLabel}</span>
                  <span className="font-mono font-bold text-slate-900">
                    {latestCopilot.parsedTags.line}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-[#E2E8F0]">
                  <span className="text-slate-500">{t.brigadir.sewVsOtkLabel}</span>
                  <span className="font-mono font-bold text-slate-900 tabular-nums">
                    {latestCopilot.parsedTags.sewingQty} / {latestCopilot.parsedTags.otkQty}
                  </span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-slate-500">{t.brigadir.missingStaffLabel}</span>
                  <span className="font-mono font-bold text-[#991B1B] tabular-nums">
                    {latestCopilot.parsedTags.missingWorkers}
                  </span>
                </div>
              </div>
            )}

            {latestCopilot.pieceRate && (
              <div className="rounded-lg bg-[#D1FAE5]/60 border border-[#A7F3D0] p-3 grid grid-cols-3 gap-2 text-xs">
                <div>
                  <div className="text-[11px] text-[#065F46]">{t.brigadir.verifiedLabel}</div>
                  <div className="font-mono font-bold text-[#065F46] tabular-nums">
                    {latestCopilot.pieceRate.verifiedQty}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#92400E]">{t.brigadir.heldLabel}</div>
                  <div className="font-mono font-bold text-[#92400E] tabular-nums">
                    {latestCopilot.pieceRate.heldQty}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#065F46]">{t.brigadir.payoutLabel}</div>
                  <div className="font-mono font-bold text-[#065F46] tabular-nums">
                    {formatInteger(latestCopilot.pieceRate.totalEarnedUzs)}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
