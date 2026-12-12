"""Cangurul fiecăruia: blăniță, expresie, haine, adidași și accesorii din magazin.

Blănițele de bază și expresia de bază sunt gratuite; restul lucrurilor se cumpără o singură
dată cu punctele strânse din misiuni și rămân ale omului. Ce poartă acum stă în
`users.avatar_config` (JSON), iar `users.avatar_image_url` e rezervat pentru cangurul făcut
de AI după un selfie: când va exista, aplicația îl arată automat în locul desenului.

Cum arată fiecare lucru știe doar aplicația (`app/src/lib/kangaroo-svg.ts`); aici sunt
numele, prețurile și cine ce are. În modul de probă (`MISIUNI_AVATAR_DEMO`, pornit implicit)
toate lucrurile sunt deblocate pentru toate conturile, ca la demo să se poată arăta orice.
"""

import json
import os
import random
import sqlite3

from fastapi import APIRouter
from pydantic import BaseModel, Field

from db import connect
from mission_types import MissionError

router = APIRouter(prefix="/api/avatar")

CATEGORIES = ("fur", "expression", "outfit", "shoes", "hat", "glasses", "accessory")
# Categoriile care nu pot rămâne goale și lucrul la care se întorc.
REQUIRED = {"fur": "rust", "expression": "smile"}

DEMO_UNLOCK = os.environ.get("MISIUNI_AVATAR_DEMO", "1") != "0"


def _simple(category: str, rows: list[tuple[str, str, str, int]]) -> list[dict]:
    """Lucruri fără date de desen: (id, nume în română, nume în engleză, preț)."""
    return [
        {"id": i, "category": category, "name_ro": ro, "name_en": en, "price": price, "data": {}}
        for i, ro, en, price in rows
    ]


EXPRESSIONS = _simple(
    "expression",
    [
        ("smile", "Zâmbet", "Smile", 0),
        ("wink", "Cu ochiul", "Wink", 10),
        ("laugh", "Râde", "Laughing", 15),
        ("wow", "Uimit", "Amazed", 15),
        ("cool", "Relaxat", "Chill", 20),
        ("sleepy", "Somnoros", "Sleepy", 20),
        ("fierce", "Hotărât", "Fierce", 25),
        ("love", "Îndrăgostit", "In love", 30),
        ("star", "Stele în ochi", "Starstruck", 40),
        ("lashes", "Gene lungi", "Long lashes", 20),
        ("shy", "Sfioasă", "Shy", 20),
        ("flirty", "Cochetă", "Flirty", 25),
        ("kiss", "Pupic", "Kiss", 30),
        ("glam", "Glam", "Glam", 35),
    ],
)

SHOES = _simple(
    "shoes",
    [
        ("sneak_white", "Adidași albi", "White sneakers", 30),
        ("sneak_red", "Adidași roșii", "Red sneakers", 40),
        ("sneak_neon", "Adidași neon", "Neon sneakers", 50),
        ("sneak_violet", "Adidași mov", "Violet sneakers", 50),
        ("sneak_black", "Adidași negri", "Black sneakers", 60),
        ("sneak_gold", "Adidași aurii", "Gold sneakers", 110),
    ],
)

