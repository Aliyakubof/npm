import type { TextileOrder } from "./types";

export type SeamStageId = "cut" | "sew" | "qc" | "pack";

export interface SeamStage {
  id: SeamStageId;
  labelUz: string;
  qty: number;
  ratio: number;
}

export interface SeamModel {
  stages: SeamStage[];
  breakAt: SeamStageId | null;
  lostQty: number;
  overallRatio: number;
}

function clampRatio(qty: number, totalQty: number): number {
  if (!Number.isFinite(totalQty) || totalQty <= 0 || !Number.isFinite(qty) || qty <= 0) {
    return 0;
  }
  const bounded = Math.min(1, Math.max(0, qty / totalQty));
  return Math.round(bounded * 10_000) / 10_000;
}

/** Build the 4-stage stitched seam progress model and detect any QC balance break. */
export function buildSeam(order: TextileOrder): SeamModel {
  const stages: SeamStage[] = [
    { id: "cut", labelUz: "Bichish", qty: Math.max(0, order.cutQty), ratio: clampRatio(order.cutQty, order.totalQty) },
    { id: "sew", labelUz: "Tikish", qty: Math.max(0, order.sewnQty), ratio: clampRatio(order.sewnQty, order.totalQty) },
    { id: "qc", labelUz: "OTK", qty: Math.max(0, order.qcPassedQty), ratio: clampRatio(order.qcPassedQty, order.totalQty) },
    { id: "pack", labelUz: "Qadoq", qty: Math.max(0, order.packedQty), ratio: clampRatio(order.packedQty, order.totalQty) },
  ];

  const sumRatios = stages.reduce((acc, stage) => acc + stage.ratio, 0);
  const overallRatio = Math.round((sumRatios / stages.length) * 10_000) / 10_000;
  const lostQty = Number.isFinite(order.balanceDiscrepancyQty)
    ? Math.max(0, Math.round(order.balanceDiscrepancyQty))
    : 0;
  const breakAt: SeamStageId | null = lostQty > 0 ? "qc" : null;

  return { stages, breakAt, lostQty, overallRatio };
}
