import React, { useRef, useState } from "react";
import {
  Camera,
  ChevronRight,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  MessageSquareText,
  Mic,
  RefreshCw,
  Send,
  X,
} from "lucide-react";
import { fmtNum, type MinimalDictionary } from "../../i18n";
import type {
  DashboardData,
  IngestInputPayload,
  InputChannel,
  LanguageCode,
  TelegramStatus,
} from "../../types";
import { SeamTrack } from "../shared/SeamTrack";

interface FloorReportViewProps {
  data: DashboardData;
  lang: LanguageCode;
  dict: MinimalDictionary;
  telegram: TelegramStatus;
  busy: boolean;
  syncingTelegram: boolean;
  onSendIngest: (input: IngestInputPayload) => Promise<boolean>;
  onSyncTelegram: () => Promise<void>;
  onOpenOrder: (orderId: string) => void;
}

const MAX_BYTES = 5 * 1024 * 1024;

const FLOOR_COPY: Record<
  LanguageCode,
  {
    formTitle: string;
    formSub: string;
    syncBtn: string;
    syncingBtn: string;
    managersConnected: string;
    managersHint: string;
    voiceTranscript: string;
    liveMode: string;
    fallbackMode: string;
    channelLabels: Record<InputChannel, string>;
    sewnTag: string;
    qcTag: string;
  }
> = {
  uz: {
    formTitle: "Sexdan hisobot yuborish",
    formSub:
      "Oddiy tilda yozing, ovoz fayli yoki daftar rasmini yuklang. Tizim raqamlarni va ishbay haqini o'zi hisoblaydi.",
    syncBtn: "Botni tekshirish",
    syncingBtn: "Tekshirilmoqda…",
    managersConnected: "ta rahbar ulangan",
    managersHint:
      "Telefondan ovoz, matn yoki daftar rasmini yuboring. Rahbar xabarlari uchun botga /menejer yozing.",
    voiceTranscript: "Ovozli xabar matni",
    liveMode: "AI jonli",
    fallbackMode: "Tezkor zaxira",
    channelLabels: {
      telegram_voice: "Ovozli xabar",
      telegram_text: "Matnli xabar",
      ledger_photo: "Daftar rasmi",
    },
    sewnTag: "Tikildi",
    qcTag: "OTK",
  },
  ru: {
    formTitle: "Отправить отчёт из цеха",
    formSub:
      "Напишите обычными словами, загрузите голосовое или фото тетради. Система сама посчитает сдельную оплату.",
    syncBtn: "Проверить бот",
    syncingBtn: "Проверка…",
    managersConnected: "руков. подключено",
    managersHint:
      "Отправьте голос, текст или фото тетради с телефона. Для уведомлений руководителю напишите /menejer.",
    voiceTranscript: "Текст голосового",
    liveMode: "AI онлайн",
    fallbackMode: "Быстрый резерв",
    channelLabels: {
      telegram_voice: "Голосовое",
      telegram_text: "Текст",
      ledger_photo: "Фото тетради",
    },
    sewnTag: "Пошито",
    qcTag: "ОТК",
  },
  en: {
    formTitle: "Submit floor shift report",
    formSub:
      "Type plain shop-floor notes or upload a ledger photo/voice clip. Pay and discrepancies calculate automatically.",
    syncBtn: "Sync bot",
    syncingBtn: "Syncing…",
    managersConnected: "managers connected",
    managersHint:
      "Send voice, text, or a ledger photo from your phone. Send /menejer to receive manager alerts.",
    voiceTranscript: "Voice transcript",
    liveMode: "Live AI",
    fallbackMode: "Fast fallback",
    channelLabels: {
      telegram_voice: "Voice clip",
      telegram_text: "Text message",
      ledger_photo: "Ledger photo",
    },
    sewnTag: "Sewn",
    qcTag: "QC",
  },
};

