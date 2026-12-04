# "Chok" dizayn tizimi — bajarish rejasi

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Frontendni "Chok" uslubiga o'tkazish: yangi palitra + Onest shrifti va har buyurtma uchun 4 bosqichli tikuv choki komponenti (uzilish = hisobdagi farq).

**Architecture:** Toza hisob-kitob funksiyasi `buildSeam()` (`seam.ts`) buyurtmadan chok modelini yasaydi va `bun test` bilan sinovdan o'tadi. `SeamTrack.tsx` faqat chizadi (`full` va `compact` variant). Tokenlar `index.css` dagi `@theme` ichida, komponentlar hex o'rniga token klasslardan foydalanadi.

**Tech Stack:** React 19, TypeScript strict, Tailwind v4 (`@theme`), Vite 6, Bun 1.4 test runner, lucide-react.

**Spec:** `docs/superpowers/specs/2026-12-04-chok-design.md`

## Global Constraints
- Backend, API, Telegram bot o'zgarmaydi; yangi npm paket qo'shilmaydi.
- `tsc -b` 0 xato: `any`, `@ts-ignore`, ishlatilmagan import/o'zgaruvchi yo'q.
- Emoji 0 ta (UI matnlari va kodda); `→` belgisi UI matnida ishlatilmaydi.
- Meta qatorlarda `·` bilan ulash o'rniga vergul yoki alohida qator.
- Sarlavhalarda ALL CAPS va bitta so'zni rang bilan ajratish yo'q.
- Barcha matn sodda o'zbekcha (lotin), sentence case.
- `prefers-reduced-motion: reduce` da chok animatsiyasiz darhol ko'rinadi.
- Tokenlar: `paxta #FAFAF7`, `mato #FFFFFF`, `ip #D9D7D0`, `siyoh #1C1D22`, `kulrang #6B6A64`, `indigo #2C3E7A`; holat: `#B42318`, `#B45309`, `#2F7A4D`.
- Push qilinmaydi — faqat mahalliy commit.

## Review Focus
1. `totalQty = 0` yoki son `totalQty` dan katta — chok eni `NaN`/100% dan oshmasligi kerak (Task 2 testlari).
2. 4 soniyalik jonli yangilanish — qiymat o'zgarmasa chok qayta "tikilmasligi" kerak (Task 3, 4-qadam).
3. 360px telefon — uzun mahsulot nomi qisqaradi, bosqich yozuvlari bir-birini bosmaydi (Task 5).
4. Rang ko'rlik — uzilish bo'shliq + "N ta yo'qolgan" matni bilan ham ko'rinadi (Task 3).
5. Klaviatura — barcha tugma va buyurtma qatorlarida ko'rinadigan indigo fokus halqasi (Task 5).

---

### Task 1: Tokenlar va shrift

**Files:**
- Modify: `frontend/index.html` (Google Fonts havolasi, `<body>` klasslari)
- Modify: `frontend/src/index.css`

**Interfaces:**
- Produces: Tailwind klasslar `bg-paxta`, `bg-mato`, `border-ip`, `text-siyoh`, `text-kulrang`, `bg-indigo`/`text-indigo`, `text-xavf`, `text-diqqat`, `text-joyida` (va `bg-*`, `border-*`, `*-och` variantlari). Chok animatsiyasi alohida keyframe emas, Task 3 da `transition` orqali qilinadi.

