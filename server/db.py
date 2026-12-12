"""SQLite: o singură bază de date într-un fișier de lângă server.

Fișierele încărcate (poze, mai târziu) stau în folderul `data/files`.
"""

import os
import secrets
import sqlite3
from pathlib import Path

DATA_DIR = Path(__file__).parent / "data"
FILES_DIR = DATA_DIR / "files"
# MISIUNI_DB: altă bază de date (pentru probe pe alt port, fără să atingi baza de lucru).
DB_PATH = Path(os.environ["MISIUNI_DB"]) if os.environ.get("MISIUNI_DB") else DATA_DIR / "misiuni.db"

# Fără 0/O și 1/I: codurile se citesc cu voce tare și se scriu de mână.
CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id               TEXT PRIMARY KEY,
    name             TEXT NOT NULL,
    avatar           TEXT NOT NULL,
    role             TEXT NOT NULL DEFAULT 'fan' CHECK (role IN ('fan', 'partner')),
    festival_account TEXT,               -- NULL, 'nibiru' sau 'beach_please' (simulat)
    lang             TEXT NOT NULL DEFAULT 'ro' CHECK (lang IN ('ro', 'en')),
    points           INTEGER NOT NULL DEFAULT 0,
    friend_code      TEXT,               -- codul scurt prin care te pot adăuga prietenii
    avatar_config    TEXT NOT NULL DEFAULT '{}', -- cangurul: blăniță și lucruri purtate (JSON)
    avatar_image_url TEXT,               -- rezervat pentru cangurul făcut de AI după un selfie
    created_at       TEXT NOT NULL DEFAULT (datetime('now'))
);

