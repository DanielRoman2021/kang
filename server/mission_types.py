"""Tipurile de misiune. Toate funcțiile aplicației sunt tipuri pe același motor.

Un tip nou = o funcție de verificare a dovezii, înregistrată aici cu @mission_type.
Restul (puncte, plafon, interval, „o singură dată”) îl face motorul din engine.py, la fel pentru toate.
"""

import difflib
import json
import re
import sqlite3
import unicodedata
from dataclasses import dataclass
from typing import Callable

QR_PREFIX = "MISIUNI:"


class MissionError(Exception):
    """Un refuz cu un cod pe care aplicația îl traduce (ex. `wrong_code`)."""

    def __init__(self, code: str, status: int = 409):
        super().__init__(code)
        self.code = code
        self.status = status


@dataclass(frozen=True)
class Context:
    """Ce primește verificarea unui tip, pe lângă misiune și dovadă: tranzacția deschisă și omul."""

    conn: sqlite3.Connection
    user: dict


@dataclass(frozen=True)
class MissionType:
    id: str
    proof: str  # ce dovadă cere: „qr”, „location”; „photo”, „text” în pașii următori
    verify: Callable[[dict, dict, Context], dict]  # (misiune, dovadă, context) -> dovada de păstrat; ridică MissionError
    extra: Callable[[sqlite3.Connection, dict], dict] | None = None  # ce arată tipul în plus fanului (ex. progresul)
    after: Callable[[dict, dict, dict], None] | None = None  # (misiune, om, dovadă păstrată), după ce s-a scris tot
    proof_for: Callable[[dict], str] | None = None  # dovada depinde de misiune (tipul „custom”), nu doar de tip


TYPES: dict[str, MissionType] = {}


def mission_type(type_id: str, proof: str, extra=None, after=None, proof_for=None):
    def register(fn: Callable[[dict, dict, Context], dict]):
        TYPES[type_id] = MissionType(type_id, proof, fn, extra, after, proof_for)
        return fn

    return register


def normalize_code(raw: str) -> str:
    """Codul din QR e „MISIUNI:LIMO-2026”; scris de mână e doar „limo-2026”. Le aducem la aceeași formă."""
    code = raw.strip().upper()
    return code[len(QR_PREFIX):] if code.startswith(QR_PREFIX) else code


@mission_type("stand_qr", proof="qr")
def verify_stand_qr(mission: dict, proof: dict, ctx: Context) -> dict:
    """Misiunea la stand: fanul scanează codul QR afișat la stand."""
    code = normalize_code(str(proof.get("code", "")))
    if not code or code != mission["code"]:
        raise MissionError("wrong_code", 400)
    return {"code": code}


# ---------- Tipul generic „custom”: comportamentul vine din `config`, nu din cod ----------
#
# Partenerul descrie orice („fă 10 flotări la stand”, „spune parola omului cu geacă roșie”), iar modelul alege
# cum dovedește fanul că a făcut-o, dintre dovezile pe care motorul chiar le poate verifica:
#   qr       personalul arată codul QR al misiunii după ce fanul a făcut sarcina (verificat de om + cod)
#   text     un cuvânt secret sau un răspuns; comparat fără diferență de majuscule și diacritice
#   choice   o întrebare cu variante, una corectă
#   confirm  fanul declară că a făcut-o; NEVERIFICAT, raportul îi spune partenerului
#   post     fanul postează pe o rețea socială cu hashtagurile/conturile cerute; verificarea e în posts.py
#            (linkul postării publice, citit automat; altfel o captură de ecran citită de Gemini; la îndoială,
#            postarea ajunge la partener pentru o privire)
#   photo    fanul trimite o poză care arată ce cere partenerul („criteria”); o judecă Gemini, tot în posts.py,
#            iar la îndoială o vede partenerul. Poza nu se publică: o văd doar modelul și partenerul.

CUSTOM_PROOFS = ("qr", "text", "choice", "confirm", "post", "photo")
POST_PLATFORMS = ("instagram", "tiktok", "x", "facebook", "threads", "youtube", "bluesky")


def custom_config(mission: dict) -> dict:
    try:
        cfg = json.loads(mission.get("config") or "{}")
    except ValueError:
        cfg = {}
    return cfg if isinstance(cfg, dict) else {}


