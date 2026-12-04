from __future__ import annotations

import asyncio
import base64
import os
import re
from typing import Any, Literal

import httpx

from app.core.logging import get_logger
from app.features.textile.repository import (
    list_manager_chats,
    remove_manager_chat,
    upsert_manager_chat,
)
from app.features.textile.schemas import (
    ApplyDecisionResponse,
    IngestRequest,
    IngestResponse,
    TelegramStatusResponse,
    TelegramSyncResponse,
)
from app.features.textile.service import (
    get_dashboard,
    ingest_report,
    reset_textile_demo,
)

logger = get_logger("hackathon.textile.telegram")

TELEGRAM_API_BASE = "https://api.telegram.org"
ALLOWED_UPDATES = ["message", "edited_message", "callback_query"]

_LAST_UPDATE_OFFSET: int = 0
_CACHED_BOT_USERNAME: str | None = None
_POLLING_ACTIVE: bool = False

_EMOJI_RE = re.compile(
    "["
    "\U0001F1E0-\U0001F1FF"
    "\U0001F300-\U0001FAFF"
    "\U00002600-\U000027BF"
    "\U0000FE0F"
    "\U0000200D"
    "\U00002300-\U000023FF"
    "\U00002B00-\U00002BFF"
    "]+",
    flags=re.UNICODE,
)


def _strip_emojis(text: str) -> str:
    cleaned = _EMOJI_RE.sub("", text)
    return re.sub(r"[ \t]{2,}", " ", cleaned).strip()


def _get_bot_token() -> str:
    return os.getenv("TELEGRAM_BOT_TOKEN", "").strip()


def _resolve_bot_username(token: str) -> str | None:
    global _CACHED_BOT_USERNAME
    if _CACHED_BOT_USERNAME:
        return _CACHED_BOT_USERNAME
    if not token:
        return None
    try:
        with httpx.Client(timeout=4.0) as client:
            resp = client.get(f"{TELEGRAM_API_BASE}/bot{token}/getMe")
            resp.raise_for_status()
            username = resp.json().get("result", {}).get("username")
            if isinstance(username, str) and username.strip():
                _CACHED_BOT_USERNAME = username.strip()
                return _CACHED_BOT_USERNAME
    except (httpx.HTTPError, OSError, ValueError) as exc:
        logger.warning("Failed to resolve Telegram bot username", extra={"extra_fields": {"error": str(exc)}})
    return None


def get_telegram_status() -> TelegramStatusResponse:
    token = _get_bot_token()
    manager_count = len(list_manager_chats())
    if token:
        username = _CACHED_BOT_USERNAME or _resolve_bot_username(token)
        bot_link = f"https://t.me/{username}" if username else None
        return TelegramStatusResponse(
            configured=True,
            mode="live-bot-ready",
            bot_username=username,
            bot_link=bot_link,
            polling_active=_POLLING_ACTIVE,
            manager_chat_count=manager_count,
            webhook_path="/api/textile/telegram/webhook",
            poll_endpoint="/api/textile/telegram/poll-once",
            hint_uz=(
                f"@{username} Telegram boti ishlayapti: gapirib matnga aylantirib yuboring yoki daftar rasmini tashlang, "
                "baza va ekran darrov yangilanadi."
                if username
                else "Telegram bot ulangan: gapirib matn qilib yuborilgan hisobotlarni qabul qilishga tayyor."
            ),
        )
    return TelegramStatusResponse(
        configured=False,
        mode="simulator-only",
        bot_username=None,
        bot_link=None,
        polling_active=False,
        manager_chat_count=manager_count,
        webhook_path="/api/textile/telegram/webhook",
        poll_endpoint="/api/textile/telegram/poll-once",
        hint_uz=(
            "TELEGRAM_BOT_TOKEN kiritilmagan, veb-sahifa orqali "
            "100% oflayn ishlaydi. Token qo'shilsa real bot darhol ulanadi."
        ),
    )