-- O misiune, de orice tip. Ce are în plus un tip anume stă în `config` (JSON).
CREATE TABLE IF NOT EXISTS missions (
    id           TEXT PRIMARY KEY,
    type         TEXT NOT NULL,              -- cheie din mission_types.TYPES
    title_ro     TEXT NOT NULL,
    title_en     TEXT NOT NULL,
    desc_ro      TEXT NOT NULL DEFAULT '',
    desc_en      TEXT NOT NULL DEFAULT '',
    partner_name TEXT,                       -- cine o oferă (afișat fanului)
    owner_id     TEXT REFERENCES users(id),  -- contul de partener care a publicat-o (pasul 3)
    points       INTEGER NOT NULL CHECK (points >= 0),
    group_bonus_percent INTEGER NOT NULL DEFAULT 20, -- bonusul fix de grup, ales de partener
    cap          INTEGER,                    -- plafon: câți oameni o pot face în total; NULL = fără
    starts_at    TEXT,                       -- interval, ISO UTC; NULL = fără limită
    ends_at      TEXT,
    code         TEXT UNIQUE,                -- codul din QR, pentru tipurile cu dovadă „qr”
    status       TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published')),
    config       TEXT NOT NULL DEFAULT '{}',
    created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

-- O misiune făcută de un om, cu dovada ei. Un om face o misiune o singură dată.
CREATE TABLE IF NOT EXISTS completions (
    id         TEXT PRIMARY KEY,
    mission_id TEXT NOT NULL REFERENCES missions(id),
    user_id    TEXT NOT NULL REFERENCES users(id),
    proof      TEXT NOT NULL DEFAULT '{}',
    points     INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (mission_id, user_id)
);
CREATE INDEX IF NOT EXISTS completions_by_user ON completions (user_id);

-- Punctele de pe harta orașului (misiunea colectivă). Un punct stins are lit_at NULL.
CREATE TABLE IF NOT EXISTS city_points (
    mission_id TEXT NOT NULL REFERENCES missions(id),
    idx        INTEGER NOT NULL,             -- 0, 1, 2…; poziția în lista trimisă hărții
    lat        REAL NOT NULL,
    lng        REAL NOT NULL,
    lit_at     TEXT,
    lit_by     TEXT REFERENCES users(id),    -- NULL la punctele aprinse de simulare
    lit_name   TEXT,
    lit_avatar TEXT,
    simulated  INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (mission_id, idx)
);

-- Unirea punctelor de pe harta orașului: clipa în care pornește numărătoarea (milisecunde), sau nimic.
CREATE TABLE IF NOT EXISTS city_state (
    mission_id TEXT PRIMARY KEY REFERENCES missions(id),
    reveal_at  INTEGER
);

-- ---------- Modulul B: comentariu → clip (docs/06-clipuri.md; 00-arhitectura.md §5.1) ----------
CREATE TABLE IF NOT EXISTS tracks (
    id          TEXT PRIMARY KEY,
    artist_id   TEXT NOT NULL,
    artist_name TEXT NOT NULL,
    title       TEXT NOT NULL,
    audio_path  TEXT,
    cover_path  TEXT,
    bpm         REAL,
    key         TEXT,
    hook_start  REAL,
    duration    REAL,
    lyrics      TEXT,
    mood_tags   TEXT NOT NULL DEFAULT '[]',
    round       INTEGER NOT NULL DEFAULT 1,       -- runda de comentarii deschisă acum
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS artist_bible (
    id           TEXT PRIMARY KEY,
    artist_id    TEXT NOT NULL UNIQUE,
    world        TEXT NOT NULL DEFAULT '',
    palette_json TEXT NOT NULL DEFAULT '[]',
    motifs_json  TEXT NOT NULL DEFAULT '[]',
    camera_json  TEXT NOT NULL DEFAULT '[]',
    do_json      TEXT NOT NULL DEFAULT '[]',
    dont_json    TEXT NOT NULL DEFAULT '[]',
    refs_json    TEXT NOT NULL DEFAULT '[]',
    negative     TEXT NOT NULL DEFAULT '',
    created_at   TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS comments (
    id          TEXT PRIMARY KEY,
    track_id    TEXT NOT NULL REFERENCES tracks(id),
    author      TEXT NOT NULL,
    text        TEXT NOT NULL,
    status      TEXT NOT NULL DEFAULT 'received',
    score       REAL,
    reason_ro   TEXT,
    scene_json  TEXT,
    safety_json TEXT,
    ip_hash     TEXT,
    round       INTEGER NOT NULL DEFAULT 1,
    rejected_by TEXT,                             -- filter1 (aprobarea) | filter2 (regizorul) | human
    created_at  TEXT NOT NULL DEFAULT (datetime('now')),
    judged_at   TEXT
);
CREATE INDEX IF NOT EXISTS comments_by_track ON comments (track_id, created_at);
CREATE TABLE IF NOT EXISTS jobs (
    id          TEXT PRIMARY KEY,
    comment_id  TEXT NOT NULL REFERENCES comments(id),
    status      TEXT NOT NULL DEFAULT 'queued',   -- queued | rendering | done | failed
    preset      TEXT NOT NULL DEFAULT 'live',
    attempts    INTEGER NOT NULL DEFAULT 0,
    worker_id   TEXT,
    step        TEXT,                             -- pasul raportat de cel care face clipul
    created_at  TEXT NOT NULL DEFAULT (datetime('now')),
    started_at  TEXT,
    finished_at TEXT,
    error       TEXT
);
CREATE TABLE IF NOT EXISTS clips (
    id                  TEXT PRIMARY KEY,
    comment_id          TEXT NOT NULL REFERENCES comments(id),
    job_id              TEXT REFERENCES jobs(id),
    path                TEXT NOT NULL,
    poster_path         TEXT,
    seed                INTEGER,
    state_snapshot_json TEXT,
    prompt_json         TEXT,
    approved            INTEGER,                  -- NULL = așteaptă artistul, 1 = aprobat, 0 = respins
    created_at          TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS events (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    type         TEXT NOT NULL,
    payload_json TEXT NOT NULL,
    created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Prietenii: o cerere stă `pending` până o acceptă cel care a primit-o.
-- Perechea e ținută o singură dată, în ordinea în care a fost trimisă cererea.
CREATE TABLE IF NOT EXISTS friendships (
    id           TEXT PRIMARY KEY,
    requester_id TEXT NOT NULL REFERENCES users(id),
    addressee_id TEXT NOT NULL REFERENCES users(id),
    status       TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted')),
    created_at   TEXT NOT NULL DEFAULT (datetime('now')),
    accepted_at  TEXT,
    UNIQUE (requester_id, addressee_id),
    CHECK (requester_id <> addressee_id)
);
CREATE INDEX IF NOT EXISTS friendships_by_addressee ON friendships (addressee_id);
CREATE INDEX IF NOT EXISTS friendships_by_requester ON friendships (requester_id);

-- Lucrurile cumpărate din magazinul de avatare. Blănițele de bază sunt gratuite,
-- deci nu apar aici; restul se cumpără o singură dată și rămân ale omului.
CREATE TABLE IF NOT EXISTS user_items (
    user_id     TEXT NOT NULL REFERENCES users(id),
    item_id     TEXT NOT NULL,
    acquired_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (user_id, item_id)
);

-- Un grup de oameni care fac aceeași misiune. Când toți au terminat-o,
-- fiecare primește `bonus_points` în plus, o singură dată.
CREATE TABLE IF NOT EXISTS mission_groups (
    id            TEXT PRIMARY KEY,
    mission_id    TEXT NOT NULL REFERENCES missions(id),
    owner_id      TEXT NOT NULL REFERENCES users(id),
    name          TEXT NOT NULL,
    code          TEXT NOT NULL UNIQUE,      -- codul cu care intră prietenii în grup
    bonus_percent INTEGER NOT NULL DEFAULT 20 CHECK (bonus_percent BETWEEN 10 AND 50),
    bonus_points  INTEGER NOT NULL DEFAULT 0,
    status        TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'complete')),
    created_at    TEXT NOT NULL DEFAULT (datetime('now')),
    completed_at  TEXT
);
CREATE INDEX IF NOT EXISTS mission_groups_by_mission ON mission_groups (mission_id);

CREATE TABLE IF NOT EXISTS mission_group_members (
    group_id     TEXT NOT NULL REFERENCES mission_groups(id),
    user_id      TEXT NOT NULL REFERENCES users(id),
    bonus_points INTEGER NOT NULL DEFAULT 0,
    bonus_paid   INTEGER NOT NULL DEFAULT 0,
    joined_at    TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (group_id, user_id)
);
CREATE INDEX IF NOT EXISTS mission_group_members_by_user ON mission_group_members (user_id);
"""


def new_friend_code(conn: sqlite3.Connection) -> str:
    """Un cod de prieten nou, care nu e deja folosit."""
    while True:
        code = "".join(secrets.choice(CODE_ALPHABET) for _ in range(6))
        if conn.execute("SELECT 1 FROM users WHERE friend_code = ?", (code,)).fetchone() is None:
            return code


def ensure_friend_codes(conn: sqlite3.Connection) -> None:
    """Conturile făcute înainte de partea socială primesc un cod acum."""
    rows = conn.execute("SELECT id FROM users WHERE friend_code IS NULL OR friend_code = ''").fetchall()
    for row in rows:
        conn.execute("UPDATE users SET friend_code = ? WHERE id = ?", (new_friend_code(conn), row["id"]))


def init_db() -> None:
    DATA_DIR.mkdir(exist_ok=True)
    FILES_DIR.mkdir(exist_ok=True)
    with connect() as conn:
        conn.executescript(SCHEMA)
        # Coloane adăugate după prima versiune a tabelei (CREATE TABLE IF NOT EXISTS nu le adaugă singur).
        user_cols = {row["name"] for row in conn.execute("PRAGMA table_info(users)")}
        if "partner_name" not in user_cols:
            conn.execute("ALTER TABLE users ADD COLUMN partner_name TEXT")  # numele standului, pe fața de partener
        if "friend_code" not in user_cols:
            conn.execute("ALTER TABLE users ADD COLUMN friend_code TEXT")
        if "avatar_config" not in user_cols:
            conn.execute("ALTER TABLE users ADD COLUMN avatar_config TEXT NOT NULL DEFAULT '{}'")
        if "avatar_image_url" not in user_cols:
            conn.execute("ALTER TABLE users ADD COLUMN avatar_image_url TEXT")
        ensure_friend_codes(conn)
        # Indexul se pune după ce coloana există și după ce toți au cod.
        conn.execute("CREATE UNIQUE INDEX IF NOT EXISTS users_by_friend_code ON users (friend_code)")
        # Misiunile publicate înainte de partea de grupuri primesc bonusul implicit al partenerului.
        mission_cols = {row["name"] for row in conn.execute("PRAGMA table_info(missions)")}
        if "group_bonus_percent" not in mission_cols:
            conn.execute("ALTER TABLE missions ADD COLUMN group_bonus_percent INTEGER NOT NULL DEFAULT 20")


def connect() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn
