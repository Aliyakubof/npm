# Tekstil AI Operatsion Kopilot — API Kontrakt (Dasturchi 1 -> Dasturchi 2)

**Base URL (dev):** `http://127.0.0.1:8000` (Vite proxy `/api` -> `http://127.0.0.1:8000`)  
**Swagger UI:** `http://127.0.0.1:8000/docs`  
**Observability:** Har bir javobda `X-Process-Time-Ms` va `X-Request-ID` headerlari keladi.

---

## 1. Asosiy Endpointlar

| Method | Path | Vazifasi | Tezlik / Xavfsizlik |
|---|---|---|---|
| `GET` | `/api/textile/dashboard` | To'liq Rahbar paneli: KPI, 8 ta Namangan buyurtma (svetofor), Pripiska/Balans alertlari, Kadr yuklamasi, 30 kunlik Kassa, Subpudrat hamkorlar, 4 ta Preset, Top 3 AI qaror | `< 25ms` lokal SQLite WAL |
| `GET` | `/api/textile/presets` | Chap panel (Brigadir Simulyatori) uchun 4 ta 1-click tayyor Namangan ssenariy | `< 5ms` |
| `POST` | `/api/textile/ingest` | Brigadir matn/ovoz transkripti yoki daftar rasmi (`image_base64`) -> Gemini parsing + balans tekshiruvi + yangilangan to'liq `dashboard` | `<= 6s` live / `< 10ms` fallback |
| `POST` | `/api/textile/simulate` | Jonli **What-If** simulyatsiyasi -> Before/After muddat, jarima tejovi, sof foyda, yangi kassa va o'zbekcha AI qaror | `<= 8s` live / `< 10ms` fallback |
| `POST` | `/api/textile/apply` | Rahbar tanlagan What-If qarorini **jonli DB ga qo'llash** (buyurtma `RED -> GREEN` ga o'tadi, `Money-at-Risk` tushadi) | `< 25ms` + AI summary |
| `GET` | `/api/textile/telegram/status` | Jonli Telegram Bot holati (`live-bot-ready` yoki `simulator-only`) | `< 5ms` |
| `POST` | `/api/textile/telegram/webhook` | Haqiqiy Telegram Bot API `Update` JSON qabul qilib brigadirga avto-sdelniy javob qaytarish | `<= 8s` |
| `POST` | `/api/textile/telegram/poll-once` | Localhostda webhook'siz real Telegram botdan yangi xabarlarni 1 bosishda tortish | `<= 6s` |
| `POST` | `/api/textile/reset` | 1-click **Reset Demo** (toza Namangan holatiga qaytarish) | `< 30ms` |
| `POST` | `/api/textile/pitch-deck` | Jonli DB ma'lumotlaridan 10 slaydli Dark-Editorial `.pptx` yaratish | `< 300ms` |
| `POST` | `/api/textile/report-pdf` | Jonli DB ma'lumotlaridan Executive `.pdf` hisobot yaratish | `< 200ms` |
| `GET` | `/api/textile/artifacts/{name}` | Yuklab olish (`name`: `pitch-deck` yoki `report-pdf`) | Binary file |

---

## 2. Dasturchi 2 uchun tayyor TypeScript Tiplar (`frontend/src/features/textile/types.ts`)