def _download_telegram_file(token: str, file_id: str) -> tuple[str | None, str | None]:
    """Download Telegram photo file as base64 with strict <= 6s timeout."""
    try:
        with httpx.Client(timeout=6.0) as client:
            meta_resp = client.get(f"{TELEGRAM_API_BASE}/bot{token}/getFile", params={"file_id": file_id})
            meta_resp.raise_for_status()
            file_path = meta_resp.json().get("result", {}).get("file_path")
            if not file_path:
                return None, None
            file_resp = client.get(f"{TELEGRAM_API_BASE}/file/bot{token}/{file_path}")
            file_resp.raise_for_status()
            b64 = base64.b64encode(file_resp.content).decode("ascii")
            return b64, str(file_path)
    except (httpx.HTTPError, OSError, ValueError) as exc:
        logger.warning("Failed to download Telegram media", extra={"extra_fields": {"error": str(exc)}})
        return None, None


def _send_telegram_reply(token: str, chat_id: int, text: str) -> bool:
    clean_text = _strip_emojis(text)
    if not token or not clean_text:
        return False
    try:
        with httpx.Client(timeout=5.0) as client:
            resp = client.post(
                f"{TELEGRAM_API_BASE}/bot{token}/sendMessage",
                json={"chat_id": chat_id, "text": clean_text},
            )
            resp.raise_for_status()
            return True
    except (httpx.HTTPError, OSError, ValueError) as exc:
        logger.warning("Failed to send Telegram reply", extra={"extra_fields": {"error": str(exc)}})
        return False


def _answer_callback_query(token: str, callback_query_id: str, text: str = "") -> bool:
    if not token or not callback_query_id:
        return False
    payload: dict[str, Any] = {"callback_query_id": callback_query_id}
    clean = _strip_emojis(text)
    if clean:
        payload["text"] = clean[:180]
    try:
        with httpx.Client(timeout=4.0) as client:
            resp = client.post(
                f"{TELEGRAM_API_BASE}/bot{token}/answerCallbackQuery",
                json=payload,
            )
            resp.raise_for_status()
            return True
    except (httpx.HTTPError, OSError, ValueError) as exc:
        logger.warning("Failed to answer Telegram callback", extra={"extra_fields": {"error": str(exc)}})
        return False


def _format_uzs(amount: int) -> str:
    return f"{amount:,}".replace(",", " ")


def _status_uz(status: str) -> str:
    if status == "RED":
        return "Xavfli"
    if status == "YELLOW":
        return "Diqqat"
    return "Joyida"


def _build_welcome_text() -> str:
    dash = get_dashboard()
    return (
        "Salom! Men tikuv fabrikangizning yordamchisiman.\n"
        f"Fabrika: {dash.factory_name}\n\n"
        "Hisobotni 2 ta oson usulda yuborishingiz mumkin:\n"
        "1. Telefondagi mikrofon tugmasidan foydalanib gapiring va matnga aylangan xabarni yuboring (yoki qo'lda yozing) - baza, platforma va menejerga darrov tushadi.\n"
        "2. Smena daftarini rasmga olib yuboring - o'zim raqamlarni o'qiyman.\n\n"
        "Sinab ko'rish uchun nusxa olib yuboring:\n"
        "3-patok NMN-2401: bugun 420 ta polo tikdik, 2 ta overlokchi kelmadi, OTK 340 ta qabul qildi, 15 tasi qayta tikishga ketdi\n\n"
        "Tez buyruqlar:\n"
        "/holat - Fabrika bugun qanday ishlayapti\n"
        "/buyurtmalar - Qaysi buyurtma kechikyapti\n"
        "/menejer - Shu chatga rahbar xabarlarini ulash (/menejer off - o'chirish)\n"
        "/reset - Sinov raqamlarini boshidan boshlash"
    )


