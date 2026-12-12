"""Fața partenerului: propoziție -> ciornă -> „Publică” -> raport.

Autentificarea e simulată: contul trebuie doar să existe și să fie pe fața de partener.
"""

import io
import json
import os
import re
import secrets
import uuid
from datetime import datetime, timezone

import segno
from fastapi import APIRouter, Response
from pydantic import BaseModel, Field

from ai import MAX_CAP, MAX_POINTS, draft_mission
from db import connect
from engine import mission_state, public_mission
from mission_types import QR_PREFIX, TYPES, MissionError, custom_config, validate_custom_config
from posts import post_stats

# Prețul pe vizită verificată, din varianta 1 a modelului de business (propunerea lui Claude, neconfirmată de echipă).
PRICE_PER_VISIT_EUR = float(os.environ.get("MISIUNI_PRICE_PER_VISIT_EUR", "0.50"))

router = APIRouter(prefix="/api/partner")


class DraftIn(BaseModel):
    user_id: str
    sentence: str = Field(min_length=3, max_length=400)


class PublishIn(BaseModel):
    user_id: str
    type: str
    title_ro: str = Field(min_length=1, max_length=80)
    title_en: str = Field(min_length=1, max_length=80)
    desc_ro: str = Field(default="", max_length=600)
    desc_en: str = Field(default="", max_length=600)
    points: int = Field(ge=1, le=MAX_POINTS)
    group_bonus_percent: int = Field(default=20, ge=10, le=50)
    cap: int = Field(ge=1, le=MAX_CAP)
    starts_at: str | None = None
    ends_at: str | None = None
    config: dict | None = None  # doar pentru tipul „custom”: cum dovedește fanul (vezi mission_types)


def _partner(conn, user_id: str):
    user = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    if user is None:
        raise MissionError("user_not_found", 404)
    if user["role"] != "partner":
        raise MissionError("not_partner", 403)
    if not (user["partner_name"] or "").strip():
        raise MissionError("partner_name_missing", 400)
    return user


def _own_mission(conn, mission_id: str, user_id: str):
    m = conn.execute("SELECT * FROM missions WHERE id = ? AND owner_id = ?", (mission_id, user_id)).fetchone()
    if m is None:
        raise MissionError("mission_not_found", 404)
    return m


def _new_code(conn, partner_name: str) -> str:
    """Cod scurt, ușor de scris de mână: primele litere din nume și patru cifre, ex. LIMO-4821."""
    prefix = re.sub(r"[^A-Z0-9]", "", partner_name.upper())[:4] or "STND"
    while True:
        code = f"{prefix}-{secrets.randbelow(9000) + 1000}"
        if conn.execute("SELECT 1 FROM missions WHERE code = ?", (code,)).fetchone() is None:
            return code


def _summary(conn, m) -> dict:
    """Misiunea așa cum o vede partenerul ei: cu cod și cu costul până acum."""
    view = public_mission(conn, m, None)
    visits = view["completions"]
    view.update(
        code=m["code"],
        visits=visits,
        cost_eur=round(visits * PRICE_PER_VISIT_EUR, 2),
        max_cost_eur=None if m["cap"] is None else round(m["cap"] * PRICE_PER_VISIT_EUR, 2),
        price_per_visit_eur=PRICE_PER_VISIT_EUR,
    )
    return view


@router.post("/draft")
def draft(body: DraftIn):
    """Propoziția partenerului devine o ciornă de misiune. Nu se salvează nimic până la „Publică”."""
    with connect() as conn:
        partner = _partner(conn, body.user_id)
    result = draft_mission(body.sentence, partner["partner_name"].strip())
    if "rejected" in result:  # prea vagă sau nesigură: motivul, nu o misiune stricată
        return result
    result["partner_name"] = partner["partner_name"].strip()
    result["price_per_visit_eur"] = PRICE_PER_VISIT_EUR
    result["max_cost_eur"] = round(result["cap"] * PRICE_PER_VISIT_EUR, 2)
    return result


