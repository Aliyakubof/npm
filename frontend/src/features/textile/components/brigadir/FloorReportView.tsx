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
  const [text, setText] = useState<string>("");
  const [imageBase64, setImageBase64] = useState<string | undefined>(undefined);
  const [imageName, setImageName] = useState<string>("");
  const [fileError, setFileError] = useState<string>("");

  const photoRef = useRef<HTMLInputElement>(null);

  function readPhoto(file: File): void {
    setFileError("");
    if (file.size > MAX_BYTES) {
      setFileError("Rasm 5 MB dan kichik bo'lishi kerak.");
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
    <div className="max-w-4xl mx-auto space-y-6">
      {/* 1. Simple Bright Live Telegram Bot Card */}
      {telegram.botUsername && telegram.botLink && (
        <section className="bright-card rounded-2xl px-5 py-4 bg-gradient-to-r from-moviy-och via-mato to-joyida-och/70 flex flex-wrap items-center justify-between gap-4 animate-card-rise">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <span
              aria-hidden="true"
              className="mt-1.5 h-3 w-3 rounded-full bg-joyida animate-live-dot shrink-0"
            />
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span translate="no" className="text-sm font-bold text-siyoh">
                  @{telegram.botUsername}
                </span>
                {telegram.managerChatCount > 0 && (
                  <span className="px-2.5 py-0.5 rounded-full bg-brend-och border border-brend-chegara text-[11px] font-bold text-brend tabular-nums">
                    {telegram.managerChatCount} ta menejer ulangan
                  </span>
                )}
              </div>
              <p className="text-xs text-kulrang leading-relaxed">
                Telefonda gapirib matnga aylantirib yuboring yoki daftar rasmini tashlang — hamma
                raqamlar bazada va shu sahifada darrov yangilanadi.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={syncingTelegram}
              onClick={() => void onSyncTelegram()}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-ip bg-mato hover:bg-brend-och text-xs font-bold text-siyoh transition-colors duration-150 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                aria-hidden="true"
                className={`h-3.5 w-3.5 text-brend ${syncingTelegram ? "animate-spin" : ""}`}
              />
              <span>{syncingTelegram ? "Tekshirilmoqda…" : "Botni tekshirish"}</span>
            </button>

            <a
              href={telegram.botLink}
              target="_blank"
              rel="noreferrer"
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-moviy hover:bg-sky-700 active:scale-[0.98] text-white text-xs font-bold shadow-xs transition-[background-color,transform] duration-150"
            >
              <span>Telegramda ochish</span>
              <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
            </a>
          </div>
        </section>
      )}

      {/* 2. Simple Composer Form (Voice-Dictated Text or Ledger Photo) */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="bright-card rounded-2xl p-5 sm:p-7 space-y-4 animate-card-rise"
      >
        <div>
          <h2 className="text-[18px] font-bold text-siyoh">Sehdan yangi xabar kiritish</h2>
          <p className="text-[13px] text-kulrang mt-1">
            Gapirib matn qilgan xabaringizni shu yerga tashlang yoki daftar rasmini yuklang.
          </p>
        </div>

        {(imageName || fileError) && (
          <div className="flex flex-wrap items-center gap-3 text-xs">
            {imageBase64 && imageName && (
              <div className="inline-flex items-center gap-2.5 p-1.5 pr-2 rounded-xl bg-brend-och border border-brend-chegara text-brend font-semibold">
                <img
                  src={imageBase64}
                  alt={imageName}
                  width={56}
                  height={44}
                  className="h-11 w-14 object-cover rounded-lg border border-brend-chegara"
                />
                <span className="truncate max-w-[180px]">{imageName}</span>
                <button
                  type="button"
                  onClick={() => {
                    setImageBase64(undefined);
                    setImageName("");
                  }}
                  aria-label="Rasmni olib tashlash"
                  className="min-h-[36px] min-w-[36px] rounded-lg hover:bg-brend-chegara/50 inline-flex items-center justify-center transition-colors duration-150 cursor-pointer"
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
            Seh xabari matni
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
            placeholder="Masalan: 3-patok NMN-2401 420 ta polo tikdik, 2 ta overlokchi kelmadi, OTK 340 ta oldi…"
            className="w-full resize-none rounded-xl border border-ip bg-osmon/65 focus:bg-mato focus:border-brend px-4 py-3.5 text-[14.5px] text-siyoh placeholder:text-kulrang-och transition-colors duration-150"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <input
              ref={photoRef}
              type="file"
              aria-label="Daftar rasmini tanlash"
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
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-ip bg-mato hover:bg-brend-och hover:border-brend-chegara active:scale-[0.98] text-xs font-bold text-siyoh transition-colors duration-150 cursor-pointer"
            >
              <ImageIcon aria-hidden="true" className="h-4 w-4 text-brend" />
              <span>Daftar rasmi</span>
            </button>
          </div>

          <button
            type="submit"
            disabled={busy || (!text.trim() && !imageBase64)}
            className="min-h-[44px] inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-brend to-brend-indigo hover:from-brend-chuqur hover:to-brend active:scale-[0.98] text-white text-sm font-bold shadow-sm transition-[background-color,transform,opacity] duration-150 cursor-pointer disabled:opacity-45"
          >
            {busy ? (
              <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
            ) : (
              <Send aria-hidden="true" className="h-4 w-4" />
            )}
            <span>{busy ? "Tekshirilmoqda…" : "Yuborish"}</span>
          </button>
        </div>

        {/* 3 Clear 1-Click Examples */}
        <div className="pt-3.5 border-t border-ip/70 space-y-2">
          <div className="text-xs font-medium text-kulrang">Tez sinab ko'rish uchun bosing:</div>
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
                className="min-h-[44px] px-4 py-2 rounded-full border border-ip hover:border-brend bg-osmon/65 hover:bg-brend-och active:scale-[0.98] text-xs font-semibold text-siyoh transition-colors duration-150 cursor-pointer disabled:opacity-50"
              >
                {preset.titleUz}
              </button>
            ))}
          </div>
        </div>
      </form>

      {/* 3. Received Reports Feed */}
      <section className="space-y-3">
        <h3 className="text-sm font-bold text-siyoh px-1">Oxirgi xabarlar</h3>
        {data.recentReports.length === 0 ? (
          <div className="bright-card rounded-2xl p-8 text-center text-sm text-kulrang">
            Hali xabar kelmagan. Yuqoridagi tugmalardan birini bosing yoki{" "}
            <span translate="no" className="font-semibold text-siyoh">
              @{telegram.botUsername ?? "Textile_1_bot"}
            </span>{" "}
            ga gapirib matn yuboring.
          </div>
        ) : (
          data.recentReports.map((rep) => {
            const matchedOrder = data.orders.find((o) => o.id === rep.orderId);
            return (
              <article
                key={rep.id}
                className="bright-card rounded-2xl p-5 space-y-3 animate-panel-swap"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-kulrang">
                  <span className="font-bold text-siyoh">{rep.senderName}</span>
                  <span className="tabular-nums">
                    {rep.lineId}, <span translate="no">{rep.orderId}</span>
                  </span>
                </div>

                {rep.rawText.trim() && (
                  <p className="rounded-xl bg-osmon border border-ip px-3.5 py-2 text-xs text-kulrang leading-relaxed">
                    &ldquo;{rep.rawText}&rdquo;
                  </p>
                )}

                <p className="text-[14.5px] font-medium text-siyoh leading-relaxed">
                  {rep.parsed.summaryUz}
                </p>

                {matchedOrder && <SeamTrack order={matchedOrder} variant="compact" />}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-ip/70">
                  <div className="px-3 py-1 rounded-lg bg-joyida-och border border-joyida-chegara text-xs text-joyida font-bold tabular-nums">
                    Ishbay haqi: {fmtNum(rep.parsed.brigadirPieceRateEarnedUzs)} so'm
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenOrder(rep.orderId)}
                    className="min-h-[44px] inline-flex items-center gap-1 px-2 text-xs font-bold text-brend hover:underline cursor-pointer"
                  >
                    <span>Buyurtmani ko'rish</span>
                    <ChevronRight aria-hidden="true" className="h-4 w-4" />
                  </button>
                </div>
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