def norm_answer(raw: str) -> str:
    """„Țară  MARE!” și „tara mare” ies la fel: fără diacritice, majuscule, semne și spații multiple."""
    text = unicodedata.normalize("NFKD", str(raw)).casefold()
    text = "".join(ch for ch in text if not unicodedata.combining(ch))
    return " ".join(re.sub(r"[^0-9a-z]+", " ", text).split())


def _pair(value, limit: int) -> dict:
    """{ro, en} curățat; ridică dacă lipsește una dintre limbi."""
    if not isinstance(value, dict):
        raise MissionError("bad_config", 400)
    out = {}
    for lang in ("ro", "en"):
        text = " ".join(str(value.get(lang, "")).split())
        if not text or len(text) > limit:
            raise MissionError("bad_config", 400)
        out[lang] = text
    return out


def validate_custom_config(raw) -> dict:
    """Curăță și verifică config-ul unei misiuni „custom”, indiferent de unde vine (model sau aplicație)."""
    if not isinstance(raw, dict) or raw.get("proof") not in CUSTOM_PROOFS:
        raise MissionError("bad_config", 400)
    kind = raw["proof"]
    cfg: dict = {"proof": kind}
    if kind == "text":
        answers = raw.get("answers")
        if not isinstance(answers, list):
            raise MissionError("bad_config", 400)
        clean = []
        for a in answers[:5]:
            a = " ".join(str(a).split())
            if a and len(a) <= 60 and norm_answer(a) and a not in clean:
                clean.append(a)
        if not clean:
            raise MissionError("bad_config", 400)
        cfg["answers"] = clean
        q = raw.get("question")
        cfg["question"] = _pair(q, 200) if q else None
    elif kind == "choice":
        cfg["question"] = _pair(raw.get("question"), 200)
        options = raw.get("options")
        if not isinstance(options, list) or not 2 <= len(options) <= 4:
            raise MissionError("bad_config", 400)
        cfg["options"] = [_pair(o, 80) for o in options]
        correct = raw.get("correct")
        if not isinstance(correct, int) or isinstance(correct, bool) or not 0 <= correct < len(options):
            raise MissionError("bad_config", 400)
        cfg["correct"] = correct
    elif kind == "post":
        cfg["hashtags"] = clean_tags(raw.get("hashtags"), "#", 5)
        cfg["handles"] = clean_tags(raw.get("handles"), "@", 3)
        if not cfg["hashtags"] and not cfg["handles"]:  # fără niciun semn cerut nu avem ce verifica
            raise MissionError("bad_config", 400)
        caption = raw.get("caption")
        cfg["caption"] = _pair(caption, 300) if caption else None
        platforms = raw.get("platforms") or []
        if not isinstance(platforms, list):
            raise MissionError("bad_config", 400)
        cfg["platforms"] = [p for p in POST_PLATFORMS if p in platforms]  # gol = orice rețea
    elif kind == "photo":
        cfg["criteria"] = _pair(raw.get("criteria"), 300)  # ce trebuie să se vadă în poză
    return cfg


def clean_tags(raw, sign: str, limit: int) -> list[str]:
    """„ #Nibiru 2026!” -> „#Nibiru2026”. Păstrează literele (și cu diacritice), cifrele, „_” și, la conturi, „.”."""
    if raw is None:
        return []
    if not isinstance(raw, list):
        raise MissionError("bad_config", 400)
    extra = "_." if sign == "@" else "_"
    out: list[str] = []
    for item in raw:
        body = "".join(ch for ch in str(item) if ch.isalnum() or ch in extra).strip(".")
        tag = sign + body[:40]
        if len(body) >= 2 and tag.casefold() not in {t.casefold() for t in out}:
            out.append(tag)
    return out[:limit]


def _custom_proof(mission: dict) -> str:
    kind = custom_config(mission).get("proof")
    return kind if kind in CUSTOM_PROOFS else "confirm"


def custom_task(mission: dict) -> dict:
    """Ce vede fanul în plus: întrebarea și variantele. Răspunsul corect NU pleacă niciodată spre aplicație."""
    cfg = custom_config(mission)
    task = {
        "question": cfg.get("question"),
        "options": cfg.get("options") or [],
        "verified": cfg.get("proof") != "confirm",
    }
    if cfg.get("proof") == "post":  # la postare nu e nimic secret: fanul trebuie să vadă exact ce are de pus
        task["post"] = {
            "hashtags": cfg.get("hashtags") or [],
            "handles": cfg.get("handles") or [],
            "caption": cfg.get("caption"),
            "platforms": cfg.get("platforms") or [],
        }
    if cfg.get("proof") == "photo":
        task["photo"] = {"criteria": cfg.get("criteria")}
    return task


