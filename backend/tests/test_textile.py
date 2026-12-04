from __future__ import annotations

import base64
import time
from pathlib import Path

import pytest
from pypdf import PdfReader

from app.core.db import init_db
from app.features.auth.repository import (
    create_telegram_link_token,
    ensure_env_admin_user,
)
from app.features.textile.repository import ensure_textile_defaults, list_manager_chats
from app.features.textile.schemas import (
    FactorySettingsUpdateRequest,
    IngestRequest,
    OrderCreateRequest,
    SimulationRequest,
    SkillUpsertRequest,
    SubcontractorCreateRequest,
)
from app.features.textile.service import (
    create_real_order,
    create_real_subcontractor,
    export_pdf_report,
    export_pitch_deck,
    get_dashboard,
    ingest_report,
    resolve_textile_artifact,
    simulate_what_if,
    update_real_factory_settings,
    upsert_real_skill,
)


@pytest.fixture()
def isolated_textile_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    """Isolate SQLite DB, AI cache, and artifact files with zero fake seed data."""
    monkeypatch.setenv("HACKATHON_DB_PATH", str(tmp_path / "textile_test.db"))
    monkeypatch.setenv("HACKATHON_CACHE_PATH", str(tmp_path / "textile_cache.json"))
    monkeypatch.setenv("HACKATHON_ARTIFACTS_DIR", str(tmp_path / "artifacts"))
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("GOOGLE_GENAI_USE_VERTEXAI", "0")
    monkeypatch.setenv("DEMO_FALLBACK", "1")
    monkeypatch.setenv("ADMIN_USERNAME", "director")
    monkeypatch.setenv("ADMIN_PASSWORD", "SecretPass123!")
    monkeypatch.setenv("FACTORY_NAME", "Real Tikuv Sexi")
    init_db()
    ensure_textile_defaults()
    ensure_env_admin_user()
    return tmp_path


def test_empty_real_dashboard_starts_clean_and_fast(isolated_textile_env: Path) -> None:
    start = time.perf_counter()
    dash = get_dashboard()
    elapsed_ms = (time.perf_counter() - start) * 1000.0

    assert elapsed_ms < 50.0
    assert dash.runtime.db_mode == "WAL"
    assert dash.factory_name == "Real Tikuv Sexi"
    assert dash.kpi.total_orders == 0
    assert dash.orders == []
    assert dash.skills == []
    assert dash.subcontractors == []
    assert dash.balance_alerts == []
    assert dash.recent_reports == []
    assert dash.ai_top_scenarios == []

    # Empty state artifacts must still generate cleanly
    deck = export_pitch_deck()
    assert deck.item_count == 10
    assert deck.orders_covered == 0
    pdf = export_pdf_report()
    assert pdf.item_count >= 1
    assert len(PdfReader(pdf.file_path).pages) == pdf.item_count