def _build_status_text() -> str:
    dash = get_dashboard()
    kpi = dash.kpi
    top_alert = (
        f"\nEng katta muammo:\n- {dash.balance_alerts[0].message_uz}"
        if dash.balance_alerts
        else "\nHamma sehlarda hisob-kitob toza."
    )
    top_action = (
        f"\nNima qilish kerak:\n- {dash.ai_top_scenarios[0].title_uz} "
        f"(${dash.ai_top_scenarios[0].extra_cost_usd:.0f} sarflab, "
        f"${dash.ai_top_scenarios[0].penalty_saved_usd:.0f} jarimadan qutulasiz)"
        if dash.ai_top_scenarios
        else ""
    )
    return (
        f"{dash.factory_name} - Bugungi holat\n\n"
        f"Xavfli: {kpi.red_count} ta | Diqqat: {kpi.yellow_count} ta | Joyida: {kpi.green_count} ta\n"
        f"Jarima va brak xavfi: ${kpi.total_money_at_risk_usd:,.0f}\n"
        f"Hisobda chiqmayotgan kiyim: {kpi.total_pripiska_units} dona\n"
        f"Oylik kuni kassa yetishmovchiligi: {kpi.peak_cash_gap_uzs_mln:.1f} mln so'm ({kpi.peak_cash_gap_week})"
        f"{top_alert}{top_action}"
    )


def _build_orders_text() -> str:
    dash = get_dashboard()
    lines = ["Barcha buyurtmalar holati:", ""]
    for o in dash.orders:
        label = f"[{_status_uz(o.status)}]"
        delay_txt = f"{o.projected_delay_days} kun kechikyapti" if o.projected_delay_days > 0 else "vaqtida ketadi"
        lines.append(
            f"{label} {o.order_id} - {o.product_name} ({o.line_id}) | "
            f"{delay_txt} | xavf: ${o.money_at_risk_usd:,.0f}"
        )
    return "\n".join(lines)


def _build_committed_reply_text(ingested: IngestResponse) -> str:
    earned_fmt = _format_uzs(ingested.parsed.brigadir_piece_rate_earned_uzs)
    header = f"Hisobotingiz bazaga yozildi ({ingested.parsed.order_id} - {ingested.parsed.line_id})"
    alert_line = (
        f"\nDiqqat:\n- {ingested.new_alerts[0].message_uz}"
        if ingested.new_alerts
        else "\nHamma raqamlar bir-biriga to'g'ri chiqdi."
    )
    top_rec = (
        f"\nTavsiya: {ingested.recommended_scenarios[0].title_uz} "
        f"(${ingested.recommended_scenarios[0].penalty_saved_usd:.0f} jarimani saqlab qoladi)"
        if ingested.recommended_scenarios
        else ""
    )
    return (
        f"{header}\n\n"
        f"{ingested.parsed.summary_uz}\n"
        f"Bugungi ishbay haqingiz: {earned_fmt} so'm"
        f"{alert_line}{top_rec}"
    )


def notify_managers_report_confirmed(
    ingested: IngestResponse,
    sender_name: str,
    transcript_uz: str = "",
) -> int:
    """Broadcast newly saved floor report and order telemetry to all subscribed managers."""
    token = _get_bot_token()
    manager_chats = list_manager_chats()
    if not token or not manager_chats:
        return 0

    parsed = ingested.parsed
    target_order = next(
        (o for o in ingested.dashboard.orders if o.order_id == parsed.order_id),
        None,
    )
    lines = [
        f"Yangi hisobot ({parsed.order_id}, {parsed.line_id})",
        f"Kimdan: {sender_name}",
    ]
    clean_transcript = _strip_emojis(transcript_uz)
    if clean_transcript:
        lines.append(f'Xabar: "{clean_transcript}"')
    lines.append(f"Natija: {parsed.summary_uz}")
    if target_order is not None:
        delay_txt = (
            f"{target_order.projected_delay_days} kun kechikyapti"
            if target_order.projected_delay_days > 0
            else "vaqtida ketadi"
        )
        lines.append(
            f"Buyurtma holati: {_status_uz(target_order.status)} | {delay_txt} | "
            f"Xavf: ${target_order.money_at_risk_usd:,.0f}"
        )
    if ingested.new_alerts:
        lines.append(f"Diqqat: {ingested.new_alerts[0].message_uz}")
    if ingested.recommended_scenarios:
        sc = ingested.recommended_scenarios[0]
        lines.append(f"Tavsiya: {sc.title_uz} (${sc.penalty_saved_usd:.0f} jarimani saqlab qoladi)")
    lines.append("Platformada ham yangilandi.")
    msg = "\n".join(lines)

    sent_count = 0
    for m_chat_id in manager_chats:
        if _send_telegram_reply(token, m_chat_id, msg):
            sent_count += 1
    return sent_count


