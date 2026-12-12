"""Misiuni în grup: un grup face aceeași misiune, iar la final toți primesc un bonus.

Grupul se leagă de o misiune publicată. Bonusul e ales de partenerul care a publicat
misiunea (`missions.group_bonus_percent`) și e același pentru toate grupurile ei: fanul
nu îl poate schimba. Când fiecare membru are completarea misiunii, serverul dă bonusul
o singură dată fiecărui membru și marchează grupul `complete`.

Un om poate fi într-un singur grup deschis pentru o misiune, ca bonusul să nu se poată lua
de mai multe ori. Un grup cu un singur membru nu se închide niciodată: nu ai cu cine face
misiunea „în grup”, deci nici bonus.
"""

import secrets
import sqlite3
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter
from pydantic import BaseModel, Field

from avatar import avatar_public
from db import CODE_ALPHABET, DB_PATH, connect
from mission_types import TYPES, MissionError

router = APIRouter(prefix="/api/groups")

MAX_MEMBERS = 8


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _user(conn: sqlite3.Connection, user_id: str) -> sqlite3.Row:
    row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    if row is None:
        raise MissionError("user_not_found", 404)
    return row


def _group(conn: sqlite3.Connection, group_id: str) -> sqlite3.Row:
    row = conn.execute("SELECT * FROM mission_groups WHERE id = ?", (group_id,)).fetchone()
    if row is None:
        raise MissionError("group_not_found", 404)
    return row


def _new_code(conn: sqlite3.Connection) -> str:
    while True:
        code = "".join(secrets.choice(CODE_ALPHABET) for _ in range(6))
        if conn.execute("SELECT 1 FROM mission_groups WHERE code = ?", (code,)).fetchone() is None:
            return code


def _member(conn: sqlite3.Connection, group_id: str, user_id: str) -> sqlite3.Row | None:
    return conn.execute(
        "SELECT * FROM mission_group_members WHERE group_id = ? AND user_id = ?", (group_id, user_id)
    ).fetchone()


def _open_group_for_mission(conn: sqlite3.Connection, user_id: str, mission_id: str) -> sqlite3.Row | None:
    return conn.execute(
        """SELECT g.* FROM mission_groups g
           JOIN mission_group_members m ON m.group_id = g.id
           WHERE m.user_id = ? AND g.mission_id = ? AND g.status = 'open'""",
        (user_id, mission_id),
    ).fetchone()


def _member_count(conn: sqlite3.Connection, group_id: str) -> int:
    return conn.execute(
        "SELECT COUNT(*) FROM mission_group_members WHERE group_id = ?", (group_id,)
    ).fetchone()[0]


def _has_done(conn: sqlite3.Connection, mission_id: str, user_id: str) -> bool:
    return conn.execute(
        "SELECT 1 FROM completions WHERE mission_id = ? AND user_id = ?", (mission_id, user_id)
    ).fetchone() is not None


def _view(conn: sqlite3.Connection, group: sqlite3.Row, viewer_id: str) -> dict:
    mission = conn.execute("SELECT * FROM missions WHERE id = ?", (group["mission_id"],)).fetchone()
    mtype = TYPES.get(mission["type"]) if mission else None
    members = conn.execute(
        """SELECT u.id, u.name, u.avatar, u.avatar_config, u.avatar_image_url, u.points,
                  gm.bonus_points, gm.bonus_paid, gm.joined_at,
                  c.created_at AS done_at
           FROM mission_group_members gm
           JOIN users u ON u.id = gm.user_id
           LEFT JOIN completions c ON c.mission_id = ? AND c.user_id = gm.user_id
           WHERE gm.group_id = ?
           ORDER BY gm.joined_at, u.name COLLATE NOCASE""",
        (group["mission_id"], group["id"]),
    ).fetchall()
    return {
        "id": group["id"],
        "name": group["name"],
        "code": group["code"],
        "bonus_percent": group["bonus_percent"],
        "bonus_points": group["bonus_points"],
        "status": group["status"],
        "owner_id": group["owner_id"],
        "mission": {
            "id": mission["id"],
            "title": {"ro": mission["title_ro"], "en": mission["title_en"]},
            "points": mission["points"],
            "proof": (mtype.proof_for(dict(mission)) if mtype.proof_for else mtype.proof) if mtype else None,
        },
        "members": [
            {
                "id": r["id"],
                "name": r["name"],
                "points": r["points"],
                **avatar_public(r),
                "done": r["done_at"] is not None,
                "done_at": r["done_at"],
                "bonus_points": r["bonus_points"],
                "bonus_paid": bool(r["bonus_paid"]),
                "joined_at": r["joined_at"],
            }
            for r in members
        ],
        "done_count": sum(1 for r in members if r["done_at"] is not None),
        "total_members": len(members),
        "viewer_id": viewer_id,
        "created_at": group["created_at"],
        "completed_at": group["completed_at"],
    }


