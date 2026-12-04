from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field, model_validator

OrderStatus = Literal["RED", "YELLOW", "GREEN"]
BusinessModel = Literal["FOB", "CMT"]
StageName = Literal["Xomashyo", "Bichish", "Tikish", "OTK", "Qadoqlash"]
AnomalyType = Literal[
    "PRIPISKA_OR_HIDDEN_DEFECT",
    "CUTTING_STARVATION",
    "PACKING_BOTTLENECK",
    "MATERIAL_BLOCKER",
]
InputChannel = Literal["telegram_voice", "telegram_text", "ledger_photo"]
SourceMode = Literal["live-api", "local-cache", "deterministic-fallback"]
ScenarioId = Literal["OVERTIME", "REALLOCATE", "SUBCONTRACT"]


class FactorySettings(BaseModel):
    """Real factory configuration and weekly cashflow baseline stored in SQLite."""

    factory_name: str = Field(..., min_length=2, max_length=120)
    currency_rate_uzs: int = Field(..., ge=1000, le=100_000)
    starting_cash_usd: float = Field(default=0.0, ge=0.0, le=10_000_000.0)
    weekly_payroll_ops_usd: float = Field(default=0.0, ge=0.0, le=1_000_000.0)


class FactorySettingsUpdateRequest(BaseModel):
    """Update factory identity, exchange rate, or weekly cashflow baseline."""

    factory_name: str = Field(..., min_length=2, max_length=120)
    currency_rate_uzs: int = Field(..., ge=1000, le=100_000)
    starting_cash_usd: float = Field(default=0.0, ge=0.0, le=10_000_000.0)
    weekly_payroll_ops_usd: float = Field(default=0.0, ge=0.0, le=1_000_000.0)


class OrderCreateRequest(BaseModel):
    """Create a real production order."""

    order_id: str = Field(..., min_length=2, max_length=48)
    client_name: str = Field(..., min_length=1, max_length=120)
    product_name: str = Field(..., min_length=1, max_length=120)
    business_model: BusinessModel = "FOB"
    line_id: str = Field(..., min_length=1, max_length=48)
    total_qty: int = Field(..., ge=1, le=500_000)
    cut_qty: int = Field(default=0, ge=0, le=500_000)
    sewn_qty: int = Field(default=0, ge=0, le=500_000)
    qc_passed_qty: int = Field(default=0, ge=0, le=500_000)
    defect_qty: int = Field(default=0, ge=0, le=100_000)
    packed_qty: int = Field(default=0, ge=0, le=500_000)
    smv_minutes: float = Field(default=10.0, ge=0.5, le=240.0)
    assigned_workers: int = Field(default=10, ge=1, le=500)
    present_workers: int = Field(default=10, ge=0, le=500)
    absent_overlock: int = Field(default=0, ge=0, le=100)
    absent_raspashivka: int = Field(default=0, ge=0, le=100)
    deadline_days: int = Field(default=7, ge=1, le=365)
    order_value_usd: float = Field(default=0.0, ge=0.0, le=10_000_000.0)
    daily_penalty_pct: float = Field(default=1.0, ge=0.0, le=25.0)
    payment_due_days: int = Field(default=14, ge=1, le=180)
    piece_rate_uzs: int = Field(default=5000, ge=0, le=1_000_000)
    blocker_reason: str = Field(default="", max_length=240)


