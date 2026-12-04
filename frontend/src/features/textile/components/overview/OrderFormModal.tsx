import React, { useState } from "react";
import { Loader2, X } from "lucide-react";
import type {
  BusinessModel,
  OrderCreateInput,
  OrderUpdateInput,
  TextileOrder,
} from "../../types";

interface OrderFormModalProps {
  existingOrder?: TextileOrder | null;
  onClose: () => void;
  onCreate: (payload: OrderCreateInput) => Promise<void>;
  onUpdate: (orderId: string, payload: OrderUpdateInput) => Promise<void>;
}

export function OrderFormModal({
  existingOrder,
  onClose,
  onCreate,
  onUpdate,
}: OrderFormModalProps): React.JSX.Element {
  const isEdit = Boolean(existingOrder);
  const [orderId, setOrderId] = useState<string>(existingOrder?.id ?? "");
  const [productName, setProductName] = useState<string>(existingOrder?.productName ?? "");
  const [clientName, setClientName] = useState<string>(existingOrder?.clientName ?? "");
  const [lineId, setLineId] = useState<string>(existingOrder?.lineId ?? "1-patok");
  const [businessModel, setBusinessModel] = useState<BusinessModel>(
    existingOrder?.businessModel ?? "FOB"
  );
  const [totalQty, setTotalQty] = useState<string>(String(existingOrder?.totalQty ?? 1000));
  const [cutQty, setCutQty] = useState<string>(String(existingOrder?.cutQty ?? 0));
  const [sewnQty, setSewnQty] = useState<string>(String(existingOrder?.sewnQty ?? 0));
  const [qcPassedQty, setQcPassedQty] = useState<string>(
    String(existingOrder?.qcPassedQty ?? 0)
  );
  const [defectQty, setDefectQty] = useState<string>(String(existingOrder?.defectQty ?? 0));
  const [packedQty, setPackedQty] = useState<string>(String(existingOrder?.packedQty ?? 0));
  const [smvMinutes, setSmvMinutes] = useState<string>(String(existingOrder?.smvMinutes ?? 10));
  const [assignedWorkers, setAssignedWorkers] = useState<string>(
    String(existingOrder?.assignedWorkers ?? 12)
  );
  const [presentWorkers, setPresentWorkers] = useState<string>(
    String(existingOrder?.presentWorkers ?? 12)
  );
  const [absentOverlock, setAbsentOverlock] = useState<string>(
    String(existingOrder?.absentOverlock ?? 0)
  );
  const [absentRaspashivka, setAbsentRaspashivka] = useState<string>(
    String(existingOrder?.absentRaspashivka ?? 0)
  );
  const [deadlineDays, setDeadlineDays] = useState<string>(
    String(existingOrder?.deadlineDays ?? 7)
  );
  const [orderValueUsd, setOrderValueUsd] = useState<string>(
    String(existingOrder?.orderValueUsd ?? 0)
  );
  const [dailyPenaltyPct, setDailyPenaltyPct] = useState<string>("1.0");
  const [paymentDueDays, setPaymentDueDays] = useState<string>(
    String(existingOrder?.paymentDueDays ?? 14)
  );
  const [pieceRateUzs, setPieceRateUzs] = useState<string>(
    String(existingOrder?.pieceRateUzs ?? 5000)
  );
  const [blockerReason, setBlockerReason] = useState<string>(
    existingOrder?.blockerReason ?? ""
  );
  const [saving, setSaving] = useState<boolean>(false);
  const [error, setError] = useState<string>("");

  function toInt(val: string, fallback = 0): number {
    const parsed = Number.parseInt(val, 10);
    return Number.isFinite(parsed) ? Math.max(0, parsed) : fallback;
  }

  function toFloat(val: string, fallback = 0): number {
    const parsed = Number.parseFloat(val);
    return Number.isFinite(parsed) ? Math.max(0, parsed) : fallback;
  }

  async function handleSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (saving) {
      return;
    }
    setError("");
    setSaving(true);
    try {
      const common = {
        client_name: clientName.trim() || "Mijoz",
        product_name: productName.trim(),
        business_model: businessModel,
        line_id: lineId.trim() || "1-patok",
        total_qty: Math.max(1, toInt(totalQty, 1)),
        cut_qty: toInt(cutQty),
        sewn_qty: toInt(sewnQty),
        qc_passed_qty: toInt(qcPassedQty),
        defect_qty: toInt(defectQty),
        packed_qty: toInt(packedQty),
        smv_minutes: Math.max(0.5, toFloat(smvMinutes, 10)),
        assigned_workers: Math.max(1, toInt(assignedWorkers, 1)),
        present_workers: toInt(presentWorkers, 0),
        absent_overlock: toInt(absentOverlock),
        absent_raspashivka: toInt(absentRaspashivka),
        deadline_days: Math.max(1, toInt(deadlineDays, 7)),
        order_value_usd: toFloat(orderValueUsd),
        daily_penalty_pct: toFloat(dailyPenaltyPct, 1),
        payment_due_days: Math.max(1, toInt(paymentDueDays, 14)),
        piece_rate_uzs: toInt(pieceRateUzs),
        blocker_reason: blockerReason.trim(),
      };
      if (isEdit && existingOrder) {
        await onUpdate(existingOrder.id, common);
      } else {
        await onCreate({
          order_id: orderId.trim().toUpperCase(),
          ...common,
        });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Buyurtmani saqlashda xatolik.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-modal-title"
      className="fixed inset-0 z-50 bg-siyoh/35 flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="sheet rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-ip flex items-center justify-between bg-osmon/60">
          <h2 id="order-modal-title" className="text-base font-bold text-siyoh">
            {isEdit ? `Buyurtmani tahrirlash (${existingOrder?.id})` : "Yangi real buyurtma qo'shish"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Yopish"
            className="min-h-[36px] min-w-[36px] rounded-md hover:bg-osmon inline-flex items-center justify-center text-kulrang cursor-pointer"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4 overflow-y-auto">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-xavf-chegara bg-xavf-och px-3.5 py-2.5 text-xs font-medium text-xavf"
            >
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {!isEdit && (
              <div className="space-y-1">
                <label className="text-xs font-semibold text-siyoh">Buyurtma kodi *</label>
                <input
                  type="text"
                  required
                  value={orderId}
                  onChange={(e) => setOrderId(e.target.value)}
                  placeholder="Masalan: ORD-001"
                  className="w-full min-h-[38px] rounded-md border border-ip bg-osmon/40 px-3 text-sm text-siyoh"
                />
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs font-semibold text-siyoh">Mahsulot nomi *</label>
              <input
                type="text"
                required
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="Erkaklar futbolkasi"
                className="w-full min-h-[38px] rounded-md border border-ip bg-osmon/40 px-3 text-sm text-siyoh"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-siyoh">Buyurtmachi *</label>
              <input
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Korxona yoki mijoz nomi"
                className="w-full min-h-[38px] rounded-md border border-ip bg-osmon/40 px-3 text-sm text-siyoh"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-siyoh">Patok / Liniya *</label>
              <input
                type="text"
                required
                value={lineId}
                onChange={(e) => setLineId(e.target.value)}
                placeholder="1-patok"
                className="w-full min-h-[38px] rounded-md border border-ip bg-osmon/40 px-3 text-sm text-siyoh"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-siyoh">Model turi</label>
              <select
                value={businessModel}
                onChange={(e) => setBusinessModel(e.target.value as BusinessModel)}
                className="w-full min-h-[38px] rounded-md border border-ip bg-osmon/40 px-3 text-sm text-siyoh"
              >
                <option value="FOB">FOB (to&apos;liq eksport)</option>
                <option value="CMT">CMT (xizmatga tikish)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-siyoh">Jami reja (dona) *</label>
              <input
                type="number"
                min={1}
                required
                value={totalQty}
                onChange={(e) => setTotalQty(e.target.value)}
                className="w-full min-h-[38px] rounded-md border border-ip bg-osmon/40 px-3 text-sm tabular-nums text-siyoh"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2 border-t border-ip">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-kulrang">Bichildi</label>
              <input
                type="number"
                min={0}
                value={cutQty}
                onChange={(e) => setCutQty(e.target.value)}
                className="w-full min-h-[36px] rounded-md border border-ip bg-osmon/40 px-2.5 text-sm tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-kulrang">Tikildi</label>
              <input
                type="number"
                min={0}
                value={sewnQty}
                onChange={(e) => setSewnQty(e.target.value)}
                className="w-full min-h-[36px] rounded-md border border-ip bg-osmon/40 px-2.5 text-sm tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-kulrang">OTK o&apos;tdi</label>
              <input
                type="number"
                min={0}
                value={qcPassedQty}
                onChange={(e) => setQcPassedQty(e.target.value)}
                className="w-full min-h-[36px] rounded-md border border-ip bg-osmon/40 px-2.5 text-sm tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-kulrang">Brak</label>
              <input
                type="number"
                min={0}
                value={defectQty}
                onChange={(e) => setDefectQty(e.target.value)}
                className="w-full min-h-[36px] rounded-md border border-ip bg-osmon/40 px-2.5 text-sm tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-kulrang">Qadoqlandi</label>
              <input
                type="number"
                min={0}
                value={packedQty}
                onChange={(e) => setPackedQty(e.target.value)}
                className="w-full min-h-[36px] rounded-md border border-ip bg-osmon/40 px-2.5 text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-ip">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-kulrang">SMV (daq/dona)</label>
              <input
                type="number"
                step="0.5"
                min={0.5}
                value={smvMinutes}
                onChange={(e) => setSmvMinutes(e.target.value)}
                className="w-full min-h-[36px] rounded-md border border-ip bg-osmon/40 px-2.5 text-sm tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-kulrang">Belgilangan ishchi</label>
              <input
                type="number"
                min={1}
                value={assignedWorkers}
                onChange={(e) => setAssignedWorkers(e.target.value)}
                className="w-full min-h-[36px] rounded-md border border-ip bg-osmon/40 px-2.5 text-sm tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-kulrang">Bugun bor ishchi</label>
              <input
                type="number"
                min={0}
                value={presentWorkers}
                onChange={(e) => setPresentWorkers(e.target.value)}
                className="w-full min-h-[36px] rounded-md border border-ip bg-osmon/40 px-2.5 text-sm tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-kulrang">Muddat (kun)</label>
              <input
                type="number"
                min={1}
                value={deadlineDays}
                onChange={(e) => setDeadlineDays(e.target.value)}
                className="w-full min-h-[36px] rounded-md border border-ip bg-osmon/40 px-2.5 text-sm tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-kulrang">Overlokchi yo&apos;q</label>
              <input
                type="number"
                min={0}
                value={absentOverlock}
                onChange={(e) => setAbsentOverlock(e.target.value)}
                className="w-full min-h-[36px] rounded-md border border-ip bg-osmon/40 px-2.5 text-sm tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-kulrang">Raspashivkachi yo&apos;q</label>
              <input
                type="number"
                min={0}
                value={absentRaspashivka}
                onChange={(e) => setAbsentRaspashivka(e.target.value)}
                className="w-full min-h-[36px] rounded-md border border-ip bg-osmon/40 px-2.5 text-sm tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-kulrang">Summa ($)</label>
              <input
                type="number"
                step="0.01"
                min={0}
                value={orderValueUsd}
                onChange={(e) => setOrderValueUsd(e.target.value)}
                className="w-full min-h-[36px] rounded-md border border-ip bg-osmon/40 px-2.5 text-sm tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-kulrang">Ishbay (so&apos;m/dona)</label>
              <input
                type="number"
                min={0}
                value={pieceRateUzs}
                onChange={(e) => setPieceRateUzs(e.target.value)}
                className="w-full min-h-[36px] rounded-md border border-ip bg-osmon/40 px-2.5 text-sm tabular-nums"
              />
            </div>
            {!isEdit && (
              <>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-kulrang">Kunlik jarima (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    value={dailyPenaltyPct}
                    onChange={(e) => setDailyPenaltyPct(e.target.value)}
                    className="w-full min-h-[36px] rounded-md border border-ip bg-osmon/40 px-2.5 text-sm tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-kulrang">To&apos;lov kuni</label>
                  <input
                    type="number"
                    min={1}
                    value={paymentDueDays}
                    onChange={(e) => setPaymentDueDays(e.target.value)}
                    className="w-full min-h-[36px] rounded-md border border-ip bg-osmon/40 px-2.5 text-sm tabular-nums"
                  />
                </div>
              </>
            )}
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-siyoh">To&apos;siq / izoh (ixtiyoriy)</label>
            <input
              type="text"
              value={blockerReason}
              onChange={(e) => setBlockerReason(e.target.value)}
              placeholder="Masalan: zamok kutilmoqda yoki mato kechikyapti"
              className="w-full min-h-[38px] rounded-md border border-ip bg-osmon/40 px-3 text-sm text-siyoh"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-ip">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 rounded-md border border-ip bg-mato hover:bg-osmon text-xs font-semibold text-siyoh cursor-pointer"
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[40px] px-5 rounded-md bg-brend hover:bg-brend-chuqur text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {saving && <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />}
              <span>{isEdit ? "Saqlash" : "Qo'shish"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
