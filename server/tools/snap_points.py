"""Pune nume de locuri din București pe punctele unei forme.

Pentru fiecare punct din fișierul formei (inclusiv umplutura), caută cel mai apropiat loc cu nume din
OpenStreetMap (Overpass API) și scrie harta `places` înapoi în fișier. Serverul o pune în `city_points.name`.
O singură cerere pentru toate punctele, cu un User-Agent generic; nu pleacă nicio dată personală.

Folosire (din `server/`):
    .venv/Scripts/python.exe tools/snap_points.py shapes/kang.json --dry-run --limit 5
    .venv/Scripts/python.exe tools/snap_points.py shapes/forma.json            # scrie `places` în fișier

Opțiuni: --center lat,lng (implicit MISIUNI_CITY_CENTER sau centrul Bucureștiului, ca în server),
--radius metri (implicit 300), --overwrite (înlocuiește și numele deja puse).
Punctele fără niciun loc în rază rămân fără nume (aplicația scrie „Punctul 17”).
"""

import argparse
import json
import math
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from city_shape import Shape, shape_digest  # noqa: E402

OVERPASS = "https://overpass-api.de/api/interpreter"
USER_AGENT = "misiuni-snap-points/1.0 (hackathon tool)"
# Locuri care se recunosc: contează mai mult decât o scară de bloc sau un magazin.
FILTERS = [
    '["tourism"~"attraction|museum|gallery|artwork|viewpoint|zoo"]',
    '["historic"]',
    '["leisure"~"park|garden|stadium"]',
    '["amenity"~"theatre|library|university|arts_centre|cinema|marketplace|place_of_worship|townhall|fountain"]',
    '["railway"="station"]',
    '["building"~"cathedral|church|civic|public|museum"]',
]


def distance_m(a: tuple[float, float], b: tuple[float, float]) -> float:
    lat1, lng1, lat2, lng2 = map(math.radians, (*a, *b))
    h = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lng2 - lng1) / 2) ** 2
    return 2 * 6_371_000 * math.asin(math.sqrt(h))


def build_query(points: list[tuple[float, float]], radius: int) -> str:
    parts = []
    for lat, lng in points:
        for f in FILTERS:
            parts.append(f'nwr(around:{radius},{lat:.6f},{lng:.6f})["name"]{f};')
    return "[out:json][timeout:60];(" + "".join(parts) + ");out center tags;"


def fetch_places(points: list[tuple[float, float]], radius: int) -> list[tuple[str, float, float]]:
    data = urllib.parse.urlencode({"data": build_query(points, radius)}).encode()
    req = urllib.request.Request(OVERPASS, data=data, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=90) as res:
        elements = json.load(res)["elements"]
    places = []
    for el in elements:
        name = (el.get("tags") or {}).get("name")
        lat = el.get("lat") or (el.get("center") or {}).get("lat")
        lng = el.get("lon") or (el.get("center") or {}).get("lon")
        if name and lat is not None and lng is not None:
            places.append((name, lat, lng))
    return places


def snap(points: list[tuple[str, tuple[float, float]]], places: list[tuple[str, float, float]], radius: int) -> dict[str, str]:
    """Cel mai apropiat loc din rază pentru fiecare punct; un nume se dă o dată, cât se poate."""
    result: dict[str, str] = {}
    used: set[str] = set()
    for key, p in points:
        ranked = sorted(((distance_m(p, (lat, lng)), name) for name, lat, lng in places), key=lambda x: x[0])
        ranked = [(d, n) for d, n in ranked if d <= radius]
        pick = next((n for _, n in ranked if n not in used), None)
        if pick is not None:
            result[key] = pick
            used.add(pick)
    return result


def write_places(path: Path, places: dict[str, str]) -> None:
    """Pune `places` în fișier fără să refacă restul (care are formatarea lui)."""
    text = path.read_text(encoding="utf-8")
    block = '"places": ' + json.dumps(places, ensure_ascii=False, indent=2).replace("\n", "\n  ")
    if re.search(r'"places"\s*:\s*\{[^}]*\}', text):
        text = re.sub(r'"places"\s*:\s*\{[^}]*\}', lambda _: block, text, count=1)
    else:
        end = text.rstrip().rfind("}")
        text = text[:end].rstrip() + ",\n  " + block + "\n}\n"
    json.loads(text)  # sigur că fișierul a rămas JSON valid
    path.write_text(text, encoding="utf-8")


def main() -> int:
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(encoding="utf-8")  # consola din Windows nu știe ă, ș, ț
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("shape", type=Path)
    ap.add_argument("--center", default=os.environ.get("MISIUNI_CITY_CENTER", "44.4355,26.1025"))
    ap.add_argument("--radius", type=int, default=300)
    ap.add_argument("--limit", type=int, help="doar primele N puncte (pentru probă)")
    ap.add_argument("--dry-run", action="store_true", help="doar arată numele, nu scrie în fișier")
    ap.add_argument("--overwrite", action="store_true", help="înlocuiește și numele deja puse")
    args = ap.parse_args()

    text = args.shape.read_text(encoding="utf-8")
    raw = json.loads(text)
    center = tuple(float(x) for x in args.center.split(","))
    shape = Shape(args.shape.stem, raw, shape_digest(text, raw), center)
    existing = dict(raw.get("places") or {})
    todo = [(k, p) for k, p in zip(shape.keys, shape.points) if args.overwrite or k not in existing]
    if args.limit:
        todo = todo[: args.limit]
    if not todo:
        print("Toate punctele au deja nume.")
        return 0

    print(f"{len(todo)} puncte, o singură cerere la {OVERPASS} (rază {args.radius} m)…")
    try:
        found = fetch_places([p for _, p in todo], args.radius)
    except (urllib.error.URLError, TimeoutError, KeyError, json.JSONDecodeError) as e:
        print(f"Cererea către Overpass a eșuat: {e}. Nu s-a scris nimic.", file=sys.stderr)
        return 1
    print(f"OpenStreetMap a dat {len(found)} locuri cu nume.")
    names = snap(todo, found, args.radius)
    for key, _ in todo:
        print(f"  {key}: {names.get(key, '(fără nume în rază)')}")
    if args.dry_run:
        print("Probă: nu am scris nimic în fișier.")
        return 0
    write_places(args.shape, {**existing, **names})
    print(f"Scris `places` în {args.shape} ({len(existing) + len(names)} nume).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