class OrderUpdateRequest(BaseModel):
    """Partial update for an existing production order."""

    client_name: str | None = Field(default=None, min_length=1, max_length=120)
    product_name: str | None = Field(default=None, min_length=1, max_length=120)
    business_model: BusinessModel | None = None
    line_id: str | None = Field(default=None, min_length=1, max_length=48)
    total_qty: int | None = Field(default=None, ge=1, le=500_000)
    cut_qty: int | None = Field(default=None, ge=0, le=500_000)
    sewn_qty: int | None = Field(default=None, ge=0, le=500_000)
    qc_passed_qty: int | None = Field(default=None, ge=0, le=500_000)
    defect_qty: int | None = Field(default=None, ge=0, le=100_000)
    packed_qty: int | None = Field(default=None, ge=0, le=500_000)
    smv_minutes: float | None = Field(default=None, ge=0.5, le=240.0)
    assigned_workers: int | None = Field(default=None, ge=1, le=500)
    present_workers: int | None = Field(default=None, ge=0, le=500)
    absent_overlock: int | None = Field(default=None, ge=0, le=100)
    absent_raspashivka: int | None = Field(default=None, ge=0, le=100)
    deadline_days: int | None = Field(default=None, ge=1, le=365)
    order_value_usd: float | None = Field(default=None, ge=0.0, le=10_000_000.0)
    daily_penalty_pct: float | None = Field(default=None, ge=0.0, le=25.0)
    payment_due_days: int | None = Field(default=None, ge=1, le=180)
    piece_rate_uzs: int | None = Field(default=None, ge=0, le=1_000_000)
    blocker_reason: str | None = Field(default=None, max_length=240)


class SkillUpsertRequest(BaseModel):
    """Create or update a real factory operator skill count."""

    skill_code: str = Field(..., min_length=2, max_length=40)
    skill_label_uz: str = Field(..., min_length=2, max_length=100)
    required_count: int = Field(..., ge=1, le=1000)
    present_count: int = Field(..., ge=0, le=1000)
    daily_wage_usd: float = Field(default=0.0, ge=0.0, le=1000.0)


class SubcontractorCreateRequest(BaseModel):
    """Add a verified partner workshop."""

    partner_id: str | None = Field(default=None, max_length=48)
    name: str = Field(..., min_length=2, max_length=120)
    district: str = Field(default="", max_length=100)
    specialty: str = Field(default="", max_length=120)
    free_daily_capacity_qty: int = Field(default=0, ge=0, le=50_000)
    quality_score_aql: str = Field(default="", max_length=60)
    cost_per_unit_usd: float = Field(default=0.0, ge=0.0, le=1000.0)


class SimulationRequest(BaseModel):
    """What-If operational intervention parameters for an order."""

    order_id: str = Field(..., min_length=1, max_length=48)
    extra_overlock: int = Field(default=0, ge=0, le=25)
    extra_raspashivka: int = Field(default=0, ge=0, le=25)
    overtime_hours: float = Field(default=0.0, ge=0.0, le=6.0)
    subcontract_qty: int = Field(default=0, ge=0, le=10_000)
    resolve_blocker: bool = Field(default=False)


class ActionScenario(BaseModel):
    """Concrete, costed Uzbek operational intervention option."""

    scenario_id: ScenarioId
    title_uz: str
    description_uz: str
    extra_cost_usd: float = Field(..., ge=0.0)
    penalty_saved_usd: float = Field(..., ge=0.0)
    net_benefit_usd: float
    days_recovered: float = Field(..., ge=0.0)
    recommended_params: SimulationRequest


class BalanceAlert(BaseModel):
    """Cross-stage quantity balance or hidden defect/pripiska alert."""

    order_id: str
    order_name: str
    line_id: str
    anomaly_type: AnomalyType
    severity: Literal["CRITICAL", "WARNING"]
    discrepancy_qty: int = Field(..., ge=0)
    financial_impact_usd: float = Field(..., ge=0.0)
    message_uz: str


class SkillLoadItem(BaseModel):
    """Factory-wide skilled operator availability and load."""

    skill_code: str
    skill_label_uz: str
    required_count: int = Field(..., ge=1)
    present_count: int = Field(..., ge=0)
    deficit_count: int = Field(..., ge=0)
    utilization_pct: float = Field(..., ge=0.0)
    status: OrderStatus


