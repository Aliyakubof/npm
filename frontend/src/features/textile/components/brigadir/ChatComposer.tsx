import React, { useRef, useState } from "react";
import { Camera, ImagePlus, Send, X } from "lucide-react";
import type { UiDictionary } from "../../i18n";
import type { IngestInput } from "../../types";

interface ChatComposerProps {
  t: UiDictionary;
  busy: boolean;
  onSend: (input: IngestInput) => void;
}

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

export function ChatComposer({ t, busy, onSend }: ChatComposerProps): React.JSX.Element {
  const [text, setText] = useState<string>("");
  const [image, setImage] = useState<{ name: string; dataUrl: string; base64: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState<boolean>(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  function loadFile(file: File): void {
    setError(null);
    if (!ALLOWED_TYPES.has(file.type)) {
      setError(t.brigadir.invalidFile);
      return;
    }
    if (file.size > MAX_BYTES) {
      setError(t.brigadir.fileTooLarge);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const comma = result.indexOf(",");
      setImage({
        name: file.name,
        dataUrl: result,
        base64: comma >= 0 ? result.slice(comma + 1) : result,
      });
    };
    reader.readAsDataURL(file);
  }

  function submit(e: React.FormEvent): void {
    e.preventDefault();
    const trimmed = text.trim();
    if (busy || (!trimmed && !image)) {
      return;
    }
    onSend({
      text: trimmed || `[${image?.name ?? "notebook.png"}]`,
      imageBase64: image?.base64,
      imageName: image?.name,
      imageDataUrl: image?.dataUrl,
    });
    setText("");
    setImage(null);
    setError(null);
  }

  return (
    <form onSubmit={submit} className="p-4 border-t border-[#E2E8F0] bg-white space-y-2.5">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const file = e.dataTransfer.files?.[0];
          if (file) {
            loadFile(file);
          }
        }}
        className={`rounded-lg border border-dashed px-3 py-2 flex items-center justify-between gap-2 transition ${
          dragging ? "border-[#10B981] bg-[#ECFDF5]" : "border-[#CBD5E1] bg-[#F8FAFC]"
        }`}
      >
        <input
          id="ledger-image-upload"
          name="ledger_image"
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              loadFile(file);
            }
            e.target.value = "";
          }}
        />
        {image ? (
          <div className="flex items-center justify-between w-full gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <img
                src={image.dataUrl}
                alt={image.name}
                className="h-8 w-11 rounded object-cover border border-[#E2E8F0]"
              />
              <span className="text-xs font-semibold text-slate-800 truncate">{image.name}</span>
            </div>
            <button
              type="button"
              onClick={() => setImage(null)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#991B1B] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              {t.brigadir.removeImage}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="w-full flex items-center gap-2 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            <Camera className="h-4 w-4 text-[#10B981] shrink-0" />
            <span>{t.brigadir.uploadHint}</span>
          </button>
        )}
      </div>

      {error && <p className="text-xs font-semibold text-[#991B1B]">{error}</p>}

      <div className="flex items-end gap-2">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          aria-label={t.brigadir.uploadHint}
          className="h-10 w-10 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-slate-600 hover:text-[#059669] hover:border-[#A7F3D0] flex items-center justify-center shrink-0 cursor-pointer"
        >
          <ImagePlus className="h-4 w-4" />
        </button>

        <textarea
          id="brigadir-message-input"
          name="brigadir_message"
          rows={2}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit(e);
            }
          }}
          placeholder={t.brigadir.inputPlaceholder}
          className="flex-1 rounded-lg bg-white border border-[#E2E8F0] px-3.5 py-2 text-xs sm:text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#10B981] resize-none"
        />

        <button
          type="submit"
          disabled={busy || (!text.trim() && !image)}
          className="h-10 px-4 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white font-semibold text-xs inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50 transition"
        >
          <Send className="h-3.5 w-3.5" />
          <span>{busy ? t.brigadir.sending : t.brigadir.send}</span>
        </button>
      </div>
    </form>
  );
}
