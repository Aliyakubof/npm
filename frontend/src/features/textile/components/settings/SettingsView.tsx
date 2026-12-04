import React, { useEffect, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Link2,
  Loader2,
  Plus,
  Send,
  Trash2,
  Unlink,
} from "lucide-react";
import { fetchAuthMe, requestTelegramLinkToken, unlinkTelegram } from "../../../auth/api";
import type { AuthStatus, ManagerUser, TelegramLinkInfo } from "../../../auth/types";
import {
  createSubcontractor,
  deleteSkill,
  deleteSubcontractor,
  updateFactorySettings,
  upsertSkill,
} from "../../api";
import type { DashboardData, TelegramStatus, ToastNotice } from "../../types";

interface SettingsViewProps {
  data: DashboardData;
  user: ManagerUser;
  telegram: TelegramStatus;
  onAuthUpdated: (next: AuthStatus) => void;
  onDataUpdated: (fresh: DashboardData) => void;
  onNotice: (tone: ToastNotice["tone"], text: string) => void;
}

export function SettingsView({
  data,
  user,
  telegram,
  onAuthUpdated,
  onDataUpdated,
  onNotice,
}: SettingsViewProps): React.JSX.Element {
  const [linkInfo, setLinkInfo] = useState<TelegramLinkInfo | null>(null);
  const [linkBusy, setLinkBusy] = useState<boolean>(false);
  const [copiedKey, setCopiedKey] = useState<string>("");

  // Factory Settings Form
  const [factoryName, setFactoryName] = useState<string>(data.settings.factoryName);
  const [currencyRate, setCurrencyRate] = useState<string>(String(data.settings.currencyRateUzs));
  const [startingCash, setStartingCash] = useState<string>(String(data.settings.startingCashUsd));
  const [weeklyOps, setWeeklyOps] = useState<string>(String(data.settings.weeklyPayrollOpsUsd));
  const [savingSettings, setSavingSettings] = useState<boolean>(false);

  // Skill Form
  const [skillCode, setSkillCode] = useState<string>("");
  const [skillLabel, setSkillLabel] = useState<string>("");
  const [skillReq, setSkillReq] = useState<string>("10");
  const [skillPres, setSkillPres] = useState<string>("10");
  const [savingSkill, setSavingSkill] = useState<boolean>(false);

  // Partner Form
  const [partnerName, setPartnerName] = useState<string>("");
  const [partnerDistrict, setPartnerDistrict] = useState<string>("");
  const [partnerSpecialty, setPartnerSpecialty] = useState<string>("");
  const [partnerCap, setPartnerCap] = useState<string>("200");
  const [partnerCost, setPartnerCost] = useState<string>("0.75");
  const [savingPartner, setSavingPartner] = useState<boolean>(false);

  useEffect(() => {
    setFactoryName(data.settings.factoryName);
    setCurrencyRate(String(data.settings.currencyRateUzs));
    setStartingCash(String(data.settings.startingCashUsd));
    setWeeklyOps(String(data.settings.weeklyPayrollOpsUsd));
  }, [
    data.settings.factoryName,
    data.settings.currencyRateUzs,
    data.settings.startingCashUsd,
    data.settings.weeklyPayrollOpsUsd,
  ]);

  useEffect(() => {
    if (linkInfo === null || user.telegramLinked) {
      return;
    }
    let cancelled = false;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "hidden") {
        return;
      }
      void fetchAuthMe()
        .then((next) => {
          if (!cancelled && next.authenticated && next.user?.telegramLinked) {
            setLinkInfo(null);
            onAuthUpdated(next);
            onNotice("success", "Telegram muvaffaqiyatli bog'landi!");
          }
        })
        .catch(() => {
          // Ignore transient polling failures
        });
    }, 3000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [linkInfo, user.telegramLinked, onAuthUpdated, onNotice]);

  async function copyText(key: string, value: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(""), 2000);
    } catch {
      onNotice("warning", "Nusxa olib bo'lmadi.");
    }
  }

  async function handleGenerateLink(): Promise<void> {
    setLinkBusy(true);
    try {
      const info = await requestTelegramLinkToken();
      setLinkInfo(info);
    } catch (err) {
      onNotice("warning", err instanceof Error ? err.message : "Kod yaratilmadi.");
    } finally {
      setLinkBusy(false);
    }
  }

  async function handleUnlink(): Promise<void> {
    setLinkBusy(true);
    try {
      const next = await unlinkTelegram();
      setLinkInfo(null);
      onAuthUpdated(next);
      onNotice("info", "Telegram hisobi uzildi.");
    } catch (err) {
      onNotice("warning", err instanceof Error ? err.message : "Uzishda xatolik.");
    } finally {
      setLinkBusy(false);
    }
  }

  async function handleSaveSettings(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const fresh = await updateFactorySettings({
        factory_name: factoryName.trim() || "Tikuv Fabrikasi",
        currency_rate_uzs: Math.max(1000, Number.parseInt(currencyRate, 10) || 12800),
        starting_cash_usd: Math.max(0, Number.parseFloat(startingCash) || 0),
        weekly_payroll_ops_usd: Math.max(0, Number.parseFloat(weeklyOps) || 0),
      });
      onDataUpdated(fresh);
      onNotice("success", "Fabrika va kassa sozlamalari saqlandi.");
    } catch (err) {
      onNotice("warning", err instanceof Error ? err.message : "Saqlashda xatolik.");
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleAddSkill(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!skillCode.trim() || !skillLabel.trim()) {
      return;
    }
    setSavingSkill(true);
    try {
      const fresh = await upsertSkill({
        skill_code: skillCode.trim().toLowerCase(),
        skill_label_uz: skillLabel.trim(),
        required_count: Math.max(1, Number.parseInt(skillReq, 10) || 1),
        present_count: Math.max(0, Number.parseInt(skillPres, 10) || 0),
        daily_wage_usd: 0,
      });
      onDataUpdated(fresh);
      setSkillCode("");
      setSkillLabel("");
      onNotice("success", "Xodim tarkibi yangilandi.");
    } catch (err) {
      onNotice("warning", err instanceof Error ? err.message : "Saqlanmadi.");
    } finally {
      setSavingSkill(false);
    }
  }

  async function handleRemoveSkill(code: string): Promise<void> {
    try {
      const fresh = await deleteSkill(code);
      onDataUpdated(fresh);
      onNotice("info", "O'chirildi.");
    } catch (err) {
      onNotice("warning", err instanceof Error ? err.message : "O'chirilmadi.");
    }
  }

  async function handleAddPartner(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!partnerName.trim()) {
      return;
    }
    setSavingPartner(true);
    try {
      const fresh = await createSubcontractor({
        name: partnerName.trim(),
        district: partnerDistrict.trim(),
        specialty: partnerSpecialty.trim(),
        free_daily_capacity_qty: Math.max(0, Number.parseInt(partnerCap, 10) || 0),
        quality_score_aql: "",
        cost_per_unit_usd: Math.max(0, Number.parseFloat(partnerCost) || 0),
      });
      onDataUpdated(fresh);
      setPartnerName("");
      setPartnerDistrict("");
      setPartnerSpecialty("");
      onNotice("success", "Hamkor seh qo'shildi.");
    } catch (err) {
      onNotice("warning", err instanceof Error ? err.message : "Qo'shilmadi.");
    } finally {
      setSavingPartner(false);
    }
  }

  async function handleRemovePartner(partnerId: string): Promise<void> {
    try {
      const fresh = await deleteSubcontractor(partnerId);
      onDataUpdated(fresh);
      onNotice("info", "Hamkor seh o'chirildi.");
    } catch (err) {
      onNotice("warning", err instanceof Error ? err.message : "O'chirilmadi.");
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      {/* 1. Telegram Manager Linking & Online Tunnel Status */}
      <section className="sheet rounded-lg p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-bold text-siyoh">
              Telegram menejer hisobi va online kirish
            </h2>
            <p className="text-xs text-kulrang mt-0.5">
              Telegram chatingizni bog&apos;lasangiz, seh xabarlari avtomatik boradi va{" "}
              <code>/kirish</code> orqali parolsiz 6 xonali kod bilan kira olasiz.
            </p>
          </div>
          <span
            className={`px-2.5 py-1 rounded-md text-xs font-semibold border ${
              user.telegramLinked
                ? "bg-joyida-och border-joyida-chegara text-joyida"
                : "bg-osmon border-ip text-kulrang"
            }`}
          >
            {user.telegramLinked ? "Telegram ulangan" : "Telegram ulanmagan"}
          </span>
        </div>

        {data.publicUrl && (
          <div className="rounded-lg bg-brend-och/60 border border-brend-chegara px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wide text-brend">
                Cloudflare Online Link
              </div>
              <a
                href={data.publicUrl}
                target="_blank"
                rel="noreferrer"
                className="text-sm font-semibold text-siyoh hover:underline break-all"
              >
                {data.publicUrl}
              </a>
            </div>
            <button
              type="button"
              onClick={() => void copyText("pub", data.publicUrl ?? "")}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3 rounded-md bg-mato border border-ip text-xs font-semibold text-siyoh cursor-pointer"
            >
              {copiedKey === "pub" ? (
                <Check aria-hidden="true" className="h-3.5 w-3.5 text-joyida" />
              ) : (
                <Copy aria-hidden="true" className="h-3.5 w-3.5" />
              )}
              <span>{copiedKey === "pub" ? "Nusxalandi" : "Nusxa olish"}</span>
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={linkBusy}
            onClick={() => void handleGenerateLink()}
            className="min-h-[40px] inline-flex items-center gap-2 px-4 rounded-md bg-brend hover:bg-brend-chuqur text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {linkBusy ? (
              <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Link2 aria-hidden="true" className="h-3.5 w-3.5" />
            )}
            <span>
              {user.telegramLinked ? "Boshqa Telegramga almashtirish" : "Telegramni bog'lash kodi"}
            </span>
          </button>

          {user.telegramLinked && (
            <button
              type="button"
              disabled={linkBusy}
              onClick={() => void handleUnlink()}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 rounded-md border border-ip bg-mato hover:bg-xavf-och hover:border-xavf-chegara text-xs font-semibold text-xavf cursor-pointer disabled:opacity-50"
            >
              <Unlink aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Bog&apos;lanishni uzish</span>
            </button>
          )}
        </div>

        {linkInfo && (
          <div className="rounded-lg border border-ip bg-osmon p-4 space-y-2.5 text-xs">
            <div className="font-semibold text-siyoh">
              Quyidagi buyruqni botga yuboring (10 daqiqa amal qiladi):
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <code className="px-3 py-1.5 rounded bg-mato border border-ip font-mono text-sm font-bold text-brend">
                {linkInfo.commandText}
              </code>
              <button
                type="button"
                onClick={() => void copyText("cmd", linkInfo.commandText)}
                className="min-h-[36px] inline-flex items-center gap-1 px-2.5 rounded-md border border-ip bg-mato text-siyoh font-semibold cursor-pointer"
              >
                {copiedKey === "cmd" ? (
                  <Check aria-hidden="true" className="h-3.5 w-3.5 text-joyida" />
                ) : (
                  <Copy aria-hidden="true" className="h-3.5 w-3.5" />
                )}
                <span>Nusxa</span>
              </button>
              {linkInfo.deepLink && (
                <a
                  href={linkInfo.deepLink}
                  target="_blank"
                  rel="noreferrer"
                  className="min-h-[36px] inline-flex items-center gap-1.5 px-3 rounded-md bg-brend text-white font-semibold"
                >
                  <Send aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>1 klikda @{telegram.botUsername} da ochish</span>
                  <ExternalLink aria-hidden="true" className="h-3 w-3" />
                </a>
              )}
            </div>
          </div>
        )}
      </section>

      {/* 2. Real Factory & Cashflow Settings */}
      <form onSubmit={(e) => void handleSaveSettings(e)} className="sheet rounded-lg p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-[17px] font-bold text-siyoh">Fabrika va kassa sozlamalari</h2>
          <p className="text-xs text-kulrang mt-0.5">
            Barcha jadvallar va 4 haftalik kassa hisobi shu haqiqiy raqamlardan olinadi.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-siyoh">Fabrika nomi</label>
            <input
              type="text"
              required
              value={factoryName}
              onChange={(e) => setFactoryName(e.target.value)}
              className="w-full min-h-[38px] rounded-md border border-ip bg-osmon/50 px-3 text-sm text-siyoh"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-siyoh">USD kursi (so&apos;m)</label>
            <input
              type="number"
              min={1000}
              required
              value={currencyRate}
              onChange={(e) => setCurrencyRate(e.target.value)}
              className="w-full min-h-[38px] rounded-md border border-ip bg-osmon/50 px-3 text-sm tabular-nums text-siyoh"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-siyoh">Boshlang&apos;ich kassa qoldig&apos;i ($)</label>
            <input
              type="number"
              step="0.01"
              min={0}
              value={startingCash}
              onChange={(e) => setStartingCash(e.target.value)}
              className="w-full min-h-[38px] rounded-md border border-ip bg-osmon/50 px-3 text-sm tabular-nums text-siyoh"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-siyoh">Haftalik oylik va xarajat ($)</label>
            <input
              type="number"
              step="0.01"
              min={0}
              value={weeklyOps}
              onChange={(e) => setWeeklyOps(e.target.value)}
              className="w-full min-h-[38px] rounded-md border border-ip bg-osmon/50 px-3 text-sm tabular-nums text-siyoh"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={savingSettings}
          className="min-h-[40px] inline-flex items-center gap-2 px-4 rounded-md bg-brend hover:bg-brend-chuqur text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
        >
          {savingSettings && <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />}
          <span>Sozlamalarni saqlash</span>
        </button>
      </form>

      {/* 3. Real Skills & Partner Workshops */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <section className="sheet rounded-lg p-5 space-y-4">
          <h3 className="text-sm font-bold text-siyoh">Xodimlar tarkibi</h3>
          {data.skills.length === 0 ? (
            <p className="text-xs text-kulrang">Hali xodim turi kiritilmagan.</p>
          ) : (
            <div className="divide-y divide-ip border border-ip rounded-md">
              {data.skills.map((s) => (
                <div key={s.skillCode} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-siyoh truncate">{s.skillLabelUz}</div>
                    <div className="text-kulrang tabular-nums">
                      {s.skillCode} · {s.presentCount}/{s.requiredCount}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={`${s.skillLabelUz} ni o'chirish`}
                    onClick={() => void handleRemoveSkill(s.skillCode)}
                    className="p-1.5 rounded hover:bg-xavf-och text-kulrang hover:text-xavf cursor-pointer"
                  >
                    <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={(e) => void handleAddSkill(e)} className="space-y-2.5 pt-2 border-t border-ip">
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={skillCode}
                onChange={(e) => setSkillCode(e.target.value)}
                placeholder="Kod (masalan: overlock)"
                className="min-h-[36px] rounded-md border border-ip bg-osmon/50 px-2.5 text-xs"
              />
              <input
                type="text"
                required
                value={skillLabel}
                onChange={(e) => setSkillLabel(e.target.value)}
                placeholder="Nomi (Overlok ustasi)"
                className="min-h-[36px] rounded-md border border-ip bg-osmon/50 px-2.5 text-xs"
              />
              <input
                type="number"
                min={1}
                value={skillReq}
                onChange={(e) => setSkillReq(e.target.value)}
                placeholder="Kerak"
                className="min-h-[36px] rounded-md border border-ip bg-osmon/50 px-2.5 text-xs tabular-nums"
              />
              <input
                type="number"
                min={0}
                value={skillPres}
                onChange={(e) => setSkillPres(e.target.value)}
                placeholder="Bugun bor"
                className="min-h-[36px] rounded-md border border-ip bg-osmon/50 px-2.5 text-xs tabular-nums"
              />
            </div>
            <button
              type="submit"
              disabled={savingSkill}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3 rounded-md border border-ip bg-mato hover:bg-osmon text-xs font-semibold text-siyoh cursor-pointer"
            >
              <Plus aria-hidden="true" className="h-3.5 w-3.5 text-brend" />
              <span>Qo&apos;shish / yangilash</span>
            </button>
          </form>
        </section>

        <section className="sheet rounded-lg p-5 space-y-4">
          <h3 className="text-sm font-bold text-siyoh">Hamkor sehlar</h3>
          {data.subcontractors.length === 0 ? (
            <p className="text-xs text-kulrang">Hali hamkor seh kiritilmagan.</p>
          ) : (
            <div className="divide-y divide-ip border border-ip rounded-md">
              {data.subcontractors.map((p) => (
                <div key={p.partnerId} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-siyoh truncate">{p.name}</div>
                    <div className="text-kulrang tabular-nums truncate">
                      {p.district || "Hudud ko'rsatilmagan"} · +{p.freeDailyCapacityQty}/kun · $
                      {p.costPerUnitUsd.toFixed(2)}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={`${p.name} ni o'chirish`}
                    onClick={() => void handleRemovePartner(p.partnerId)}
                    className="p-1.5 rounded hover:bg-xavf-och text-kulrang hover:text-xavf cursor-pointer"
                  >
                    <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={(e) => void handleAddPartner(e)} className="space-y-2.5 pt-2 border-t border-ip">
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={partnerName}
                onChange={(e) => setPartnerName(e.target.value)}
                placeholder="Hamkor seh nomi"
                className="col-span-2 min-h-[36px] rounded-md border border-ip bg-osmon/50 px-2.5 text-xs"
              />
              <input
                type="text"
                value={partnerDistrict}
                onChange={(e) => setPartnerDistrict(e.target.value)}
                placeholder="Tuman / shahar"
                className="min-h-[36px] rounded-md border border-ip bg-osmon/50 px-2.5 text-xs"
              />
              <input
                type="text"
                value={partnerSpecialty}
                onChange={(e) => setPartnerSpecialty(e.target.value)}
                placeholder="Yo'nalishi"
                className="min-h-[36px] rounded-md border border-ip bg-osmon/50 px-2.5 text-xs"
              />
              <input
                type="number"
                min={0}
                value={partnerCap}
                onChange={(e) => setPartnerCap(e.target.value)}
                placeholder="Kunlik quvvat"
                className="min-h-[36px] rounded-md border border-ip bg-osmon/50 px-2.5 text-xs tabular-nums"
              />
              <input
                type="number"
                step="0.01"
                min={0}
                value={partnerCost}
                onChange={(e) => setPartnerCost(e.target.value)}
                placeholder="Narxi ($/dona)"
                className="min-h-[36px] rounded-md border border-ip bg-osmon/50 px-2.5 text-xs tabular-nums"
              />
            </div>
            <button
              type="submit"
              disabled={savingPartner}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3 rounded-md border border-ip bg-mato hover:bg-osmon text-xs font-semibold text-siyoh cursor-pointer"
            >
              <Plus aria-hidden="true" className="h-3.5 w-3.5 text-brend" />
              <span>Hamkor qo&apos;shish</span>
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
