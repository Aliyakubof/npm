import React, { useEffect, useRef } from "react";
import { Coins, Sparkles } from "lucide-react";
import { formatInteger, resolveText, type UiDictionary } from "../../i18n";
import type { BrigadirMessage, LanguageCode } from "../../types";

interface ChatFeedProps {
  lang: LanguageCode;
  t: UiDictionary;
  messages: BrigadirMessage[];
}

export function ChatFeed({ lang, t, messages }: ChatFeedProps): React.JSX.Element {
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length]);

  return (
    <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-3.5 bg-[#F8FAFC]">
      {messages.map((msg) => {
        if (msg.sender === "brigadir") {
          return (
            <div key={msg.id} className="flex justify-end">
              <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-[#10B981] text-white px-4 py-3 shadow-xs">
                {msg.imageDataUrl && (
                  <div className="mb-2 rounded-lg overflow-hidden bg-white p-1">
                    <img
                      src={msg.imageDataUrl}
                      alt={msg.imageName ?? "Notebook"}
                      className="w-full max-h-32 object-contain"
                    />
                  </div>
                )}
                <p className="text-xs sm:text-[13px] leading-relaxed font-medium">
                  {resolveText(msg.text, lang)}
                </p>
                <div className="mt-1 text-right text-[10px] text-emerald-50 font-mono">
                  {msg.timestamp}
                </div>
              </div>
            </div>
          );
        }

        return (
          <div key={msg.id} className="flex justify-start">
            <div className="max-w-[88%] rounded-2xl rounded-bl-sm bg-white border border-[#E2E8F0] px-4 py-3 shadow-xs space-y-2">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1 font-bold text-[#059669]">
                  <Sparkles className="h-3.5 w-3.5" />
                  AI Copilot
                </span>
                <span className="font-mono text-slate-400">{msg.timestamp}</span>
              </div>

              <p className="text-xs sm:text-[13px] text-slate-700 leading-relaxed font-medium">
                {resolveText(msg.text, lang)}
              </p>

              {msg.pieceRate && (
                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#065F46]">
                    <Coins className="h-3.5 w-3.5 text-[#10B981]" />
                    {t.brigadir.payoutLabel}:
                  </span>
                  <span className="font-mono font-bold text-[#065F46] tabular-nums">
                    {formatInteger(msg.pieceRate.totalEarnedUzs)} {t.currencyUzs}
                  </span>
                </div>
              )}
            </div>
          </div>
        );
      })}
      <div ref={endRef} />
    </div>
  );
}
