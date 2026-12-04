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
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Live Telegram Connection Pill */}
      {telegram.botUsername && telegram.botLink && (
        <div className="surface-card rounded-2xl px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="h-2.5 w-2.5 rounded-full bg-[#0F5132]" />
            <div>
              <div className="text-sm font-semibold text-[#111318]">
                @{telegram.botUsername} boti ishlayapti
              </div>
              <div className="text-xs text-[#6B7280]">
                Telefondan ovoz, matn yoki daftar rasmini yuborsangiz shu yerda o'zi chiqadi
              </div>
            </div>
          </div>
          <a
            href={telegram.botLink}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#EEF7F2] hover:bg-[#DFEFE6] text-[#0F5132] text-xs font-medium transition"
          >
            <span>Telegramda ochish</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      )}

      {/* One Simple Composer Card */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="surface-card rounded-2xl p-6 space-y-4"
      >
        <div>
          <h2 className="text-base font-semibold text-[#111318]">Bugungi sex hisoboti</h2>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Oddiy tilda yozing yoki kunlik daftar rasmini yuklang — tizim sonlarni va ish haqini o'zi sanaydi
          </p>
        </div>

        {(imageName || audioName || fileError) && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {imageName && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#EEF7F2] text-[#0F5132]">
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
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#EEF7F2] text-[#0F5132]">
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
          className="w-full resize-none rounded-xl border border-[#E8E8EC] bg-[#FAFAFA] focus:bg-white focus:border-[#0F5132] focus:outline-none px-4 py-3 text-sm text-[#111318] placeholder:text-[#9AA0AE] transition"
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
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E8E8EC] bg-white hover:bg-[#F4F5F7] text-xs font-medium text-[#5A6070] hover:text-[#111318] transition cursor-pointer"
            >
              <ImageIcon className="h-4 w-4" />
              <span>Daftar rasmi</span>
            </button>
            <button
              type="button"
              onClick={() => audioRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E8E8EC] bg-white hover:bg-[#F4F5F7] text-xs font-medium text-[#5A6070] hover:text-[#111318] transition cursor-pointer"
            >
              <Mic className="h-4 w-4" />
              <span>Ovoz fayli</span>
            </button>
          </div>

          <button
            type="submit"
            disabled={busy || (!text.trim() && !imageBase64 && !audioBase64)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F5132] hover:bg-[#0B3D26] text-white text-sm font-medium transition cursor-pointer disabled:opacity-45"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            <span>{busy ? "Tekshirilmoqda..." : "Yuborish"}</span>
          </button>
        </div>

        {/* 3 Simple 1-Click Examples */}
        <div className="pt-3 border-t border-[#F0F1F4] space-y-2">
          <div className="text-xs text-[#8A90A0]">Tez sinab ko'rish uchun bosing:</div>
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
                className="px-3 py-1.5 rounded-full border border-[#E8E8EC] hover:border-[#0F5132] bg-[#FAFAFA] hover:bg-[#EEF7F2] text-xs font-medium text-[#111318] transition cursor-pointer disabled:opacity-50"
              >
                {preset.titleUz}
              </button>
            ))}
          </div>
        </div>
      </form>

      {/* Clean List of Received Reports */}
      {data.recentReports.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-[#111318] px-1">Oxirgi hisobotlar</h3>
          {data.recentReports.map((rep) => (
            <article key={rep.id} className="surface-card rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs text-[#8A90A0]">
                <span className="font-semibold text-[#111318]">{rep.senderName}</span>
                <span>
                  {rep.lineId} · {rep.orderId}
                </span>
              </div>

              <p className="text-sm text-[#111318] leading-relaxed">{rep.parsed.summaryUz}</p>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#F2F3F6]">
                <div className="text-xs text-[#0F5132] font-medium">
                  Bugungi ishbay haqi:{" "}
                  <span className="font-mono font-semibold tabular-nums">
                    {fmtNum(rep.parsed.brigadirPieceRateEarnedUzs)} so'm
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenOrder(rep.orderId)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#0F5132] hover:underline cursor-pointer"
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
