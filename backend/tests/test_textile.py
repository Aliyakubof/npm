from __future__ import annotations

import base64
import time
from pathlib import Path

import pytest
from pypdf import PdfReader

from app.core.db import init_db
from app.features.textile.dataset import DEMO_PRESETS
from app.features.textile.repository import seed_textile_data
from app.features.textile.schemas import (
    IngestRequest,
    PulseActionRequest,
    PulseMoodSimRequest,
    SimulationRequest,
)
from app.features.textile.service import (
    apply_pulse_action,
    apply_what_if_decision,
    export_pdf_report,
    export_pitch_deck,
    get_dashboard,
    get_pulse,
    ingest_report,
    reset_textile_demo,
    resolve_textile_artifact,
    simulate_pulse_mood,
    simulate_what_if,
)


@pytest.fixture()
def isolated_textile_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    """Isolate SQLite DB, AI cache, and artifact files in offline deterministic mode."""
    monkeypatch.setenv("HACKATHON_DB_PATH", str(tmp_path / "textile_test.db"))
    monkeypatch.setenv("HACKATHON_CACHE_PATH", str(tmp_path / "textile_cache.json"))
    monkeypatch.setenv("HACKATHON_ARTIFACTS_DIR", str(tmp_path / "artifacts"))
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("GOOGLE_GENAI_USE_VERTEXAI", "0")
    monkeypatch.setenv("DEMO_FALLBACK", "1")
    init_db()
    seed_textile_data(reset=True)
    return tmp_path


def test_dashboard_latency_smv_and_pripiska_detection(isolated_textile_env: Path) -> None:
    start = time.perf_counter()
    dash = get_dashboard()
    elapsed_ms = (time.perf_counter() - start) * 1000.0

    assert elapsed_ms < 50.0
    assert dash.runtime.db_mode == "WAL"
    assert dash.kpi.total_orders == 8
    assert dash.kpi.red_count >= 2
    assert dash.kpi.total_money_at_risk_usd > 1500.0
    assert dash.kpi.total_pripiska_units >= 80
    assert len(dash.cashflow_30d) == 4
    assert len(dash.presets) == 4
    assert len(dash.subcontractors) == 3
    assert len(dash.ai_top_scenarios) == 3

    # Flagship NMN-2401 must trigger PRIPISKA_OR_HIDDEN_DEFECT alert
    pripiska_alerts = [
        a for a in dash.balance_alerts
        if a.order_id == "NMN-2401" and a.anomaly_type == "PRIPISKA_OR_HIDDEN_DEFECT"
    ]
    assert len(pripiska_alerts) == 1
    assert pripiska_alerts[0].discrepancy_qty == 80


def test_ingest_jargon_voice_and_ledger_photo_fallback(isolated_textile_env: Path) -> None:
    preset = DEMO_PRESETS[0]
    resp = ingest_report(
        IngestRequest(
            sender_name=preset.sender_name,
            channel=preset.channel,
            message_text=preset.message_text,
        )
    )
    assert resp.report_id >= 1
    assert resp.parsed.order_id == "NMN-2401"
    assert resp.parsed.sewn_delta_qty == 420
    assert resp.parsed.qc_passed_delta_qty == 340
    assert resp.parsed.defect_delta_qty == 15
    assert resp.parsed.absent_overlock == 2
    assert resp.parsed.brigadir_piece_rate_earned_uzs > 0
    assert resp.source_mode == "deterministic-fallback"
    assert any(a.anomaly_type == "PRIPISKA_OR_HIDDEN_DEFECT" for a in resp.new_alerts)
    # Discrepancy grew from initial 80 by +65 (420 - 340 - 15) = 145
    nmn2401 = next(o for o in resp.dashboard.orders if o.order_id == "NMN-2401")
    assert nmn2401.balance_discrepancy_qty == 145

    # Pure ledger photo base64 ingest offline fallback
    fake_png_b64 = base64.b64encode(b"\x89PNG\r\n\x1a\nfake-ledger-bytes").decode("ascii")
    photo_resp = ingest_report(
        IngestRequest(
            sender_name="Brigadir Sardor (1-liniya)",
            channel="ledger_photo",
            message_text="1-liniya daftar rasmi",
            image_base64=fake_png_b64,
            image_mime_type="image/png",
        )
    )
    assert photo_resp.parsed.sewn_delta_qty > 0
    assert "daftar_ocr" in photo_resp.parsed.detected_jargon_terms

    # Invalid base64 must raise ValueError cleanly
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


