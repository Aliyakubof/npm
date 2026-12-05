import React, { useEffect, useState } from "react";
import { Building2, Check, Loader2, MapPin, Pencil, Phone, Send, Tag, X } from "lucide-react";
import { useLanguage } from "../../../context/LanguageContext";
import type { ToastNotice } from "../../textile/types";
import { updateFactoryProfile } from "../api";
import type { FactoryProfile } from "../types";

interface FactoryProfileBarProps {
  profile: FactoryProfile | null;
  loading: boolean;
  onProfileSaved: (next: FactoryProfile) => void;
  onNotice?: (tone: ToastNotice["tone"], text: string) => void;
}

const UZBEKISTAN_REGIONS = [
  "Toshkent",
  "Namangan",
  "Andijon",
  "Farg'ona",
  "Samarqand",
  "Buxoro",
  "Xorazm",
  "Qashqadaryo",
  "Surxondaryo",
  "Jizzax",
  "Sirdaryo",
  "Navoiy",
  "Qoraqalpog'iston",
  "Toshkent viloyati",
];

const TEXTILE_SPECIALIZATIONS = [
  "Trikotaj kiyimlar",
  "Jinsi",
  "Bolalar kiyimi",
  "Maxsus kiyim",
  "Sport kiyimlari",
  "Erkaklar ko'ylagi",
  "Ayollar kiyimi",
];

