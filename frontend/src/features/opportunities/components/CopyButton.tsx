import React, { useState } from "react";
import { Check, Copy } from "lucide-react";

interface CopyButtonProps {
  text: string;
  copyLabel: string;
  copiedLabel: string;
  onCopied?: () => void;
}

export function CopyButton({
  text,
  copyLabel,
  copiedLabel,
  onCopied,
}: CopyButtonProps): React.JSX.Element {
  const [copied, setCopied] = useState<boolean>(false);

  async function handleCopy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    setCopied(true);
    onCopied?.();
    window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors duration-150 cursor-pointer shrink-0 ${
        copied
          ? "bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]"
          : "bg-white hover:bg-[#F8FAFC] border-[#E2E8F0] text-[#0F172A]"
      }`}
    >
      {copied ? (
        <Check aria-hidden="true" className="h-3.5 w-3.5 text-[#10B981]" />
      ) : (
        <Copy aria-hidden="true" className="h-3.5 w-3.5 text-[#64748B]" />
      )}
      <span>{copied ? copiedLabel : copyLabel}</span>
    </button>
  );
}