def notify_managers_decision_applied(res: ApplyDecisionResponse) -> int:
    """Broadcast director's web platform decision to all subscribed Telegram managers."""
    token = _get_bot_token()
    manager_chats = list_manager_chats()
    if not token or not manager_chats:
        return 0

    sim = res.simulation
    kpi = res.dashboard.kpi
    msg = (
        f"Platformada yangi qaror qo'llandi ({sim.order_id}, {sim.order_name})\n"
        f"Kechikish: {sim.before_delay_days} kundan {sim.after_delay_days} kunga o'zgardi\n"
        f"Tavsiya natijasi: {sim.ai_decision_summary_uz}\n"
        f"Fabrika bo'yicha xavfli buyurtmalar: {kpi.red_count} ta | "
        f"Umumiy xavf: ${kpi.total_money_at_risk_usd:,.0f}"
    )

    sent_count = 0
    for m_chat_id in manager_chats:
        if _send_telegram_reply(token, m_chat_id, msg):
            sent_count += 1
    return sent_count


def process_telegram_update(update: dict[str, Any]) -> tuple[int | None, bool]:
    """Process Telegram Bot Update (text/dictation report, ledger photo, or command)."""
    cb = update.get("callback_query")
    if isinstance(cb, dict):
        cb_id = str(cb.get("id", "")).strip()
        token = _get_bot_token()
        if cb_id and token:
            _answer_callback_query(token, cb_id, "Xabarni oddiy matn ko'rinishida yuboring.")
        return None, False

    msg = update.get("message") or update.get("edited_message")
    if not isinstance(msg, dict):
        return None, False

    # Ignore stickers, GIF animations, and dice cleanly (no stickers or emojis in bot flow)
    if msg.get("sticker") or msg.get("animation") or msg.get("dice"):
        return None, False

    chat_id = (msg.get("chat") or {}).get("id")
    token = _get_bot_token()
    raw_text = _strip_emojis(str(msg.get("text") or msg.get("caption") or ""))

    sender = msg.get("from") or {}
    first_name = str(sender.get("first_name", "Brigadir")).strip()
    username = str(sender.get("username", "")).strip()
    sender_name = f"{first_name} (@{username})" if username else first_name

    # Handle interactive slash commands
    parts = raw_text.split() if raw_text.startswith("/") else []
    cmd = parts[0].lower().split("@")[0] if parts else ""
    if cmd in ("/start", "/help"):
        replied = _send_telegram_reply(token, chat_id, _build_welcome_text()) if (token and isinstance(chat_id, int)) else False
        return None, replied
    if cmd in ("/holat", "/status"):
        replied = _send_telegram_reply(token, chat_id, _build_status_text()) if (token and isinstance(chat_id, int)) else False
        return None, replied
    if cmd in ("/buyurtmalar", "/orders"):
        replied = _send_telegram_reply(token, chat_id, _build_orders_text()) if (token and isinstance(chat_id, int)) else False
        return None, replied
    if cmd in ("/menejer", "/rahbar", "/manager"):
        if isinstance(chat_id, int):
            arg = parts[1].lower() if len(parts) > 1 else ""
            if arg in ("off", "stop", "0"):
                remove_manager_chat(chat_id)
                reply = "Rahbar xabarlari bu chat uchun o'chirildi. Qayta yoqish uchun /menejer yuboring."
            else:
                upsert_manager_chat(chat_id, sender_name)
                reply = (
                    "Bu chat rahbar (menejer) sifatida ulandi.\n"
                    "Endi sehdagi barcha hisobotlar va platformadagi qarorlar darhol shu yerga keladi.\n"
                    "O'chirish uchun: /menejer off"
                )
            replied = _send_telegram_reply(token, chat_id, reply) if token else False
            return None, replied
        return None, False
    if cmd == "/reset":
        reset_textile_demo()
        replied = (
            _send_telegram_reply(token, chat_id, "Sinov holati boshlang'ich raqamlarga qaytarildi.")
            if (token and isinstance(chat_id, int))
            else False
        )
        return None, replied

    # Do not accept raw audio/voice files: ask user to send voice-dictated text via Telegram/keyboard
    if isinstance(msg.get("voice"), dict) or isinstance(msg.get("audio"), dict):
        if raw_text:
            # If a transcribed caption accompanied the message, use it as clean text report
            pass
        else:
            guide = (
                "Ovozli fayl o'rniga gapirib matn qilib yuboring "
                "(Telegramdagi matnga aylantirish yoki klaviatura mikrofonidan foydalaning) - "
                "shunda ma'lumotlar darhol bazaga va platformaga tushadi."
            )
            replied = _send_telegram_reply(token, chat_id, guide) if (token and isinstance(chat_id, int)) else False
            return None, replied

    text = raw_text
    channel: Literal["telegram_voice", "telegram_text", "ledger_photo"] = "telegram_text"
    image_b64: str | None = None
    image_mime: Literal["image/png", "image/jpeg", "image/webp"] | None = None

    photos = msg.get("photo")
    if isinstance(photos, list) and photos:
        channel = "ledger_photo"
        if token:
            file_id = str(photos[-1].get("file_id", ""))
            if file_id:
                image_b64, _ = _download_telegram_file(token, file_id)
                image_mime = "image/jpeg"
        if not text and not image_b64:
            text = "Daftar rasmi yuborildi (Telegram)"

    if not text and not image_b64:
        return None, False

    ingested = ingest_report(
        IngestRequest(
            sender_name=sender_name,
            channel=channel,
            message_text=text,
            image_base64=image_b64,
            image_mime_type=image_mime,
        )
    )

    reply_sent = False
    if token and isinstance(chat_id, int):
        reply_text = _build_committed_reply_text(ingested)
        reply_sent = _send_telegram_reply(token, chat_id, reply_text)

    notify_managers_report_confirmed(
        ingested,
        sender_name,
        ingested.parsed.transcript_uz or text,
    )
    return ingested.report_id, reply_sent