def test_real_order_crud_pripiska_and_unlinked_report(isolated_textile_env: Path) -> None:
    update_real_factory_settings(
        FactorySettingsUpdateRequest(
            factory_name="Namangan Real Fabrika",
            currency_rate_uzs=12900,
            starting_cash_usd=5000.0,
            weekly_payroll_ops_usd=3200.0,
        )
    )
    upsert_real_skill(
        SkillUpsertRequest(
            skill_code="overlock",
            skill_label_uz="Overlok ustasi",
            required_count=12,
            present_count=10,
        )
    )
    create_real_subcontractor(
        SubcontractorCreateRequest(
            name="Hamkor Seh Alpha",
            district="Chortoq",
            specialty="Polo",
            free_daily_capacity_qty=300,
            cost_per_unit_usd=0.8,
        )
    )

    dash = create_real_order(
        OrderCreateRequest(
            order_id="ORD-101",
            client_name="Real Buyer",
            product_name="Paxta polo",
            business_model="FOB",
            line_id="3-patok",
            total_qty=2000,
            cut_qty=1200,
            sewn_qty=800,
            qc_passed_qty=720,
            defect_qty=20,
            packed_qty=700,
            smv_minutes=12.0,
            assigned_workers=12,
            present_workers=10,
            absent_overlock=2,
            absent_raspashivka=0,
            deadline_days=3,
            order_value_usd=12_000.0,
            daily_penalty_pct=2.0,
            payment_due_days=5,
            piece_rate_uzs=6000,
            blocker_reason="2 ta overlokchi kelmadi",
        )
    )
    assert dash.kpi.total_orders == 1
    assert dash.orders[0].balance_discrepancy_qty == 60
    assert any(a.anomaly_type == "PRIPISKA_OR_HIDDEN_DEFECT" for a in dash.balance_alerts)

    # Matching real report updates ORD-101
    resp = ingest_report(
        IngestRequest(
            sender_name="Akmal",
            channel="telegram_text",
            message_text="3-patok ORD-101: bugun 400 ta tikdik, OTK 330 ta qabul qildi, 10 ta brak",
        )
    )
    assert resp.parsed.order_id == "ORD-101"
    assert resp.parsed.sewn_delta_qty == 400
    assert resp.parsed.qc_passed_delta_qty == 330
    assert resp.parsed.brigadir_piece_rate_earned_uzs == 400 * 6000
    updated_order = resp.dashboard.orders[0]
    assert updated_order.balance_discrepancy_qty == 120

    # Unmatched report must NOT mutate ORD-101 and must NOT fabricate fake counts
    unmatched = ingest_report(
        IngestRequest(
            sender_name="Usta",
            channel="telegram_text",
            message_text="9-patokda mashina ta'mirda",
        )
    )
    assert unmatched.parsed.order_id == "BIRIKTIRILMAGAN"
    assert unmatched.parsed.brigadir_piece_rate_earned_uzs == 0
    assert unmatched.dashboard.orders[0].sewn_qty == updated_order.sewn_qty

    # Offline photo without numbers must NOT invent 380/310
    fake_png_b64 = base64.b64encode(b"\x89PNG\r\n\x1a\nfake-ledger-bytes").decode("ascii")
    photo_resp = ingest_report(
        IngestRequest(
            sender_name="Brigadir",
            channel="ledger_photo",
            message_text="",
            image_base64=fake_png_b64,
            image_mime_type="image/png",
        )
    )
    assert photo_resp.parsed.sewn_delta_qty == 0
    assert photo_resp.parsed.qc_passed_delta_qty == 0

    with pytest.raises(ValueError):
        ingest_report(
            IngestRequest(
                sender_name="Test",
                channel="ledger_photo",
                message_text="",
                image_base64="%%%not-base64%%%",
                image_mime_type="image/jpeg",
            )
        )


def test_what_if_simulation_and_artifacts(isolated_textile_env: Path) -> None:
    create_real_order(
        OrderCreateRequest(
            order_id="ORD-202",
            client_name="Export Client",
            product_name="Futer xudi",
            business_model="FOB",
            line_id="2-liniya",
            total_qty=1800,
            cut_qty=1000,
            sewn_qty=600,
            qc_passed_qty=580,
            defect_qty=20,
            packed_qty=550,
            smv_minutes=18.0,
            assigned_workers=14,
            present_workers=12,
            absent_overlock=2,
            absent_raspashivka=1,
            deadline_days=3,
            order_value_usd=20_000.0,
            daily_penalty_pct=2.0,
            payment_due_days=6,
            piece_rate_uzs=11_000,
            blocker_reason="Zamok tugab qolgan",
        )
    )

    sim = simulate_what_if(
        SimulationRequest(
            order_id="ORD-202",
            extra_overlock=2,
            extra_raspashivka=1,
            overtime_hours=3.0,
            subcontract_qty=400,
            resolve_blocker=True,
        )
    )
    assert sim.before_status == "RED"
    assert sim.after_status in ("GREEN", "YELLOW")
    assert sim.days_saved > 0.0
    assert sim.penalty_saved_usd > 0.0
    assert len(sim.scenarios) == 3
    assert len(sim.projected_cashflow) == 4
    assert sim.ai_decision_summary_uz

    with pytest.raises(KeyError):
        simulate_what_if(SimulationRequest(order_id="NOPE-999"))

    deck = export_pitch_deck(bot_username="RealBot")
    assert deck.item_count == 10
    assert deck.orders_covered == 1
    assert Path(deck.file_path).exists()
    assert resolve_textile_artifact("pitch-deck") is not None
    assert resolve_textile_artifact("unknown") is None