def test_what_if_simulation_recovers_order_and_saves_profit(isolated_textile_env: Path) -> None:
    sim = simulate_what_if(
        SimulationRequest(
            order_id="NMN-2401",
            extra_overlock=2,
            extra_raspashivka=1,
            overtime_hours=3.0,
            subcontract_qty=300,
            resolve_blocker=True,
        )
    )
    assert sim.before_status == "RED"
    assert sim.after_status in ("GREEN", "YELLOW")
    assert sim.days_saved > 0.0
    assert sim.penalty_saved_usd > 0.0
    assert sim.net_benefit_usd > 0.0
    assert len(sim.scenarios) == 3
    assert len(sim.projected_cashflow) == 4
    assert sim.ai_decision_summary_uz

    with pytest.raises(KeyError):
        simulate_what_if(SimulationRequest(order_id="NMN-9999"))


def test_reset_and_10_slide_pitch_deck_and_pdf_export(isolated_textile_env: Path) -> None:
    # Mutate then reset
    ingest_report(
        IngestRequest(
            sender_name="Brigadir",
            channel="telegram_text",
            message_text="3-patok NMN-2401 200 ta tikildi, OTK 120 ta qabul qildi",
        )
    )
    reset_dash = reset_textile_demo()
    assert len(reset_dash.recent_reports) == 0
    nmn2401 = next(o for o in reset_dash.orders if o.order_id == "NMN-2401")
    assert nmn2401.balance_discrepancy_qty == 80

    deck = export_pitch_deck()
    assert deck.item_count == 10
    assert deck.orders_covered == 8
    assert Path(deck.file_path).exists()
    assert resolve_textile_artifact("pitch-deck") is not None

    pdf = export_pdf_report()
    assert pdf.item_count >= 1
    assert len(PdfReader(pdf.file_path).pages) == pdf.item_count
    assert resolve_textile_artifact("report-pdf") is not None
    assert resolve_textile_artifact("unknown") is None