- [ ] **Step 1:** `index.html` da Manrope + IBM Plex Mono havolasini `family=Onest:wght@400;500;600;700&display=swap` ga almashtiring; `<body>` ga `bg-paxta text-siyoh`; favicon fonini `%232C3E7A` qiling.
- [ ] **Step 2:** `index.css` `@theme` ichiga: `--font-sans: "Onest", ui-sans-serif, system-ui, "Segoe UI", sans-serif;`, `--font-mono` ni o'chiring, `--color-paxta`, `--color-mato`, `--color-ip`, `--color-siyoh`, `--color-kulrang`, `--color-indigo: #2C3E7A`, `--color-indigo-chuqur: #22305F`, `--color-indigo-och: #EEF1F8`, `--color-xavf: #B42318`, `--color-xavf-och: #FDF2F2`, `--color-diqqat: #B45309`, `--color-diqqat-och: #FEF7EC`, `--color-joyida: #2F7A4D`, `--color-joyida-och: #EEF6F1`.
- [ ] **Step 3:** `html`/`body` fonini `var(--color-paxta)`, matnni `var(--color-siyoh)` qiling; `.surface-card` hoshiyasini `var(--color-ip)`, soyani bitta yengil `0 1px 2px rgba(28,29,34,0.04)` ga tushiring.
- [ ] **Step 4:** `stagger-1/2/3`, `animate-value-pop`, `viewEnter` ni o'chiring (avtomatik harakat faqat chokda qoladi). `panelSwap`, `toastIn`, `liveAura` (rangini indigo `rgba(44,62,122,…)` ga), akkordeon va reduced-motion bloki qoladi.
- [ ] **Step 5:** `:focus-visible { outline: 2px solid var(--color-indigo); outline-offset: 2px; }` qo'shing.
- [ ] **Step 6:** `cd frontend; bun run build` — Expected: `tsc` xatosiz, CSS chiqadi. (O'chirilgan klasslar komponentlarda qolsa build o'tadi, ular Task 4–5 da tozalanadi.)
- [ ] **Step 7:** Commit: `git add frontend/index.html frontend/src/index.css; git commit -m "style: Chok tokens and Onest typeface"`

---

### Task 2: Chok modeli `buildSeam()` (TDD)

**Files:**
- Create: `frontend/src/features/textile/seam.ts`
- Test: `frontend/tests/seam.test.ts` (`tsconfig` faqat `src` ni oladi, shuning uchun test tashqarida)

**Interfaces:**
- Consumes: `TextileOrder` (`types.ts`): `totalQty`, `cutQty`, `sewnQty`, `qcPassedQty`, `packedQty`, `balanceDiscrepancyQty`.
- Produces:
```ts
export type SeamStageId = "cut" | "sew" | "qc" | "pack";
export interface SeamStage { id: SeamStageId; labelUz: string; qty: number; ratio: number } // ratio 0..1
export interface SeamModel { stages: SeamStage[]; breakAt: SeamStageId | null; lostQty: number; overallRatio: number }
export function buildSeam(order: TextileOrder): SeamModel;
```

