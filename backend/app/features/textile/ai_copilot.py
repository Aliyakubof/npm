from __future__ import annotations

import base64
import hashlib
import os
import re
from typing import Any

from google import genai
from google.genai import types
from pydantic import BaseModel, Field

from app.core.config import get_settings
from app.core.resilience import DeterministicResilienceEngine
from app.features.textile.schemas import (
    ActionScenario,
    IngestRequest,
    OrderSummary,
    ParsedBrigadirReport,
    SimulationRequest,
    SourceMode,
)

MAX_IMAGE_BYTES = 5 * 1024 * 1024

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


JARGON_KEYWORDS = (
    "patok",
    "liniya",
    "seh",
    "overlok",
    "raspashivka",
    "kroy",
    "bich",
    "otk",
    "brak",
    "peredelka",
    "zamok",
    "furnitura",
    "ribana",
    "futer",
    "dazmol",
    "qadoq",
    "sdelniy",
    "krasilka",
    "raznoton",
    "tugma",
    "birka",
)


class _AiDecisionText(BaseModel):
    decision_summary_uz: str = Field(..., min_length=12, max_length=450)


def _textile_model() -> str:
    return os.getenv("TEXTILE_GEMINI_MODEL", "gemini-3.5-flash-lite").strip() or "gemini-3.5-flash-lite"


def _create_genai_client(timeout_seconds: float | None = None) -> genai.Client:
    settings = get_settings()
    effective_timeout = timeout_seconds if timeout_seconds is not None else settings.ai_timeout_seconds
    return genai.Client(
        vertexai=settings.gemini_use_vertexai,
        api_key=settings.gemini_api_key,
        http_options={"timeout": int(effective_timeout * 1000)},
    )


def _decode_optional_media(
    b64_value: str | None,
    label: str,
) -> tuple[bytes | None, str]:
    if not b64_value:
        return None, ""
    raw_b64 = b64_value.strip()
    if "," in raw_b64 and raw_b64.startswith("data:"):
        raw_b64 = raw_b64.split(",", 1)[1]
    try:
        raw_bytes = base64.b64decode(raw_b64, validate=True)
    except Exception as exc:
        raise ValueError(f"{label} base64 formati noto'g'ri.") from exc
    if len(raw_bytes) == 0 or len(raw_bytes) > MAX_IMAGE_BYTES:
        raise ValueError(f"{label} hajmi 5 MB dan oshmasligi va bo'sh bo'lmasligi kerak.")
    return raw_bytes, hashlib.sha256(raw_bytes).hexdigest()[:12]


def _extract_number_near(text: str, patterns: tuple[str, ...]) -> int:
    for pat in patterns:
        match = re.search(pat, text, flags=re.IGNORECASE)
        if match:
            for grp in match.groups():
                if grp and grp.isdigit():
                    return int(grp)
    return 0


def _match_real_order(
    req: IngestRequest,
    text: str,
    lower: str,
    orders_by_id: dict[str, dict[str, Any]],
) -> tuple[dict[str, Any] | None, str]:
    if req.order_id_hint:
        hint_clean = req.order_id_hint.strip().lower()
        for oid, row in orders_by_id.items():
            if oid.lower() == hint_clean:
                return row, str(row["line_id"])

    for oid in sorted(orders_by_id.keys(), key=len, reverse=True):
        if oid.lower() in lower:
            row = orders_by_id[oid]
            return row, str(row["line_id"])

    line_match = re.search(r"(\d+\s*-\s*(?:patok|liniya|seh))", lower)
    detected_line = line_match.group(1).replace(" ", "") if line_match else ""
    if detected_line:
        for row in orders_by_id.values():
            if str(row["line_id"]).strip().lower() == detected_line:
                return row, str(row["line_id"])

    for row in orders_by_id.values():
        row_line = str(row["line_id"]).strip().lower()
        if row_line and row_line in lower:
            return row, str(row["line_id"])

    return None, detected_line or "Seh"


