"""Forma de pe harta orașului: puncte care, unite, desenează întâi un cangur și apoi o bufniță.

Forma stă într-un fișier din `shapes/` (implicit `kang.json`), ca să poată fi schimbată fără cod.
Fișierul dă punctele cu nume și desenul, în unul din două feluri:
- cu linii: traseele primei etape (`kangaroo`), traseele adăugate în a doua (`owl`), opțional trasee care
  pălesc în a doua etapă (`kangaroo_only`) și ochii, care se aprind ultimii (forma provizorie, `kang-provizoriu.json`);
- cu imagini: `"images": {"kangaroo": "x.png", "owl": "y.png"}` (opțional și `"middle"`, vederea intermediară), PNG-uri transparente din `shapes/`, de aceeași
  dimensiune. Pătratul imaginii e pătratul de `size_m` metri centrat pe `center`, iar punctele (x, y în 0..100)
  stau în el, deci desenul se potrivește peste puncte. Imaginile se dau doar după pornirea unirii.

Aici forma e așezată peste oraș. Două lucruri o țin ascunsă până la unire:
- în jurul ei se adaugă puncte de umplutură (`decoys`), care nu sunt pe niciun traseu;
- ordinea punctelor e amestecată, deci numărul unui punct nu spune dacă e din formă sau de umplutură.
Amestecarea și umplutura sunt aceleași la fiecare pornire (pornesc din conținutul fișierului).

Fișierul poate purta și `places`: numele locului din București pentru fiecare punct (`"places": {"nume_punct":
"Ateneul Român"}`; umplutura se numește `decoy:0`, `decoy:1`…). `places` nu intră în amprentă (digest),
ca numele să se poată schimba fără ca punctele să se refacă.
"""

import hashlib
import json
import math
import random
from pathlib import Path

SHAPES_DIR = Path(__file__).parent / "shapes"

# `final_countdown`: la formele în doi pași, numărătoarea dinaintea formei finale (0 = fără)
DEFAULT_TIMELINE = {"countdown": 10, "kangaroo": 5, "hold": 6, "final_countdown": 0, "owl": 4, "fade": 0, "beam": 0, "eyes_after": 1.5}