- [ ] **Step 1: Failing testlarni yozing** (`makeOrder(overrides: Partial<TextileOrder>): TextileOrder` — `types.ts` dagi barcha maydonlar neytral qiymatlar bilan to'ldirilgan to'liq obyekt + overrides):
```ts
import { describe, expect, test } from "bun:test";
import { buildSeam } from "../src/features/textile/seam";

test("bosqichlar tartibi va nomlari", () => {
  expect(buildSeam(makeOrder({})).stages.map((s) => s.labelUz)).toEqual(["Bichish", "Tikish", "OTK", "Qadoq"]);
});
test("ulushlar va OTK dagi uzilish", () => {
  const m = buildSeam(makeOrder({ totalQty: 1000, cutQty: 800, sewnQty: 600, qcPassedQty: 500, packedQty: 300, balanceDiscrepancyQty: 80 }));
  expect(m.stages.map((s) => s.ratio)).toEqual([0.8, 0.6, 0.5, 0.3]);
  expect(m.breakAt).toBe("qc");
  expect(m.lostQty).toBe(80);
  expect(m.overallRatio).toBeCloseTo(0.55, 5); // 4 ulushning o'rtachasi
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
```
- [ ] **Step 2:** `cd frontend; bun test tests/seam.test.ts` — Expected: FAIL (`seam` moduli yo'q).
- [ ] **Step 3:** `buildSeam` ni `seam.ts` da yozing: `ratio = totalQty > 0 ? clamp(qty / totalQty, 0, 1) : 0`, ulushni 4 xonagacha yaxlitlang; `lostQty = max(0, balanceDiscrepancyQty)`; `breakAt = lostQty > 0 ? "qc" : null`.
- [ ] **Step 4:** `bun test tests/seam.test.ts` — Expected: 5 pass, 0 fail. `bun run build` — Expected: 0 xato.
- [ ] **Step 5:** Commit: `git add frontend/src/features/textile/seam.ts frontend/tests/seam.test.ts; git commit -m "feat: seam model for order stage progress"`

---

### Task 3: `SeamTrack` komponenti

**Files:**
- Create: `frontend/src/features/textile/components/shared/SeamTrack.tsx`
- Modify: `frontend/src/index.css` (chok klasslari)

**Interfaces:**
- Consumes: `buildSeam`, `SeamModel` (Task 2).
- Produces: `export function SeamTrack({ order, variant }: { order: TextileOrder; variant: "full" | "compact" }): React.JSX.Element`

- [ ] **Step 1:** CSS: `.seam-rail` (balandlik 3px, fon `repeating-linear-gradient(90deg, var(--color-ip) 0 6px, transparent 6px 11px)` — siyrak punktir), `.seam-fill` (`repeating-linear-gradient(90deg, var(--color-indigo) 0 9px, transparent 9px 12px)` — zich chok; `transition: width 900ms cubic-bezier(0.65,0,0.35,1)`). Reduced-motion bloki uni allaqachon o'chiradi.
- [ ] **Step 2:** `full` variant: 4 ta teng segment yonma-yon, har birida `.seam-rail` ustida `.seam-fill` eni `ratio*100%`; segment ostida nom (15px, `text-siyoh`) va son (`tabular-nums`, `text-kulrang`, masalan "420 ta"). `breakAt` segmenti oldida 10px bo'shliq + kichik `xavf` rangli doira, ostida `text-xavf` matni: `"{lostQty} ta yo'qolgan"`. Ildizga `role="img"` va `aria-label`: `"Bichish 80%, Tikish 60%, OTK 50%, Qadoq 30%. 80 ta kiyim hisobda yo'q"` (uzilish bo'lmasa oxirgi gapsiz).
- [ ] **Step 3:** `compact` variant: bitta 3px chiziq, to'ldirilishi `overallRatio`; uzilish bo'lsa chiziq o'rtasida xavf rangli 6px nuqta; yozuvlar yo'q, `aria-label` o'sha.
- [ ] **Step 4:** "Tikilish" animatsiyasi: `const [shown, setShown] = useState(0)` va `useEffect(() => { const id = requestAnimationFrame(() => setShown(1)); return () => cancelAnimationFrame(id); }, [])` — enlar `ratio * shown` bo'yicha. Shunda mount paytida bir marta tikiladi, keyingi qayta renderlarda faqat qiymat o'zgarsa `transition` ishlaydi (4 soniyalik polling qayta tikmaydi).
- [ ] **Step 5:** `bun run build` — Expected: 0 xato.
- [ ] **Step 6:** Commit: `git add frontend/src/features/textile/components/shared/SeamTrack.tsx frontend/src/index.css; git commit -m "feat: SeamTrack stitched progress component"`

---

### Task 4: Fabrika ekraniga ulash

**Files:**
- Modify: `frontend/src/features/textile/components/overview/FactoryView.tsx`
- Modify: `frontend/src/features/textile/components/shared/StatusPill.tsx`

**Interfaces:**
- Consumes: `SeamTrack` (Task 3), tokenlar (Task 1).

