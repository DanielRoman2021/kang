"""Prietenii dintre utilizatori și clasamentul dintre prieteni.

Un prieten se adaugă cu codul scurt al celuilalt (`users.friend_code`). Cererea stă `pending`
până o acceptă cel care a primit-o. Dacă ambii își trimit cerere, a doua o acceptă automat.
Clasamentul pune la un loc prietenii acceptați și omul care cere clasamentul, după puncte.
"""

import io
import sqlite3
import uuid
from datetime import datetime, timezone

import segno
from fastapi import APIRouter, Response
from pydantic import BaseModel, Field

from avatar import avatar_public
from db import connect, new_friend_code
from mission_types import MissionError

router = APIRouter(prefix="/api/social")

# Ce scrie în QR-ul de prietenie. Prefixul deosebește codul de un QR de misiune
# (`MISIUNI:LIMO-2026`), ca scanarea să nu trimită cereri greșite.
FRIEND_QR_PREFIX = "MISIUNI:FRIEND:"


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def normalize_friend_code(raw: str) -> str:
    """Acceptă codul scris de mână sau conținutul QR-ului de prietenie."""
    code = raw.strip()
    upper = code.upper()
    if upper.startswith(FRIEND_QR_PREFIX):
        code = code[len(FRIEND_QR_PREFIX):]
    elif upper.startswith("MISIUNI:"):
        code = code[len("MISIUNI:"):]
    return code.strip().upper()


class RequestIn(BaseModel):
    user_id: str
    code: str = Field(min_length=4, max_length=64)


class RequestActionIn(BaseModel):
    user_id: str
    request_id: str


def _user(conn: sqlite3.Connection, user_id: str) -> sqlite3.Row:
    row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    if row is None:
        raise MissionError("user_not_found", 404)
    return row


def _public(row: sqlite3.Row) -> dict:
    return {
        "id": row["id"],
        "name": row["name"],
        "points": row["points"],
        **avatar_public(row),
    }


def _friends(conn: sqlite3.Connection, user_id: str) -> list[dict]:
    rows = conn.execute(
        """SELECT u.*, f.id AS friendship_id
           FROM friendships f
           JOIN users u ON u.id = CASE WHEN f.requester_id = ? THEN f.addressee_id ELSE f.requester_id END
           WHERE f.status = 'accepted' AND (f.requester_id = ? OR f.addressee_id = ?)
           ORDER BY u.points DESC, u.name COLLATE NOCASE""",
        (user_id, user_id, user_id),
    ).fetchall()
    return [{**_public(r), "friendship_id": r["friendship_id"]} for r in rows]


def _requests(conn: sqlite3.Connection, user_id: str, incoming: bool) -> list[dict]:
    column = "addressee_id" if incoming else "requester_id"
    other = "requester_id" if incoming else "addressee_id"
    rows = conn.execute(
        f"""SELECT f.id AS request_id, f.created_at AS requested_at, u.*
            FROM friendships f JOIN users u ON u.id = f.{other}
            WHERE f.{column} = ? AND f.status = 'pending'
            ORDER BY f.created_at DESC, f.rowid DESC""",
        (user_id,),
    ).fetchall()
    return [
        {"id": r["request_id"], "created_at": r["requested_at"], "user": _public(r)}
        for r in rows
    ]


def _leaderboard(conn: sqlite3.Connection, user_id: str, me: sqlite3.Row) -> list[dict]:
    rows = [me, *_friends(conn, user_id)]
    rows.sort(key=lambda r: (-r["points"], r["name"].lower()))
    return [
        {**_public(r), "rank": i + 1, "is_me": r["id"] == user_id}
        for i, r in enumerate(rows)
    ]


def _overview(conn: sqlite3.Connection, user_id: str) -> dict:
    me = _user(conn, user_id)
    return {
        "friend_code": me["friend_code"],
        "friends": _friends(conn, user_id),
        "incoming": _requests(conn, user_id, incoming=True),
        "outgoing": _requests(conn, user_id, incoming=False),
        "leaderboard": _leaderboard(conn, user_id, me),
    }


