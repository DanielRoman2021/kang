"""Face din desenele din `shapes/sursa/` suprapunerile transparente pentru harta întunecată.

Linia neagră devine colorată (primele linii albe, bufnița roz), fundalul alb devine transparent;
marginile rămân netezite. Rezultatul: `shapes/kang-intermediar.png` și `shapes/kang-bufnita.png` (1024 px),
plus `shapes/kang-cangur.png`, care nu mai e folosit la reveal.
Pillow e doar unealtă de dezvoltare. Din `server/`: `.venv/Scripts/python.exe tools/make_overlays.py`.

Peste desenele echipei se fac corecturile cerute de Daniel la 12 dec. (toate în coordonatele formei, 0..100):
- primele linii: două bucăți tăiate (lângă p25 și p26) și două adăugate (până la p11 și p22), luate din bufniță;
- bufnița: trei straturi pe burtă, arce curbate în jos. Cel de jos e arcul din primele linii (burta și pulpa),
  celelalte două sunt desenate deasupra lui și trec prin p19 și p16.
"""

import json
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps

SHAPES = Path(__file__).resolve().parent.parent / "shapes"
SIZE = 1024
SRC = 1600  # latura desenelor sursă
K = SRC / 100  # pixeli pe unitate de formă
STROKE = 23  # grosimea liniei din desene, în pixelii imaginii de 1600

# Primele linii: bucățile tăiate (capsule: de unde, până unde, raza) ...
CUT = [((36.85, 70.95), (41.8, 73.55), 1.2), ((62.0, 74.15), (65.6, 78.8), 1.25),
       ((18.0, 42.1), (19.4, 37.0), 1.6)]  # vârful de deasupra lui p14 (marcat cu gri la 15:00)
# ... și cele adăugate, copiate din bufniță, ca la trecerea spre ea linia să nu se miște.
ADD_FROM_OWL = [((48.75, 35.65), (52.9, 38.25), 1.25), ((69.3, 59.4), (70.95, 63.3), 1.6),
                ((79.5, 84.85), (82.2, 85.7), 1.6)]  # vârful cozii, de la p32 (marcat cu galben la 15:00)
# Bufnița: arcul din primele linii (burta și pulpa), copiat de acolo. Poligon în jurul lui.
BOWL = [(24.2, 59.5), (31, 61), (38.5, 60.5), (43, 55.5), (46.5, 53.2), (48.8, 55.6), (44, 59.5), (43, 66.5),
        (39, 68), (30, 68), (25.5, 64.5)]
# Bufnița: celelalte două straturi (punctul prin care trec, y-ul capătului stâng, y-ul capătului drept).
LAYERS = [("p19", 52.0, 49.5), ("p16", 46.5, 44.5)]


def capsule(a, b, r) -> Image.Image:
    mask = Image.new("L", (SRC, SRC), 0)
    draw = ImageDraw.Draw(mask)
    (ax, ay), (bx, by), rr = (a[0] * K, a[1] * K), (b[0] * K, b[1] * K), r * K
    draw.line((ax, ay, bx, by), fill=255, width=int(2 * rr))
    for x, y in ((ax, ay), (bx, by)):
        draw.ellipse((x - rr, y - rr, x + rr, y + rr), fill=255)
    return mask


def runs(gray: Image.Image, y: float) -> list[float]:
    """Centrele liniilor (în unități) întâlnite pe rândul y, de la stânga la dreapta."""
    row = [gray.getpixel((x, int(y * K))) < 128 for x in range(SRC)]
    out, start = [], None
    for x, dark in enumerate(row + [False]):
        if dark and start is None:
            start = x
        elif not dark and start is not None:
            out.append((start + x - 1) / 2 / K)
            start = None
    return out


def bezier(p0, p1, p2, p3, t):
    u = 1 - t
    return tuple(u ** 3 * a + 3 * t * u * u * b + 3 * t * t * u * c + t ** 3 * d for a, b, c, d in zip(p0, p1, p2, p3))