# Catalogul static. `data` e ce are nevoie desenul ca să arate lucrul respectiv:
# blănița are două culori, hainele au stil și culori, restul sunt emoji-uri așezate
# într-un loc anume (la gât, în mână sau în spate).
FURS = [
    {
        "id": "rust",
        "category": "fur",
        "name_ro": "Ruginiu",
        "name_en": "Rust",
        "price": 0,
        "data": {"color": "#C9714B", "belly": "#F3C9A5"},
    },
    {
        "id": "sand",
        "category": "fur",
        "name_ro": "Nisip",
        "name_en": "Sand",
        "price": 0,
        "data": {"color": "#D8B07A", "belly": "#F6E3C4"},
    },
    {
        "id": "grey",
        "category": "fur",
        "name_ro": "Cenușiu",
        "name_en": "Grey",
        "price": 0,
        "data": {"color": "#9AA3AE", "belly": "#E3E7EC"},
    },
    {
        "id": "snow",
        "category": "fur",
        "name_ro": "Zăpadă",
        "name_en": "Snow",
        "price": 0,
        "data": {"color": "#EDE7DE", "belly": "#FFFFFF"},
    },
    {
        "id": "night",
        "category": "fur",
        "name_ro": "Miez de noapte",
        "name_en": "Midnight",
        "price": 40,
        "data": {"color": "#5A5470", "belly": "#B9B3CC"},
    },
    {
        "id": "mint",
        "category": "fur",
        "name_ro": "Mentă",
        "name_en": "Mint",
        "price": 50,
        "data": {"color": "#79CBB0", "belly": "#D6F5E8"},
    },
    {
        "id": "berry",
        "category": "fur",
        "name_ro": "Fruct de pădure",
        "name_en": "Berry",
        "price": 60,
        "data": {"color": "#C75C86", "belly": "#F6C9DA"},
    },
    {
        "id": "gold",
        "category": "fur",
        "name_ro": "Aur",
        "name_en": "Gold",
        "price": 90,
        "data": {"color": "#E3B341", "belly": "#FBEBB8"},
    },
]

OUTFITS = [
    {
        "id": "tee",
        "category": "outfit",
        "name_ro": "Tricou NIBIRU",
        "name_en": "NIBIRU tee",
        "price": 30,
        "data": {"style": "tee", "color": "#C6FF3D", "accent": "#0C0A1F"},
    },
    {
        "id": "hoodie",
        "category": "outfit",
        "name_ro": "Hanorac",
        "name_en": "Hoodie",
        "price": 60,
        "data": {"style": "hoodie", "color": "#7C6CF0", "accent": "#F4F2FF"},
    },
    {
        "id": "jersey",
        "category": "outfit",
        "name_ro": "Tricou de echipă",
        "name_en": "Team jersey",
        "price": 80,
        "data": {"style": "jersey", "color": "#FF4FD8", "accent": "#FFFFFF", "number": "7"},
    },
    {
        "id": "tux",
        "category": "outfit",
        "name_ro": "Smoching",
        "name_en": "Tuxedo",
        "price": 120,
        "data": {"style": "tux", "color": "#1B1830", "accent": "#F4F2FF"},
    },
    {
        "id": "overalls",
        "category": "outfit",
        "name_ro": "Salopetă",
        "name_en": "Overalls",
        "price": 70,
        "data": {"style": "overalls", "color": "#4C7FB8", "accent": "#F0C36A"},
    },
]

HATS = [
    {
        "id": "cap",
        "category": "hat",
        "name_ro": "Șapcă",
        "name_en": "Cap",
        "price": 25,
        "data": {"emoji": "🧢"},
    },
    {
        "id": "beanie",
        "category": "hat",
        "name_ro": "Fes",
        "name_en": "Beanie",
        "price": 35,
        "data": {},
    },
    {
        "id": "sunhat",
        "category": "hat",
        "name_ro": "Pălărie de soare",
        "name_en": "Sun hat",
        "price": 40,
        "data": {"emoji": "👒"},
    },
    {
        "id": "tophat",
        "category": "hat",
        "name_ro": "Joben",
        "name_en": "Top hat",
        "price": 55,
        "data": {"emoji": "🎩"},
    },
    {
        "id": "grad",
        "category": "hat",
        "name_ro": "Bonetă de absolvent",
        "name_en": "Grad cap",
        "price": 75,
        "data": {"emoji": "🎓"},
    },
    {
        "id": "helmet",
        "category": "hat",
        "name_ro": "Cască",
        "name_en": "Helmet",
        "price": 60,
        "data": {"emoji": "⛑️"},
    },
    {
        "id": "crown",
        "category": "hat",
        "name_ro": "Coroană",
        "name_en": "Crown",
        "price": 130,
        "data": {"emoji": "👑"},
    },
]

