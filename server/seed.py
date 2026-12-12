"""Misiuni de probă, puse o singură dată, când tabela e goală. Standurile sunt inventate."""

import sqlite3
from datetime import datetime, timedelta, timezone

DEMO_MISSIONS = [
    {
        "id": "stand-limonada",
        "code": "LIMO-2026",
        "title_ro": "Standul de limonadă",
        "title_en": "Lemonade stand",
        "desc_ro": "Treci pe la standul de limonadă și scanează codul de pe tejghea.",
        "desc_en": "Stop by the lemonade stand and scan the code on the counter.",
        "partner_name": "Limonada Verde (demo)",
        "points": 50,
        "cap": 500,
    },
    {
        "id": "stand-merch",
        "code": "MERCH-2026",
        "title_ro": "Standul de merch",
        "title_en": "Merch stand",
        "desc_ro": "Aruncă un ochi la tricourile festivalului și scanează codul de la casă.",
        "desc_en": "Have a look at the festival T-shirts and scan the code at the till.",
        "partner_name": "NIBIRU Merch (demo)",
        "points": 30,
        "cap": None,
    },
    {
        "id": "punct-reciclare",
        "code": "ECO-2026",
        "title_ro": "Punctul de reciclare",
        "title_en": "Recycling point",
        "desc_ro": "Du un pahar la reciclat și scanează codul de pe container.",
        "desc_en": "Bring a cup to recycling and scan the code on the bin.",
        "partner_name": "Eco Festival (demo)",
        "points": 40,
        "cap": 1000,
    },
    {
        # Arată o misiune care încă nu a început: se deschide la o zi după prima pornire a serverului.
        "id": "stand-after",
        "code": "AFTER-2026",
        "title_ro": "Standul de la after",
        "title_en": "Afterparty stand",
        "desc_ro": "Se deschide mâine. Scanează codul de la intrarea în zona de after.",
        "desc_en": "Opens tomorrow. Scan the code at the afterparty entrance.",
        "partner_name": "After Zone (demo)",
        "points": 80,
        "cap": 200,
        "starts_in_days": 1,
    },
]


# Misiunea de la scena (zona „scena” din festivals.json). Se adaugă și într-o bază de date deja pornită.
STAGE_MISSION = {
    "id": "scena-foto",
    "code": "SCENA-2026",
    "title_ro": "Poza de la scenă",
    "title_en": "Stage photo spot",
    "desc_ro": "Du-te în fața scenei principale și scanează codul de la panou.",
    "desc_en": "Go to the front of the main stage and scan the code on the board.",
    "partner_name": "NIBIRU (demo)",
    "points": 60,
    "cap": None,
}


def ensure_stage_mission(conn: sqlite3.Connection) -> None:
    if conn.execute("SELECT 1 FROM missions WHERE id = ? OR code = ?", (STAGE_MISSION["id"], STAGE_MISSION["code"])).fetchone():
        return
    m = STAGE_MISSION
    conn.execute(
        """INSERT INTO missions
           (id, type, title_ro, title_en, desc_ro, desc_en, partner_name, points, cap, code)
           VALUES (?, 'stand_qr', ?, ?, ?, ?, ?, ?, ?, ?)""",
        (m["id"], m["title_ro"], m["title_en"], m["desc_ro"], m["desc_en"], m["partner_name"], m["points"], m["cap"], m["code"]),
    )


def seed_missions(conn: sqlite3.Connection) -> None:
    if conn.execute("SELECT COUNT(*) FROM missions").fetchone()[0]:
        ensure_stage_mission(conn)
        return
    now = datetime.now(timezone.utc)
    for m in DEMO_MISSIONS:
        starts = now + timedelta(days=m["starts_in_days"]) if "starts_in_days" in m else None
        conn.execute(
            """INSERT INTO missions
               (id, type, title_ro, title_en, desc_ro, desc_en, partner_name, points, cap, starts_at, code)
               VALUES (?, 'stand_qr', ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                m["id"], m["title_ro"], m["title_en"], m["desc_ro"], m["desc_en"], m["partner_name"],
                m["points"], m["cap"], starts.isoformat(timespec="seconds") if starts else None, m["code"],
            ),
        )
    ensure_stage_mission(conn)