def layer(owl: Image.Image, q, y_left: float, y_right: float):
    """Arc în U de la conturul din stânga până la marginea aripii, care trece prin punctul q."""
    left = (runs(owl, y_left)[0], y_left)
    right = (next(x for x in runs(owl, y_right) if x > q[0] + 1), y_right)

    def curve(c):
        w = right[0] - left[0]  # pleacă mai pieziș din contur decât ajunge la aripă, ca burta din primele linii
        return left, (left[0] + 0.42 * w, c), (right[0] - 0.1 * w, c), right

    def y_at_qx(c):
        lo, hi = 0.0, 1.0
        for _ in range(40):  # x crește cu t
            mid = (lo + hi) / 2
            lo, hi = (mid, hi) if bezier(*curve(c), mid)[0] < q[0] else (lo, mid)
        return bezier(*curve(c), lo)[1]

    lo, hi = q[1] - 5, q[1] + 40  # cât de jos trag punctele de control: căutat ca arcul să treacă prin q
    for _ in range(50):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if y_at_qx(mid) < q[1] else (lo, mid)
    return curve(lo)


def stroke(gray: Image.Image, pts) -> None:
    draw = ImageDraw.Draw(gray)
    for i in range(401):
        x, y = bezier(*pts, i / 400)
        draw.ellipse((x * K - STROKE / 2, y * K - STROKE / 2, x * K + STROKE / 2, y * K + STROKE / 2), fill=0)


def build() -> dict[str, Image.Image]:
    """Desenele sursă cu corecturile făcute, în tonuri de gri (negru = linie), la mărimea sursei."""
    points = json.loads((SHAPES / "kang.json").read_text(encoding="utf-8"))["points"]
    owl0 = Image.open(SHAPES / "sursa" / "bufnita.png").convert("L").resize((SRC, SRC), Image.LANCZOS)
    mid0 = Image.open(SHAPES / "sursa" / "intermediar.jpg").convert("L").resize((SRC, SRC), Image.LANCZOS)
    mid0 = mid0.point(lambda v: 0 if v <= 45 else int((v - 45) * 255 / 210))  # liniile lui sunt gri închis, nu negre
    white = Image.new("L", (SRC, SRC), 255)

    mid = mid0.copy()
    for a, b, r in CUT:
        mid.paste(white, mask=capsule(a, b, r))
    for a, b, r in ADD_FROM_OWL:
        mid = ImageChops.darker(mid, Image.composite(owl0, white, capsule(a, b, r)))

    bowl = Image.new("L", (SRC, SRC), 0)
    ImageDraw.Draw(bowl).polygon([(x * K, y * K) for x, y in BOWL], fill=255)
    owl = ImageChops.darker(owl0, Image.composite(mid0, white, bowl))
    arcs = owl.copy()
    for name, y_left, y_right in LAYERS:
        stroke(arcs, layer(owl0, points[name], y_left, y_right))
    owl = Image.composite(arcs.filter(ImageFilter.GaussianBlur(0.8)), owl, ImageChops.difference(arcs, owl).point(lambda v: 255 if v else 0)
                          .filter(ImageFilter.MaxFilter(5)))
    return {"kang-bufnita.png": owl, "kang-intermediar.png": mid,
            "kang-cangur.png": Image.open(SHAPES / "sursa" / "cangur.png").convert("L").resize((SRC, SRC), Image.LANCZOS)}


COLORS = {"kang-cangur.png": (0xC6, 0xFF, 0x3D), "kang-bufnita.png": (0xFF, 0x4F, 0xD8), "kang-intermediar.png": (0xFF, 0xFF, 0xFF)}


def main() -> None:
    for out, gray in build().items():
        gray = gray.resize((SIZE, SIZE), Image.LANCZOS)
        # cât de închis e pixelul = cât de opac; hârtia aproape albă (zgomot de JPEG) devine complet transparentă
        alpha = ImageOps.invert(gray).point(lambda v: 0 if v < 14 else min(255, int((v - 14) * 255 / 200)))
        img = Image.new("RGBA", (SIZE, SIZE), COLORS[out] + (0,))
        img.putalpha(alpha)
        img.save(SHAPES / out, optimize=True)
        print(out, img.size)


if __name__ == "__main__":
    main()
