import React, { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, Send } from "lucide-react";
import { useLanguage } from "../../../context/LanguageContext";
import type { Lang } from "../../../i18n/translations";
import { fetchFactoryProfile, submitCandidateApplication } from "../api";
import type { CandidateRecord, FactoryProfile } from "../types";

const LANG_OPTIONS: ReadonlyArray<{ code: Lang; label: string }> = [
  { code: "uz", label: "UZ" },
  { code: "ru", label: "RU" },
  { code: "en", label: "EN" },
];

const SKILL_CHOICES = ["overlock", "raspashivka", "tikuvchi", "dazmolchi", "bichuvchi"] as const;

function readInitialSkillFromUrl(): string {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get("skill")?.trim().toLowerCase() ?? "";
  if (SKILL_CHOICES.includes(raw as (typeof SKILL_CHOICES)[number])) {
    return raw;
  }
  return "overlock";
}

export function PublicApplyView(): React.JSX.Element {
  const { lang, setLang, t, tr } = useLanguage();
  const [profile, setProfile] = useState<FactoryProfile | null>(null);
  const [fullName, setFullName] = useState<string>("");
  const [phone, setPhone] = useState<string>("+998 ");
  const [skill, setSkill] = useState<string>(readInitialSkillFromUrl);
  const [experienceYears, setExperienceYears] = useState<string>("2");
  const [note, setNote] = useState<string>("");
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string>("");
  const [submitted, setSubmitted] = useState<CandidateRecord | null>(null);

  useEffect(() => {
    let active = true;
    void fetchFactoryProfile()
      .then((res) => {
        if (active) {
          setProfile(res);
        }
      })
      .catch(() => {
        // Fallback to default header label when backend unreachable
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (submitting) {
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      const parsedExp = Math.max(0, Math.min(60, Number.parseInt(experienceYears, 10) || 0));
      const created = await submitCandidateApplication({
        fullName: fullName.trim(),
        phone: phone.trim(),
        skill,
        experienceYears: parsedExp,
        note: note.trim(),
      });
      setSubmitted(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.opportunities.publicApply.submitError);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-osmon">
      <header className="bg-white border-b border-[#E2E8F0]">
        <div className="w-full max-w-2xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/logo.png?v=2"
              alt={t.appName}
              width={40}
              height={40}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg border border-[#E2E8F0] bg-white object-contain p-0.5 shrink-0"
            />
            <div className="min-w-0">
              <h1 className="text-sm sm:text-[15px] font-semibold tracking-tight text-[#0F172A] truncate">
                {profile ? tr(profile.factoryName) : t.appName}
              </h1>
              <div className="text-xs text-[#64748B] truncate">
                {profile ? `${tr(profile.region)} · ${profile.specialization}` : t.defaultFactory}
              </div>
            </div>
          </div>

          <div
            role="group"
            aria-label="Language"
            className="bg-[#F8FAFC] p-1 rounded-xl border border-[#E2E8F0] flex items-center gap-0.5 shrink-0"
          >
            {LANG_OPTIONS.map((opt) => {
              const isActive = lang === opt.code;
              return (
                <button
                  key={opt.code}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setLang(opt.code)}
                  className={`font-medium text-[11px] sm:text-xs px-2 sm:px-2.5 py-1 rounded-lg cursor-pointer transition-colors duration-150 ${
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
      </header>

      <main className="flex-1 w-full max-w-lg mx-auto px-4 sm:px-6 py-6 sm:py-10 flex items-center">
        {submitted ? (
          <section className="w-full bg-white border border-[#10B981] rounded-2xl p-6 sm:p-8 shadow-xs text-center space-y-4 animate-panel-swap">
            <div className="mx-auto h-12 w-12 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] text-[#10B981] flex items-center justify-center">
              <CheckCircle2 aria-hidden="true" className="h-6 w-6" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-lg font-bold text-[#0F172A]">
                {t.opportunities.publicApply.successTitle}
              </h2>
              <p className="text-xs sm:text-sm text-[#475569]">
                {t.opportunities.publicApply.successDesc}
              </p>
            </div>

            <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-3.5 text-left text-xs text-[#065F46] space-y-1">
              <div>
                <span className="font-semibold">{t.opportunities.publicApply.fullNameLabel}: </span>
                {submitted.fullName}
              </div>
              <div>
                <span className="font-semibold">{t.opportunities.publicApply.phoneLabel}: </span>
                <span className="tabular-nums">{submitted.phone}</span>
              </div>
              <div>
                <span className="font-semibold">{t.opportunities.publicApply.skillLabel}: </span>
                {submitted.skillLabel[lang]}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setSubmitted(null);
                setFullName("");
                setPhone("+998 ");
                setNote("");
              }}
              className="min-h-[40px] px-4 py-2 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-xs font-medium text-[#0F172A] cursor-pointer"
            >
              {t.opportunities.publicApply.submitAnotherBtn}
            </button>
          </section>
        ) : (
          <section className="w-full bg-white border border-[#E2E8F0] rounded-2xl shadow-xs overflow-hidden">
            <div className="px-5 py-4 sm:px-6 sm:py-5 border-b border-[#E2E8F0] bg-[#ECFDF5]/60">
              <h2 className="text-base sm:text-lg font-bold text-[#0F172A]">
                {t.opportunities.publicApply.title}
              </h2>
              <p className="text-xs text-[#475569] mt-1 leading-relaxed">
                {t.opportunities.publicApply.subtitle}
              </p>
              {profile && (
                <div className="mt-2 inline-flex flex-wrap items-center gap-2 text-[11px] font-medium text-[#065F46] bg-white border border-[#A7F3D0] rounded-md px-2.5 py-1">
                  <span className="font-bold">{profile.factoryName}</span>
                  <span>·</span>
                  <span>{profile.region}</span>
                  <span>·</span>
                  <span className="tabular-nums">{profile.contactPhone}</span>
                </div>
              )}
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="p-4 sm:p-6 space-y-4">
              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#B91C1C] flex items-start gap-2"
                >
                  <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="apply-full-name"
                  className="block text-xs font-semibold text-[#0F172A]"
                >
                  {t.opportunities.publicApply.fullNameLabel}
                </label>
                <input
                  id="apply-full-name"
                  name="fullName"
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={t.opportunities.publicApply.fullNamePlaceholder}
                  className="w-full min-h-[42px] rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] focus:bg-white focus:border-[#10B981] focus:ring-2 focus:ring-[#10B981]/20 outline-none px-3.5 text-base sm:text-sm text-[#0F172A]"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="apply-phone" className="block text-xs font-semibold text-[#0F172A]">
                  {t.opportunities.publicApply.phoneLabel}
                </label>
                <input
                  id="apply-phone"
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  required
                  minLength={5}
                  maxLength={40}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={t.opportunities.publicApply.phonePlaceholder}
                  className="w-full min-h-[42px] rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] focus:bg-white focus:border-[#10B981] focus:ring-2 focus:ring-[#10B981]/20 outline-none px-3.5 text-base sm:text-sm text-[#0F172A] tabular-nums"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="apply-skill"
                    className="block text-xs font-semibold text-[#0F172A]"
                  >
                    {t.opportunities.publicApply.skillLabel}
                  </label>
                  <select
                    id="apply-skill"
                    name="skill"
                    value={skill}
                    onChange={(e) => setSkill(e.target.value)}
                    className="w-full min-h-[42px] rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] focus:bg-white focus:border-[#10B981] focus:ring-2 focus:ring-[#10B981]/20 outline-none px-3 text-base sm:text-sm text-[#0F172A]"
                  >
                    {SKILL_CHOICES.map((code) => (
                      <option key={code} value={code}>
                        {t.opportunities.publicApply.skillOptions[code]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="apply-experience"
                    className="block text-xs font-semibold text-[#0F172A]"
                  >
                    {t.opportunities.publicApply.experienceLabel}
                  </label>
                  <input
                    id="apply-experience"
                    name="experienceYears"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={60}
                    value={experienceYears}
                    onChange={(e) => setExperienceYears(e.target.value)}
                    className="w-full min-h-[42px] rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] focus:bg-white focus:border-[#10B981] focus:ring-2 focus:ring-[#10B981]/20 outline-none px-3.5 text-base sm:text-sm text-[#0F172A] tabular-nums"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="apply-note" className="block text-xs font-semibold text-[#0F172A]">
                  {t.opportunities.publicApply.noteLabel}
                </label>
                <textarea
                  id="apply-note"
                  name="note"
                  rows={2}
                  maxLength={300}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={t.opportunities.publicApply.notePlaceholder}
                  className="w-full resize-none rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] focus:bg-white focus:border-[#10B981] focus:ring-2 focus:ring-[#10B981]/20 outline-none px-3.5 py-2.5 text-base sm:text-sm text-[#0F172A]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || !fullName.trim() || phone.trim().length < 5}
                className="w-full min-h-[44px] rounded-lg bg-[#10B981] hover:bg-[#059669] active:translate-y-px text-white text-sm font-semibold shadow-xs inline-flex items-center justify-center gap-2 transition-[background-color,transform] duration-150 cursor-pointer disabled:opacity-45"
              >
                {submitting ? (
                  <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                ) : (
                  <Send aria-hidden="true" className="h-4 w-4" />
                )}
                <span>
                  {submitting
                    ? t.opportunities.publicApply.submittingBtn
                    : t.opportunities.publicApply.submitBtn}
                </span>
              </button>
            </form>
          </section>
        )}
      </main>
    </div>
  );
}