def _deterministic_parse_report(
    req: IngestRequest,
    orders_by_id: dict[str, dict[str, Any]],
) -> dict[str, Any]:
    """Offline/fallback Uzbek+Russian textile jargon parser operating strictly on real inputs."""
    text = _strip_emojis(req.message_text.strip())
    lower = text.lower()

    matched_row, matched_line = _match_real_order(req, text, lower, orders_by_id)
    order_id = str(matched_row["order_id"]) if matched_row is not None else "BIRIKTIRILMAGAN"
    line_id = matched_line

    cut_delta = _extract_number_near(
        text,
        (
            r"(\d{2,4})\s*(?:ta\s+)?(?:[a-z']+\s+)?(?:bichildi|bichdik|bichib|kroy)",
            r"kroy[:\s]+(\d{2,4})",
        ),
    )
    sewn_delta = _extract_number_near(
        text,
        (
            r"(\d{2,4})\s*(?:ta\s+)?(?:[a-z0-9'\-]+\s+){0,2}(?:tikildi|tikdik|tikib|tayyor|bitdi)",
            r"tikish[:\s]+(\d{2,4})",
        ),
    )
    qc_delta = _extract_number_near(
        text,
        (
            r"otk\s*(?:faqat\s*)?(\d{2,4})",
            r"(\d{2,4})\s*(?:ta\s+|tasini\s+)?otk",
            r"(\d{2,4})\s*(?:ta\s+|tasini\s+)?qabul",
        ),
    )
    defect_delta = _extract_number_near(
        text,
        (
            r"(\d{1,3})\s*(?:ta\s+|tasi\s+)?(?:[a-z']+\s+)?(?:brak|peredelka|qayta)",
            r"brak[:\s]+(\d{1,3})",
        ),
    )
    packed_delta = _extract_number_near(
        text,
        (
            r"(\d{2,4})\s*(?:ta\s+)?(?:qadoqlandi|qadoqladik|upakovka)",
            r"qadoq[:\s]+(\d{2,4})",
        ),
    )
    absent_overlock = _extract_number_near(
        text,
        (r"(\d{1,2})\s*(?:ta\s+|nafar\s+)?overlok[a-z']*\s*(?:kelmadi|yo'q|chiqmadi|yetish)",),
    )
    absent_rasp = _extract_number_near(
        text,
        (r"(\d{1,2})\s*(?:ta\s+|nafar\s+)?raspashivk[a-z']*\s*(?:kelmadi|yo'q|chiqmadi|yetish)",),
    )

    if sewn_delta > 0 and qc_delta == 0 and "otk" not in lower:
        qc_delta = max(0, sewn_delta - defect_delta)

    blockers: list[str] = []
    if "zamok" in lower or "tugma" in lower or "birka" in lower or "furnitura" in lower:
        blockers.append("Zamok, tugma yoki birka tugab qolgan")
    if "raznoton" in lower:
        blockers.append("Mato rangi har xil chiqqan (raznoton) — bichish to'xtagan")
    elif "mato" in lower or "krasilka" in lower or "ribana" in lower:
        blockers.append("Bo'yoqxonadan (krasilka) mato kechikyapti")
    if "dazmol" in lower:
        blockers.append("Dazmol va qadoqlash stolida kiyim yig'ilib qolgan")
    if absent_overlock > 0:
        blockers.append(f"{absent_overlock} ta overlokchi ishga kelmadi")
    if absent_rasp > 0:
        blockers.append(f"{absent_rasp} ta raspashivkachi ishga kelmadi")
    blocker_reason = "; ".join(blockers)

    detected_jargon = [kw for kw in JARGON_KEYWORDS if kw in lower]
    if req.image_base64 and "daftar_ocr" not in detected_jargon:
        detected_jargon.append("daftar_ocr")
    if req.audio_base64 and "ovozli_xabar" not in detected_jargon:
        detected_jargon.append("ovozli_xabar")

    piece_rate = int(matched_row.get("piece_rate_uzs", 0)) if matched_row is not None else 0
    piece_earned = max(qc_delta, sewn_delta) * piece_rate

    discrepancy_note = ""
    if sewn_delta > qc_delta + defect_delta + 15:
        gap = sewn_delta - (qc_delta + defect_delta)
        discrepancy_note = f" Diqqat: {gap} ta kiyim hisobda chiqmayapti."

    if sewn_delta > 0 or qc_delta > 0 or defect_delta > 0 or cut_delta > 0 or packed_delta > 0:
        piece_earned_fmt = f"{piece_earned:,}".replace(",", " ")
        order_tag = f" ({order_id})" if order_id != "BIRIKTIRILMAGAN" else ""
        rate_part = f" Ishbay haqi: {piece_earned_fmt} so'm." if piece_earned > 0 else ""
        summary_uz = (
            f"{line_id}{order_tag}: {sewn_delta} ta tikildi, {qc_delta} ta OTKdan o'tdi, "
            f"{defect_delta} ta brak.{rate_part}{discrepancy_note}"
        )
    elif text:
        order_tag = f" ({order_id})" if order_id != "BIRIKTIRILMAGAN" else ""
        summary_uz = f"{line_id}{order_tag}: {text[:220]}"
    elif req.image_base64 or req.audio_base64:
        summary_uz = (
            f"{line_id}: fayl saqlandi. Aniq sonlarni ajratish uchun AI ulanishi yoki matn izohi kerak."
        )
    else:
        summary_uz = f"{line_id}: hisobot saqlandi."

    transcript_uz = text if text else "[Daftar rasmi yoki ovozli xabar]"

    parsed = ParsedBrigadirReport(
        order_id=order_id,
        line_id=line_id,
        cut_delta_qty=cut_delta,
        sewn_delta_qty=sewn_delta,
        qc_passed_delta_qty=qc_delta,
        defect_delta_qty=defect_delta,
        packed_delta_qty=packed_delta,
        absent_overlock=absent_overlock,
        absent_raspashivka=absent_rasp,
        blocker_reason=blocker_reason,
        confidence=0.94 if not req.image_base64 else 0.85,
        detected_jargon_terms=detected_jargon,
        brigadir_piece_rate_earned_uzs=piece_earned,
        transcript_uz=transcript_uz,
        summary_uz=summary_uz,
    )
    return parsed.model_dump()