export function FloorReportView({
  data,
  lang,
  dict,
  telegram,
  busy,
  syncingTelegram,
  onSendIngest,
  onSyncTelegram,
  onOpenOrder,
}: FloorReportViewProps): React.JSX.Element {
  const copy = FLOOR_COPY[lang];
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
      setFileError(dict.brigadir.fileError);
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
    <div className="space-y-6">
      {/* 1. Radiant Live Telegram Status + Sync Banner */}
      {telegram.botUsername && telegram.botLink && (
        <section className="bright-card rounded-2xl px-5 py-4 bg-gradient-to-r from-moviy-och via-mato to-joyida-och/70 flex flex-wrap items-center justify-between gap-4 animate-card-rise">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <span
              aria-hidden="true"
              className="mt-1.5 h-3 w-3 rounded-full bg-joyida animate-live-dot shrink-0"
            />
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-siyoh">
                  <span translate="no">@{telegram.botUsername}</span>
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-joyida-och border border-joyida-chegara text-[11px] font-bold text-joyida">
                  {dict.liveSync}
                </span>
                {telegram.managerChatCount > 0 && (
                  <span className="px-2.5 py-0.5 rounded-full bg-brend-och border border-brend-chegara text-[11px] font-bold text-brend tabular-nums">
                    {telegram.managerChatCount} {copy.managersConnected}
                  </span>
                )}
              </div>
              <p className="text-xs text-kulrang leading-relaxed">{copy.managersHint}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={syncingTelegram}
              onClick={() => void onSyncTelegram()}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-ip bg-mato hover:bg-brend-och text-xs font-semibold text-siyoh transition-colors duration-150 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                aria-hidden="true"
                className={`h-3.5 w-3.5 text-brend ${syncingTelegram ? "animate-spin" : ""}`}
              />
              <span>{syncingTelegram ? copy.syncingBtn : copy.syncBtn}</span>
            </button>

            <a
              href={telegram.botLink}
              target="_blank"
              rel="noreferrer"
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-moviy hover:bg-sky-700 active:scale-[0.98] text-white text-xs font-bold shadow-xs transition-[background-color,transform] duration-150"
            >
              <span>{dict.openTelegram}</span>
              <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
            </a>
          </div>
        </section>
      )}

      {/* 2. Two-Column Floor Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Composer + 4 Vivid Preset Scenarios */}
        <div className="lg:col-span-6 space-y-5 animate-card-rise">
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="bright-card rounded-2xl p-5 sm:p-6 space-y-4"
          >
            <div>
              <h2 className="text-[18px] font-bold tracking-tight text-siyoh">
                {copy.formTitle}
              </h2>
              <p className="text-[13px] text-kulrang mt-1 leading-relaxed">{copy.formSub}</p>
            </div>

            {(imageName || audioName || fileError) && (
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
                    <span className="truncate max-w-[150px]">{imageName}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setImageBase64(undefined);
                        setImageName("");
                      }}
                      aria-label={dict.brigadir.removeFile}
                      className="min-h-[36px] min-w-[36px] rounded-lg hover:bg-brend-chegara/50 inline-flex items-center justify-center transition-colors duration-150 cursor-pointer"
                    >
                      <X aria-hidden="true" className="h-4 w-4" />
                    </button>
                  </div>
                )}

                {audioName && (
                  <span className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1.5 rounded-xl bg-moviy-och border border-moviy-chegara text-moviy font-semibold">
                    <Mic aria-hidden="true" className="h-3.5 w-3.5" />
                    <span className="truncate max-w-[180px]">{audioName}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setAudioBase64(undefined);
                        setAudioName("");
                      }}
                      aria-label={dict.brigadir.removeFile}
                      className="min-h-[34px] min-w-[34px] rounded-lg hover:bg-moviy-chegara/50 inline-flex items-center justify-center transition-colors duration-150 cursor-pointer"
                    >
                      <X aria-hidden="true" className="h-3.5 w-3.5" />
                    </button>
                  </span>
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
                {copy.formTitle}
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
                placeholder={dict.brigadir.placeholder}
                className="w-full resize-none rounded-xl border border-ip bg-osmon/65 focus:bg-mato focus:border-brend px-4 py-3.5 text-[14.5px] text-siyoh placeholder:text-kulrang-och transition-colors duration-150"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={photoRef}
                  type="file"
                  aria-label={dict.brigadir.addPhoto}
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
                  aria-label={dict.brigadir.addAudio}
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
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-ip bg-mato hover:bg-brend-och hover:border-brend-chegara active:scale-[0.98] text-xs font-semibold text-siyoh transition-colors duration-150 cursor-pointer"
                >
                  <ImageIcon aria-hidden="true" className="h-4 w-4 text-brend" />
                  <span>{dict.brigadir.addPhoto}</span>
                </button>
                <button
                  type="button"
                  onClick={() => audioRef.current?.click()}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-ip bg-mato hover:bg-moviy-och hover:border-moviy-chegara active:scale-[0.98] text-xs font-semibold text-siyoh transition-colors duration-150 cursor-pointer"
                >
                  <Mic aria-hidden="true" className="h-4 w-4 text-moviy" />
                  <span>{dict.brigadir.addAudio}</span>
                </button>
              </div>

              <button
                type="submit"
                disabled={busy || (!text.trim() && !imageBase64 && !audioBase64)}
                className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-brend to-brend-indigo hover:from-brend-chuqur hover:to-brend active:scale-[0.98] text-white text-sm font-bold shadow-sm transition-[background-color,transform,opacity] duration-150 cursor-pointer disabled:opacity-45"
              >
                {busy ? (
                  <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                ) : (
                  <Send aria-hidden="true" className="h-4 w-4" />
                )}
                <span>{busy ? dict.brigadir.sending : dict.brigadir.send}</span>
              </button>
            </div>
          </form>

          {/* All 4 Real Namangan Scenarios (1-Click Demo Cards) */}
          <section className="bright-card rounded-2xl p-5 space-y-3">
            <div>
              <h3 className="text-sm font-bold text-siyoh">{dict.brigadir.presetsTitle}</h3>
              <p className="text-xs text-kulrang mt-0.5">{dict.brigadir.presetsSub}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
                  className="rounded-xl border border-ip hover:border-brend bg-osmon/65 hover:bg-brend-och active:scale-[0.98] p-3.5 text-left transition-colors duration-150 cursor-pointer disabled:opacity-50 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-brend-och border border-brend-chegara text-[10.5px] font-bold text-brend">
                      {preset.badge}
                    </span>
                    <Send aria-hidden="true" className="h-3.5 w-3.5 text-brend" />
                  </div>
                  <div className="text-[13.5px] font-bold text-siyoh leading-snug">
                    {preset.titleUz}
                  </div>
                  <div className="text-[11.5px] text-kulrang leading-snug">
                    {preset.expectedHighlightUz}
                  </div>
                </button>
              ))}
            </div>
          </section>
        </div>

        {/* Right: Live Incoming Reports Activity Feed */}
        <section className="lg:col-span-6 space-y-3 animate-card-rise">
          <div className="px-1">
            <h3 className="text-[16px] font-bold text-siyoh">{dict.brigadir.feedTitle}</h3>
            <p className="text-xs text-kulrang mt-0.5">{dict.brigadir.feedSub}</p>
          </div>

          {data.recentReports.length === 0 ? (
            <div className="bright-card rounded-2xl p-8 text-center space-y-2">
              <div className="text-sm font-bold text-siyoh">{dict.brigadir.emptyTitle}</div>
              <p className="text-xs text-kulrang max-w-sm mx-auto leading-relaxed">
                {dict.brigadir.emptySub}
              </p>
            </div>
          ) : (
            data.recentReports.map((rep) => {
              const matchedOrder = data.orders.find((o) => o.id === rep.orderId);
              const ChannelIcon =
                rep.channel === "telegram_voice"
                  ? Mic
                  : rep.channel === "ledger_photo"
                    ? Camera
                    : MessageSquareText;

              return (
                <article
                  key={rep.id}
                  className="bright-card rounded-2xl p-5 space-y-3 animate-panel-swap"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        aria-hidden="true"
                        className="h-7 w-7 rounded-lg bg-brend-och text-brend flex items-center justify-center shrink-0"
                      >
                        <ChannelIcon className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-siyoh truncate">
                          {rep.senderName}
                        </div>
                        <div className="text-[11px] text-kulrang tabular-nums">
                          {copy.channelLabels[rep.channel]}, {rep.lineId},{" "}
                          <span translate="no">{rep.orderId}</span>
                        </div>
                      </div>
                    </div>

                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                        rep.sourceMode === "live-api"
                          ? "bg-joyida-och text-joyida border-joyida-chegara"
                          : "bg-diqqat-och text-diqqat border-diqqat-chegara"
                      }`}
                    >
                      {rep.sourceMode === "live-api" ? copy.liveMode : copy.fallbackMode}
                    </span>
                  </div>

                  {rep.channel === "telegram_voice" && rep.rawText.trim() && (
                    <div className="rounded-xl bg-moviy-och/70 border border-moviy-chegara px-3.5 py-2.5 text-xs text-siyoh leading-relaxed">
                      <span className="font-bold text-moviy">{copy.voiceTranscript}: </span>
                      &ldquo;{rep.rawText}&rdquo;
                    </div>
                  )}

                  <p className="text-[14px] font-medium text-siyoh leading-relaxed">
                    {rep.parsed.summaryUz}
                  </p>

                  {/* Parsed Stage Telemetry & Detected Jargon Tags */}
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums">
                    <span className="px-2 py-0.5 rounded-md bg-osmon-chuqur text-siyoh font-semibold">
                      {copy.sewnTag}: {rep.parsed.sewnDeltaQty} {dict.pcs}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-osmon-chuqur text-siyoh font-semibold">
                      {copy.qcTag}: {rep.parsed.qcPassedDeltaQty} {dict.pcs}
                    </span>
                    {rep.parsed.defectDeltaQty > 0 && (
                      <span className="px-2 py-0.5 rounded-md bg-xavf-och text-xavf font-bold">
                        {dict.brigadir.defectLabel}: {rep.parsed.defectDeltaQty} {dict.pcs}
                      </span>
                    )}
                    {rep.parsed.detectedJargonTerms.slice(0, 4).map((kw) => (
                      <span
                        key={kw}
                        className="px-2 py-0.5 rounded-md bg-brend-och text-brend font-medium"
                      >
                        #{kw}
                      </span>
                    ))}
                  </div>

                  {matchedOrder && <SeamTrack order={matchedOrder} variant="compact" />}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-ip">
                    <div className="px-3 py-1 rounded-lg bg-joyida-och border border-joyida-chegara text-xs text-joyida font-semibold tabular-nums">
                      {dict.brigadir.pieceRateLabel}:{" "}
                      <span className="font-bold">
                        {fmtNum(rep.parsed.brigadirPieceRateEarnedUzs)} {dict.uzs}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenOrder(rep.orderId)}
                      className="min-h-[44px] inline-flex items-center gap-1 px-2 text-xs font-bold text-brend hover:underline cursor-pointer"
                    >
                      <span>{dict.brigadir.solveInOrders}</span>
                      <ChevronRight aria-hidden="true" className="h-4 w-4" />
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </section>
      </div>
    </div>
  );
}
