import React, { useState } from "react";
import { AlertCircle, ExternalLink, KeyRound, Loader2, Lock, Send } from "lucide-react";
import { loginWithPassword, loginWithTelegramCode } from "../api";
import type { AuthStatus } from "../types";

interface LoginViewProps {
  status: AuthStatus;
  onAuthenticated: (next: AuthStatus) => void;
}

type LoginMode = "password" | "telegram";

export function LoginView({ status, onAuthenticated }: LoginViewProps): React.JSX.Element {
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
      setError(err instanceof Error ? err.message : "Kirishda xatolik yuz berdi.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10 bg-osmon">
      <div className="w-full max-w-md space-y-5">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="h-9 w-9 rounded-lg bg-brend text-white flex items-center justify-center shrink-0"
          >
            <svg width="18" height="18" viewBox="0 0 16 16" fill="none">
              <path d="M2.5 5h11v1.8H9.1V13H6.9V6.8H2.5V5z" fill="currentColor" />
            </svg>
          </span>
          <div>
            <h1 translate="no" className="text-[18px] font-bold tracking-tight text-siyoh leading-tight">
              Tekstil Yordamchi
            </h1>
            <p className="text-xs text-kulrang">Rahbar va menejerlar boshqaruv paneli</p>
          </div>
        </div>

        <div className="sheet rounded-xl overflow-hidden">
          {/* Login Mode Switcher */}
          <div className="grid grid-cols-2 border-b border-ip bg-osmon/60">
            <button
              type="button"
              onClick={() => {
                setMode("password");
                setError("");
              }}
              className={`min-h-[46px] px-3 text-xs font-semibold border-b-2 transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                mode === "password"
                  ? "border-brend text-brend bg-mato"
                  : "border-transparent text-kulrang hover:text-siyoh"
              }`}
            >
              <Lock aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Parol bilan</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("telegram");
                setError("");
              }}
              className={`min-h-[46px] px-3 text-xs font-semibold border-b-2 transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                mode === "telegram"
                  ? "border-brend text-brend bg-mato"
                  : "border-transparent text-kulrang hover:text-siyoh"
              }`}
            >
              <Send aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Telegram kod</span>
            </button>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-4">
            {!status.authConfigured && (
              <div
                role="alert"
                className="rounded-lg border border-diqqat-chegara bg-diqqat-och px-3.5 py-2.5 text-xs text-diqqat leading-relaxed"
              >
                <span className="font-semibold">Diqqat:</span> Serverning <code>.env</code> faylida{" "}
                <code>ADMIN_USERNAME</code> va <code>ADMIN_PASSWORD</code> kiritilmagan.
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-xavf-chegara bg-xavf-och px-3.5 py-2.5 text-xs font-medium text-xavf flex items-start gap-2"
              >
                <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {mode === "password" ? (
              <>
                <div className="space-y-1.5">
                  <label htmlFor="login-username" className="block text-xs font-semibold text-siyoh">
                    Login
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
                    className="w-full min-h-[42px] rounded-lg border border-ip bg-osmon/50 focus:bg-mato focus:border-brend px-3.5 text-sm text-siyoh"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="login-password" className="block text-xs font-semibold text-siyoh">
                    Parol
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
                    className="w-full min-h-[42px] rounded-lg border border-ip bg-osmon/50 focus:bg-mato focus:border-brend px-3.5 text-sm text-siyoh"
                  />
                </div>
              </>
            ) : (
              <div className="space-y-3">
                <div className="rounded-lg bg-osmon border border-ip px-3.5 py-3 text-xs text-kulrang leading-relaxed space-y-1.5">
                  <p>
                    Bog&apos;langan menejer Telegramda{" "}
                    {status.botUsername ? (
                      <span translate="no" className="font-semibold text-siyoh">
                        @{status.botUsername}
                      </span>
                    ) : (
                      "bot"
                    )}{" "}
                    ga <code className="font-semibold text-siyoh">/kirish</code> yuborsa, 6 xonali
                    bir martalik kod beradi.
                  </p>
                  {status.botLink && (
                    <a
                      href={status.botLink}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-brend hover:underline"
                    >
                      <span>Telegram botni ochish</span>
                      <ExternalLink aria-hidden="true" className="h-3 w-3" />
                    </a>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="login-otp" className="block text-xs font-semibold text-siyoh">
                    6 xonali kod
                  </label>
                  <div className="relative">
                    <KeyRound
                      aria-hidden="true"
                      className="h-4 w-4 text-kulrang-och absolute left-3.5 top-1/2 -translate-y-1/2"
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
                      className="w-full min-h-[44px] rounded-lg border border-ip bg-osmon/50 focus:bg-mato focus:border-brend pl-10 pr-3.5 text-base font-semibold tracking-[0.25em] tabular-nums text-siyoh"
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
              className="w-full min-h-[44px] rounded-lg bg-brend hover:bg-brend-chuqur active:translate-y-px text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-[background-color,transform,opacity] duration-150 cursor-pointer disabled:opacity-45"
            >
              {submitting && <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />}
              <span>{submitting ? "Tekshirilmoqda…" : "Kirish"}</span>
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-kulrang">
          Menejer Telegramini ulash uchun avval parol bilan kirib, Sozlamalar bo&apos;limini oching.
        </p>
      </div>
    </div>
  );
}