class Shape:
    def __init__(self, name: str, raw: dict, digest: str, center: tuple[float, float]) -> None:
        self.name = name
        self.digest = digest
        places = {str(k): str(v) for k, v in (raw.get("places") or {}).items() if str(v).strip()}
        self.threshold_percent = max(1, min(100, int(raw.get("threshold_percent", 80))))
        # `two_step`: întâi apar primele linii, iar forma finală așteaptă o a doua declanșare (fără cangur la mijloc)
        self.two_step = bool(raw.get("two_step"))
        self.timeline = {**DEFAULT_TIMELINE, **{k: float(v) for k, v in raw.get("timeline_s", {}).items()}}

        named: dict[str, tuple[float, float]] = {k: (float(v[0]), float(v[1])) for k, v in raw["points"].items()}
        for key in ("kangaroo", "owl", "kangaroo_only"):
            for path in raw.get(key, []):
                missing = [n for n in path if n not in named]
                if missing:
                    raise ValueError(f"forma {name}: traseul din '{key}' foloseste puncte care nu exista: {missing}")
        eyes_xy = [(float(x), float(y)) for x, y in raw.get("eyes", [])]
        # Cu imagini: numele fișierelor (doar nume, fără cale), care trebuie să existe.
        self.image_files: dict[str, Path] = {}
        for key, fname in (raw.get("images") or {}).items():
            path = SHAPES_DIR / Path(str(fname)).name
            if key not in ("middle", "kangaroo", "owl") or not path.is_file():
                raise ValueError(f"forma {name}: imaginea '{key}' ({fname}) nu exista in shapes/")
            self.image_files[key] = path

        # Cu trasee (`traces`): fișier JSON din `shapes/`, făcut de tools/make_traces.py din desenele corectate.
        # Harta desenează liniile din el, trasându-le; pătratul 0..100 se așază ca la imagini.
        self.traces: dict | None = None
        if raw.get("traces"):
            path = SHAPES_DIR / Path(str(raw["traces"])).name
            if not path.is_file():
                raise ValueError(f"forma {name}: traseele ({raw['traces']}) nu exista in shapes/")
            self.traces = json.loads(path.read_text(encoding="utf-8"))
        framed = bool(self.image_files) or self.traces is not None

        # Umplutura: puncte la întâmplare în jurul formei, nu prea aproape de altele.
        rng = random.Random(digest)
        xy = list(named.values())
        xs, ys = [p[0] for p in xy], [p[1] for p in xy]
        x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
        if framed:  # desenul e pătratul 0..100; `size_m` e latura lui
            fx0, fx1, fy0, fy1 = 0.0, 100.0, 0.0, 100.0
        else:
            fx0, fx1, fy0, fy1 = x0, x1, y0, y1
        gap = 0.07 * max(x1 - x0, y1 - y0)
        decoys: list[tuple[float, float]] = []
        for _ in range(4000):
            if len(decoys) >= int(raw.get("decoys", 0)):
                break
            p = (rng.uniform(x0, x1), rng.uniform(y0, y1))
            if all(math.dist(p, q) >= gap for q in xy + decoys + eyes_xy):
                decoys.append(p)

        # Peste oraș: y crește în jos, adică spre sud. Desenul e centrat pe `center`.
        lat0, lng0 = center
        scale = float(raw.get("size_m", 7000)) / max(fy1 - fy0, 1e-9)  # metri pe unitate
        xm, ym = (fx0 + fx1) / 2, (fy0 + fy1) / 2

        def place(p: tuple[float, float]) -> tuple[float, float]:
            return (
                lat0 - (p[1] - ym) * scale / 111_320,
                lng0 + (p[0] - xm) * scale / (111_320 * math.cos(math.radians(lat0))),
            )

        # Ordinea amestecată: numărul punctului nu spune nimic despre formă.
        entries = [(n, p, False) for n, p in named.items()] + [(None, p, True) for p in decoys]
        rng.shuffle(entries)
        self.points: list[tuple[float, float]] = [place(p) for _, p, _ in entries]
        self.decoy_idx: list[int] = [i for i, (_, _, decoy) in enumerate(entries) if decoy]
        # Cheia fiecărui punct (numele din fișier sau `decoy:N`) și numele locului, dacă are unul.
        decoy_no = {id(p): k for k, p in enumerate(decoys)}
        self.keys: list[str] = [n if n else f"decoy:{decoy_no[id(p)]}" for n, p, _ in entries]
        self.names: list[str | None] = [places.get(k) for k in self.keys]
        # Punctele pe care le atinge doar a doua etapă: stau stinse cât se vede cangurul, ca să nu trădeze bufnița.
        # (Cu imagini nu sunt trasee: toate punctele sunt ale animalului și se văd de la început.)
        first = {n for key in ("kangaroo", "kangaroo_only") for path in raw.get(key, []) for n in path}
        self.late_idx: list[int] = (
            [] if framed else [i for i, (n, _, decoy) in enumerate(entries) if not decoy and n not in first]
        )
        where = {n: place(p) for n, p, _ in entries if n}

        def paths(key: str) -> list[list[list[float]]]:  # trasee ca liste de [lng, lat], cum le vrea harta
            return [[[where[n][1], where[n][0]] for n in path] for path in raw.get(key, [])]

        self.lines = {"kangaroo": paths("kangaroo"), "owl": paths("owl"), "fade": paths("kangaroo_only")}
        self.eyes = [[lng, lat] for lat, lng in (place(p) for p in eyes_xy)]
        # Colțurile pătratului imaginii ca [lng, lat], în ordinea cerută de MapLibre: stânga-sus, dreapta-sus,
        # dreapta-jos, stânga-jos.
        self.image_corners = [
            [place(c)[1], place(c)[0]] for c in ((fx0, fy0), (fx1, fy0), (fx1, fy1), (fx0, fy1))
        ] if framed else None

    def threshold(self, total: int) -> int:
        return max(1, math.ceil(total * self.threshold_percent / 100))


def load_shape(name: str, center: tuple[float, float]) -> Shape | None:
    """Forma cu numele dat, sau None dacă nu există fișierul (atunci harta scrie cuvântul, ca înainte)."""
    if not name or name == "word" or not name.replace("-", "").replace("_", "").isalnum():
        return None
    path = SHAPES_DIR / f"{name}.json"
    if not path.exists():
        return None
    text = path.read_text(encoding="utf-8")
    raw = json.loads(text)
    return Shape(name, raw, shape_digest(text, raw), center)


def shape_digest(text: str, raw: dict) -> str:
    """Amprenta formei. Fără `places`, e cea a textului (ca înainte); cu `places`, nu le mai numără."""
    if "places" not in raw:
        return hashlib.sha256(text.encode()).hexdigest()[:16]
    # doar așezarea punctelor contează: duratele, desenele și pașii se pot schimba fără să se refacă punctele
    rest = {k: v for k, v in raw.items() if k not in ("places", "timeline", "timeline_s", "images", "two_step", "traces", "note")}
    return hashlib.sha256(json.dumps(rest, sort_keys=True).encode()).hexdigest()[:16]
