import { describe, expect, test } from "bun:test";
import { buildSeam } from "../src/features/textile/seam";
import type { TextileOrder } from "../src/features/textile/types";

function makeOrder(overrides: Partial<TextileOrder>): TextileOrder {
  return {
    id: "NMN-2401",
    clientName: "Sinov mijoz",
    productName: "Polo futbolka",
    businessModel: "FOB",
    lineId: "3-patok",
    totalQty: 1000,
    cutQty: 800,
    sewnQty: 600,
    qcPassedQty: 600,
    defectQty: 0,
    packedQty: 400,
    remainingQty: 400,
    smvMinutes: 14,
    assignedWorkers: 25,
    presentWorkers: 25,
    absentOverlock: 0,
    absentRaspashivka: 0,
    dailyCapacityQty: 300,
    deadlineDays: 5,
    projectedDaysToFinish: 5,
    projectedDelayDays: 0,
    status: "GREEN",
    bottleneckStage: "",
    blockerReason: "",
    balanceDiscrepancyQty: 0,
    orderValueUsd: 10000,
    penaltyRiskUsd: 0,
    defectLossUsd: 0,
    moneyAtRiskUsd: 0,
    paymentDueDays: 14,
    pieceRateUzs: 5000,
    ...overrides,
  };
}

describe("buildSeam", () => {
  test("bosqichlar tartibi va nomlari", () => {
    expect(buildSeam(makeOrder({})).stages.map((s) => s.labelUz)).toEqual([
      "Bichish",
      "Tikish",
      "OTK",
      "Qadoq",
    ]);
  });

  test("ulushlar va OTK dagi uzilish", () => {
    const m = buildSeam(
      makeOrder({
        totalQty: 1000,
        cutQty: 800,
        sewnQty: 600,
        qcPassedQty: 500,
        packedQty: 300,
        balanceDiscrepancyQty: 80,
      })
    );
    expect(m.stages.map((s) => s.ratio)).toEqual([0.8, 0.6, 0.5, 0.3]);
    expect(m.breakAt).toBe("qc");
    expect(m.lostQty).toBe(80);
    expect(m.overallRatio).toBeCloseTo(0.55, 5);
  });

  test("farq yo'q yoki manfiy bo'lsa uzilish yo'q", () => {
    expect(buildSeam(makeOrder({ balanceDiscrepancyQty: 0 })).breakAt).toBeNull();
    const neg = buildSeam(makeOrder({ balanceDiscrepancyQty: -5 }));
    expect(neg.breakAt).toBeNull();
    expect(neg.lostQty).toBe(0);
  });

  test("totalQty 0 bo'lsa NaN yo'q", () => {
    const m = buildSeam(makeOrder({ totalQty: 0, cutQty: 10 }));
    expect(m.stages.every((s) => s.ratio === 0)).toBe(true);
    expect(m.overallRatio).toBe(0);
  });

  test("son jamidan oshsa ulush 1 da to'xtaydi", () => {
    expect(buildSeam(makeOrder({ totalQty: 100, cutQty: 140 })).stages[0].ratio).toBe(1);
  });
});
