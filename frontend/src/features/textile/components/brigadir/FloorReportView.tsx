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

interface FloorReportViewProps {
  data: DashboardData;
  telegram: TelegramStatus;
  busy: boolean;
  onSendIngest: (input: IngestInputPayload) => Promise<void>;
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
    setText("");
    setImageBase64(undefined);
    setImageName("");
    setAudioBase64(undefined);
    setAudioName("");
    await onSendIngest(payload);
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-view-enter">
      {/* Live Telegram Status Strip */}
      {telegram.botUsername && telegram.botLink && (
        <div className="surface-card rounded-2xl px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="h-2.5 w-2.5 rounded-full bg-[#165B33] animate-live-dot shrink-0" />
            <div>
              <div className="text-sm font-semibold text-[#191918]">
                @{telegram.botUsername} boti ishlayapti
              </div>
              <div className="text-xs text-[#63625C]">
                Telefondan ovoz, matn yoki daftar rasmini yuborsangiz shu yerda o'zi chiqadi
              </div>
            </div>
          </div>
          <a
            href={telegram.botLink}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#EEF6F1] hover:bg-[#DFEFE5] active:scale-[0.98] text-[#165B33] text-xs font-semibold transition-all duration-200"
          >
            <span>Telegramda ochish</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      )}

      {/* Calm Composer Card */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="surface-card rounded-2xl p-6 sm:p-7 space-y-4"
      >
        <div>
          <h2 className="text-[18px] font-semibold tracking-tight text-[#191918]">
            Bugungi sex hisoboti
          </h2>
          <p className="text-[13px] text-[#63625C] mt-1">
            Oddiy tilda yozing yoki kunlik daftar rasmini yuklang — tizim sonlarni va ish haqini o'zi sanaydi
          </p>
        </div>

        {(imageName || audioName || fileError) && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {imageName && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#EEF6F1] text-[#165B33] font-medium">
                <ImageIcon className="h-3.5 w-3.5" />
                <span className="truncate max-w-[200px]">{imageName}</span>
                <button
                  type="button"
                  onClick={() => {
                    setImageBase64(undefined);
                    setImageName("");
                  }}
                  className="cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            )}
            {audioName && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#EEF6F1] text-[#165B33] font-medium">
                <Mic className="h-3.5 w-3.5" />
                <span className="truncate max-w-[200px]">{audioName}</span>
                <button
                  type="button"
                  onClick={() => {
                    setAudioBase64(undefined);
                    setAudioName("");
                  }}
                  className="cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            )}
            {fileError && <span className="text-[#B42318]">{fileError}</span>}
          </div>
        )}

        <textarea
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
              void handleSubmit(e);
            }
          }}
          placeholder="Masalan: 3-patok NMN-2401 420 ta polo tikdik, 2 ta overlokchi kelmadi, OTK 340 ta oldi..."
          className="w-full resize-none rounded-xl border border-[#E8E6E0] bg-[#FAF9F6] focus:bg-white focus:border-[#165B33] focus:outline-none px-4 py-3.5 text-[14.5px] text-[#191918] placeholder:text-[#9A9991] transition-all duration-200"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <input
              ref={photoRef}
              type="file"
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
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E8E6E0] bg-white hover:bg-[#FAF9F6] active:scale-[0.98] text-xs font-medium text-[#63625C] hover:text-[#191918] transition-all duration-200 cursor-pointer"
            >
              <ImageIcon className="h-4 w-4" />
              <span>Daftar rasmi</span>
            </button>
            <button
              type="button"
              onClick={() => audioRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E8E6E0] bg-white hover:bg-[#FAF9F6] active:scale-[0.98] text-xs font-medium text-[#63625C] hover:text-[#191918] transition-all duration-200 cursor-pointer"
            >
              <Mic className="h-4 w-4" />
              <span>Ovoz fayli</span>
            </button>
          </div>

          <button
            type="submit"
            disabled={busy || (!text.trim() && !imageBase64 && !audioBase64)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#165B33] hover:bg-[#114828] active:scale-[0.98] text-white text-sm font-semibold transition-all duration-200 cursor-pointer disabled:opacity-45"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            <span>{busy ? "Tekshirilmoqda..." : "Yuborish"}</span>
          </button>
        </div>

        {/* 3 Smooth 1-Click Examples */}
        <div className="pt-3.5 border-t border-[#F0EFEA] space-y-2.5">
          <div className="text-xs text-[#8F8E86]">Tez sinab ko'rish uchun bosing:</div>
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
                className="px-3.5 py-2 rounded-full border border-[#E8E6E0] hover:border-[#165B33] bg-[#FAF9F6] hover:bg-[#EEF6F1] hover:-translate-y-[1px] active:scale-[0.98] text-xs font-medium text-[#191918] transition-all duration-200 cursor-pointer disabled:opacity-50"
              >
                {preset.titleUz}
              </button>
            ))}
          </div>
        </div>
      </form>

      {/* Received Reports */}
      {data.recentReports.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-[#191918] px-1">Oxirgi hisobotlar</h3>
          {data.recentReports.map((rep) => (
            <article
              key={rep.id}
              className="surface-card rounded-2xl p-5 space-y-3 animate-panel-swap"
            >
              <div className="flex items-center justify-between gap-2 text-xs text-[#8F8E86]">
                <span className="font-semibold text-[#191918]">{rep.senderName}</span>
                <span className="font-mono">
                  {rep.lineId} · {rep.orderId}
                </span>
              </div>

              <p className="text-[14.5px] text-[#191918] leading-relaxed">{rep.parsed.summaryUz}</p>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-[#F2F1EC]">
                <div className="text-xs text-[#165B33] font-medium">
                  Bugungi ishbay haqi:{" "}
                  <span className="font-mono font-semibold tabular-nums">
                    {fmtNum(rep.parsed.brigadirPieceRateEarnedUzs)} so'm
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenOrder(rep.orderId)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#165B33] hover:underline cursor-pointer"
                >
                  <span>Buyurtmani ko'rish</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