def poll_telegram_once() -> TelegramSyncResponse:
    """Pull pending Telegram updates once via getUpdates (no public HTTPS needed)."""
    global _LAST_UPDATE_OFFSET
    token = _get_bot_token()
    if not token:
        return TelegramSyncResponse(
            processed_count=0,
            reports_ingested=[],
            reply_sent_count=0,
            status_note_uz="TELEGRAM_BOT_TOKEN .env da kiritilmagan (simulyator rejimi faol).",
        )

    try:
        with httpx.Client(timeout=6.0) as client:
            resp = client.post(
                f"{TELEGRAM_API_BASE}/bot{token}/getUpdates",
                json={
                    "offset": _LAST_UPDATE_OFFSET,
                    "timeout": 1,
                    "limit": 10,
                    "allowed_updates": ALLOWED_UPDATES,
                },
            )
            resp.raise_for_status()
            updates = resp.json().get("result", [])
    except (httpx.HTTPError, OSError, ValueError) as exc:
        logger.warning("Telegram getUpdates failed", extra={"extra_fields": {"error": str(exc)}})
        return TelegramSyncResponse(
            processed_count=0,
            reports_ingested=[],
            reply_sent_count=0,
            status_note_uz=f"Telegram serveriga ulanib bo'lmadi ({exc}); oflayn simulyator faol.",
        )

    ingested_ids: list[int] = []
    replies = 0
    for upd in updates:
        upd_id = upd.get("update_id")
        if isinstance(upd_id, int):
            _LAST_UPDATE_OFFSET = max(_LAST_UPDATE_OFFSET, upd_id + 1)
        rep_id, replied = process_telegram_update(upd)
        if rep_id is not None:
            ingested_ids.append(rep_id)
        if replied:
            replies += 1

    return TelegramSyncResponse(
        processed_count=len(updates),
        reports_ingested=ingested_ids,
        reply_sent_count=replies,
        status_note_uz=f"{len(ingested_ids)} ta hisobot va {replies} ta Telegram javobi qayta ishlandi.",
    )