class CashflowWeekBucket(BaseModel):
    """Weekly bucket inside the 30-day Money-at-Risk & payroll cashflow radar."""

    week_label: str
    planned_inflow_usd: float
    projected_inflow_usd: float
    outflow_payroll_and_ops_usd: float
    net_balance_usd: float
    cash_gap_usd: float = Field(..., ge=0.0)
    cash_gap_uzs_mln: float = Field(..., ge=0.0)
    payroll_event_uzs_mln: float = Field(..., ge=0.0)
    is_cash_gap: bool


class OrderSummary(BaseModel):
    """Enriched textile production order with SMV, balance, and Money-at-Risk metrics."""

    order_id: str
    client_name: str
    product_name: str
    business_model: BusinessModel
    line_id: str
    total_qty: int
    cut_qty: int
    sewn_qty: int
    qc_passed_qty: int
    defect_qty: int
    packed_qty: int
    remaining_qty: int
    smv_minutes: float
    assigned_workers: int
    present_workers: int
    absent_overlock: int
    absent_raspashivka: int
    daily_capacity_qty: int
    deadline_days: int
    projected_days_to_finish: float
    projected_delay_days: float
    status: OrderStatus
    bottleneck_stage: StageName
    blocker_reason: str
    balance_discrepancy_qty: int
    order_value_usd: float
    daily_penalty_pct: float
    penalty_risk_usd: float
    defect_loss_usd: float
    money_at_risk_usd: float
    payment_due_days: int
    piece_rate_uzs: int


class SubcontractorPartner(BaseModel):
    """Cluster-approved partner workshop stored in SQLite."""

    partner_id: str
    name: str
    district: str
    specialty: str
    free_daily_capacity_qty: int
    quality_score_aql: str
    cost_per_unit_usd: float
    verified_by_cluster: bool = True


class ParsedBrigadirReport(BaseModel):
    """Structured production update extracted from noisy voice/text/photo input."""

    order_id: str = Field(..., min_length=1, max_length=48)
    line_id: str = Field(..., min_length=1, max_length=48)
    cut_delta_qty: int = Field(default=0, ge=0, le=5000)
    sewn_delta_qty: int = Field(default=0, ge=0, le=5000)
    qc_passed_delta_qty: int = Field(default=0, ge=0, le=5000)
    defect_delta_qty: int = Field(default=0, ge=0, le=1000)
    packed_delta_qty: int = Field(default=0, ge=0, le=5000)
    absent_overlock: int = Field(default=0, ge=0, le=15)
    absent_raspashivka: int = Field(default=0, ge=0, le=15)
    blocker_reason: str = Field(default="", max_length=240)
    confidence: float = Field(default=0.92, ge=0.0, le=1.0)
    detected_jargon_terms: list[str] = Field(default_factory=list)
    brigadir_piece_rate_earned_uzs: int = Field(default=0, ge=0)
    transcript_uz: str = Field(default="", max_length=1200)
    summary_uz: str = Field(..., min_length=5, max_length=400)

    @model_validator(mode="after")
    def normalize_line_id(self) -> ParsedBrigadirReport:
        clean = self.line_id.strip()
        if clean.isdigit():
            self.line_id = f"{clean}-patok"
        return self


class IngestRequest(BaseModel):
    """Brigadir shift report via Telegram voice transcript, short text, or ledger photo."""

    sender_name: str = Field(default="Brigadir", min_length=2, max_length=80)
    channel: InputChannel = "telegram_text"
    message_text: str = Field(default="", max_length=2000)
    order_id_hint: str | None = Field(default=None, max_length=48)
    image_base64: str | None = Field(default=None, max_length=7_500_000)
    image_mime_type: Literal["image/png", "image/jpeg", "image/webp"] | None = None
    audio_base64: str | None = Field(default=None, max_length=7_500_000)
    audio_mime_type: (
        Literal[
            "audio/ogg",
            "audio/webm",
            "audio/mp3",
            "audio/wav",
            "audio/mpeg",
            "audio/m4a",
            "audio/opus",
        ]
        | None
    ) = None

    @model_validator(mode="after")
    def validate_payload_presence(self) -> IngestRequest:
        if not self.message_text.strip() and not self.image_base64 and not self.audio_base64:
            raise ValueError("Kamida bitta matn, ovozli xabar yoki daftar rasmi yuborilishi shart.")
        if self.image_base64 and not self.image_mime_type:
            self.image_mime_type = "image/jpeg"
        if self.audio_base64 and not self.audio_mime_type:
            self.audio_mime_type = "audio/ogg"
        return self