export function FactoryProfileBar({
  profile,
  loading,
  onProfileSaved,
  onNotice,
}: FactoryProfileBarProps): React.JSX.Element {
  const { t } = useLanguage();
  const [editing, setEditing] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [factoryName, setFactoryName] = useState<string>("");
  const [region, setRegion] = useState<string>("");
  const [specialization, setSpecialization] = useState<string>("");
  const [contactPhone, setContactPhone] = useState<string>("");
  const [telegramChannel, setTelegramChannel] = useState<string>("");

  useEffect(() => {
    if (profile && !editing) {
      setFactoryName(profile.factoryName);
      setRegion(profile.region);
      setSpecialization(profile.specialization);
      setContactPhone(profile.contactPhone);
      setTelegramChannel(profile.telegramChannel);
    }
  }, [profile, editing]);

  function handleOpenEdit(): void {
    if (profile) {
      setFactoryName(profile.factoryName);
      setRegion(profile.region);
      setSpecialization(profile.specialization);
      setContactPhone(profile.contactPhone);
      setTelegramChannel(profile.telegramChannel);
    }
    setEditing(true);
  }

  async function handleSave(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (saving) {
      return;
    }
    setSaving(true);
    try {
      const updated = await updateFactoryProfile({
        factoryName: factoryName.trim(),
        region: region.trim(),
        specialization: specialization.trim(),
        contactPhone: contactPhone.trim(),
        telegramChannel: telegramChannel.trim(),
      });
      setEditing(false);
      onProfileSaved(updated);
      onNotice?.("success", t.opportunities.profile.savedToast);
    } catch (err) {
      onNotice?.(
        "warning",
        err instanceof Error ? err.message : t.opportunities.profile.saveError
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="bg-white border border-[#E2E8F0] rounded-xl p-4 sm:px-5 sm:py-4 shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <span
            aria-hidden="true"
            className="h-9 w-9 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-[#059669] flex items-center justify-center shrink-0"
          >
            <Building2 className="h-4 w-4" />
          </span>

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#059669]">
                {t.opportunities.profile.title}
              </span>
              {profile && (
                <h2 className="text-[15px] font-bold text-[#0F172A] truncate">
                  {profile.factoryName}
                </h2>
              )}
            </div>

            {loading && !profile ? (
              <div className="flex items-center gap-1.5 text-xs text-[#64748B]">
                <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin text-[#10B981]" />
                <span>{t.loading}</span>
              </div>
            ) : (
              profile && (
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569]">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F8FAFC] border border-[#E2E8F0]">
                    <MapPin aria-hidden="true" className="h-3 w-3 text-[#10B981]" />
                    <span>{profile.region}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F8FAFC] border border-[#E2E8F0]">
                    <Tag aria-hidden="true" className="h-3 w-3 text-[#10B981]" />
                    <span>{profile.specialization}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] tabular-nums">
                    <Phone aria-hidden="true" className="h-3 w-3 text-[#10B981]" />
                    <span>{profile.contactPhone}</span>
                  </span>
                  <span
                    translate="no"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#ECFDF5] border border-[#A7F3D0] font-semibold text-[#065F46]"
                  >
                    <Send aria-hidden="true" className="h-3 w-3 text-[#10B981]" />
                    <span>{profile.telegramChannel}</span>
                  </span>
                </div>
              )
            )}
          </div>
        </div>

        <button
          type="button"
          disabled={loading && !profile}
          onClick={() => (editing ? setEditing(false) : handleOpenEdit())}
          className={`w-full sm:w-auto min-h-[38px] px-3.5 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
            editing
              ? "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:text-[#0F172A]"
              : "border-[#10B981] bg-[#ECFDF5] hover:bg-[#10B981] text-[#065F46] hover:text-white"
          }`}
        >
          {editing ? (
            <>
              <X aria-hidden="true" className="h-3.5 w-3.5" />
              <span>{t.opportunities.profile.closeBtn}</span>
            </>
          ) : (
            <>
              <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
              <span>{t.opportunities.profile.editBtn}</span>
            </>
          )}
        </button>
      </div>

      {editing && (
        <form
          onSubmit={(e) => void handleSave(e)}
          className="pt-3 border-t border-[#E2E8F0] space-y-3 animate-panel-swap"
        >
          <p className="text-xs text-[#64748B]">{t.opportunities.profile.universalHint}</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label
                htmlFor="profile-factory-name"
                className="block text-xs font-semibold text-[#0F172A]"
              >
                {t.opportunities.profile.factoryNameLabel}
              </label>
              <input
                id="profile-factory-name"
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={factoryName}
                onChange={(e) => setFactoryName(e.target.value)}
                placeholder={t.opportunities.profile.factoryNamePlaceholder}
                className="w-full min-h-[40px] rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] focus:bg-white focus:border-[#10B981] focus:ring-2 focus:ring-[#10B981]/20 outline-none px-3 text-base sm:text-sm text-[#0F172A]"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="profile-region"
                className="block text-xs font-semibold text-[#0F172A]"
              >
                {t.opportunities.profile.regionLabel}
              </label>
              <input
                id="profile-region"
                list="uz-regions-list"
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                placeholder={t.opportunities.profile.regionPlaceholder}
                className="w-full min-h-[40px] rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] focus:bg-white focus:border-[#10B981] focus:ring-2 focus:ring-[#10B981]/20 outline-none px-3 text-base sm:text-sm text-[#0F172A]"
              />
              <datalist id="uz-regions-list">
                {UZBEKISTAN_REGIONS.map((r) => (
                  <option key={r} value={r} />
                ))}
              </datalist>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="profile-specialization"
                className="block text-xs font-semibold text-[#0F172A]"
              >
                {t.opportunities.profile.specializationLabel}
              </label>
              <input
                id="profile-specialization"
                list="uz-specializations-list"
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={specialization}
                onChange={(e) => setSpecialization(e.target.value)}
                placeholder={t.opportunities.profile.specializationPlaceholder}
                className="w-full min-h-[40px] rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] focus:bg-white focus:border-[#10B981] focus:ring-2 focus:ring-[#10B981]/20 outline-none px-3 text-base sm:text-sm text-[#0F172A]"
              />
              <datalist id="uz-specializations-list">
                {TEXTILE_SPECIALIZATIONS.map((spec) => (
                  <option key={spec} value={spec} />
                ))}
              </datalist>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="profile-phone"
                className="block text-xs font-semibold text-[#0F172A]"
              >
                {t.opportunities.profile.contactPhoneLabel}
              </label>
              <input
                id="profile-phone"
                type="tel"
                inputMode="tel"
                required
                minLength={5}
                maxLength={40}
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                className="w-full min-h-[40px] rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] focus:bg-white focus:border-[#10B981] focus:ring-2 focus:ring-[#10B981]/20 outline-none px-3 text-base sm:text-sm text-[#0F172A] tabular-nums"
              />
            </div>

            <div className="space-y-1 sm:col-span-2 lg:col-span-2">
              <label
                htmlFor="profile-telegram-channel"
                className="block text-xs font-semibold text-[#0F172A]"
              >
                {t.opportunities.profile.telegramChannelLabel}
              </label>
              <input
                id="profile-telegram-channel"
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={telegramChannel}
                onChange={(e) => setTelegramChannel(e.target.value)}
                placeholder="@kanal_nomi"
                className="w-full min-h-[40px] rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] focus:bg-white focus:border-[#10B981] focus:ring-2 focus:ring-[#10B981]/20 outline-none px-3 text-base sm:text-sm text-[#0F172A]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-xs font-medium text-[#475569] cursor-pointer"
            >
              {t.opportunities.profile.closeBtn}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[38px] px-4 py-1.5 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-xs font-semibold shadow-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {saving ? (
                <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Check aria-hidden="true" className="h-3.5 w-3.5" />
              )}
              <span>
                {saving ? t.opportunities.profile.savingBtn : t.opportunities.profile.saveBtn}
              </span>
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