async def run_telegram_polling_loop() -> None:
    """Resilient async background long-poller so real phone Telegram messages update UI live."""
    global _LAST_UPDATE_OFFSET, _POLLING_ACTIVE
    token = _get_bot_token()
    if not token:
        return

    _POLLING_ACTIVE = True
    try:
        async with httpx.AsyncClient(timeout=25.0) as client:
            try:
                me_resp = await client.get(f"{TELEGRAM_API_BASE}/bot{token}/getMe")
                if me_resp.status_code == 200:
                    uname = me_resp.json().get("result", {}).get("username")
                    if isinstance(uname, str) and uname.strip():
                        global _CACHED_BOT_USERNAME
                        _CACHED_BOT_USERNAME = uname.strip()
                await client.post(
                    f"{TELEGRAM_API_BASE}/bot{token}/setMyCommands",
                    json={
                        "commands": [
                            {"command": "start", "description": "Boshlash va hisobot yuborish"},
                            {"command": "holat", "description": "Fabrika bugun qanday ishlayapti"},
                            {"command": "buyurtmalar", "description": "Qaysi buyurtmalar kechikyapti"},
                            {"command": "menejer", "description": "Rahbar xabarlarini ulash"},
                            {"command": "reset", "description": "Sinov raqamlarini qaytarish"},
                        ]
                    },
                )
            except (httpx.HTTPError, OSError, ValueError) as exc:
                logger.warning("Telegram startup setup skipped", extra={"extra_fields": {"error": str(exc)}})

            logger.info(
                "telegram_poller_started",
                extra={"extra_fields": {"bot_username": _CACHED_BOT_USERNAME or "unknown"}},
            )

            while True:
                try:
                    resp = await client.post(
                        f"{TELEGRAM_API_BASE}/bot{token}/getUpdates",
                        json={
                            "offset": _LAST_UPDATE_OFFSET,
                            "timeout": 15,
                            "limit": 10,
                            "allowed_updates": ALLOWED_UPDATES,
                        },
                    )
                    resp.raise_for_status()
                    updates = resp.json().get("result", [])
                    for upd in updates:
                        upd_id = upd.get("update_id")
                        if isinstance(upd_id, int):
                            _LAST_UPDATE_OFFSET = max(_LAST_UPDATE_OFFSET, upd_id + 1)
                        await asyncio.to_thread(process_telegram_update, upd)
                except asyncio.CancelledError:
                    raise
                except (httpx.HTTPError, OSError, ValueError) as exc:
                    logger.warning(
                        "Telegram polling error; retrying in 4s",
                        extra={"extra_fields": {"error": str(exc)}},
                    )
                    await asyncio.sleep(4.0)
    finally:
        _POLLING_ACTIVE = False
        logger.info("telegram_poller_stopped")
