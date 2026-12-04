import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ShieldAlert,
  Users,
  Wallet,
} from "lucide-react";
import { fmtNum, type MinimalDictionary } from "../../i18n";
import type { DashboardData, LanguageCode } from "../../types";
import { AnimatedNumber } from "../shared/AnimatedNumber";
import { SeamTrack } from "../shared/SeamTrack";
import { StatusPill } from "../shared/StatusPill";

interface HomeViewProps {
  data: DashboardData;
  lang: LanguageCode;
  dict: MinimalDictionary;
  onOpenOrderSolutions: (orderId: string) => void;
  onOpenFloorTab: () => void;
}

const HOME_COPY: Record<
  LanguageCode,
  {
    boardTitle: string;
    boardSub: string;
    inspectBtn: string;
    lostUnit: string;
    gapSuffix: string;
    presentShort: string;
  }
> = {
  uz: {
    boardTitle: "Barcha buyurtmalar jarayoni",
    boardSub: "Istalgan buyurtmani bosing — 1 klikda kechikish va jarima yechimini ko'rasiz",
    inspectBtn: "Yechimni ko'rish",
    lostUnit: "yo'q",
    gapSuffix: "ta farq",
    presentShort: "ishda",
  },
  ru: {
    boardTitle: "Ход всех заказов",
    boardSub: "Нажмите на любой заказ, чтобы подобрать выгодное решение в 1 клик",
    inspectBtn: "К решению",
    lostUnit: "недостача",
    gapSuffix: "шт расх.",
    presentShort: "в смене",
  },
  en: {
    boardTitle: "Active production orders",
    boardSub: "Click any order to preview costed recovery actions in 1 click",
    inspectBtn: "Solve",
    lostUnit: "unaccounted",
    gapSuffix: "pcs gap",
    presentShort: "present",
  },
};