@router.get("/overview")
def overview(user_id: str):
    with connect() as conn:
        return _overview(conn, user_id)


@router.post("/request")
def request_friend(body: RequestIn):
    """Trimite o cerere după codul celuilalt. O cerere inversă așteptând e acceptată automat."""
    code = normalize_friend_code(body.code)
    with connect() as conn:
        _user(conn, body.user_id)
        target = conn.execute("SELECT * FROM users WHERE friend_code = ?", (code,)).fetchone()
        if target is None:
            raise MissionError("friend_not_found", 404)
        if target["id"] == body.user_id:
            raise MissionError("cannot_add_self", 400)

        existing = conn.execute(
            """SELECT * FROM friendships
               WHERE (requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?)""",
            (body.user_id, target["id"], target["id"], body.user_id),
        ).fetchone()
        if existing:
            if existing["status"] == "accepted":
                raise MissionError("already_friends", 409)
            if existing["addressee_id"] == body.user_id:
                # Celălalt mi-a trimis deja cerere: nu mai e nevoie de încă un pas.
                conn.execute(
                    "UPDATE friendships SET status = 'accepted', accepted_at = ? WHERE id = ?",
                    (_now_iso(), existing["id"]),
                )
                return {"status": "accepted", "friend": _public(target)}
            raise MissionError("already_requested", 409)

        request_id = uuid.uuid4().hex
        conn.execute(
            "INSERT INTO friendships (id, requester_id, addressee_id) VALUES (?, ?, ?)",
            (request_id, body.user_id, target["id"]),
        )
        return {"status": "pending", "request_id": request_id, "friend": _public(target)}


@router.post("/accept")
def accept(body: RequestActionIn):
    with connect() as conn:
        _user(conn, body.user_id)
        request = conn.execute(
            "SELECT * FROM friendships WHERE id = ? AND status = 'pending'", (body.request_id,)
        ).fetchone()
        if request is None or request["addressee_id"] != body.user_id:
            raise MissionError("request_not_found", 404)
        conn.execute(
            "UPDATE friendships SET status = 'accepted', accepted_at = ? WHERE id = ?",
            (_now_iso(), request["id"]),
        )
        return _overview(conn, body.user_id)


@router.post("/decline")
def decline(body: RequestActionIn):
    with connect() as conn:
        _user(conn, body.user_id)
        cur = conn.execute(
            "DELETE FROM friendships WHERE id = ? AND status = 'pending' AND addressee_id = ?",
            (body.request_id, body.user_id),
        )
        if cur.rowcount == 0:
            raise MissionError("request_not_found", 404)
        return {"ok": True}


@router.get("/qr.png")
def friend_qr(user_id: str):
    """QR-ul cu codul de prieten, de arătat altui telefon ca să te adauge."""
    with connect() as conn:
        me = _user(conn, user_id)
        code = me["friend_code"]
        if not code:
            code = new_friend_code(conn)
            conn.execute("UPDATE users SET friend_code = ? WHERE id = ?", (code, user_id))
    buf = io.BytesIO()
    segno.make(FRIEND_QR_PREFIX + code, error="m", micro=False).save(buf, kind="png", scale=12, border=2)
    return Response(content=buf.getvalue(), media_type="image/png", headers={"Cache-Control": "max-age=3600"})


@router.delete("/friends/{friend_id}")
def remove_friend(friend_id: str, user_id: str):
    with connect() as conn:
        cur = conn.execute(
            """DELETE FROM friendships
               WHERE status = 'accepted'
                 AND ((requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?))""",
            (user_id, friend_id, friend_id, user_id),
        )
        if cur.rowcount == 0:
            raise MissionError("friend_not_found", 404)
        return {"ok": True}