def _call_gemini_parse(
    req: IngestRequest,
    image_bytes: bytes | None,
    audio_bytes: bytes | None,
    orders_catalog_text: str,
) -> dict[str, Any]:
    settings = get_settings()
    has_media = bool(image_bytes or audio_bytes)
    effective_timeout = max(settings.ai_timeout_seconds, 15.0) if has_media else settings.ai_timeout_seconds
    client = _create_genai_client(timeout_seconds=effective_timeout)
    catalog_block = (
        orders_catalog_text
        if orders_catalog_text.strip()
        else "Hozircha faol buyurtma kiritilmagan (agar buyurtma kodi aniq bo'lmasa order_id='BIRIKTIRILMAGAN' deb yozing)."
    )
    hint_note = f"\nTanlangan buyurtma: {req.order_id_hint}" if req.order_id_hint else ""
    prompt = (
        "Siz tikuv fabrikasi rahbarining oddiy, tushunarli tilda gaplashadigan aqlli yordamchisisiz. "
        "Brigadir yuborgan ovozli xabar, Telegram yozuvi yoki smena daftari rasmidan aniq raqamlarni JSON qilib chiqaring.\n"
        "Seh so'zlari: patok/liniya = tikuv qatori, kroy = bichish, peredelka = qayta tikish/brak, "
        "zamok/ribana = furnitura/mato to'sig'i, sdelniy = ishbay pul.\n"
        f"Mavjud buyurtmalar:\n{catalog_block}{hint_note}\n\n"
        f"Kim yubordi: {req.sender_name}\nKanal: {req.channel}\nXabar: {req.message_text or '[Ovoz yoki daftar rasmi]'}\n"
        "QOIDALAR:\n"
        "- Raqam va buyurtma kodlarini o'zingizcha to'qib chiqarmang. Agar xabarda hech qaysi mavjud buyurtma mos kelmasa, `order_id` ni `BIRIKTIRILMAGAN` qilib qoldiring.\n"
        "- Agar ovozli xabar (audio) berilgan bo'lsa, xodim aytgan gaplarni so'zma-so'z lotin o'zbek yozuvida `transcript_uz` maydoniga yozing.\n"
        "- Agar matn berilgan bo'lsa, o'sha matnni toza ko'rinishda `transcript_uz` ga qo'ying.\n"
        "- `summary_uz` va `transcript_uz` ni oddiy odam tushunadigan jonli o'zbek tilida yozing (emoji/stikerlarni ISHLATMANG!)."
    )

    if settings.gemini_use_vertexai:
        contents: list[Any] = [prompt]
        if image_bytes and req.image_mime_type:
            contents.append(types.Part.from_bytes(data=image_bytes, mime_type=req.image_mime_type))
        if audio_bytes and req.audio_mime_type:
            contents.append(types.Part.from_bytes(data=audio_bytes, mime_type=req.audio_mime_type))
        response = client.models.generate_content(
            model=_textile_model(),
            contents=contents,
            config={
                "response_mime_type": "application/json",
                "response_schema": ParsedBrigadirReport,
            },
        )
        if not response.text:
            raise ValueError("Gemini Vertex Express returned empty parsed JSON")
        return ParsedBrigadirReport.model_validate_json(response.text).model_dump()

    input_blocks: list[dict[str, Any]] = [{"type": "text", "text": prompt}]
    if image_bytes and req.image_mime_type and req.image_base64:
        clean_b64 = (
            req.image_base64.split(",", 1)[1] if "," in req.image_base64 else req.image_base64
        )
        input_blocks.append({"type": "image", "data": clean_b64, "mime_type": req.image_mime_type})
    if audio_bytes and req.audio_mime_type and req.audio_base64:
        clean_ab64 = (
            req.audio_base64.split(",", 1)[1] if "," in req.audio_base64 else req.audio_base64
        )
        input_blocks.append({"type": "audio", "data": clean_ab64, "mime_type": req.audio_mime_type})

    input_payload: Any = prompt if len(input_blocks) == 1 else input_blocks
    interaction = client.interactions.create(
        model=_textile_model(),
        input=input_payload,
        response_format=ParsedBrigadirReport.model_json_schema(),
        response_mime_type="application/json",
        api_version="v1beta",
        timeout=effective_timeout,
    )
    if not interaction.output_text:
        raise ValueError("Gemini Interactions API returned empty parsed JSON")
    return ParsedBrigadirReport.model_validate_json(interaction.output_text).model_dump()