```typescript
export type OrderStatus = "RED" | "YELLOW" | "GREEN";
export type BusinessModel = "FOB" | "CMT";
export type StageName = "Xomashyo" | "Bichish" | "Tikish" | "OTK" | "Qadoqlash";
export type AnomalyType =
  | "PRIPISKA_OR_HIDDEN_DEFECT"
  | "CUTTING_STARVATION"
  | "PACKING_BOTTLENECK"
  | "MATERIAL_BLOCKER";
export type SkillCode = "overlock" | "raspashivka" | "bichuvchi" | "dazmolchi";
export type InputChannel = "telegram_voice" | "telegram_text" | "ledger_photo";
export type SourceMode = "live-api" | "local-cache" | "deterministic-fallback";
export type ScenarioId = "OVERTIME" | "REALLOCATE" | "SUBCONTRACT";

export interface SimulationRequest {
  order_id: string;
  extra_overlock: number;
  extra_raspashivka: number;
  overtime_hours: number;
  subcontract_qty: number;
  resolve_blocker: boolean;
}

export interface ActionScenario {
  scenario_id: ScenarioId;
  title_uz: string;
  description_uz: string;
  extra_cost_usd: number;
  penalty_saved_usd: number;
  net_benefit_usd: number;
  days_recovered: number;
  recommended_params: SimulationRequest;
}

export interface BalanceAlert {
  order_id: string;
  order_name: string;
  line_id: string;
  anomaly_type: AnomalyType;
  severity: "CRITICAL" | "WARNING";
  discrepancy_qty: number;
  financial_impact_usd: number;
  message_uz: string;
}

export interface SkillLoadItem {
  skill_code: SkillCode;
  skill_label_uz: string;
  required_count: number;
  present_count: number;
  deficit_count: number;
  utilization_pct: number;
  status: OrderStatus;
}

export interface CashflowWeekBucket {
  week_label: string;
  planned_inflow_usd: number;
  projected_inflow_usd: number;
  outflow_payroll_and_ops_usd: number;
  net_balance_usd: number;
  cash_gap_usd: number;
  cash_gap_uzs_mln: number;
  payroll_event_uzs_mln: number;
  is_cash_gap: boolean;
}

export interface OrderSummary {
  order_id: string;
  client_name: string;
  product_name: string;
  business_model: BusinessModel;
  line_id: string;
  total_qty: number;
  cut_qty: number;
  sewn_qty: number;
  qc_passed_qty: number;
  defect_qty: number;
  packed_qty: number;
  remaining_qty: number;
  smv_minutes: number;
  assigned_workers: number;
  present_workers: number;
  absent_overlock: number;
  absent_raspashivka: number;
  daily_capacity_qty: number;
  deadline_days: number;
  projected_days_to_finish: number;
  projected_delay_days: number;
  status: OrderStatus;
  bottleneck_stage: StageName;
  blocker_reason: string;
  balance_discrepancy_qty: number;
  order_value_usd: number;
  daily_penalty_pct: number;
  penalty_risk_usd: number;
  defect_loss_usd: number;
  money_at_risk_usd: number;
  payment_due_days: number;
  piece_rate_uzs: number;
}

export interface SubcontractorPartner {
  partner_id: string;
  name: string;
  district: string;
  specialty: string;
  free_daily_capacity_qty: number;
  quality_score_aql: string;
  cost_per_unit_usd: number;
  verified_by_cluster: boolean;
}

export interface DemoPreset {
  preset_id: string;
  badge: string;
  title_uz: string;
  channel: InputChannel;
  sender_name: string;
  message_text: string;
  expected_highlight_uz: string;
}

export interface ParsedBrigadirReport {
  order_id: string;
  line_id: string;
  cut_delta_qty: number;
  sewn_delta_qty: number;
  qc_passed_delta_qty: number;
  defect_delta_qty: number;
  packed_delta_qty: number;
  absent_overlock: number;
  absent_raspashivka: number;
  blocker_reason: string;
  confidence: number;
  detected_jargon_terms: string[];
  brigadir_piece_rate_earned_uzs: number;
  summary_uz: string;
}

export interface IngestRequest {
  sender_name: string;
  channel: InputChannel;
  message_text: string;
  image_base64?: string | null;
  image_mime_type?: "image/png" | "image/jpeg" | "image/webp" | null;
  audio_base64?: string | null;
  audio_mime_type?: "audio/ogg" | "audio/webm" | "audio/mp3" | "audio/wav" | "audio/mpeg" | null;
}

export interface ApplyDecisionResponse {
  applied: boolean;
  simulation: SimulationResponse;
  dashboard: DashboardResponse;
}

export interface TelegramStatusResponse {
  configured: boolean;
  mode: "live-bot-ready" | "simulator-only";
  bot_username: string | null;
  bot_link: string | null;
  polling_active: boolean;
  webhook_path: string;
  poll_endpoint: string;
  hint_uz: string;
}

export interface StoredReportItem {
  id: number;
  sender_name: string;
  channel: InputChannel;
  raw_text: string;
  has_image: boolean;
  order_id: string;
  line_id: string;
  parsed: ParsedBrigadirReport;
  source_mode: SourceMode;
  latency_ms: number;
  created_at: string;
}

export interface DashboardResponse {
  factory_name: string;
  currency_rate_uzs: number;
  kpi: {
    total_orders: number;
    red_count: number;
    yellow_count: number;
    green_count: number;
    total_money_at_risk_usd: number;
    total_pripiska_units: number;
    peak_cash_gap_uzs_mln: number;
    peak_cash_gap_week: string;
    overall_efficiency_pct: number;
  };
  orders: OrderSummary[];
  balance_alerts: BalanceAlert[];
  skills: SkillLoadItem[];
  cashflow_30d: CashflowWeekBucket[];
  recent_reports: StoredReportItem[];
  subcontractors: SubcontractorPartner[];
  ai_top_scenarios: ActionScenario[];
  presets: DemoPreset[];
  runtime: {
    gemini_model: string;
    vertex_express_active: boolean;
    live_api_configured: boolean;
    demo_fallback_enabled: boolean;
    db_mode: string;
  };
}

export interface IngestResponse {
  report_id: number;
  parsed: ParsedBrigadirReport;
  source_mode: SourceMode;
  latency_ms: number;
  new_alerts: BalanceAlert[];
  recommended_scenarios: ActionScenario[];
  dashboard: DashboardResponse;
}

export interface SimulationResponse {
  order_id: string;
  order_name: string;
  before_status: OrderStatus;
  after_status: OrderStatus;
  before_delay_days: number;
  after_delay_days: number;
  days_saved: number;
  before_money_at_risk_usd: number;
  after_money_at_risk_usd: number;
  intervention_cost_usd: number;
  penalty_saved_usd: number;
  net_benefit_usd: number;
  cash_gap_reduced_uzs_mln: number;
  ai_decision_summary_uz: string;
  source_mode: SourceMode;
  latency_ms: number;
  scenarios: ActionScenario[];
  projected_cashflow: CashflowWeekBucket[];
}
```

