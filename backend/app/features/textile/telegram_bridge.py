from __future__ import annotations

import base64
import os
from typing import Any

import httpx

from app.core.logging import get_logger
from app.features.textile.schemas import (
    IngestRequest,
    TelegramStatusResponse,
    TelegramSyncResponse,
)
from app.features.textile.service import ingest_report

logger = get_logger("hackathon.textile.telegram")

TELEGRAM_API_BASE = "https://api.telegram.org"
_LAST_UPDATE_OFFSET: int = 0


def _get_bot_token() -> str:
    return os.getenv("TELEGRAM_BOT_TOKEN", "").strip()


def get_telegram_status() -> TelegramStatusResponse:
    token = _get_bot_token()
    if token:
        return TelegramStatusResponse(
            configured=True,
            mode="live-bot-ready",
            webhook_path="/api/textile/telegram/webhook",
            poll_endpoint="/api/textile/telegram/poll-once",
            hint_uz="Telegram Bot ulangan — sexdan ovoz, matn yoki daftar rasmi qabul qilishga tayyor.",
        )
    return TelegramStatusResponse(
        configured=False,
        mode="simulator-only",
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


def _send_telegram_reply(token: str, chat_id: int, text: str) -> bool:
    try:
        with httpx.Client(timeout=5.0) as client:
            resp = client.post(
                f"{TELEGRAM_API_BASE}/bot{token}/sendMessage",
                json={"chat_id": chat_id, "text": text},
            )
            resp.raise_for_status()
            return True
    except (httpx.HTTPError, OSError) as exc:
        logger.warning("Failed to send Telegram reply", extra={"extra_fields": {"error": str(exc)}})
        return False


def process_telegram_update(update: dict[str, Any]) -> tuple[int | None, bool]:
    """Convert a standard Telegram Bot API Update JSON into an IngestRequest and reply to brigadir."""
    msg = update.get("message") or update.get("edited_message")
    if not isinstance(msg, dict):
        return None, False

    sender = msg.get("from") or {}
    first_name = str(sender.get("first_name", "Brigadir")).strip()
    username = str(sender.get("username", "")).strip()
    sender_name = f"{first_name} (@{username})" if username else first_name

    text = str(msg.get("text") or msg.get("caption") or "").strip()
    token = _get_bot_token()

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
    chat_id = (msg.get("chat") or {}).get("id")
    if token and isinstance(chat_id, int):
        earned_fmt = f"{ingested.parsed.brigadir_piece_rate_earned_uzs:,}".replace(",", " ")
        alert_line = (
            f"\n⚠️ Ogohlantirish: {ingested.new_alerts[0].message_uz}"
            if ingested.new_alerts
            else "\n✅ Bo'g'inlar balansi toza!"
        )
        reply_text = (
            f"✅ Hisobot qabul qilindi ({ingested.parsed.order_id} · {ingested.parsed.line_id})\n"
            f"📊 {ingested.parsed.summary_uz}\n"
            f"💰 Kunlik ishbay (sdelniy) hisob: {earned_fmt} so'm"
            f"{alert_line}"
        )
        reply_sent = _send_telegram_reply(token, chat_id, reply_text)

    return ingested.report_id, reply_sent


def poll_telegram_once() -> TelegramSyncResponse:
    """Pull pending Telegram updates once via getUpdates (ideal for localhost live demo without webhook)."""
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
        status_note_uz=f"{len(ingested_ids)} ta Telegram xabari qayta ishlandi.",
    )
