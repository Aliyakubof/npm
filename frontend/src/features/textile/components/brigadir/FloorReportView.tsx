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
  defaultSenderName: string;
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
  defaultSenderName,
  busy,
  syncingTelegram,
  onSendIngest,
  onSyncTelegram,
  onOpenOrder,
}: FloorReportViewProps): React.JSX.Element {
  const [senderName, setSenderName] = useState<string>(defaultSenderName || "Brigadir");
  const [orderIdHint, setOrderIdHint] = useState<string>("");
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
      senderName: senderName.trim() || "Brigadir",
      orderIdHint: orderIdHint || undefined,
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
    <div className="max-w-4xl mx-auto space-y-5">
      {telegram.botUsername && telegram.botLink && (
        <section className="sheet rounded-lg px-5 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-joyida" />
              <span translate="no" className="text-sm font-bold text-siyoh">
                @{telegram.botUsername}
              </span>
              {telegram.managerChatCount > 0 && (
                <span className="px-2 py-0.5 rounded-md bg-brend-och border border-brend-chegara text-[11px] font-semibold text-brend tabular-nums">
                  {telegram.managerChatCount} ta menejer ulangan
                </span>
              )}
            </div>
            <p className="text-xs text-kulrang leading-relaxed">
              Sehdan Telegramga yuborilgan matn yoki daftar rasmi bazaga, ushbu ekranga va
              bog&apos;langan menejerlarga darhol tushadi.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={syncingTelegram}
              onClick={() => void onSyncTelegram()}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-ip bg-mato hover:bg-osmon text-xs font-semibold text-siyoh transition-colors duration-150 cursor-pointer disabled:opacity-50"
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
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-brend hover:bg-brend-chuqur text-white text-xs font-semibold transition-colors duration-150"
            >
              <span>Telegramda ochish</span>
              <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
            </a>
          </div>
        </section>
      )}

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="sheet rounded-lg p-5 sm:p-6 space-y-4"
      >
        <div>
          <h2 className="text-[17px] font-bold text-siyoh">Sehdan yangi xabar kiritish</h2>
          <p className="text-xs text-kulrang mt-0.5">
            Haqiqiy smena hisobotini kiriting yoki daftar rasmini yuklang.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor="floor-sender" className="text-xs font-semibold text-siyoh">
              Kim yubordi
            </label>
            <input
              id="floor-sender"
              type="text"
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              placeholder="Brigadir ismi"
              className="w-full min-h-[38px] rounded-md border border-ip bg-osmon/50 focus:bg-mato focus:border-brend px-3 text-sm text-siyoh"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="floor-order-select" className="text-xs font-semibold text-siyoh">
              Buyurtmaga biriktirish (ixtiyoriy)
            </label>
            <select
              id="floor-order-select"
              value={orderIdHint}
              onChange={(e) => setOrderIdHint(e.target.value)}
              className="w-full min-h-[38px] rounded-md border border-ip bg-osmon/50 focus:bg-mato focus:border-brend px-3 text-sm text-siyoh"
            >
              <option value="">Matndan avtomatik aniqlash</option>
              {data.orders.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.id} — {o.productName} ({o.lineId})
                </option>
              ))}
            </select>
          </div>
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
                  aria-label="Rasmni olib tashlash"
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
            placeholder="Masalan: 1-patok bugun 320 ta tikildi, OTK 305 ta oldi, 10 ta brak…"
            className="w-full resize-none rounded-lg border border-ip bg-osmon/50 focus:bg-mato focus:border-brend px-3.5 py-3 text-[14px] text-siyoh placeholder:text-kulrang-och transition-colors duration-150"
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
              className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 rounded-md border border-ip bg-mato hover:bg-osmon text-xs font-semibold text-siyoh transition-colors duration-150 cursor-pointer"
            >
              <ImageIcon aria-hidden="true" className="h-4 w-4 text-brend" />
              <span>Daftar rasmi</span>
            </button>
          </div>

          <button
            type="submit"
            disabled={busy || (!text.trim() && !imageBase64)}
            className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2 rounded-md bg-brend hover:bg-brend-chuqur active:translate-y-px text-white text-sm font-semibold transition-[background-color,transform,opacity] duration-150 cursor-pointer disabled:opacity-45"
          >
            {busy ? (
              <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
            ) : (
              <Send aria-hidden="true" className="h-4 w-4" />
            )}
            <span>{busy ? "Tekshirilmoqda…" : "Yuborish"}</span>
          </button>
        </div>
      </form>

      <section className="sheet rounded-lg overflow-hidden">
        <div className="px-5 py-3 border-b border-ip bg-osmon/60">
          <h3 className="text-sm font-bold text-siyoh">Oxirgi haqiqiy xabarlar</h3>
        </div>

        {data.recentReports.length === 0 ? (
          <div className="p-8 text-center text-sm text-kulrang">
            Hali sehdan xabar kelmagan. Yuqoridan yuboring yoki{" "}
            {telegram.botUsername ? (
              <span translate="no" className="font-semibold text-siyoh">
                @{telegram.botUsername}
              </span>
            ) : (
              "Telegram bot"
            )}{" "}
            orqali xabar yozing.
          </div>
        ) : (
          <div className="divide-y divide-ip">
            {data.recentReports.map((rep) => {
              const matchedOrder = data.orders.find((o) => o.id === rep.orderId);
              return (
                <article key={rep.id} className="p-5 space-y-3 animate-panel-swap">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-kulrang">
                    <span className="font-semibold text-siyoh">{rep.senderName}</span>
                    <span className="tabular-nums">
                      {rep.lineId}
                      {rep.orderId !== "BIRIKTIRILMAGAN" ? (
                        <>
                          , <span translate="no">{rep.orderId}</span>
                        </>
                      ) : (
                        <span className="ml-2 px-1.5 py-0.5 rounded bg-osmon border border-ip text-[11px]">
                          Buyurtma biriktirilmagan
                        </span>
                      )}
                    </span>
                  </div>

                  {rep.rawText.trim() && (
                    <p className="rounded-md bg-osmon border border-ip px-3 py-2 text-xs text-kulrang leading-relaxed">
                      &ldquo;{rep.rawText}&rdquo;
                    </p>
                  )}

                  <p className="text-[14px] text-siyoh leading-relaxed">{rep.parsed.summaryUz}</p>

                  {matchedOrder && <SeamTrack order={matchedOrder} variant="compact" />}

                  {(rep.parsed.brigadirPieceRateEarnedUzs > 0 || matchedOrder) && (
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      {rep.parsed.brigadirPieceRateEarnedUzs > 0 ? (
                        <span className="text-xs font-semibold text-joyida tabular-nums">
                          Ishbay haqi: {fmtNum(rep.parsed.brigadirPieceRateEarnedUzs)} so&apos;m
                        </span>
                      ) : (
                        <span />
                      )}
                      {matchedOrder && (
                        <button
                          type="button"
                          onClick={() => onOpenOrder(rep.orderId)}
                          className="min-h-[38px] inline-flex items-center gap-1 px-2 text-xs font-semibold text-brend hover:underline cursor-pointer"
                        >
                          <span>Buyurtmani ko&apos;rish</span>
                          <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