def test_offline_fallback_survives_network_failure_with_api_key_set(
    isolated_textile_env: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Even when GEMINI_API_KEY is set and offline, DEMO_FALLBACK=1 must survive cleanly."""
    create_real_order(
        OrderCreateRequest(
            order_id="ORD-777",
            client_name="Client",
            product_name="Xudi",
            line_id="2-liniya",
            total_qty=1000,
        )
    )
    monkeypatch.setenv("GEMINI_API_KEY", "AQ.offline-simulated-key")
    monkeypatch.setenv("GOOGLE_GENAI_USE_VERTEXAI", "1")
    monkeypatch.setenv("DEMO_FALLBACK", "1")
    resp = ingest_report(
        IngestRequest(
            sender_name="Brigadir Test",
            channel="telegram_text",
            message_text="2-liniya ORD-777 xudida zamok tugadi, 160 ta tikildi, OTK 150 ta",
        )
    )
    assert resp.parsed.order_id == "ORD-777"
    assert resp.source_mode in ("deterministic-fallback", "local-cache")


def test_telegram_security_binding_otp_and_real_ingest(
    isolated_textile_env: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    import app.features.textile.telegram_bridge as tg_mod

    monkeypatch.setenv("TELEGRAM_BOT_TOKEN", "test-bot-token")
    sent_messages: list[tuple[int, str]] = []

    def fake_send_reply(_token: str, chat_id: int, text: str) -> bool:
        sent_messages.append((chat_id, text))
        return True

    monkeypatch.setattr(tg_mod, "_send_telegram_reply", fake_send_reply)

    # Stickers & emoji-only ignored cleanly
    assert tg_mod.process_telegram_update({"message": {"chat": {"id": 1}, "sticker": {"file_id": "x"}}}) == (None, False)
    assert tg_mod.process_telegram_update({"message": {"chat": {"id": 1}, "text": "\U0001F525\U0001F44D"}}) == (None, False)
    assert tg_mod._strip_emojis("Salom \U0001F3ED 3-patok \u2705") == "Salom 3-patok"

    # Unbound stranger cannot run /kirish, /holat, or /menejer
    for cmd in ("/kirish", "/holat", "/buyurtmalar", "/menejer"):
        sent_messages.clear()
        rep_id, replied = tg_mod.process_telegram_update(
            {"message": {"chat": {"id": 999000}, "from": {"first_name": "Begona"}, "text": cmd}}
        )
        assert rep_id is None and replied is True
        assert "bog'langan menejer" in sent_messages[0][1].lower() or "sozlamalardan" in sent_messages[0][1].lower()
    assert list_manager_chats() == []

    # Bind manager account via one-time link token
    admin = ensure_env_admin_user()
    assert admin is not None
    link_tok = create_telegram_link_token(admin.id, ttl_seconds=600)
    sent_messages.clear()
    _, linked_ok = tg_mod.process_telegram_update(
        {
            "message": {
                "chat": {"id": 777001},
                "from": {"first_name": "Rahbar"},
                "text": f"/start link_{link_tok}",
            }
        }
    )
    assert linked_ok is True
    assert list_manager_chats() == [777001]
    assert "Muvaffaqiyatli bog'landi" in sent_messages[0][1]

    # Bound manager requests /kirish -> receives 6-digit OTP
    sent_messages.clear()
    _, otp_ok = tg_mod.process_telegram_update(
        {"message": {"chat": {"id": 777001}, "from": {"first_name": "Rahbar"}, "text": "/kirish"}}
    )
    assert otp_ok is True
    assert "Platformaga kirish kodi:" in sent_messages[0][1]

    # Create real order & verify floor report from worker updates DB and alerts bound manager
    create_real_order(
        OrderCreateRequest(
            order_id="REAL-1",
            client_name="Mijoz",
            product_name="Polo",
            line_id="3-patok",
            total_qty=1000,
            piece_rate_uzs=5000,
        )
    )
    sent_messages.clear()
    rep_txt, replied_txt = tg_mod.process_telegram_update(
        {
            "message": {
                "chat": {"id": 555002},
                "from": {"first_name": "Akmal", "username": "akmal_3"},
                "text": "3-patok REAL-1 bugun 250 ta tikdik, OTK 200 ta oldi",
            }
        }
    )
    assert rep_txt is not None and rep_txt >= 1 and replied_txt is True
    assert any(cid == 555002 and "Hisobotingiz bazaga yozildi" in txt for cid, txt in sent_messages)
    assert any(cid == 777001 and "Yangi hisobot" in txt for cid, txt in sent_messages)
