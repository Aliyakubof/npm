import React, { useState } from "react";
import { AlertCircle, ExternalLink, KeyRound, Loader2, Lock, Send } from "lucide-react";
import { useLanguage } from "../../../context/LanguageContext";
import type { Lang } from "../../../i18n/translations";
import { loginWithPassword, loginWithTelegramCode } from "../api";
import type { AuthStatus } from "../types";

interface LoginViewProps {
  status: AuthStatus;
  onAuthenticated: (next: AuthStatus) => void;
}

type LoginMode = "password" | "telegram";

const LANG_OPTIONS: ReadonlyArray<{ code: Lang; label: string }> = [
  { code: "uz", label: "UZ" },
  { code: "ru", label: "RU" },
  { code: "en", label: "EN" },
];

export function LoginView({ status, onAuthenticated }: LoginViewProps): React.JSX.Element {
  const { lang, setLang, t, tr } = useLanguage();
  const [mode, setMode] = useState<LoginMode>("password");
  const [username, setUsername] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [otpCode, setOtpCode] = useState<string>("");
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string>("");

  async function handleSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (submitting) {
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      const next =
        mode === "password"
          ? await loginWithPassword(username.trim(), password)
          : await loginWithTelegramCode(otpCode.trim());
      onAuthenticated(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.auth.genericError);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 sm:px-6 py-6 sm:py-10 bg-osmon">
      <div className="w-full max-w-md space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
            <img
              src="/logo.png?v=2"
              alt={t.appName}
              width={40}
              height={40}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg border border-[#E2E8F0] bg-white object-contain p-0.5 shrink-0"
            />
            <div className="min-w-0">
              <h1 className="text-[16px] sm:text-[17px] font-semibold tracking-tight text-[#0F172A] leading-tight truncate">
                {t.appName}
              </h1>
              <p className="text-xs text-[#64748B] truncate">{t.auth.subtitle}</p>
            </div>
          </div>

          <div
            role="group"
            aria-label="Language"
            className="bg-white p-1 rounded-xl border border-[#E2E8F0] flex items-center gap-0.5 shrink-0"
          >
            {LANG_OPTIONS.map((opt) => {
              const isActive = lang === opt.code;
              return (
                <button
                  key={opt.code}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setLang(opt.code)}
                  className={`font-medium text-[11px] sm:text-xs px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-lg cursor-pointer transition-colors duration-150 ${
                    isActive
                      ? "bg-[#10B981] text-white shadow-xs"
                      : "text-[#64748B] hover:text-[#0F172A]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-xs overflow-hidden">
          {/* Login Mode Switcher */}
          <div className="grid grid-cols-2 border-b border-[#E2E8F0] bg-[#F8FAFC] p-1 gap-1">
            <button
              type="button"
              onClick={() => {
                setMode("password");
                setError("");
              }}
              className={`min-h-[42px] px-2 sm:px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 text-center leading-tight ${
                mode === "password"
                  ? "bg-[#10B981] text-white shadow-xs"
                  : "text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              <Lock aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
              <span>{t.auth.passwordTab}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("telegram");
                setError("");
              }}
              className={`min-h-[42px] px-2 sm:px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 text-center leading-tight ${
                mode === "telegram"
                  ? "bg-[#10B981] text-white shadow-xs"
                  : "text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              <Send aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
              <span>{t.auth.telegramTab}</span>
            </button>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="p-4 sm:p-6 space-y-4">
            {status.backendUnavailable && (
              <div
                role="alert"
                className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#B91C1C] leading-relaxed"
              >
                <span className="font-semibold">{t.auth.envWarningPrefix}</span>{" "}
                {t.connectError} (8000)
              </div>
            )}

            {!status.backendUnavailable && !status.authConfigured && (
              <div
                role="alert"
                className="rounded-lg border border-diqqat-chegara bg-diqqat-och px-3.5 py-2.5 text-xs text-diqqat leading-relaxed"
              >
                <span className="font-semibold">{t.auth.envWarningPrefix}</span>{" "}
                {t.auth.envWarningBody}
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#B91C1C] flex items-start gap-2"
              >
                <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{tr(error)}</span>
              </div>
            )}

            {mode === "password" ? (
              <>
                <div className="space-y-1.5">
                  <label htmlFor="login-username" className="block text-xs font-semibold text-[#0F172A]">
                    {t.auth.usernameLabel}
                  </label>
                  <input
                    id="login-username"
                    name="username"
                    type="text"
                    autoComplete="username"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="admin"
                    className="w-full min-h-[42px] rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] focus:bg-white focus:border-[#10B981] focus:ring-2 focus:ring-[#10B981]/20 outline-none px-3.5 text-base sm:text-sm text-[#0F172A]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="login-password" className="block text-xs font-semibold text-[#0F172A]">
                    {t.auth.passwordLabel}
                  </label>
                  <input
                    id="login-password"
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full min-h-[42px] rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] focus:bg-white focus:border-[#10B981] focus:ring-2 focus:ring-[#10B981]/20 outline-none px-3.5 text-base sm:text-sm text-[#0F172A]"
                  />
                </div>
              </>
            ) : (
              <div className="space-y-3">
                <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] px-3.5 py-3 text-xs text-[#64748B] leading-relaxed space-y-1.5">
                  <p>
                    {t.auth.telegramHintPrefix}{" "}
                    {status.botUsername ? (
                      <span translate="no" className="font-semibold text-[#0F172A]">
                        @{status.botUsername}
                      </span>
                    ) : (
                      "bot"
                    )}
                    {t.auth.telegramHintMiddle}{" "}
                    <code className="font-semibold text-[#0F172A]">/kirish</code>{" "}
                    {t.auth.telegramHintSuffix}
                  </p>
                  {status.botLink && (
                    <a
                      href={status.botLink}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#059669] hover:underline"
                    >
                      <span>{t.auth.openBot}</span>
                      <ExternalLink aria-hidden="true" className="h-3 w-3" />
                    </a>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="login-otp" className="block text-xs font-semibold text-[#0F172A]">
                    {t.auth.otpLabel}
                  </label>
                  <div className="relative">
                    <KeyRound
                      aria-hidden="true"
                      className="h-4 w-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2"
                    />
                    <input
                      id="login-otp"
                      name="otp"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      required
                      maxLength={8}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/[^\d\s-]/g, ""))}
                      placeholder="123456"
                      className="w-full min-h-[44px] rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] focus:bg-white focus:border-[#10B981] focus:ring-2 focus:ring-[#10B981]/20 outline-none pl-10 pr-3.5 text-base font-semibold tracking-[0.25em] tabular-nums text-[#0F172A]"
                    />
                  </div>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={
                submitting ||
                (mode === "password" ? !username.trim() || !password : otpCode.replace(/\D/g, "").length !== 6)
              }
              className="w-full min-h-[44px] rounded-lg bg-[#10B981] hover:bg-[#059669] active:translate-y-px text-white text-sm font-medium shadow-xs inline-flex items-center justify-center gap-2 transition-[background-color,transform,opacity] duration-150 cursor-pointer disabled:opacity-45"
            >
              {submitting && <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />}
              <span>{submitting ? t.auth.verifying : t.auth.signIn}</span>
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-[#64748B]">{t.auth.footerHint}</p>
      </div>
    </div>
  );
}