GLASSES = [
    {
        "id": "sunglasses",
        "category": "glasses",
        "name_ro": "Ochelari de soare",
        "name_en": "Sunglasses",
        "price": 35,
        "data": {"emoji": "🕶️"},
    },
    {
        "id": "nerd",
        "category": "glasses",
        "name_ro": "Ochelari",
        "name_en": "Glasses",
        "price": 45,
        "data": {"emoji": "👓"},
    },
    {
        "id": "goggles",
        "category": "glasses",
        "name_ro": "Ochelari de schi",
        "name_en": "Goggles",
        "price": 55,
        "data": {"emoji": "🥽"},
    },
    {
        "id": "hearts",
        "category": "glasses",
        "name_ro": "Ochelari inimioare",
        "name_en": "Heart glasses",
        "price": 65,
        "data": {},
    },
]

ACCESSORIES = [
    {
        "id": "scarf",
        "category": "accessory",
        "name_ro": "Fular",
        "name_en": "Scarf",
        "price": 30,
        "data": {"emoji": "🧣", "place": "neck"},
    },
    {
        "id": "ball",
        "category": "accessory",
        "name_ro": "Minge",
        "name_en": "Ball",
        "price": 40,
        "data": {"emoji": "🏀", "place": "hand"},
    },
    {
        "id": "backpack",
        "category": "accessory",
        "name_ro": "Rucsac",
        "name_en": "Backpack",
        "price": 65,
        "data": {"emoji": "🎒", "place": "back"},
    },
    {
        "id": "medal",
        "category": "accessory",
        "name_ro": "Medalie",
        "name_en": "Medal",
        "price": 70,
        "data": {"emoji": "🏅", "place": "neck"},
    },
    {
        "id": "chain",
        "category": "accessory",
        "name_ro": "Lanț de aur",
        "name_en": "Gold chain",
        "price": 90,
        "data": {},
    },
]

HATS += _simple(
    "hat",
    [("bow", "Fundă", "Bow", 30), ("flowers", "Coroniță de flori", "Flower crown", 45)],
)
ACCESSORIES += _simple("accessory", [("pearls", "Colier de perle", "Pearl necklace", 80)])

CATALOG = [*FURS, *EXPRESSIONS, *OUTFITS, *SHOES, *HATS, *GLASSES, *ACCESSORIES]
BY_ID = {item["id"]: item for item in CATALOG}
assert len(BY_ID) == len(CATALOG), "două lucruri din catalog au același id"
FREE_FURS = {item["id"] for item in FURS if item["price"] == 0}

DEFAULT_CONFIG = {category: REQUIRED.get(category) for category in CATEGORIES}


def normalize_config(raw: str | dict | None) -> dict:
    """Configurația citită din bază, cu valorile lipsă puse la locul lor."""
    if isinstance(raw, str):
        try:
            raw = json.loads(raw or "{}")
        except (TypeError, ValueError):
            raw = {}
    if not isinstance(raw, dict):
        raw = {}
    config = dict(DEFAULT_CONFIG)
    for category in CATEGORIES:
        value = raw.get(category)
        if isinstance(value, str) and value in BY_ID and BY_ID[value]["category"] == category:
            config[category] = value
    return config


def config_json(config: dict) -> str:
    return json.dumps(normalize_config(config), ensure_ascii=False, separators=(",", ":"))


def new_user_config(fur: str | None) -> dict:
    """Blănița aleasă la intrare; doar cele gratuite se pot alege atunci."""
    config = dict(DEFAULT_CONFIG)
    if fur in FREE_FURS:
        config["fur"] = fur
    return config


def avatar_public(row: sqlite3.Row) -> dict:
    """Câmpurile de avatar pe care le văd și ceilalți (prieteni, membri de grup)."""
    return {
        "avatar": row["avatar"],
        "avatar_config": normalize_config(row["avatar_config"]),
        "avatar_image_url": row["avatar_image_url"],
    }


def _user(conn: sqlite3.Connection, user_id: str) -> sqlite3.Row:
    row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    if row is None:
        raise MissionError("user_not_found", 404)
    return row


def _owns(conn: sqlite3.Connection, user_id: str, item_id: str) -> bool:
    if DEMO_UNLOCK:
        return True
    return (
        conn.execute(
            "SELECT 1 FROM user_items WHERE user_id = ? AND item_id = ?", (user_id, item_id)
        ).fetchone()
        is not None
    )