def parse_brigadir_report(
    req: IngestRequest,
    orders_by_id: dict[str, dict[str, Any]],
) -> tuple[ParsedBrigadirReport, SourceMode, float]:
    """Parse brigadir text/voice/photo via Gemini with SHA-256 cache & deterministic fallback."""
    image_bytes, img_hash = _decode_optional_media(req.image_base64, "Daftar rasmi")
    audio_bytes, aud_hash = _decode_optional_media(req.audio_base64, "Ovozli xabar")
    catalog_lines = [
        f"- {o['order_id']} ({o['line_id']}): {o['product_name']}, piece_rate={o['piece_rate_uzs']} UZS"
        for o in orders_by_id.values()
    ]
    catalog_text = "\n".join(catalog_lines)
    catalog_sig = ",".join(sorted(orders_by_id.keys()))

    settings = get_settings()
    engine = DeterministicResilienceEngine()
    cache_payload = (
        f"{req.channel}:{req.sender_name}:{req.order_id_hint or ''}:"
        f"{req.message_text.strip()}:{img_hash}:{aud_hash}:{catalog_sig}"
    )

    raw_dict, source_mode, elapsed_ms = engine.execute_with_fallback(
        namespace="textile-ingest",
        payload=cache_payload,
        live_fn=(
            (lambda: _call_gemini_parse(req, image_bytes, audio_bytes, catalog_text))
            if settings.gemini_api_key
            else None
        ),
        fallback_fn=lambda: _deterministic_parse_report(req, orders_by_id),
    )

    parsed = ParsedBrigadirReport.model_validate(raw_dict)
    parsed.summary_uz = _strip_emojis(parsed.summary_uz)
    parsed.blocker_reason = _strip_emojis(parsed.blocker_reason)
    parsed.transcript_uz = _strip_emojis(parsed.transcript_uz)
    if not parsed.transcript_uz and req.message_text.strip():
        parsed.transcript_uz = _strip_emojis(req.message_text.strip())

    matched_order = next(
        (row for oid, row in orders_by_id.items() if oid.lower() == parsed.order_id.strip().lower()),
        None,
    )
    if matched_order is not None:
        parsed.order_id = str(matched_order["order_id"])
        expected_piece = max(parsed.qc_passed_delta_qty, parsed.sewn_delta_qty) * int(
            matched_order.get("piece_rate_uzs", 0)
        )
        if parsed.brigadir_piece_rate_earned_uzs == 0 and expected_piece > 0:
            parsed.brigadir_piece_rate_earned_uzs = expected_piece
    else:
        parsed.order_id = "BIRIKTIRILMAGAN"
        parsed.brigadir_piece_rate_earned_uzs = 0

    return parsed, source_mode, elapsed_ms  # type: ignore[return-value]