# Verificările de postare făcute de posts.py ÎNAINTE de tranzacție (citesc internetul și pot dura), pe un bilet
# folosit o singură dată. Calea generală `/complete` nu are bilet, deci nu poate face o misiune de postat.
POST_CHECKS: dict[str, dict] = {}


def post_used(conn: sqlite3.Connection, mission_id: str, post: dict) -> bool:
    """Postarea (sau contul ei) a adus deja puncte cuiva la misiunea asta."""
    rows = conn.execute(
        "SELECT json_extract(proof, '$.post') FROM completions WHERE mission_id = ? "
        "AND json_extract(proof, '$.post.key') IS NOT NULL", (mission_id,)).fetchall()
    return any(same_post(post, json.loads(r[0])) for r in rows)


def _same_author(a: dict, b: dict) -> bool:
    """Același cont de autor. Un cont citit dintr-o captură poate avea o literă greșită, deci acolo comparăm lejer."""
    ka, kb = a.get("author_key"), b.get("author_key")
    if not ka or not kb:
        return False
    if ka == kb:
        return True
    if "screenshot" not in (a.get("method"), b.get("method")):
        return False  # două linkuri citite de la sursă: conturi cu nume apropiate sunt chiar conturi diferite
    pa, _, ha = ka.partition(":")
    pb, _, hb = kb.partition(":")
    return pa == pb and min(len(ha), len(hb)) >= 5 and difflib.SequenceMatcher(None, ha, hb).ratio() >= 0.85


def same_post(a: dict, b: dict) -> bool:
    """Două dovezi arată aceeași postare: același id, aceeași captură sau același cont de autor."""
    return any(a.get(k) and a.get(k) == b.get(k) for k in ("key", "image_key")) or _same_author(a, b)


def _verify_post(mission: dict, proof: dict, ctx: Context) -> dict:
    check = POST_CHECKS.pop(str(proof.get("check_token", "")), None)
    if not check or check["mission_id"] != mission["id"] or check["user_id"] != ctx.user["id"]:
        raise MissionError("post_check_required", 400)
    post = check["post"]
    # Aceeași postare (sau același cont) nu poate fi folosită de doi oameni la aceeași misiune.
    if post_used(ctx.conn, mission["id"], post):
        raise MissionError("post_already_used", 409)
    return {"post": post}


# Răspunsuri greșite, pe (misiune, om). Ținute în memorie: verificarea rulează într-o tranzacție care se anulează
# la refuz, deci nu se pot scrie de aici în baza de date. La repornirea serverului se uită.
MAX_WRONG = {"choice": 1, "text": 5}
_wrong: dict[tuple[str, str], int] = {}


def _wrong_answer(key: tuple[str, str]) -> MissionError:
    _wrong[key] = _wrong.get(key, 0) + 1
    return MissionError("wrong_answer", 400)


@mission_type("custom", proof="custom", proof_for=_custom_proof)
def verify_custom(mission: dict, proof: dict, ctx: Context) -> dict:
    cfg = custom_config(mission)
    kind = _custom_proof(mission)
    key = (str(mission["id"]), str(ctx.user["id"]))
    if _wrong.get(key, 0) >= MAX_WRONG.get(kind, 10**9):  # altfel variantele se pot încerca pe rând
        raise MissionError("no_more_tries", 409)
    if kind == "qr":
        code = normalize_code(str(proof.get("code", "")))
        if not code or code != mission["code"]:
            raise MissionError("wrong_code", 400)
        return {"code": code}
    if kind == "text":
        given = norm_answer(str(proof.get("text", ""))[:200])
        if not given or given not in {norm_answer(a) for a in cfg.get("answers", [])}:
            raise _wrong_answer(key)
        return {"text": given}
    if kind == "choice":
        choice = proof.get("choice")
        if not isinstance(choice, int) or isinstance(choice, bool) or choice != cfg.get("correct"):
            raise _wrong_answer(key)
        return {"choice": choice}
    if kind in ("post", "photo"):  # amândouă vin verificate din posts.py, pe bilet
        return _verify_post(mission, proof, ctx)
    if proof.get("confirm") is not True:
        raise MissionError("confirm_required", 400)
    return {"confirmed": True, "unverified": True}
