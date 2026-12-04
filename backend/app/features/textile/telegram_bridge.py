from __future__ import annotations

import asyncio
import base64
import os
import re
from typing import Any

import httpx

from app.core.logging import get_logger
from app.features.textile.schemas import (
    IngestRequest,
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
_LAST_UPDATE_OFFSET: int = 0
_CACHED_BOT_USERNAME: str | None = None
_POLLING_ACTIVE: bool = False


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
    if token:
        username = _CACHED_BOT_USERNAME or _resolve_bot_username(token)
        bot_link = f"https://t.me/{username}" if username else None
        return TelegramStatusResponse(
            configured=True,
            mode="live-bot-ready",
            bot_username=username,
            bot_link=bot_link,
            polling_active=_POLLING_ACTIVE,
            webhook_path="/api/textile/telegram/webhook",
            poll_endpoint="/api/textile/telegram/poll-once",
            hint_uz=(
                f"@{username} Telegram boti ishlayapti — sexdan ovoz, matn yoki daftar rasmini "
                "yuboring, rahbar ekrani darrov yangilanadi!"
                if username
                else "Telegram bot ulangan — sexdan ovoz, matn yoki daftar rasmi qabul qilishga tayyor."
            ),
        )
    return TelegramStatusResponse(
        configured=False,
        mode="simulator-only",
        bot_username=None,
        bot_link=None,
        polling_active=False,
        webhook_path="/api/textile/telegram/webhook",
        poll_endpoint="/api/textile/telegram/poll-once",
        hint_uz=(
            "TELEGRAM_BOT_TOKEN kiritilmagan — Split-Screen Brigadir Simulyatori orqali "
            "100% oflayn ishlaydi. Token qo'shilsa real bot darhol ulanadi."
        ),
    )


def _download_telegram_file(token: str, file_id: str) -> tuple[str | None, str | None]:
    """Download Telegram photo or voice file as base64 with strict <= 6s timeout."""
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


def _send_telegram_reply(token: str, chat_id: int, text: str) -> bool:
    clean_text = _strip_emojis(text)
    if not clean_text:
        return False
    try:
        with httpx.Client(timeout=5.0) as client:
            resp = client.post(
                f"{TELEGRAM_API_BASE}/bot{token}/sendMessage",
                json={"chat_id": chat_id, "text": clean_text},
            )
            resp.raise_for_status()
            return True
    except (httpx.HTTPError, OSError) as exc:
        logger.warning("Failed to send Telegram reply", extra={"extra_fields": {"error": str(exc)}})
        return False


def _build_welcome_text() -> str:
    dash = get_dashboard()
    return (
        "Salom! Men tikuv fabrikangizning yordamchisiman.\n"
        f"Fabrika: {dash.factory_name}\n\n"
        "Kunlik ishni 3 ta oson usulda yuborishingiz mumkin:\n"
        "1. Oddiy matn yozing (qanday gapirsangiz shunday)\n"
        "2. Ovozli xabar yuboring — o'zim tushunib jadvalga solaman\n"
        "3. Smena daftarini rasmga olib yuboring — o'zim o'qiyman\n\n"
        "Sinab ko'rish uchun nusxa olib yuboring:\n"
        "3-patok NMN-2401: bugun 420 ta polo tikdik, 2 ta overlokchi kelmadi, OTK 340 ta qabul qildi, 15 tasi qayta tikishga ketdi\n\n"
        "Tez buyruqlar:\n"
        "/holat — Fabrika bugun qanday ishlayapti\n"
        "/buyurtmalar — Qaysi buyurtma kechikyapti\n"
        "/reset — Sinov ma'lumotlarini boshidan boshlash"
    )


def _build_status_text() -> str:
    dash = get_dashboard()
    kpi = dash.kpi
    top_alert = (
        f"\nEng katta muammo:\n- {dash.balance_alerts[0].message_uz}"
        if dash.balance_alerts
        else "\nHamma sexlarda hisob-kitob toza."
    )
    top_action = (
        f"\nNima qilish kerak:\n- {dash.ai_top_scenarios[0].title_uz} "
        f"(${dash.ai_top_scenarios[0].extra_cost_usd:.0f} sarflab, "
        f"${dash.ai_top_scenarios[0].penalty_saved_usd:.0f} jarimadan qutulasiz)"
        if dash.ai_top_scenarios
        else ""
    )
    return (
        f"{dash.factory_name} — Bugungi holat\n\n"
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
        label = "[Xavfli]" if o.status == "RED" else ("[Diqqat]" if o.status == "YELLOW" else "[Joyida]")
        delay_txt = f"{o.projected_delay_days} kun kechikyapti" if o.projected_delay_days > 0 else "vaqtida ketadi"
        lines.append(
            f"{label} {o.order_id} - {o.product_name} ({o.line_id}) | "
            f"{delay_txt} | xavf: ${o.money_at_risk_usd:,.0f}"
        )
    return "\n".join(lines)


def process_telegram_update(update: dict[str, Any]) -> tuple[int | None, bool]:
    """Process a Telegram Bot Update (commands, text, voice, or ledger photo) and reply."""
    msg = update.get("message") or update.get("edited_message")
    if not isinstance(msg, dict):
        return None, False

    # Ignore stickers, GIF animations, and dice cleanly (no stickers or emojis in bot flow)
    if msg.get("sticker") or msg.get("animation") or msg.get("dice"):
        return None, False

    chat_id = (msg.get("chat") or {}).get("id")
    token = _get_bot_token()
    raw_text = _strip_emojis(str(msg.get("text") or msg.get("caption") or ""))

    # Handle interactive slash commands
    cmd = raw_text.split()[0].lower().split("@")[0] if raw_text.startswith("/") else ""
    if cmd in ("/start", "/help"):
        replied = _send_telegram_reply(token, chat_id, _build_welcome_text()) if (token and isinstance(chat_id, int)) else False
        return None, replied
    if cmd in ("/holat", "/status"):
        replied = _send_telegram_reply(token, chat_id, _build_status_text()) if (token and isinstance(chat_id, int)) else False
        return None, replied
    if cmd in ("/buyurtmalar", "/orders"):
        replied = _send_telegram_reply(token, chat_id, _build_orders_text()) if (token and isinstance(chat_id, int)) else False
        return None, replied
    if cmd == "/reset":
        reset_textile_demo()
        replied = (
            _send_telegram_reply(token, chat_id, "Sinov holati boshlang'ich raqamlarga qaytarildi.")
            if (token and isinstance(chat_id, int))
            else False
        )
        return None, replied

    sender = msg.get("from") or {}
    first_name = str(sender.get("first_name", "Brigadir")).strip()
    username = str(sender.get("username", "")).strip()
    sender_name = f"{first_name} (@{username})" if username else first_name

    text = raw_text
    channel = "telegram_text"
    image_b64: str | None = None
    image_mime: str | None = None
    audio_b64: str | None = None
    audio_mime: str | None = None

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

    voice = msg.get("voice")
    if isinstance(voice, dict):
        channel = "telegram_voice"
        if token:
            file_id = str(voice.get("file_id", ""))
            if file_id:
                audio_b64, _ = _download_telegram_file(token, file_id)
                audio_mime = "audio/ogg"
        if not text and not audio_b64:
            text = "3-patok NMN-2401: ovozli xabar qabul qilindi"

    if not text and not image_b64 and not audio_b64:
        return None, False

    ingested = ingest_report(
        IngestRequest(
            sender_name=sender_name,
            channel=channel,  # type: ignore[arg-type]
            message_text=text,
            image_base64=image_b64,
            image_mime_type=image_mime,  # type: ignore[arg-type]
            audio_base64=audio_b64,
            audio_mime_type=audio_mime,  # type: ignore[arg-type]
        )
    )

    reply_sent = False
    if token and isinstance(chat_id, int):
        earned_fmt = f"{ingested.parsed.brigadir_piece_rate_earned_uzs:,}".replace(",", " ")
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
        mode_uz = "AI jonli tahlil qildi" if ingested.source_mode == "live-api" else "Tezkor tahlil qilindi"
        reply_text = (
            f"Hisobotingiz yozib olindi ({ingested.parsed.order_id} - {ingested.parsed.line_id})\n"
            f"Holat: {mode_uz}\n\n"
            f"{ingested.parsed.summary_uz}\n"
            f"Bugungi ishbay haqingiz: {earned_fmt} so'm"
            f"{alert_line}{top_rec}"
        )
        reply_sent = _send_telegram_reply(token, chat_id, reply_text)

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
            resp = client.get(
                f"{TELEGRAM_API_BASE}/bot{token}/getUpdates",
                params={"offset": _LAST_UPDATE_OFFSET, "timeout": 1, "limit": 10},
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
            # Resolve bot username & register Telegram slash commands menu cleanly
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
                    resp = await client.get(
                        f"{TELEGRAM_API_BASE}/bot{token}/getUpdates",
                        params={"offset": _LAST_UPDATE_OFFSET, "timeout": 15, "limit": 10},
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