def generate_simulation_advice_uz(
    order: OrderSummary,
    req: SimulationRequest,
    sim_math: dict[str, Any],
    scenarios: list[ActionScenario],
) -> tuple[str, SourceMode, float]:
    """Produce concise Uzbek executive guidance strictly grounded in deterministic math."""
    settings = get_settings()
    engine = DeterministicResilienceEngine()
    payload_key = (
        f"{order.order_id}:{req.extra_overlock}:{req.extra_raspashivka}:"
        f"{req.overtime_hours}:{req.subcontract_qty}:{req.resolve_blocker}"
    )

    def _fallback() -> dict[str, Any]:
        net = sim_math["net_benefit_usd"]
        saved = sim_math["penalty_saved_usd"]
        cost = sim_math["intervention_cost_usd"]
        days = sim_math["days_saved"]
        after_st = sim_math["after_status"]
        status_word = (
            "vaqtida ulguradi (Yashil)"
            if after_st == "GREEN"
            else ("xavf ancha kamayadi (Sariq)" if after_st == "YELLOW" else "hali kechikish bor (Qizil)")
        )
        if net > 0:
            msg = (
                f"Zo'r yechim! {order.line_id} dagi {order.product_name.lower()} buyurtmasi {days} kun tezroq "
                f"bitadi va {status_word}. ${cost:.0f} sarflab, ${saved:.0f} jarimadan qutulasiz — "
                f"+${net:.0f} sof foyda qoladi."
            )
        elif days > 0:
            msg = (
                f"Buyurtma {days} kun tezlashadi, lekin qo'shimcha xarajat (${cost:.0f}) jarimadan "
                f"(${saved:.0f}) qimmat tushyapti. Yaxshisi '{scenarios[0].title_uz}' yo'lini sinab ko'ring."
            )
        else:
            msg = (
                f"Hozirgi sozlamalar bilan buyurtma hali tezlashmadi. "
                f"'{scenarios[0].title_uz}' tugmasini bosib ko'ring."
            )
        return {"decision_summary_uz": msg}

    def _live() -> dict[str, Any]:
        client = _create_genai_client()
        prompt = (
            "Siz tikuv fabrikasi egasining eng ishonchli yordamchisisiz. "
            "Quyidagi ANIQ HISOB-KITOB asosida rahbarga rasmiyatchiliksiz, oddiy va jonli o'zbek tilida "
            "2 qisqa gap bilan maslahat bering (hech qanday emoji/stikerlarni ISHLATMANG, raqamlarni O'ZGARTIRMANG):\n"
            f"- Buyurtma: {order.order_id} ({order.product_name}, {order.line_id})\n"
            f"- Kechikish: {sim_math['before_delay_days']} kundan {sim_math['after_delay_days']} kunga tushadi "
            f"({sim_math['days_saved']} kun yutiladi)\n"
            f"- Qo'shimcha xarajat: ${sim_math['intervention_cost_usd']:.0f}\n"
            f"- Qutulib qolinadigan jarima: ${sim_math['penalty_saved_usd']:.0f}\n"
            f"- Sof foyda: ${sim_math['net_benefit_usd']:.0f}\n"
            f"- Kassa yengilligi: {sim_math['cash_gap_reduced_uzs_mln']} mln so'm"
        )
        if settings.gemini_use_vertexai:
            resp = client.models.generate_content(
                model=_textile_model(),
                contents=prompt,
                config={
                    "response_mime_type": "application/json",
                    "response_schema": _AiDecisionText,
                },
            )
            if not resp.text:
                raise ValueError("Empty simulation advice response")
            return _AiDecisionText.model_validate_json(resp.text).model_dump()

        interaction = client.interactions.create(
            model=_textile_model(),
            input=prompt,
            response_format=_AiDecisionText.model_json_schema(),
            response_mime_type="application/json",
            api_version="v1beta",
            timeout=settings.ai_timeout_seconds,
        )
        if not interaction.output_text:
            raise ValueError("Empty simulation advice interaction")
        return _AiDecisionText.model_validate_json(interaction.output_text).model_dump()

    res, source_mode, elapsed_ms = engine.execute_with_fallback(
        namespace="textile-simulate",
        payload=payload_key,
        live_fn=_live if settings.gemini_api_key else None,
        fallback_fn=_fallback,
    )
    return _strip_emojis(str(res["decision_summary_uz"])), source_mode, elapsed_ms  # type: ignore[return-value]