- [ ] **Step 1:** Buyurtma ro'yxatida har qator ostiga `<SeamTrack order={order} variant="compact" />`; meta qatori `"3-patok, 5 kun kechikyapti"` (vergul bilan, `·` emas). Qator `min-h-[56px]`.
- [ ] **Step 2:** O'ng panelda "Hozirgi holat" ichidagi `Tikildi/OTK o'tdi/Farq` raqamlar qatorini `<SeamTrack order={selectedOrder} variant="full" />` bilan almashtiring; `blockerReason` matni chok ustida qoladi. Panel `key={selectedOrder.id}` bilan qayta yaratiladi, shuning uchun boshqa buyurtma tanlansa chok yana tikiladi.
- [ ] **Step 3:** 3 ta katta raqam: `font-mono` ni olib tashlang (Onest + `tabular-nums`), o'lcham 34px, `stagger-*` va `animate-value-pop` klasslarini o'chiring.
- [ ] **Step 4:** Barcha `#165B33`/`#114828`/`#EEF6F1` asosiy-tugma ranglarini `bg-indigo hover:bg-indigo-chuqur`, tanlangan holatni `bg-indigo-och` + `shadow-[inset_3px_0_0_var(--color-indigo)]` ga almashtiring. Qolgan hexlarni tokenlarga o'tkazing (`#191918`→`text-siyoh`, `#63625C`/`#8F8E86`→`text-kulrang`, `#E8E6E0`/`#ECEAE4`→`border-ip`).
- [ ] **Step 5:** `StatusPill`: `xavf/diqqat/joyida` va `*-och` tokenlari.
- [ ] **Step 6:** `bun run build` — Expected: 0 xato. `Select-String -Path src -Pattern "165B33|font-mono|stagger-" -Recurse` — Expected: `FactoryView.tsx` va `StatusPill.tsx` da natija yo'q.
- [ ] **Step 7:** Commit: `git commit -am "feat: Factory view uses seam tracks and Chok palette"`

---

### Task 5: Sexdan xabar, sarlavha va mobil

**Files:**
- Modify: `frontend/src/App.tsx`
- Modify: `frontend/src/features/textile/components/brigadir/FloorReportView.tsx`

**Interfaces:**
- Consumes: `SeamTrack` (Task 3), tokenlar (Task 1).

- [ ] **Step 1:** `FloorReportView` hisobot kartasida `data.orders.find((o) => o.id === rep.orderId)` topilsa `<SeamTrack variant="compact" />`; topilmasa chok ko'rsatilmaydi. Meta `"3-patok, NMN-2401"` (vergul). `font-mono` olib tashlanadi.
- [ ] **Step 2:** `App.tsx`: logo fonini `bg-indigo`, tab almashtirgich va tugmalar tokenlarda; footer matni `"Tekstil Yordamchi. Internet uzilsa ham ishlaydi"`; toastlar `joyida/diqqat` tokenlarida.
- [ ] **Step 3:** Mobil: barcha bosiladigan elementlar `min-h-[44px]`; 640px dan kichikda sarlavha 2 qatorga o'tadi (logo+tab, keyin utilitalar), mahsulot nomlari `truncate`.
- [ ] **Step 4:** `bun run build` — Expected: 0 xato. `Select-String -Path src -Pattern "#165B33|#F6F6F2|font-mono|Manrope" -Recurse` — Expected: natija yo'q.
- [ ] **Step 5:** Commit: `git commit -am "feat: floor tab, header and mobile on Chok system"`

---

### Task 6: Yakuniy tekshiruv va jonli server

**Files:** (o'zgartirish yo'q, faqat tekshiruv)

- [ ] **Step 1:** `cd frontend; bun test` — Expected: 5 pass. `bun run build` — Expected: 0 xato.
- [ ] **Step 2:** Emoji skaneri (avvalgi Python Unicode skript) `frontend/src` bo'yicha — Expected: `TOTAL_HITS=0`; `Select-String -Path frontend/src -Pattern "→| · " -Recurse` UI matnlarida — Expected: yo'q.
- [ ] **Step 3:** `cd backend; ruff check app tests` — `All checks passed!`; `pytest -v` (sandboxdan tashqarida) — 8 passed.
- [ ] **Step 4:** Eski uvicorn daemonini to'xtatib, qayta ishga tushiring; `/`, yangi `assets/*.css|js`, `/api/textile/dashboard` — 200, HTML ichida `Onest` bor.
- [ ] **Step 5:** Qo'lda tekshiruv (foydalanuvchi bilan): 1440px va 360px kenglikda NMN-2401 da OTK uzilishi va "80 ta yo'qolgan" ko'rinadi; preset hisobot yuborilganda farq 145 ga oshib, chok silliq yangilanadi; Tab tugmasi bilan fokus halqasi ko'rinadi.
- [ ] **Step 6:** `git grep -I --cached -E "AQ\.Ab8RN6|9234396310|AAGyblVV"` — natija yo'q. Push qilinmaydi.