export function HomeView({
  data,
  lang,
  dict,
  onOpenOrderSolutions,
  onOpenFloorTab,
}: HomeViewProps): React.JSX.Element {
  const [barsReady, setBarsReady] = useState<boolean>(false);
  const copy = HOME_COPY[lang];
  const topAlert = data.balanceAlerts[0] ?? null;

  useEffect(() => {
    const id = window.requestAnimationFrame(() => setBarsReady(true));
    return () => window.cancelAnimationFrame(id);
  }, []);

  const maxCashVal = Math.max(
    1,
    ...data.cashflow30d.flatMap((w) => [w.projectedInflowUsd, w.outflowUsd])
  );

  const stageLabels: [string, string, string, string] = [
    dict.orders.stageCut,
    dict.orders.stageSew,
    dict.orders.stageQc,
    dict.orders.stagePack,
  ];

  return (
    <div className="space-y-6">
      {/* 1. Four Radiant Staggered KPI Cards */}
      <section
        aria-label="Asosiy ko'rsatkichlar"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <article className="bright-card bright-card-hover rounded-2xl p-5 stagger-1 flex flex-col justify-between gap-3 border-t-4 border-t-xavf">
          <div className="flex items-start justify-between gap-3">
            <span className="text-[13px] font-semibold text-kulrang">
              {dict.overview.metricRisk}
            </span>
            <span
              aria-hidden="true"
              className="h-9 w-9 rounded-xl bg-xavf-och text-xavf border border-xavf-chegara flex items-center justify-center shrink-0"
            >
              <ShieldAlert className="h-4 w-4" />
            </span>
          </div>
          <div>
            <div className="text-[30px] leading-none font-bold tracking-tight text-xavf tabular-nums">
              $<AnimatedNumber value={data.kpi.totalMoneyAtRiskUsd} />
            </div>
            <p className="text-xs text-kulrang-och mt-1.5">{dict.overview.metricRiskSub}</p>
          </div>
        </article>

        <article className="bright-card bright-card-hover rounded-2xl p-5 stagger-2 flex flex-col justify-between gap-3 border-t-4 border-t-diqqat">
          <div className="flex items-start justify-between gap-3">
            <span className="text-[13px] font-semibold text-kulrang">
              {dict.overview.metricGap}
            </span>
            <span
              aria-hidden="true"
              className="h-9 w-9 rounded-xl bg-diqqat-och text-diqqat border border-diqqat-chegara flex items-center justify-center shrink-0"
            >
              <AlertTriangle className="h-4 w-4" />
            </span>
          </div>
          <div>
            <div className="text-[30px] leading-none font-bold tracking-tight text-diqqat tabular-nums">
              <AnimatedNumber value={data.kpi.totalPripiskaUnits} />{" "}
              <span className="text-sm font-medium text-kulrang">{dict.pcs}</span>
            </div>
            <p className="text-xs text-kulrang-och mt-1.5">{dict.overview.metricGapSub}</p>
          </div>
        </article>

        <article className="bright-card bright-card-hover rounded-2xl p-5 stagger-3 flex flex-col justify-between gap-3 border-t-4 border-t-brend">
          <div className="flex items-start justify-between gap-3">
            <span className="text-[13px] font-semibold text-kulrang">
              {dict.overview.metricCash}
            </span>
            <span
              aria-hidden="true"
              className="h-9 w-9 rounded-xl bg-brend-och text-brend border border-brend-chegara flex items-center justify-center shrink-0"
            >
              <Wallet className="h-4 w-4" />
            </span>
          </div>
          <div>
            <div className="text-[30px] leading-none font-bold tracking-tight text-brend tabular-nums">
              <AnimatedNumber value={data.kpi.peakCashGapUzsMln} decimals={1} />{" "}
              <span className="text-sm font-medium text-kulrang">{dict.mlnUzs}</span>
            </div>
            <p className="text-xs text-kulrang-och mt-1.5 truncate">
              {data.kpi.peakCashGapWeek}
            </p>
          </div>
        </article>

        <article className="bright-card bright-card-hover rounded-2xl p-5 stagger-4 flex flex-col justify-between gap-3 border-t-4 border-t-joyida">
          <div className="flex items-start justify-between gap-3">
            <span className="text-[13px] font-semibold text-kulrang">
              {dict.overview.metricStaff}
            </span>
            <span
              aria-hidden="true"
              className="h-9 w-9 rounded-xl bg-joyida-och text-joyida border border-joyida-chegara flex items-center justify-center shrink-0"
            >
              <Users className="h-4 w-4" />
            </span>
          </div>
          <div>
            <div className="text-[30px] leading-none font-bold tracking-tight text-siyoh tabular-nums">
              <AnimatedNumber value={data.kpi.overallEfficiencyPct} decimals={0} />%
            </div>
            <div className="mt-1.5 flex items-center gap-2 text-xs font-medium tabular-nums">
              <span className="text-xavf">{data.kpi.redCount} {dict.status.RED}</span>
              <span className="text-diqqat">{data.kpi.yellowCount} {dict.status.YELLOW}</span>
              <span className="text-joyida">{data.kpi.greenCount} {dict.status.GREEN}</span>
            </div>
          </div>
        </article>
      </section>

      {/* 2. Priority Alert Strip (or Clean Status Banner) */}
      {topAlert ? (
        <section className="rounded-2xl bg-gradient-to-r from-xavf-och via-mato to-diqqat-och border border-xavf-chegara px-5 py-4 flex flex-wrap items-center justify-between gap-4 shadow-sm animate-card-rise">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <span
              aria-hidden="true"
              className="mt-1 h-3 w-3 rounded-full bg-xavf animate-risk-dot shrink-0"
            />
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-xavf" translate="no">
                  {topAlert.orderId} ({topAlert.lineId})
                </span>
                <span className="px-2 py-0.5 rounded-full bg-xavf text-white text-[11px] font-semibold tabular-nums">
                  -${fmtNum(topAlert.financialImpactUsd)}
                </span>
              </div>
              <p className="text-[14px] font-medium text-siyoh leading-relaxed">
                {topAlert.messageUz}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenOrderSolutions(topAlert.orderId)}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-brend hover:bg-brend-chuqur active:scale-[0.98] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shadow-sm transition-[background-color,transform] duration-150 cursor-pointer shrink-0"
          >
            <span>{dict.overview.alertButton}</span>
            <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
          </button>
        </section>
      ) : (
        <section className="rounded-2xl bg-gradient-to-r from-joyida-och to-mato border border-joyida-chegara px-5 py-4 flex flex-wrap items-center justify-between gap-4 animate-card-rise">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <CheckCircle2 aria-hidden="true" className="h-5 w-5 text-joyida shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-semibold text-joyida">
                {dict.overview.allClearTitle}
              </div>
              <p className="text-xs text-siyoh mt-0.5">{dict.overview.allClearDesc}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenFloorTab}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-joyida hover:bg-emerald-700 active:scale-[0.98] text-white text-xs sm:text-sm font-semibold transition-[background-color,transform] duration-150 cursor-pointer shrink-0"
          >
            {dict.overview.sendReportCta}
          </button>
        </section>
      )}

      {/* 3. Active Orders Progress Board (Visible Orderly Grid) */}
      <section className="bright-card rounded-2xl overflow-hidden animate-card-rise">
        <div className="px-5 sm:px-6 py-4 border-b border-ip bg-gradient-to-r from-brend-och/60 to-mato flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-bold tracking-tight text-siyoh">
              {copy.boardTitle}
            </h2>
            <p className="text-xs text-kulrang mt-0.5">{copy.boardSub}</p>
          </div>
          <span className="px-3 py-1 rounded-full bg-mato border border-ip text-xs font-semibold text-brend tabular-nums">
            {data.orders.length} ta buyurtma
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 sm:p-5 bg-osmon/45">
          {data.orders.map((order) => {
            const delayTxt =
              order.projectedDelayDays > 0
                ? `${order.projectedDelayDays} ${dict.days}`
                : dict.onTime;

            return (
              <button
                key={order.id}
                type="button"
                onClick={() => onOpenOrderSolutions(order.id)}
                className="group bright-card bright-card-hover rounded-xl p-4 text-left space-y-3 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        translate="no"
                        className="px-2 py-0.5 rounded-md bg-osmon-chuqur text-[11px] font-bold text-brend"
                      >
                        {order.id}
                      </span>
                      <span className="text-xs font-medium text-kulrang">
                        {order.lineId}, {order.clientName}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-[15px] font-bold text-siyoh group-hover:text-brend transition-colors duration-150 truncate">
                      {order.productName}
                    </h3>
                  </div>
                  <StatusPill status={order.status} label={dict.status[order.status]} />
                </div>

                <SeamTrack
                  order={order}
                  variant="compact"
                  stageLabels={stageLabels}
                  lostSuffix={copy.lostUnit}
                  pcsWord={dict.pcs}
                />

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs tabular-nums">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`font-semibold ${
                        order.projectedDelayDays > 0 ? "text-xavf" : "text-joyida"
                      }`}
                    >
                      {order.projectedDelayDays > 0 ? `+${delayTxt}` : delayTxt}
                    </span>
                    {order.balanceDiscrepancyQty > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-diqqat-och border border-diqqat-chegara text-diqqat font-semibold">
                        <AlertCircle aria-hidden="true" className="h-3 w-3" />
                        {order.balanceDiscrepancyQty} {copy.gapSuffix}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {order.moneyAtRiskUsd >= 50 && (
                      <span className="font-bold text-siyoh">${fmtNum(order.moneyAtRiskUsd)}</span>
                    )}
                    <span className="text-brend font-semibold inline-flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform duration-150">
                      <span>{copy.inspectBtn}</span>
                      <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. Two-Column Analytics Row: Staff Availability + 4-Week Cashflow Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Staff Attendance Bars */}
        <section className="lg:col-span-5 bright-card rounded-2xl p-5 sm:p-6 space-y-4 animate-card-rise">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[16px] font-bold text-siyoh">{dict.cluster.staffTitle}</h2>
              <p className="text-xs text-kulrang mt-0.5">{dict.cluster.staffSub}</p>
            </div>
            <Users aria-hidden="true" className="h-5 w-5 text-brend shrink-0" />
          </div>

          <div className="space-y-3.5 pt-1">
            {data.skills.map((skill) => {
              const pct = Math.min(100, Math.round((skill.presentCount / skill.requiredCount) * 100));
              const fillColor =
                skill.status === "RED"
                  ? "bg-xavf"
                  : skill.status === "YELLOW"
                    ? "bg-diqqat"
                    : "bg-joyida";

              return (
                <div key={skill.skillCode} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-siyoh">
                      {skill.skillLabelUz.split(" (")[0]}
                    </span>
                    <div className="flex items-center gap-2 tabular-nums">
                      <span className="text-kulrang">
                        {skill.presentCount}/{skill.requiredCount} {copy.presentShort}
                      </span>
                      {skill.deficitCount > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-xavf-och text-xavf border border-xavf-chegara font-bold">
                          -{skill.deficitCount}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-osmon-chuqur overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-[width] duration-700 ease-out ${fillColor}`}
                      style={{ width: barsReady ? `${pct}%` : "0%" }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right: 4-Week Cashflow Visual Bar Chart */}
        <section className="lg:col-span-7 bright-card rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4 animate-card-rise">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-[16px] font-bold text-siyoh">{dict.overview.cashTitle}</h2>
              <p className="text-xs text-kulrang mt-0.5">{dict.overview.cashSub}</p>
            </div>
            <div className="flex items-center gap-3 text-xs font-medium">
              <span className="inline-flex items-center gap-1.5 text-siyoh">
                <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm bg-brend" />
                {dict.overview.inflowLabel}
              </span>
              <span className="inline-flex items-center gap-1.5 text-siyoh">
                <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm bg-diqqat" />
                {dict.overview.outflowLabel}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-3 pt-2 items-end">
            {data.cashflow30d.map((w) => {
              const inHeight = Math.max(12, Math.round((w.projectedInflowUsd / maxCashVal) * 110));
              const outHeight = Math.max(12, Math.round((w.outflowUsd / maxCashVal) * 110));

              return (
                <div
                  key={w.weekLabel}
                  className={`rounded-xl p-3 border transition-colors duration-200 ${
                    w.isCashGap
                      ? "bg-xavf-och/60 border-xavf-chegara"
                      : "bg-osmon/65 border-ip"
                  }`}
                >
                  <div className="h-32 flex items-end justify-center gap-2 pb-2">
                    <div className="flex flex-col items-center gap-1">
                      <span className="text-[10px] font-semibold text-brend tabular-nums">
                        ${fmtNum(w.projectedInflowUsd)}
                      </span>
                      <div
                        className="w-5 sm:w-6 rounded-t-md bg-gradient-to-t from-brend to-brend-indigo transition-[height] duration-700 ease-out"
                        style={{ height: barsReady ? `${inHeight}px` : "0px" }}
                      />
                    </div>
                    <div className="flex flex-col items-center gap-1">
                      <span
                        className={`text-[10px] font-semibold tabular-nums ${
                          w.isCashGap ? "text-xavf" : "text-diqqat"
                        }`}
                      >
                        ${fmtNum(w.outflowUsd)}
                      </span>
                      <div
                        className={`w-5 sm:w-6 rounded-t-md transition-[height] duration-700 ease-out ${
                          w.isCashGap
                            ? "bg-gradient-to-t from-xavf to-rose-400"
                            : "bg-gradient-to-t from-diqqat to-amber-400"
                        }`}
                        style={{ height: barsReady ? `${outHeight}px` : "0px" }}
                      />
                    </div>
                  </div>

                  <div className="border-t border-ip/80 pt-2 text-center space-y-1">
                    <div className="text-[11px] font-semibold text-siyoh truncate">
                      {w.weekLabel}
                    </div>
                    {w.isCashGap ? (
                      <div className="inline-block px-2 py-0.5 rounded-full bg-xavf text-white text-[10px] font-bold tabular-nums">
                        -{w.cashGapUzsMln.toFixed(1)} {dict.mlnUzs}
                      </div>
                    ) : (
                      <div className="inline-block px-2 py-0.5 rounded-full bg-joyida-och text-joyida text-[10px] font-semibold">
                        +{w.cashGapUzsMln === 0 ? dict.status.GREEN : ""}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
