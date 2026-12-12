"""Scoate punctele din imaginea `shapes/sursa/puncte.png` și scrie un fișier de formă.

Punctele sunt pete negre pe fond alb; fiecare petă devine un punct (centrul ei), cu x, y în 0..100 din
pătratul imaginii, y în jos, ca în `kang.json`. Numele sunt `p01`, `p02`… în ordinea de sus în jos.
Pillow e doar unealtă de dezvoltare (nu e în requirements.txt): `.venv/Scripts/python.exe -m pip install pillow`.

Folosire (din `server/`):
    .venv/Scripts/python.exe tools/extract_points.py                 # doar arată punctele
    .venv/Scripts/python.exe tools/extract_points.py --write shapes/kang.json

Cu --write păstrează din fișierul existent tot ce nu sunt punctele (centru, size_m, places...); dacă
fișierul nu există, scrie valorile implicite.
"""

import argparse
import json
import sys
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent.parent
SOURCE = HERE / "shapes" / "sursa" / "puncte.png"


def blobs(img: Image.Image, dark: int = 110, min_area: int = 40) -> list[tuple[float, float, int]]:
    """Centrele petelor închise: (x, y, aria) în pixeli. Zgomotul mic (sub `min_area`) se ignoră."""
    gray = img.convert("L")
    w, h = gray.size
    px = gray.load()
    seen = bytearray(w * h)
    found = []
    for y0 in range(h):
        for x0 in range(w):
            if px[x0, y0] >= dark or seen[y0 * w + x0]:
                continue
            stack, n, sx, sy = [(x0, y0)], 0, 0.0, 0.0
            seen[y0 * w + x0] = 1
            while stack:
                x, y = stack.pop()
                n += 1
                sx += x
                sy += y
                for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if 0 <= nx < w and 0 <= ny < h and not seen[ny * w + nx] and px[nx, ny] < dark:
                        seen[ny * w + nx] = 1
                        stack.append((nx, ny))
            if n >= min_area:
                found.append((sx / n + 0.5, sy / n + 0.5, n))
    return found


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--image", type=Path, default=SOURCE)
    ap.add_argument("--write", type=Path, help="fișierul de formă în care se pun punctele")
    args = ap.parse_args()
    img = Image.open(args.image)
    w, h = img.size
    found = sorted(blobs(img), key=lambda b: (b[1], b[0]))
    areas = sorted(b[2] for b in found)
    print(f"{len(found)} puncte în {args.image.name} ({w}x{h}); aria petelor {areas[0]}..{areas[-1]} px")
    points = {}
    for i, (x, y, _) in enumerate(found, 1):
        points[f"p{i:02d}"] = [round(x / w * 100, 2), round(y / h * 100, 2)]
        print(f"  p{i:02d}: {points[f'p{i:02d}']}")
    if args.write:
        raw = json.loads(args.write.read_text(encoding="utf-8")) if args.write.exists() else {}
        raw["points"] = points
        args.write.write_text(json.dumps(raw, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"Scris în {args.write}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