def _state(conn: sqlite3.Connection, user_id: str) -> dict:
    me = _user(conn, user_id)
    owned = {
        row["item_id"]
        for row in conn.execute("SELECT item_id FROM user_items WHERE user_id = ?", (user_id,))
    }
    config = normalize_config(me["avatar_config"])
    return {
        "points": me["points"],
        "config": config,
        "items": [
            {
                "id": item["id"],
                "category": item["category"],
                "name": {"ro": item["name_ro"], "en": item["name_en"]},
                "price": item["price"],
                "data": item["data"],
                "owned": DEMO_UNLOCK or item["price"] == 0 or item["id"] in owned,
                "equipped": config[item["category"]] == item["id"],
            }
            for item in CATALOG
        ],
    }


class BuyIn(BaseModel):
    item_id: str = Field(min_length=1, max_length=40)


class EquipIn(BaseModel):
    category: str
    item_id: str | None = None


@router.get("/{user_id}")
def avatar_state(user_id: str):
    with connect() as conn:
        return _state(conn, user_id)


@router.post("/{user_id}/buy")
def buy_item(user_id: str, body: BuyIn):
    """Cumpără un lucru și îl pune imediat pe cangur."""
    with connect() as conn:
        me = _user(conn, user_id)
        item = BY_ID.get(body.item_id)
        if item is None:
            raise MissionError("item_not_found", 404)
        if item["price"] <= 0:
            raise MissionError("item_free", 400)
        if _owns(conn, user_id, item["id"]):
            raise MissionError("already_owned", 409)
        if me["points"] < item["price"]:
            raise MissionError("not_enough_points", 409)
        conn.execute("UPDATE users SET points = points - ? WHERE id = ?", (item["price"], user_id))
        conn.execute(
            "INSERT INTO user_items (user_id, item_id) VALUES (?, ?)", (user_id, item["id"])
        )
        config = normalize_config(me["avatar_config"])
        config[item["category"]] = item["id"]
        conn.execute(
            "UPDATE users SET avatar_config = ? WHERE id = ?", (config_json(config), user_id)
        )
        return _state(conn, user_id)


@router.post("/{user_id}/equip")
def equip_item(user_id: str, body: EquipIn):
    """Pune sau scoate un lucru. `item_id` lipsă înseamnă „fără” (blănița și expresia revin la cele de bază)."""
    if body.category not in CATEGORIES:
        raise MissionError("bad_category", 400)
    with connect() as conn:
        me = _user(conn, user_id)
        config = normalize_config(me["avatar_config"])
        if body.item_id is None:
            config[body.category] = REQUIRED.get(body.category)
        else:
            item = BY_ID.get(body.item_id)
            if item is None or item["category"] != body.category:
                raise MissionError("item_not_found", 404)
            if item["price"] > 0 and not _owns(conn, user_id, item["id"]):
                raise MissionError("item_not_owned", 403)
            config[body.category] = item["id"]
        conn.execute(
            "UPDATE users SET avatar_config = ? WHERE id = ?", (config_json(config), user_id)
        )
        return _state(conn, user_id)


@router.post("/{user_id}/shuffle")
def shuffle_outfit(user_id: str):
    """Îmbracă la întâmplare cangurul cu lucruri pe care omul le are, ca să se vadă repede multe ținute."""
    with connect() as conn:
        me = _user(conn, user_id)
        owned = {
            row["item_id"]
            for row in conn.execute("SELECT item_id FROM user_items WHERE user_id = ?", (user_id,))
        }
        before = normalize_config(me["avatar_config"])
        config = dict(before)
        for _ in range(4):  # câteva încercări, ca ținuta nouă să difere de cea veche
            for category in CATEGORIES:
                mine = [
                    item["id"]
                    for item in CATALOG
                    if item["category"] == category
                    and (DEMO_UNLOCK or item["price"] == 0 or item["id"] in owned)
                ]
                if category not in REQUIRED and (not mine or random.random() < 0.15):
                    config[category] = None
                elif mine:
                    config[category] = random.choice(mine)
            if config != before:
                break
        conn.execute(
            "UPDATE users SET avatar_config = ? WHERE id = ?", (config_json(config), user_id)
        )
        return _state(conn, user_id)
