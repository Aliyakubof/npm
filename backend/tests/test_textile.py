from __future__ import annotations

import base64
import time
from pathlib import Path

import pytest
from pypdf import PdfReader

from app.core.db import init_db
from app.features.textile.dataset import DEMO_PRESETS
from app.features.textile.repository import seed_textile_data
from app.features.textile.schemas import IngestRequest, SimulationRequest
from app.features.textile.service import (
    export_pdf_report,
    export_pitch_deck,
    get_dashboard,
    ingest_report,
    reset_textile_demo,
    resolve_textile_artifact,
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


def test_telegram_voice_confirmation_and_manager_broadcast(
    isolated_textile_env: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    import app.features.textile.telegram_bridge as tg_mod
    from app.features.textile.repository import list_manager_chats

    monkeypatch.setenv("TELEGRAM_BOT_TOKEN", "test-bot-token")
    sent_messages: list[tuple[int, str, dict[str, object] | None]] = []
    edited_messages: list[tuple[int, int, str]] = []
    answered_callbacks: list[tuple[str, str]] = []

    def fake_send_msg(
        _token: str,
        chat_id: int,
        text: str,
        reply_markup: dict[str, object] | None = None,
    ) -> tuple[bool, int | None]:
        sent_messages.append((chat_id, text, reply_markup))
        return True, 500 + len(sent_messages)

    def fake_edit_msg(_token: str, chat_id: int, message_id: int, text: str) -> bool:
        edited_messages.append((chat_id, message_id, text))
        return True

    def fake_answer_cb(_token: str, cb_id: str, text: str = "") -> bool:
        answered_callbacks.append((cb_id, text))
        return True

    fake_ogg_b64 = base64.b64encode(b"OggS\x00\x02fake-voice").decode("ascii")
    monkeypatch.setattr(tg_mod, "_download_telegram_file", lambda _t, _f: (fake_ogg_b64, "voice.ogg"))
    monkeypatch.setattr(tg_mod, "_send_telegram_message", fake_send_msg)
    monkeypatch.setattr(tg_mod, "_edit_telegram_message", fake_edit_msg)
    monkeypatch.setattr(tg_mod, "_answer_callback_query", fake_answer_cb)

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

    # 2. Worker sends voice note -> must ask confirmation, NOT commit to DB yet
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
    mid_dash = get_dashboard()
    assert len(mid_dash.recent_reports) == 0
    assert next(o for o in mid_dash.orders if o.order_id == "NMN-2401").sewn_qty == initial_sewn

    assert len(sent_messages) == 1
    confirm_chat, confirm_text, confirm_markup = sent_messages[0]
    assert confirm_chat == 555002
    assert "Ovozli xabaringiz matnga o'girildi" in confirm_text
    assert "Shu ma'lumotlar to'g'rimi?" in confirm_text
    assert tg_mod._strip_emojis(confirm_text) == confirm_text.strip()
    assert confirm_markup is not None
    buttons = confirm_markup["inline_keyboard"][0]  # type: ignore[index]
    assert buttons[0]["text"] == "Ha, to'g'ri"
    assert buttons[1]["text"] == "Yo'q, bekor qilish"
    confirm_data = str(buttons[0]["callback_data"])
    sent_msg_id = 500 + len(sent_messages)

    # 3. Worker taps "Ha, to'g'ri" -> DB updated, message edited, manager notified
    sent_messages.clear()
    rep_ok, replied_ok = tg_mod.process_telegram_update(
        {
            "callback_query": {
                "id": "cb-confirm-1",
                "data": confirm_data,
                "message": {"chat": {"id": 555002}, "message_id": sent_msg_id},
            }
        }
    )
    assert rep_ok is not None and rep_ok >= 1
    assert replied_ok is True
    after_dash = get_dashboard()
    assert len(after_dash.recent_reports) == 1
    assert next(o for o in after_dash.orders if o.order_id == "NMN-2401").sewn_qty == initial_sewn + 380
    assert answered_callbacks[-1] == ("cb-confirm-1", "Bazaga saqlandi")
    assert len(edited_messages) == 1
    assert "Tasdiqlandi va bazaga yozildi" in edited_messages[0][2]
    assert any(
        cid == 777001
        and "Yangi hisobot tasdiqlandi" in txt
        and "Platformada ham yangilandi." in txt
        for cid, txt, _ in sent_messages
    )

    # 4. Duplicate button tap must be idempotent
    sent_messages.clear()
    dup_rep, dup_replied = tg_mod.process_telegram_update(
        {
            "callback_query": {
                "id": "cb-confirm-2",
                "data": confirm_data,
                "message": {"chat": {"id": 555002}, "message_id": sent_msg_id},
            }
        }
    )
    assert dup_rep is None
    assert dup_replied is False
    assert len(get_dashboard().recent_reports) == 1
    assert len(sent_messages) == 0


def test_telegram_voice_cancel_does_not_write_db(
    isolated_textile_env: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    import app.features.textile.telegram_bridge as tg_mod

    monkeypatch.setenv("TELEGRAM_BOT_TOKEN", "test-bot-token")
    markups: list[dict[str, object] | None] = []
    edited_texts: list[str] = []

    fake_ogg_b64 = base64.b64encode(b"OggS\x00\x02cancel-voice").decode("ascii")
    monkeypatch.setattr(tg_mod, "_download_telegram_file", lambda _t, _f: (fake_ogg_b64, "v.ogg"))
    monkeypatch.setattr(
        tg_mod,
        "_send_telegram_message",
        lambda _t, _c, _txt, reply_markup=None: (markups.append(reply_markup) or (True, 901)),
    )
    monkeypatch.setattr(
        tg_mod,
        "_edit_telegram_message",
        lambda _t, _c, _m, txt: (edited_texts.append(txt) or True),
    )
    monkeypatch.setattr(tg_mod, "_answer_callback_query", lambda _t, _id, _txt="": True)

    initial_sewn = next(o for o in get_dashboard().orders if o.order_id == "NMN-2401").sewn_qty
    tg_mod.process_telegram_update(
        {
            "message": {
                "chat": {"id": 555009},
                "from": {"first_name": "Dilshod"},
                "voice": {"file_id": "voice-cancel-1"},
            }
        }
    )
    cancel_data = str(markups[0]["inline_keyboard"][0][1]["callback_data"])  # type: ignore[index]

    rep_id, replied = tg_mod.process_telegram_update(
        {
            "callback_query": {
                "id": "cb-cancel-1",
                "data": cancel_data,
                "message": {"chat": {"id": 555009}, "message_id": 901},
            }
        }
    )
    assert rep_id is None
    assert replied is True
    dash = get_dashboard()
    assert len(dash.recent_reports) == 0
    assert next(o for o in dash.orders if o.order_id == "NMN-2401").sewn_qty == initial_sewn
    assert edited_texts and "Bekor qilindi. Bazaga yozilmadi." in edited_texts[0]



