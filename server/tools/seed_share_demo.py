"""Pune în bază 3 misiuni demo de postare a clipului (`share_clip`), fiecare cu un clip pregătit.

Misiunile sunt ale unui singur om (implicit V). Fiecare are în `config` comentariul și numele clipului
făcut din el (`demo_clip`, un fișier din `server/static/clips/`), deci aplicația arată clipul fără niciun
rând în `clips` sau `comments` și fără nicio filmare.

Id-urile sunt fixe (`share-demo-1..3`), iar scrierea e `INSERT ... ON CONFLICT(id) DO UPDATE`, deci rularea
de mai multe ori actualizează aceleași misiuni în loc să le dubleze. Intervalul se reîmprospătează la fiecare
rulare: începe acum și ține 7 zile.

Cu `--all-fans` primește misiunile fiecare cont de fan din bază. Contul care le avea deja (sau V) păstrează
id-urile fixe, celelalte primesc `share-demo-<n>-<primele 8 caractere din id-ul contului>`.

Folosire (din `server/`):

    .venv/Scripts/python.exe tools/seed_share_demo.py
    .venv/Scripts/python.exe tools/seed_share_demo.py --db data/proba.db
    .venv/Scripts/python.exe tools/seed_share_demo.py --user-id <id>
    .venv/Scripts/python.exe tools/seed_share_demo.py --all-fans
"""

import argparse
import json
import os
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HERE))

# Consola Windows poate fi cp1252, iar titlurile au diacritice: fără asta, print-ul aruncă UnicodeEncodeError.
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

DEMO_USER_ID = "a663e55d392f493d901c7a0e16d95719"  # V
COMMENT_AUTHOR = "V"  # numele arătat când contul nu există în bază
# (clipul din server/static/clips, fără extensie; comentariul din care a fost făcut)
DEMO_CLIPS = (
    ("06-vlad-scuterul",
     "Ca în noaptea în care Andrei de la 11B m-a dus acasă cu scuterul prin ploaie, pe Calea Moșilor"),
    ("04-radu-acoperisul",
     "Am dansat pe ea cu ai mei pe acoperișul blocului în ultima noapte de liceu. "
     "Ne-a prins răsăritul și nimeni nu voia să plece acasă"),
    ("05-bianca-bufnita",
     "Bunica zicea că bufnița din plopul de lângă bloc ne păzește noaptea. "
     "De câte ori aud piesa asta zâmbesc și mă uit după ea"),
)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Pune în bază misiunile demo de postare a clipului.")
    parser.add_argument("--db", type=Path, default=HERE / "data" / "misiuni.db",
                        help="baza de date (implicit: data/misiuni.db din server/)")
    parser.add_argument("--user-id", default=DEMO_USER_ID, help="contul căruia îi apar misiunile (implicit: V)")
    parser.add_argument("--all-fans", action="store_true", help="misiunile apar fiecărui cont de fan din bază")
    args = parser.parse_args(argv)

    os.environ["MISIUNI_DB"] = str(args.db.resolve())

    # Importurile se fac după ce MISIUNI_DB e pus: db.py își alege calea la import.
    from clips import DEMO_CLIPS_DIR, DEMO_TRACK_ID, SHARE_POINTS, SHARE_TEXTS
    from db import connect, init_db

    init_db()
    now = datetime.now(timezone.utc)
    starts_at = now.isoformat(timespec="seconds")
    ends_at = (now + timedelta(days=7)).isoformat(timespec="seconds")

    for clip_name, _ in DEMO_CLIPS:
        if not (DEMO_CLIPS_DIR / f"{clip_name}.mp4").is_file():
            raise SystemExit(f"Lipsește clipul {DEMO_CLIPS_DIR / (clip_name + '.mp4')}.")

    with connect() as conn:
        if args.all_fans:
            # Contul care are deja misiunile cu id fix le păstrează; fără el, id-ul fix rămâne al lui V.
            old = conn.execute("SELECT config FROM missions WHERE id = 'share-demo-1'").fetchone()
            keeper = json.loads(old["config"] or "{}").get("user_id") if old else DEMO_USER_ID
            users = conn.execute("SELECT id, name FROM users WHERE role = 'fan' ORDER BY created_at, rowid").fetchall()
            targets = [(u["id"], u["name"], "" if u["id"] == keeper else f"-{u['id'][:8]}") for u in users]
            if not targets:
                raise SystemExit("Niciun cont de fan în bază.")
        else:
            user = conn.execute("SELECT name FROM users WHERE id = ?", (args.user_id,)).fetchone()
            if user is None:
                print(f"Atenție: contul {args.user_id} nu există în bază; misiunile se pun oricum.")
            targets = [(args.user_id, user["name"] if user else COMMENT_AUTHOR, "")]
        rows = [(user_id, user_name, f"share-demo-{n}{suffix}", n, clip_name, comment_text)
                for user_id, user_name, suffix in targets
                for n, (clip_name, comment_text) in enumerate(DEMO_CLIPS, start=1)]
        for user_id, user_name, mission_id, n, clip_name, comment_text in rows:
            config = {
                "demo": True,
                "user_id": user_id,
                "track_id": DEMO_TRACK_ID,
                "demo_clip": clip_name,
                "comment_text": comment_text,
                "comment_author": user_name,
            }
            existed = conn.execute("SELECT 1 FROM missions WHERE id = ?", (mission_id,)).fetchone() is not None
            conn.execute(
                """INSERT INTO missions (id, type, title_ro, title_en, desc_ro, desc_en, points,
                                         group_bonus_percent, starts_at, ends_at, status, config)
                   VALUES (?, 'share_clip', ?, ?, ?, ?, ?, 0, ?, ?, 'published', ?)
                   ON CONFLICT(id) DO UPDATE SET type = excluded.type, title_ro = excluded.title_ro,
                                                 title_en = excluded.title_en, desc_ro = excluded.desc_ro,
                                                 desc_en = excluded.desc_en, points = excluded.points,
                                                 group_bonus_percent = excluded.group_bonus_percent,
                                                 starts_at = excluded.starts_at, ends_at = excluded.ends_at,
                                                 status = 'published', config = excluded.config""",
                (mission_id, f"{SHARE_TEXTS[0]} ({n})", f"{SHARE_TEXTS[1]} ({n})", SHARE_TEXTS[2], SHARE_TEXTS[3],
                 SHARE_POINTS, starts_at, ends_at, json.dumps(config, ensure_ascii=False)),
            )
            print(f"{mission_id}: {SHARE_TEXTS[0]} ({n}), {clip_name}, pentru {user_name}"
                  f" — {'actualizată' if existed else 'adăugată'}")

    print(f"Gata: {len(DEMO_CLIPS)} misiuni demo pentru {', '.join(name for _, name, _ in targets)}.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