def settle_groups_for_mission(mission_id: str, user_id: str | None = None) -> list[dict]:
    """Închide grupurile care au terminat misiunea și dă bonusul, o singură dată.

    `user_id` e omul care a făcut ultima completare (sau cel care citește lista):
    întoarce doar bonusurile lui, ca aplicația să poată spune „ai primit +X”.
    """
    conn = sqlite3.connect(DB_PATH, isolation_level=None)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    paid: list[dict] = []
    try:
        conn.execute("BEGIN IMMEDIATE")
        groups = conn.execute(
            "SELECT * FROM mission_groups WHERE mission_id = ? AND status = 'open'", (mission_id,)
        ).fetchall()
        for group in groups:
            members = conn.execute(
                "SELECT user_id FROM mission_group_members WHERE group_id = ?", (group["id"],)
            ).fetchall()
            if len(members) < 2:  # un om singur nu face „grup”
                continue
            ids = [m["user_id"] for m in members]
            marks = ", ".join("?" for _ in ids)
            done = conn.execute(
                f"SELECT COUNT(*) FROM completions WHERE mission_id = ? AND user_id IN ({marks})",
                (mission_id, *ids),
            ).fetchone()[0]
            if done < len(ids):
                continue
            for member in members:
                conn.execute(
                    "UPDATE users SET points = points + ? WHERE id = ?",
                    (group["bonus_points"], member["user_id"]),
                )
                conn.execute(
                    """UPDATE mission_group_members SET bonus_points = ?, bonus_paid = 1
                       WHERE group_id = ? AND user_id = ?""",
                    (group["bonus_points"], group["id"], member["user_id"]),
                )
            conn.execute(
                "UPDATE mission_groups SET status = 'complete', completed_at = ? WHERE id = ?",
                (_now_iso(), group["id"]),
            )
            if user_id and user_id in ids:
                paid.append(
                    {
                        "group_id": group["id"],
                        "group_name": group["name"],
                        "bonus_points": group["bonus_points"],
                    }
                )
        conn.execute("COMMIT")
    except BaseException:
        if conn.in_transaction:
            conn.execute("ROLLBACK")
        raise
    finally:
        conn.close()
    return paid


class CreateIn(BaseModel):
    user_id: str
    mission_id: str
    name: str = Field(min_length=1, max_length=40)


class JoinIn(BaseModel):
    user_id: str
    code: str = Field(min_length=4, max_length=12)


class InviteIn(BaseModel):
    user_id: str
    friend_id: str


class LeaveIn(BaseModel):
    user_id: str


@router.get("")
def my_groups(user_id: str):
    with connect() as conn:
        _user(conn, user_id)
        # Dacă un eveniment de completare a fost pierdut, îl reparăm aici: închiderea e idempotentă.
        open_missions = [
            r["mission_id"]
            for r in conn.execute(
                """SELECT DISTINCT g.mission_id FROM mission_groups g
                   JOIN mission_group_members m ON m.group_id = g.id
                   WHERE m.user_id = ? AND g.status = 'open'""",
                (user_id,),
            )
        ]
        for mission_id in open_missions:
            settle_groups_for_mission(mission_id, user_id)
        rows = conn.execute(
            """SELECT g.* FROM mission_groups g
               JOIN mission_group_members m ON m.group_id = g.id
               WHERE m.user_id = ?
               ORDER BY CASE g.status WHEN 'open' THEN 0 ELSE 1 END, g.created_at DESC, g.rowid DESC""",
            (user_id,),
        ).fetchall()
        return [_view(conn, g, user_id) for g in rows]