class StoredReportItem(BaseModel):
    """Persisted brigadir report history entry for the live activity feed."""

    id: int
    sender_name: str
    channel: InputChannel
    raw_text: str
    has_image: bool
    order_id: str
    line_id: str
    parsed: ParsedBrigadirReport
    source_mode: SourceMode
    latency_ms: float
    created_at: str


class DashboardKpi(BaseModel):
    """Top-level director KPI summary cards."""

    total_orders: int
    red_count: int
    yellow_count: int
    green_count: int
    total_money_at_risk_usd: float
    total_pripiska_units: int
    peak_cash_gap_uzs_mln: float
    peak_cash_gap_week: str
    overall_efficiency_pct: float


class RuntimeTelemetry(BaseModel):
    """Live runtime and resilience status badge metadata."""

    gemini_model: str
    vertex_express_active: bool
    live_api_configured: bool
    demo_fallback_enabled: bool
    db_mode: str


class DashboardResponse(BaseModel):
    """Complete director operational dashboard payload built solely from real SQLite data."""

    factory_name: str
    currency_rate_uzs: int
    settings: FactorySettings
    data_version: int
    public_url: str | None = None
    kpi: DashboardKpi
    orders: list[OrderSummary]
    balance_alerts: list[BalanceAlert]
    skills: list[SkillLoadItem]
    cashflow_30d: list[CashflowWeekBucket]
    recent_reports: list[StoredReportItem]
    subcontractors: list[SubcontractorPartner]
    ai_top_scenarios: list[ActionScenario]
    runtime: RuntimeTelemetry


class IngestResponse(BaseModel):
    """Structured response returned after ingesting a brigadir report."""

    report_id: int
    parsed: ParsedBrigadirReport
    source_mode: SourceMode
    latency_ms: float
    new_alerts: list[BalanceAlert]
    recommended_scenarios: list[ActionScenario]
    dashboard: DashboardResponse


class SimulationResponse(BaseModel):
    """Before/after What-If impact computation with costed Uzbek decision summary."""

    order_id: str
    order_name: str
    before_status: OrderStatus
    after_status: OrderStatus
    before_delay_days: float
    after_delay_days: float
    days_saved: float
    before_money_at_risk_usd: float
    after_money_at_risk_usd: float
    intervention_cost_usd: float
    penalty_saved_usd: float
    net_benefit_usd: float
    cash_gap_reduced_uzs_mln: float
    ai_decision_summary_uz: str
    source_mode: SourceMode
    latency_ms: float
    scenarios: list[ActionScenario]
    projected_cashflow: list[CashflowWeekBucket]


class ApplyDecisionResponse(BaseModel):
    """Response returned when director commits a What-If intervention to live SQLite state."""

    applied: bool
    simulation: SimulationResponse
    dashboard: DashboardResponse


class TelegramStatusResponse(BaseModel):
    """Live Telegram bot bridge configuration status."""

    configured: bool
    mode: Literal["live-bot-ready", "simulator-only"]
    bot_username: str | None = None
    bot_link: str | None = None
    polling_active: bool = False
    manager_chat_count: int = 0
    webhook_path: str
    poll_endpoint: str
    hint_uz: str


class TelegramSyncResponse(BaseModel):
    """Result of processing real Telegram Bot update(s)."""

    processed_count: int
    reports_ingested: list[int]
    reply_sent_count: int
    status_note_uz: str


class TextileArtifactResponse(BaseModel):
    """Metadata returned when exporting a pitch deck or executive PDF report."""

    file_path: str
    download_url: str
    item_count: int
    orders_covered: int