---

## 3. Split-Screen UI Ulash Ketma-Ketligi (Dasturchi 2 uchun)

1. **Sahifa ochilganda:** `GET /api/textile/dashboard` ni chaqiring — 1 so'rovda hamma blok (`kpi`, `orders`, `balance_alerts`, `skills`, `cashflow_30d`, `subcontractors`, `ai_top_scenarios`, `presets`) keladi.
2. **Chap panel (Brigadir Telegram & Daftar Simulyatori):**
   - `dashboard.presets` dan 4 ta 1-click tugma chiqaring.
   - Tugma bosilganda yoki matn/daftar rasmi (`FileReader` -> `image_base64`) yuborilganda `POST /api/textile/ingest` chaqiring.
   - Javobdagi `response.dashboard` bilan o'ng panelni darhol yangilang, chap panelda `response.parsed.brigadir_piece_rate_earned_uzs` (ishbay foyda!) va `response.source_mode` badge'ini ko'rsating.
3. **O'ng panel (Rahbar Operatsion Paneli + What-If):**
   - Har bir `ActionScenario` kartasida **"1 klikda sinash"** tugmasi bo'lsin — u `scenario.recommended_params` ni to'g'ridan-to'g'ri `POST /api/textile/simulate` ga yuboradi!
   - Slayderlar (`extra_overlock`, `overtime_hours`, `subcontract_qty`, `resolve_blocker`) o'zgarganda ham `POST /api/textile/simulate` chaqirilib, `before_status -> after_status`, `net_benefit_usd` va `ai_decision_summary_uz` jonli ko'rsatiladi.
4. **Top Header:** `POST /api/textile/reset` ("Reset Demo") + `POST /api/textile/pitch-deck` ("10-Slayd PPTX Yuklash").