@router.post("")
def create_group(body: CreateIn):
    with connect() as conn:
        _user(conn, body.user_id)
        mission = conn.execute(
            "SELECT * FROM missions WHERE id = ? AND status = 'published'", (body.mission_id,)
        ).fetchone()
        if mission is None:
            raise MissionError("mission_not_found", 404)
        if _has_done(conn, mission["id"], body.user_id):
            raise MissionError("already_done", 409)
        if _open_group_for_mission(conn, body.user_id, mission["id"]):
            raise MissionError("already_in_group", 409)

        bonus_percent = mission["group_bonus_percent"]
        bonus = max(1, (mission["points"] * bonus_percent + 50) // 100)
        group_id = uuid.uuid4().hex[:12]
        conn.execute(
            """INSERT INTO mission_groups
               (id, mission_id, owner_id, name, code, bonus_percent, bonus_points)
               VALUES (?, ?, ?, ?, ?, ?, ?)""",
            (
                group_id,
                mission["id"],
                body.user_id,
                body.name.strip(),
                _new_code(conn),
                bonus_percent,
                bonus,
            ),
        )
        conn.execute(
            "INSERT INTO mission_group_members (group_id, user_id) VALUES (?, ?)",
            (group_id, body.user_id),
        )
        return _view(conn, _group(conn, group_id), body.user_id)


@router.post("/join")
def join_group(body: JoinIn):
    with connect() as conn:
        _user(conn, body.user_id)
        group = conn.execute(
            "SELECT * FROM mission_groups WHERE code = ?", (body.code.strip().upper(),)
        ).fetchone()
        if group is None:
            raise MissionError("group_not_found", 404)
        if group["status"] != "open":
            raise MissionError("group_closed", 409)
        if _member(conn, group["id"], body.user_id):
            raise MissionError("already_in_group", 409)
        if _has_done(conn, group["mission_id"], body.user_id):
            raise MissionError("already_done", 409)
        if _open_group_for_mission(conn, body.user_id, group["mission_id"]):
            raise MissionError("already_in_group", 409)
        if _member_count(conn, group["id"]) >= MAX_MEMBERS:
            raise MissionError("group_full", 409)
        conn.execute(
            "INSERT INTO mission_group_members (group_id, user_id) VALUES (?, ?)",
            (group["id"], body.user_id),
        )
        return _view(conn, group, body.user_id)


@router.post("/{group_id}/invite")
def invite_to_group(group_id: str, body: InviteIn):
    with connect() as conn:
        _user(conn, body.user_id)
        group = _group(conn, group_id)
        if group["owner_id"] != body.user_id:
            raise MissionError("not_group_owner", 403)
        if group["status"] != "open":
            raise MissionError("group_closed", 409)
        friend = conn.execute(
            """SELECT 1 FROM friendships
               WHERE status = 'accepted'
                 AND ((requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?))""",
            (body.user_id, body.friend_id, body.friend_id, body.user_id),
        ).fetchone()
        if friend is None:
            raise MissionError("friend_not_found", 404)
        if _member(conn, group_id, body.friend_id):
            raise MissionError("already_in_group", 409)
        if _has_done(conn, group["mission_id"], body.friend_id):
            raise MissionError("already_done", 409)
        if _open_group_for_mission(conn, body.friend_id, group["mission_id"]):
            raise MissionError("already_in_group", 409)
        if _member_count(conn, group_id) >= MAX_MEMBERS:
            raise MissionError("group_full", 409)
        conn.execute(
            "INSERT INTO mission_group_members (group_id, user_id) VALUES (?, ?)",
            (group_id, body.friend_id),
        )
        return _view(conn, _group(conn, group_id), body.user_id)


@router.post("/{group_id}/leave")
def leave_group(group_id: str, body: LeaveIn):
    with connect() as conn:
        group = _group(conn, group_id)
        if group["owner_id"] == body.user_id:
            raise MissionError("owner_cannot_leave", 409)
        cur = conn.execute(
            "DELETE FROM mission_group_members WHERE group_id = ? AND user_id = ?",
            (group_id, body.user_id),
        )
        if cur.rowcount == 0:
            raise MissionError("not_in_group", 404)
        return {"ok": True}


@router.delete("/{group_id}")
def close_group(group_id: str, user_id: str):
    with connect() as conn:
        group = _group(conn, group_id)
        if group["owner_id"] != user_id:
            raise MissionError("not_group_owner", 403)
        if group["status"] != "open":
            raise MissionError("group_closed", 409)
        conn.execute("DELETE FROM mission_group_members WHERE group_id = ?", (group_id,))
        conn.execute("DELETE FROM mission_groups WHERE id = ?", (group_id,))
        return {"ok": True}


@router.get("/{group_id}")
def group_detail(group_id: str, user_id: str):
    with connect() as conn:
        _user(conn, user_id)
        group = _group(conn, group_id)
        if _member(conn, group_id, user_id) is None:
            raise MissionError("group_not_found", 404)
        settle_groups_for_mission(group["mission_id"], user_id)
        return _view(conn, _group(conn, group_id), user_id)
