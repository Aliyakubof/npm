import React, { useRef, useState } from "react";
import {
  ChevronRight,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  Send,
  X,
} from "lucide-react";
import { useLanguage } from "../../../../context/LanguageContext";
import { useTour } from "../../../../context/TourContext";
import { fmtNum } from "../../i18n";
import type {
  DashboardData,
  IngestInputPayload,
  TelegramStatus,
} from "../../types";
import { SeamTrack } from "../shared/SeamTrack";

interface FloorReportViewProps {
  data: DashboardData;
  telegram: TelegramStatus;
  busy: boolean;
  syncingTelegram: boolean;
  onSendIngest: (input: IngestInputPayload) => Promise<boolean>;
  onSyncTelegram: () => Promise<void>;
  onOpenOrder: (orderId: string) => void;
}

const MAX_BYTES = 5 * 1024 * 1024;

export function FloorReportView({
  data,
  telegram,
  busy,
  syncingTelegram,
  onSendIngest,
  onSyncTelegram,
  onOpenOrder,
}: FloorReportViewProps): React.JSX.Element {
  const { t, tr } = useLanguage();
  const { getTourCardClass } = useTour();
  const [text, setText] = useState<string>("");
  const [imageBase64, setImageBase64] = useState<string | undefined>(undefined);
  const [imageName, setImageName] = useState<string>("");
  const [fileError, setFileError] = useState<string>("");

  const photoRef = useRef<HTMLInputElement>(null);

  function readPhoto(file: File): void {
    setFileError("");
    if (file.size > MAX_BYTES) {
      setFileError(t.floor.fileTooLarge);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const val = typeof reader.result === "string" ? reader.result : undefined;
      if (!val) {
        return;
      }
      setImageBase64(val);
      setImageName(file.name);
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (busy || (!text.trim() && !imageBase64)) {
      return;
    }
    const payload: IngestInputPayload = {
      text: text.trim(),
      channel: imageBase64 ? "ledger_photo" : "telegram_text",
      imageBase64,
    };
    const ok = await onSendIngest(payload);
    if (ok) {
      setText("");
      setImageBase64(undefined);
      setImageName("");
    }
  }

  return (
    <div className="w-full space-y-5">
      {/* 1. Clean Telegram Bot Integration Strip */}
      {telegram.botUsername && telegram.botLink && (
        <section
          data-tour="floor-telegram"
          className={`bg-white border border-[#E2E8F0] rounded-xl px-4 sm:px-5 py-4 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 ${getTourCardClass(
            "floor-telegram"
          )}`}
        >
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[#10B981]" />
              <span translate="no" className="text-sm font-bold text-[#0F172A]">
                @{telegram.botUsername}
              </span>
              {telegram.managerChatCount > 0 && (
                <span className="px-2 py-0.5 rounded-md bg-[#ECFDF5] border border-[#A7F3D0] text-[11px] font-semibold text-[#065F46] tabular-nums">
                  {t.floor.managersConnected(telegram.managerChatCount)}
                </span>
              )}
            </div>
            <p className="text-xs text-[#475569] leading-relaxed">
              {t.floor.telegramHint}
            </p>
          </div>

          <div className="w-full sm:w-auto flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={syncingTelegram}
              onClick={() => void onSyncTelegram()}
              className="flex-1 sm:flex-initial min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-xs font-medium text-[#0F172A] transition-colors duration-150 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                aria-hidden="true"
                className={`h-3.5 w-3.5 text-[#10B981] shrink-0 ${syncingTelegram ? "animate-spin" : ""}`}
              />
              <span>{syncingTelegram ? t.floor.checkingBot : t.floor.checkBot}</span>
            </button>

            <a
              href={telegram.botLink}
              target="_blank"
              rel="noreferrer"
              className="flex-1 sm:flex-initial min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-xs font-medium shadow-xs transition-colors duration-150"
            >
              <span>{t.floor.openTelegram}</span>
              <ExternalLink aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            </a>
          </div>
        </section>
      )}

      {/* 2. Clean Composer Form */}
      <form
        data-tour="floor-composer"
        onSubmit={(e) => void handleSubmit(e)}
        className={`bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-6 shadow-xs space-y-4 ${getTourCardClass(
          "floor-composer"
        )}`}
      >
        <div>
          <h2 className="text-[17px] font-bold text-[#0F172A]">{t.floor.formTitle}</h2>
          <p className="text-xs text-[#64748B] mt-0.5">{t.floor.formSub}</p>
        </div>

        {(imageName || fileError) && (
          <div className="flex flex-wrap items-center gap-3 text-xs">
            {imageBase64 && imageName && (
              <div className="inline-flex items-center gap-2 p-1.5 rounded-md bg-osmon border border-ip text-siyoh font-medium">
                <img
                  src={imageBase64}
                  alt={imageName}
                  width={56}
                  height={44}
                  className="h-11 w-14 object-cover rounded border border-ip"
                />
                <span className="truncate max-w-[180px]">{imageName}</span>
                <button
                  type="button"
                  onClick={() => {
                    setImageBase64(undefined);
                    setImageName("");
                  }}
                  aria-label={t.floor.removePhotoAria}
                  className="min-h-[36px] min-w-[36px] rounded hover:bg-osmon-chuqur inline-flex items-center justify-center cursor-pointer"
                >
                  <X aria-hidden="true" className="h-4 w-4" />
                </button>
              </div>
            )}
            {fileError && (
              <span role="alert" aria-live="polite" className="text-xavf font-semibold">
                {fileError}
              </span>
            )}
          </div>
        )}

        <div>
          <label htmlFor="floor-report-text" className="sr-only">
            {t.floor.textLabel}
          </label>
          <textarea
            id="floor-report-text"
            name="floorReport"
            autoComplete="off"
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                void handleSubmit(e);
              }
            }}
            placeholder={t.floor.placeholder}
            className="w-full resize-none rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] focus:bg-white focus:border-[#10B981] focus:ring-2 focus:ring-[#10B981]/20 outline-none px-3.5 py-3 text-base sm:text-[14px] text-[#0F172A] placeholder:text-[#64748B] transition-colors duration-150"
          />
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3">
          <div className="w-full sm:w-auto">
            <input
              ref={photoRef}
              type="file"
              aria-label={t.floor.photoBtn}
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  readPhoto(f);
                }
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => photoRef.current?.click()}
              className="w-full sm:w-auto min-h-[40px] inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-xs font-medium text-[#0F172A] transition-colors duration-150 cursor-pointer"
            >
              <ImageIcon aria-hidden="true" className="h-4 w-4 text-[#10B981]" />
              <span>{t.floor.photoBtn}</span>
            </button>
          </div>

          <button
            type="submit"
            disabled={busy || (!text.trim() && !imageBase64)}
            className="w-full sm:w-auto min-h-[42px] inline-flex items-center justify-center gap-2 px-5 py-2 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-sm font-medium shadow-xs transition-colors duration-150 cursor-pointer disabled:opacity-45"
          >
            {busy ? (
              <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
            ) : (
              <Send aria-hidden="true" className="h-4 w-4" />
            )}
            <span>{busy ? t.floor.sending : t.floor.send}</span>
          </button>
        </div>

        {/* Plain Quick Examples */}
        <div className="pt-3 border-t border-[#E2E8F0] space-y-2">
          <div className="text-xs text-[#64748B]">{t.floor.quickExamples}</div>
          <div className="flex flex-wrap gap-2">
            {data.presets.slice(0, 3).map((preset) => (
              <button
                key={preset.presetId}
                type="button"
                disabled={busy}
                onClick={() =>
                  void onSendIngest({
                    senderName: preset.senderName,
                    channel: "telegram_text",
                    text: preset.messageText,
                  })
                }
                className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#E2E8F0] hover:border-[#10B981] bg-[#F8FAFC] hover:bg-[#ECFDF5] text-xs font-medium text-[#0F172A] text-left leading-snug transition-colors duration-150 cursor-pointer disabled:opacity-50"
              >
                {tr(preset.titleUz)}
              </button>
            ))}
          </div>
        </div>
      </form>

      {/* 3. Incoming Reports Ledger */}
      <section
        data-tour="floor-feed"
        className={`bg-white border border-[#E2E8F0] rounded-xl shadow-xs overflow-hidden ${getTourCardClass(
          "floor-feed"
        )}`}
      >
        <div className="px-4 sm:px-5 py-3 border-b border-[#E2E8F0] bg-[#F8FAFC]">
          <h3 className="text-sm font-bold text-[#0F172A]">{t.floor.recentTitle}</h3>
        </div>

        {data.recentReports.length === 0 ? (
          <div className="p-6 sm:p-8 text-center text-sm text-kulrang">
            {t.floor.emptyStart}{" "}
            <span translate="no" className="font-semibold text-siyoh">
              @{telegram.botUsername ?? "Textile_1_bot"}
            </span>{" "}
            {t.floor.emptyMiddle}
            {t.floor.emptyEnd}
          </div>
        ) : (
          <div className="divide-y divide-ip">
            {data.recentReports.map((rep) => {
              const matchedOrder = data.orders.find((o) => o.id === rep.orderId);
              return (
                <article key={rep.id} className="p-4 sm:p-5 space-y-3 animate-panel-swap">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-kulrang">
                    <span className="font-semibold text-siyoh">{tr(rep.senderName)}</span>
                    <span className="tabular-nums">
                      {tr(rep.lineId)}, <span translate="no">{rep.orderId}</span>
                    </span>
                  </div>

                  {rep.rawText.trim() && (
                    <p className="rounded-md bg-osmon border border-ip px-3 py-2 text-xs text-kulrang leading-relaxed">
                      &ldquo;{tr(rep.rawText)}&rdquo;
                    </p>
                  )}

                  <p className="text-[14px] text-siyoh leading-relaxed">
                    {tr(rep.parsed.summaryUz)}
                  </p>

                  {matchedOrder && <SeamTrack order={matchedOrder} variant="compact" />}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <span className="text-xs font-semibold text-joyida tabular-nums">
                      {t.floor.pieceRateLabel}{" "}
                      {fmtNum(rep.parsed.brigadirPieceRateEarnedUzs)} {t.floor.currencyUzs}
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenOrder(rep.orderId)}
                      className="min-h-[38px] inline-flex items-center gap-1 px-2 text-xs font-semibold text-[#059669] hover:underline cursor-pointer"
                    >
                      <span>{t.floor.viewOrder}</span>
                      <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
