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
import { fmtNum, type MinimalDictionary } from "../../i18n";
import type {
  DashboardData,
  IngestInputPayload,
  PageId,
  TelegramStatus,
} from "../../types";

interface BrigadirPageProps {
  t: MinimalDictionary;
  data: DashboardData;
  telegram: TelegramStatus;
  busy: boolean;
  onSendIngest: (input: IngestInputPayload) => Promise<void>;
  onNavigate: (page: PageId, orderId?: string) => void;
}

const MAX_BYTES = 5 * 1024 * 1024;

export function BrigadirPage({
  t,
  data,
  telegram,
  busy,
  onSendIngest,
  onNavigate,
}: BrigadirPageProps): React.JSX.Element {
  const [text, setText] = useState<string>("");
  const [imageBase64, setImageBase64] = useState<string | undefined>(undefined);
  const [imageName, setImageName] = useState<string>("");
  const [audioBase64, setAudioBase64] = useState<string | undefined>(undefined);
  const [audioName, setAudioName] = useState<string>("");
  const [fileError, setFileError] = useState<string>("");

  const photoInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);

  const latestReport = data.recentReports[0] ?? null;

  function readFileAsDataUrl(file: File, kind: "image" | "audio"): void {
    setFileError("");
    if (file.size > MAX_BYTES) {
      setFileError(t.brigadir.fileError);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : undefined;
      if (!result) {
        return;
      }
      if (kind === "image") {
        setImageBase64(result);
        setImageName(file.name);
      } else {
        setAudioBase64(result);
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
    <div className="space-y-5">
      {/* Quiet Live Telegram Bot Banner */}
      {telegram.botUsername && telegram.botLink && (
        <div className="surface-card rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="h-2.5 w-2.5 rounded-full bg-[#0F5132] shrink-0" />
            <div className="min-w-0">
              <span className="text-sm font-semibold text-[#111318]">
                @{telegram.botUsername}
              </span>
              <span className="text-xs text-[#5A6070] ml-2">{t.brigadir.botLiveHint}</span>
            </div>
          </div>
          <a
            href={telegram.botLink}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EEF7F2] hover:bg-[#DFEFE6] text-[#0F5132] text-xs font-medium transition"
          >
            <span>{t.openTelegram}</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Minimalist Report Stream + Multi-Format Composer */}
        <section className="lg:col-span-7 surface-card rounded-xl overflow-hidden flex flex-col min-h-[520px] max-h-[680px]">
          <div className="px-5 py-4 border-b border-[#E8E8EC]">
            <h2 className="text-sm font-semibold text-[#111318]">{t.brigadir.feedTitle}</h2>
            <p className="text-xs text-[#8A90A0] mt-0.5">{t.brigadir.feedSub}</p>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {data.recentReports.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-12 px-4">
                <p className="text-sm font-medium text-[#111318]">{t.brigadir.emptyTitle}</p>
                <p className="text-xs text-[#8A90A0] mt-1 max-w-sm">{t.brigadir.emptySub}</p>
              </div>
            ) : (
              data.recentReports.map((rep) => (
                <article
                  key={rep.id}
                  className="rounded-xl border border-[#E8E8EC] bg-[#FAFAFA] p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#111318]">{rep.senderName}</span>
                    <span className="font-mono text-[11px] text-[#8A90A0]">
                      {rep.orderId} · {rep.lineId}
                    </span>
                  </div>

                  <p className="text-[13px] text-[#374151] leading-relaxed">{rep.rawText}</p>

                  <div className="rounded-lg bg-white border border-[#E8E8EC] p-3 space-y-2">
                    <p className="text-xs text-[#111318] leading-relaxed">{rep.parsed.summaryUz}</p>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#F0F1F4] text-[11px] font-mono tabular-nums">
                      <span className="text-[#5A6070]">
                        {t.brigadir.sewVsQc}: {rep.parsed.sewnDeltaQty} / {rep.parsed.qcPassedDeltaQty}
                        {rep.parsed.defectDeltaQty > 0
                          ? ` · ${t.brigadir.defectLabel}: ${rep.parsed.defectDeltaQty}`
                          : ""}
                      </span>
                      <span className="font-semibold text-[#0F5132]">
                        {fmtNum(rep.parsed.brigadirPieceRateEarnedUzs)} {t.uzs}
                      </span>
                    </div>
                  </div>
                </article>
              ))
            )}
          </div>

          {/* Clean Composer */}
          <form onSubmit={(e) => void handleSubmit(e)} className="border-t border-[#E8E8EC] p-4 bg-white space-y-2.5">
            {(imageName || audioName || fileError) && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {imageName && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EEF7F2] text-[#0F5132]">
                    <ImageIcon className="h-3.5 w-3.5" />
                    <span className="truncate max-w-[180px]">{imageName}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setImageBase64(undefined);
                        setImageName("");
                      }}
                      aria-label={t.brigadir.removeFile}
                      className="cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}
                {audioName && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EEF7F2] text-[#0F5132]">
                    <Mic className="h-3.5 w-3.5" />
                    <span className="truncate max-w-[180px]">{audioName}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setAudioBase64(undefined);
                        setAudioName("");
                      }}
                      aria-label={t.brigadir.removeFile}
                      className="cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}
                {fileError && <span className="text-[#B42318]">{fileError}</span>}
              </div>
            )}

            <textarea
              rows={2}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                  void handleSubmit(e);
                }
              }}
              placeholder={t.brigadir.placeholder}
              className="w-full resize-none rounded-lg border border-[#E8E8EC] bg-[#FAFAFA] focus:bg-white focus:border-[#0F5132] focus:outline-none px-3.5 py-2.5 text-[13px] text-[#111318] placeholder:text-[#9AA0AE] transition"
            />

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      readFileAsDataUrl(f, "image");
                    }
                    e.target.value = "";
                  }}
                />
                <input
                  ref={audioInputRef}
                  type="file"
                  accept="audio/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      readFileAsDataUrl(f, "audio");
                    }
                    e.target.value = "";
                  }}
                />

                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#E8E8EC] bg-white hover:bg-[#F4F5F7] text-xs font-medium text-[#5A6070] hover:text-[#111318] transition cursor-pointer"
                >
                  <ImageIcon className="h-3.5 w-3.5" />
                  <span>{t.brigadir.addPhoto}</span>
                </button>
                <button
                  type="button"
                  onClick={() => audioInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#E8E8EC] bg-white hover:bg-[#F4F5F7] text-xs font-medium text-[#5A6070] hover:text-[#111318] transition cursor-pointer"
                >
                  <Mic className="h-3.5 w-3.5" />
                  <span>{t.brigadir.addAudio}</span>
                </button>
              </div>

              <button
                type="submit"
                disabled={busy || (!text.trim() && !imageBase64 && !audioBase64)}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#0F5132] hover:bg-[#0B3D26] text-white text-xs font-medium transition cursor-pointer disabled:opacity-45"
              >
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                <span>{busy ? t.brigadir.sending : t.brigadir.send}</span>
              </button>
            </div>
          </form>
        </section>

        {/* Right: 4 Plain-Uzbek 1-Click Presets + Latest Shift Receipt */}
        <div className="lg:col-span-5 space-y-5">
          <section className="surface-card rounded-xl p-5 space-y-3">
            <div>
              <h2 className="text-sm font-semibold text-[#111318]">{t.brigadir.presetsTitle}</h2>
              <p className="text-xs text-[#8A90A0] mt-0.5">{t.brigadir.presetsSub}</p>
            </div>

            <div className="space-y-2">
              {data.presets.map((preset) => (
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
                  className="w-full rounded-lg border border-[#E8E8EC] hover:border-[#0F5132] bg-white hover:bg-[#FAFAFA] p-3.5 text-left transition cursor-pointer disabled:opacity-50"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-semibold text-[#111318]">
                      {preset.titleUz}
                    </span>
                    <span className="text-[10px] font-mono text-[#8A90A0] shrink-0">
                      {preset.badge}
                    </span>
                  </div>
                  <p className="text-xs text-[#5A6070] mt-1 leading-relaxed">
                    {preset.expectedHighlightUz}
                  </p>
                </button>
              ))}
            </div>
          </section>

          {latestReport && (
            <section className="surface-card rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#111318]">
                  {t.brigadir.latestReceipt}
                </h3>
                <span className="font-mono text-xs text-[#8A90A0]">
                  {latestReport.orderId}
                </span>
              </div>

              <div className="rounded-lg bg-[#EEF7F2] border border-[#CBEAD9] p-3.5 flex items-center justify-between">
                <span className="text-xs font-medium text-[#0F5132]">
                  {t.brigadir.pieceRateLabel}
                </span>
                <span className="font-mono text-sm font-semibold text-[#0F5132] tabular-nums">
                  {fmtNum(latestReport.parsed.brigadirPieceRateEarnedUzs)} {t.uzs}
                </span>
              </div>

              <button
                type="button"
                onClick={() => onNavigate("orders", latestReport.orderId)}
                className="w-full py-2 px-3 rounded-lg border border-[#E8E8EC] hover:border-[#0F5132] bg-white text-xs font-medium text-[#111318] inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <span>{t.brigadir.solveInOrders}</span>
                <ChevronRight className="h-3.5 w-3.5 text-[#0F5132]" />
              </button>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