@router.post("/missions")
def publish(body: PublishIn):
    if body.type not in TYPES:
        raise MissionError("type_not_available", 400)
    if body.starts_at and body.ends_at and body.ends_at <= body.starts_at:
        raise MissionError("bad_interval", 400)
    config = None
    if body.type == "custom":
        config = validate_custom_config(body.config)  # nu avem încredere nici în ce întoarce aplicația
    if body.ends_at and body.ends_at < datetime.now(timezone.utc).isoformat(timespec="seconds"):
        raise MissionError("bad_interval", 400)
    with connect() as conn:
        partner = _partner(conn, body.user_id)
        mission_id = uuid.uuid4().hex[:12]
        # codul QR îl au doar misiunile a căror dovadă e scanarea lui
        needs_code = body.type != "custom" or config["proof"] == "qr"
        conn.execute(
            """INSERT INTO missions (id, type, title_ro, title_en, desc_ro, desc_en, partner_name, owner_id,
                                     points, group_bonus_percent, cap, starts_at, ends_at, code, config)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                mission_id, body.type, body.title_ro.strip(), body.title_en.strip(), body.desc_ro.strip(),
                body.desc_en.strip(), partner["partner_name"].strip(), partner["id"], body.points,
                body.group_bonus_percent, body.cap, body.starts_at, body.ends_at,
                _new_code(conn, partner["partner_name"]) if needs_code else None,
                json.dumps(config) if config else "{}",
            ),
        )
        return _summary(conn, _own_mission(conn, mission_id, partner["id"]))


@router.get("/missions")
def my_missions(user_id: str):
    with connect() as conn:
        rows = conn.execute(
            "SELECT * FROM missions WHERE owner_id = ? ORDER BY created_at DESC, rowid DESC", (user_id,)
        ).fetchall()
        return [_summary(conn, m) for m in rows]


@router.get("/missions/{mission_id}/report")
def report(mission_id: str, user_id: str):
    """Raportul: câți oameni au ajuns și cât costă. Ultimul rând din aplicație vine de aici."""
    with connect() as conn:
        m = _own_mission(conn, mission_id, user_id)
        view = _summary(conn, m)
        by_hour = conn.execute(
            """SELECT strftime('%H:00', created_at, 'localtime') AS hour, COUNT(*) AS visits
               FROM completions WHERE mission_id = ?
               GROUP BY strftime('%Y-%m-%d %H', created_at, 'localtime') ORDER BY MIN(created_at)""",
            (mission_id,),
        ).fetchall()
        with_account = conn.execute(
            """SELECT COUNT(*) FROM completions c JOIN users u ON u.id = c.user_id
               WHERE c.mission_id = ? AND u.festival_account IS NOT NULL""",
            (mission_id,),
        ).fetchone()[0]
        last = conn.execute("SELECT MAX(created_at) FROM completions WHERE mission_id = ?", (mission_id,)).fetchone()[0]
        is_post = m["type"] == "custom" and custom_config(dict(m)).get("proof") in ("post", "photo")
        posts = post_stats(conn, mission_id) if is_post else None
    view.update(
        points_given=view["visits"] * m["points"],
        # „Confirmă singur”: nimeni nu verifică, așa că toate vizitele sunt neverificate (partenerul trebuie să știe)
        unverified_visits=view["visits"] if custom_config(dict(m)).get("proof") == "confirm" and m["type"] == "custom" else 0,
        by_hour=[{"hour": r["hour"], "visits": r["visits"]} for r in by_hour],
        with_festival_account=with_account,
        last_visit_at=last,
        # Misiunile de postat: câte postări sunt verificate (prin link sau din captură) și câte așteaptă o privire.
        # Cele care așteaptă nu au primit puncte și nu sunt numărate la vizite.
        posts=posts,
    )
    return view


@router.get("/missions/{mission_id}/qr.png")
def qr_png(mission_id: str, user_id: str):
    """Codul QR al misiunii, de arătat fanilor de pe telefonul partenerului."""
    with connect() as conn:
        m = _own_mission(conn, mission_id, user_id)
    if not m["code"]:
        raise MissionError("no_qr", 404)
    buf = io.BytesIO()
    # micro=False: vezi stand_pages.py (camerele de telefon nu citesc Micro QR).
    segno.make(QR_PREFIX + m["code"], error="m", micro=False).save(buf, kind="png", scale=12, border=2)
    return Response(content=buf.getvalue(), media_type="image/png", headers={"Cache-Control": "max-age=3600"})
