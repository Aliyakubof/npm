import React, { useRef, useState } from "react";
import {
  ChevronRight,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  Mic,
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
  onSendIngest: (input: IngestInputPayload) => Promise<boolean>;
  onOpenOrder: (orderId: string) => void;
}

const MAX_BYTES = 5 * 1024 * 1024;

export function FloorReportView({
  data,
  telegram,
  busy,
  onSendIngest,
  onOpenOrder,
}: FloorReportViewProps): React.JSX.Element {
  const [text, setText] = useState<string>("");
  const [imageBase64, setImageBase64] = useState<string | undefined>(undefined);
  const [imageName, setImageName] = useState<string>("");
  const [audioBase64, setAudioBase64] = useState<string | undefined>(undefined);
  const [audioName, setAudioName] = useState<string>("");
  const [fileError, setFileError] = useState<string>("");

  const photoRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLInputElement>(null);

  function readFile(file: File, kind: "image" | "audio"): void {
    setFileError("");
    if (file.size > MAX_BYTES) {
      setFileError("Fayl 5 MB dan kichik bo'lishi kerak.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const val = typeof reader.result === "string" ? reader.result : undefined;
      if (!val) {
        return;
      }
      if (kind === "image") {
        setImageBase64(val);
        setImageName(file.name);
      } else {
        setAudioBase64(val);
        setAudioName(file.name);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (busy || (!text.trim() && !imageBase64 && !audioBase64)) {
      return;
    }
    const payload: IngestInputPayload = {
      text: text.trim(),
      imageBase64,
      audioBase64,
    };
    const ok = await onSendIngest(payload);
    if (ok) {
      setText("");
      setImageBase64(undefined);
      setImageName("");
      setAudioBase64(undefined);
      setAudioName("");
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Live Telegram Status Strip */}
      {telegram.botUsername && telegram.botLink && (
        <div className="surface-card rounded-2xl px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-full bg-indigo animate-live-dot shrink-0"
            />
            <div className="min-w-0">
              <div className="text-sm font-semibold text-siyoh truncate">
                <span translate="no">@{telegram.botUsername}</span> boti ishlayapti
              </div>
              <div className="text-xs text-kulrang leading-relaxed">
                {telegram.managerChatCount > 0
                  ? "Menejer boti ulangan, tasdiqlangan hisobotlar unga ham boradi."
                  : "Telefondan ovoz, matn yoki daftar rasmini yuboring. Menejer xabarlari uchun botga /menejer yuboring."}
              </div>
            </div>
          </div>
          <a
            href={telegram.botLink}
            target="_blank"
            rel="noreferrer"
            className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-och hover:bg-indigo-chegara/50 active:scale-[0.98] text-indigo text-xs font-semibold transition-colors duration-150 shrink-0"
          >
            <span>Telegramda ochish</span>
            <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
          </a>
        </div>
      )}

      {/* Composer Card */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="surface-card rounded-2xl p-5 sm:p-7 space-y-4"
      >
        <div>
          <h2 className="text-[18px] font-semibold tracking-tight text-siyoh">
            Bugungi sex hisoboti
          </h2>
          <p className="text-[13px] text-kulrang mt-1">
            Oddiy tilda yozing yoki kunlik daftar rasmini yuklang, tizim sonlarni va ish haqini o'zi sanaydi
          </p>
        </div>

        {(imageName || audioName || fileError) && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {imageName && (
              <span className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1 rounded-lg bg-indigo-och text-indigo font-medium">
                <ImageIcon aria-hidden="true" className="h-3.5 w-3.5" />
                <span className="truncate max-w-[200px]">{imageName}</span>
                <button
                  type="button"
                  onClick={() => {
                    setImageBase64(undefined);
                    setImageName("");
                  }}
                  aria-label="Rasmni olib tashlash"
                  className="min-h-[36px] min-w-[36px] rounded-md hover:bg-indigo-chegara/40 inline-flex items-center justify-center transition-colors duration-150 cursor-pointer"
                >
                  <X aria-hidden="true" className="h-3.5 w-3.5" />
                </button>
              </span>
            )}
            {audioName && (
              <span className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1 rounded-lg bg-indigo-och text-indigo font-medium">
                <Mic aria-hidden="true" className="h-3.5 w-3.5" />
                <span className="truncate max-w-[200px]">{audioName}</span>
                <button
                  type="button"
                  onClick={() => {
                    setAudioBase64(undefined);
                    setAudioName("");
                  }}
                  aria-label="Ovoz faylini olib tashlash"
                  className="min-h-[36px] min-w-[36px] rounded-md hover:bg-indigo-chegara/40 inline-flex items-center justify-center transition-colors duration-150 cursor-pointer"
                >
                  <X aria-hidden="true" className="h-3.5 w-3.5" />
                </button>
              </span>
            )}
            {fileError && (
              <span role="alert" aria-live="polite" className="text-xavf font-medium">
                {fileError}
              </span>
            )}
          </div>
        )}

        <div>
          <label htmlFor="floor-report-text" className="sr-only">
            Sex hisoboti matni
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
            className="w-full resize-none rounded-xl border border-ip bg-paxta focus:bg-mato focus:border-indigo px-4 py-3.5 text-[14.5px] text-siyoh placeholder:text-kulrang transition-colors duration-150"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={photoRef}
              type="file"
              aria-label="Daftar rasmini tanlash"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  readFile(f, "image");
                }
                e.target.value = "";
              }}
            />
            <input
              ref={audioRef}
              type="file"
              aria-label="Ovoz faylini tanlash"
              accept="audio/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  readFile(f, "audio");
                }
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => photoRef.current?.click()}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-ip bg-mato hover:bg-paxta active:scale-[0.98] text-xs font-medium text-kulrang hover:text-siyoh transition-colors duration-150 cursor-pointer"
            >
              <ImageIcon aria-hidden="true" className="h-4 w-4" />
              <span>Daftar rasmi</span>
            </button>
            <button
              type="button"
              onClick={() => audioRef.current?.click()}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-ip bg-mato hover:bg-paxta active:scale-[0.98] text-xs font-medium text-kulrang hover:text-siyoh transition-colors duration-150 cursor-pointer"
            >
              <Mic aria-hidden="true" className="h-4 w-4" />
              <span>Ovoz fayli</span>
            </button>
          </div>

          <button
            type="submit"
            disabled={busy || (!text.trim() && !imageBase64 && !audioBase64)}
            className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo hover:bg-indigo-chuqur active:scale-[0.98] text-white text-sm font-semibold transition-[background-color,transform] duration-150 cursor-pointer disabled:opacity-45"
          >
            {busy ? (
              <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
            ) : (
              <Send aria-hidden="true" className="h-4 w-4" />
            )}
            <span>{busy ? "Tekshirilmoqda…" : "Yuborish"}</span>
          </button>
        </div>

        {/* 3 Smooth 1-Click Examples */}
        <div className="pt-3.5 border-t border-paxta-tiniq space-y-2.5">
          <div className="text-xs text-kulrang">Tez sinab ko'rish uchun bosing:</div>
          <div className="flex flex-wrap gap-2">
            {data.presets.slice(0, 3).map((preset) => (
              <button
                key={preset.presetId}
                type="button"
                disabled={busy}
                onClick={() =>
                  void onSendIngest({
                    senderName: preset.senderName,
                    channel: preset.channel,
                    text: preset.messageText,
                  })
                }
                className="min-h-[44px] px-4 py-2 rounded-full border border-ip hover:border-indigo bg-paxta hover:bg-indigo-och active:scale-[0.98] text-xs font-medium text-siyoh transition-colors duration-150 cursor-pointer disabled:opacity-50"
              >
                {preset.titleUz}
              </button>
            ))}
          </div>
        </div>
      </form>

      {/* Received Reports */}
      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-siyoh px-1">Oxirgi hisobotlar</h3>
        {data.recentReports.length === 0 ? (
          <div className="surface-card rounded-2xl p-6 text-center text-sm text-kulrang">
            Hali hisobot yuborilmagan. Yuqoridagi tayyor misollardan birini bosing yoki Telegram botga ovozli xabar yuboring.
          </div>
        ) : (
          data.recentReports.map((rep) => {
            const matchedOrder = data.orders.find((o) => o.id === rep.orderId);
            return (
              <article
                key={rep.id}
                className="surface-card rounded-2xl p-5 space-y-3 animate-panel-swap"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-kulrang">
                  <span className="font-semibold text-siyoh">{rep.senderName}</span>
                  <span className="tabular-nums">
                    {rep.lineId}, <span translate="no">{rep.orderId}</span>
                  </span>
                </div>

                {rep.channel === "telegram_voice" && rep.rawText.trim() && (
                  <p className="rounded-lg bg-paxta border border-ip px-3 py-2 text-xs text-kulrang leading-relaxed">
                    Ovozli xabar matni: &ldquo;{rep.rawText}&rdquo;
                  </p>
                )}

                <p className="text-[14.5px] text-siyoh leading-relaxed">{rep.parsed.summaryUz}</p>

                {matchedOrder && <SeamTrack order={matchedOrder} variant="compact" />}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-paxta-tiniq">
                  <div className="text-xs text-joyida font-medium tabular-nums">
                    Bugungi ishbay haqi:{" "}
                    <span className="font-semibold">
                      {fmtNum(rep.parsed.brigadirPieceRateEarnedUzs)} so'm
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenOrder(rep.orderId)}
                    className="min-h-[44px] inline-flex items-center gap-1 px-2 text-xs font-semibold text-indigo hover:underline cursor-pointer"
                  >
                    <span>Buyurtmani ko'rish</span>
                    <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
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