def test_offline_fallback_survives_network_failure_with_api_key_set(
    isolated_textile_env: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Even when GEMINI_API_KEY is set and offline, DEMO_FALLBACK=1 must survive cleanly."""
    monkeypatch.setenv("GEMINI_API_KEY", "AQ.offline-simulated-key")
    monkeypatch.setenv("GOOGLE_GENAI_USE_VERTEXAI", "1")
    monkeypatch.setenv("DEMO_FALLBACK", "1")
    resp = ingest_report(
        IngestRequest(
            sender_name="Brigadir Test",
            channel="telegram_text",
            message_text="2-liniya NMN-2402 xudida zamok tugadi, 160 ta tikildi, OTK 150 ta",
        )
    )
    assert resp.parsed.order_id == "NMN-2402"
    assert resp.source_mode in ("deterministic-fallback", "local-cache")


def test_telegram_ignores_stickers_and_strips_emojis(isolated_textile_env: Path) -> None:
    from app.features.textile.telegram_bridge import (
        _build_orders_text,
        _build_status_text,
        _build_welcome_text,
        _strip_emojis,
        process_telegram_update,
    )

    # Stickers and emoji-only messages must be ignored cleanly
    rep_id, replied = process_telegram_update(
        {"message": {"chat": {"id": 123}, "sticker": {"file_id": "abc"}}}
    )
    assert rep_id is None
    assert replied is False

    rep_id2, replied2 = process_telegram_update(
        {"message": {"chat": {"id": 123}, "text": "\U0001F525\U0001F44D"}}
    )
    assert rep_id2 is None
    assert replied2 is False

    # Outgoing texts and sanitizer must contain zero emoji characters
    assert _strip_emojis("Salom \U0001F3ED 3-patok \u2705") == "Salom 3-patok"
    for text in (_build_welcome_text(), _build_status_text(), _build_orders_text()):
        assert _strip_emojis(text) == text.strip()


def test_telegram_rejects_raw_voice_and_accepts_dictated_text_for_manager(
    isolated_textile_env: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    import app.features.textile.telegram_bridge as tg_mod
    from app.features.textile.repository import list_manager_chats

    monkeypatch.setenv("TELEGRAM_BOT_TOKEN", "test-bot-token")
    sent_messages: list[tuple[int, str]] = []

    def fake_send_reply(_token: str, chat_id: int, text: str) -> bool:
        sent_messages.append((chat_id, text))
        return True

    monkeypatch.setattr(tg_mod, "_send_telegram_reply", fake_send_reply)

    # 1. Manager subscribes via /menejer and survives demo reset
    rep_cmd, replied_cmd = tg_mod.process_telegram_update(
        {
            "message": {
                "chat": {"id": 777001},
                "from": {"first_name": "Rahbar"},
                "text": "/menejer",
            }
        }
    )
    assert rep_cmd is None
    assert replied_cmd is True
    assert list_manager_chats() == [777001]
    reset_textile_demo()
    assert list_manager_chats() == [777001]

    before_dash = get_dashboard()
    initial_sewn = next(o for o in before_dash.orders if o.order_id == "NMN-2401").sewn_qty

    # 2. Raw voice clip without transcribed text must NOT touch DB, asks to dictate text instead
    sent_messages.clear()
    rep_voice, replied_voice = tg_mod.process_telegram_update(
        {
            "message": {
                "chat": {"id": 555002},
                "from": {"first_name": "Akmal", "username": "akmal_3"},
                "voice": {"file_id": "voice-file-1", "mime_type": "audio/ogg"},
            }
        }
    )
    assert rep_voice is None
    assert replied_voice is True
    assert len(get_dashboard().recent_reports) == 0
    assert next(o for o in get_dashboard().orders if o.order_id == "NMN-2401").sewn_qty == initial_sewn
    assert sent_messages and sent_messages[0][0] == 555002
    assert "gapirib matn qilib yuboring" in sent_messages[0][1]
    assert tg_mod._strip_emojis(sent_messages[0][1]) == sent_messages[0][1].strip()

    # 3. Voice-dictated text updates DB immediately, replies to worker, and alerts subscribed manager
    sent_messages.clear()
    rep_txt, replied_txt = tg_mod.process_telegram_update(
        {
            "message": {
                "chat": {"id": 555002},
                "from": {"first_name": "Akmal", "username": "akmal_3"},
                "text": "3-patok NMN-2401 bugun 420 ta polo tikdik, 2 ta overlokchi kelmadi, OTK 340 ta oldi",
            }
        }
    )
    assert rep_txt is not None and rep_txt >= 1
    assert replied_txt is True
    after_dash = get_dashboard()
    assert len(after_dash.recent_reports) == 1
    assert next(o for o in after_dash.orders if o.order_id == "NMN-2401").sewn_qty == initial_sewn + 420
    assert any(cid == 555002 and "Hisobotingiz bazaga yozildi" in txt for cid, txt in sent_messages)
    assert any(
        cid == 777001
        and "Yangi hisobot" in txt
        and "Platformada ham yangilandi." in txt
        for cid, txt in sent_messages
    )


def test_team_pulse_radar_overtime_coupling_action_and_mood_sim(isolated_textile_env: Path) -> None:
    initial = get_pulse()
    assert initial.kpi.total_lines == 8
    assert initial.kpi.high_risk_lines >= 2
    assert initial.kpi.savable_turnover_loss_usd > 1500.0
    assert initial.mood_summary.total_votes > 0
    assert len(initial.recent_comments) > 0

    line_4_before = next(line for line in initial.lines if line.line_id == "4-patok")
    apply_what_if_decision(SimulationRequest(order_id="NMN-2403", overtime_hours=3.0))
    after_overtime = get_pulse()
    line_4_after = next(line for line in after_overtime.lines if line.line_id == "4-patok")
    assert line_4_after.overtime_hours_week > line_4_before.overtime_hours_week
    assert line_4_after.risk_score > line_4_before.risk_score

    line_3_before = next(line for line in after_overtime.lines if line.line_id == "3-patok")
    action_res = apply_pulse_action(PulseActionRequest(line_id="3-patok", action_type="bonus"))
    assert action_res.applied is True
    line_3_after = next(line for line in action_res.pulse.lines if line.line_id == "3-patok")
    assert line_3_after.risk_score < line_3_before.risk_score
    assert line_3_after.last_action_type == "bonus"

    before_tired = action_res.pulse.mood_summary.tired
    after_mood = simulate_pulse_mood(
        PulseMoodSimRequest(line_id="1-liniya", mood="tired", comment_uz="")
    )
    assert after_mood.mood_summary.tired == before_tired + 1
    assert after_mood.recent_comments[0].line_id == "1-liniya"
    assert after_mood.recent_comments[0].mood == "tired"



