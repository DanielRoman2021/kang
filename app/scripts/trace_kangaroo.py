"""Scoate din desenul lui Daniel (server/shapes/sursa/cangur.png) contururile cangurului 2D.

Desenul rămâne cel original: liniile lui sunt urmărite ca atare, iar aici doar le împărțim
în straturi (corp, cap, braț) ca hainele să poată sta între ele. Rezultatul e scris în
app/src/constants/kangaroo-paths.ts. O unitate din desen = 10 pixeli din poză.

Rulare, din rădăcina proiectului (cere numpy, scipy, pillow, contourpy):
    python app/scripts/trace_kangaroo.py
"""

from pathlib import Path

import numpy as np
from contourpy import contour_generator
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "server" / "shapes" / "sursa" / "cangur.png"
TARGET = ROOT / "app" / "src" / "constants" / "kangaroo-paths.ts"


def disk(r: int) -> np.ndarray:
    y, x = np.ogrid[-r : r + 1, -r : r + 1]
    return x * x + y * y <= r * r


def rdp(points: np.ndarray, eps: float) -> np.ndarray:
    """Douglas-Peucker, fără recursivitate."""
    keep = np.zeros(len(points), bool)
    keep[0] = keep[-1] = True
    stack = [(0, len(points) - 1)]
    while stack:
        a, b = stack.pop()
        if b <= a + 1:
            continue
        seg = points[b] - points[a]
        rel = points[a + 1 : b] - points[a]
        length = np.hypot(*seg)
        if length == 0:
            dist = np.hypot(rel[:, 0], rel[:, 1])
        else:
            dist = np.abs(seg[0] * rel[:, 1] - seg[1] * rel[:, 0]) / length
        i = int(dist.argmax())
        if dist[i] > eps:
            keep[a + 1 + i] = True
            stack += [(a, a + 1 + i), (a + 1 + i, b)]
    return points[keep]


def trace(mask: np.ndarray, eps: float = 0.09, min_area: float = 0.4) -> str:
    """Conturul unei măști, ca drum SVG (se umple cu evenodd)."""
    soft = ndi.gaussian_filter(mask.astype(float), 2.0)
    parts = []
    for line in contour_generator(z=soft).lines(0.5):
        pts = line / 10.0
        x, y = pts[:, 0], pts[:, 1]
        area = abs(np.dot(x[:-1], y[1:]) - np.dot(x[1:], y[:-1])) / 2
        if area < min_area:
            continue
        pts = rdp(pts, eps)[:-1]
        parts.append(
            "M" + "L".join(f"{px:.1f} {py:.1f}" for px, py in pts) + "Z"
        )
    return "".join(parts)


def quad(p0, c, p1, n: int = 14) -> list[tuple[float, float]]:
    """Punctele unei curbe Bézier pătratice (fără primul punct)."""
    out = []
    for i in range(1, n + 1):
        t = i / n
        out.append(
            (
                (1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * c[0] + t * t * p1[0],
                (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * c[1] + t * t * p1[1],
            )
        )
    return out


def raster(shape: tuple[int, int], polygons=(), strokes=(), width: float = 1.7) -> np.ndarray:
    """Poligoane pline și linii groase (în unități de desen), ca mască de pixeli."""
    image = Image.new("L", shape[::-1], 0)
    draw = ImageDraw.Draw(image)
    px = lambda pts: [(x * 10, y * 10) for x, y in pts]
    for pts in polygons:
        draw.polygon(px(pts), fill=255)
    r = width * 5
    for pts in strokes:
        draw.line(px(pts), fill=255, width=round(width * 10), joint="curve")
        for x, y in (px(pts)[0], px(pts)[-1]):
            draw.ellipse([x - r, y - r, x + r, y + r], fill=255)
    return np.array(image) > 0


def main() -> None:
    image = np.array(Image.open(SOURCE).convert("L"))
    ink = image < 128
    white, _ = ndi.label(~ink)

    def region(x: int, y: int) -> np.ndarray:
        """Zona albă care conține punctul dat (în unități de desen)."""
        return white == white[y * 10, x * 10]

    outside = region(2, 2)
    silhouette = ~outside

    # Capul: zona lui albă, nasul, gura și bărbia, plus conturul din jur.
    head_white = region(50, 35) | region(49, 53) | region(49, 62)
    head_core = ndi.binary_fill_holes(ndi.binary_closing(head_white, disk(12), border_value=0))
    head = head_core | (ink & ndi.binary_dilation(head_core, disk(19)))

    # Ochii, nasul și gura se desenează separat, după expresie.
    face = np.zeros_like(ink)
    face[380:470, 335:650] = True  # ochii, întregi
    face[470:585, 385:605] = True  # nasul și gura, fără să atingă linia fălcii
    nose = np.zeros_like(ink)
    nose[495:563, 430:552] = True
    nose_ink = ink & nose

    head_ink = ink & head & ~face
    body_ink = ink & ~head

    # Brațul din față: liniile lui sunt deschise la umăr, așa că îl închidem acolo.
    barrier = Image.new("L", ink.shape[::-1], 0)
    ImageDraw.Draw(barrier).line([(526, 763), (652, 743)], fill=255, width=6)
    arm_white, _ = ndi.label(~ink & ~(np.array(barrier) > 0))
    arm = arm_white == arm_white[860, 590]
    assert arm.sum() < 60000, "brațul nu e închis"
    arm = ndi.binary_dilation(arm, disk(7))

    # Interiorul corpului (cu picioarele), pentru tăierea hainelor.
    body_inside = region(90, 90) | region(67, 125) | region(75, 127)
    assert not body_inside[5, 5], "interiorul corpului a scăpat în afara desenului"
    body_inside = ndi.binary_dilation(body_inside, disk(9))

    # Hainele: formele lor sunt tăiate aici după corp și braț, ca la afișare să nu mai fie
    # nevoie de nicio tăiere (clipPath nu se aplică la fel pe toate platformele).
    size = ink.shape
    hem_back = [(113, 93.6)] + quad((113, 93.6), (96, 93.5), (82.3, 87.6))
    hem_front = [(65.4, 102.5)] + quad((65.4, 102.5), (56, 106.5), (46.5, 104.6))
    thigh = [(77, 87.8), (72.5, 89.5), (68.5, 93), (66, 98)]
    torso = [(24, 52), (78, 48), (118, 78)] + hem_back + thigh + hem_front + [(26, 100)]
    band = [(111.6, 90.6)] + quad((111.6, 90.6), (96, 90.5), (83.4, 85))
    cut = [(112.6, 99.4)] + quad((112.6, 99.4), (103, 103), (99, 111.5))
    overalls = (
        [(26, 81), (70, 79), (108, 86), (113, 86)]
        + cut
        + [(93.3, 117.3), (93, 126.2), (50, 126.2), (50, 112), (26, 100)]
    )
    strap_a = [(35.5, 80.6), (40.5, 80.4), (43, 60), (38, 60)]
    strap_b = [(77.5, 80), (83.5, 81.2), (76, 54), (70.5, 55)]
    short = [(40, 68), (78, 68), (78, 80.8), (48, 84)]
    long = [(40, 68), (78, 68), (78, 93), (56, 96.6), (45, 95.2)]

    def inside(mask: np.ndarray, **kwargs) -> str:
        return trace(raster(size, **kwargs) & mask)

    clothes = {
        "TORSO": inside(body_inside, polygons=[torso]),
        "TORSO_HEMS": inside(body_inside, strokes=[hem_back, hem_front]),
        "TORSO_BAND": inside(body_inside, strokes=[band], width=1.5),
        "TUX_FRONT": inside(body_inside, polygons=[[(28, 58), (51, 58), (45.5, 80), (36.5, 93), (28, 93)]]),
        "OVERALLS": inside(body_inside, polygons=[overalls]),
        "OVERALLS_STRAPS": inside(body_inside, polygons=[strap_a, strap_b]),
        "OVERALLS_LINES": inside(
            body_inside,
            strokes=[
                [(30, 80.9), (70, 79), (108.5, 86)],
                cut,
                [(76.5, 126.2), (90, 126.2)],
                [(62, 126.2), (74, 126.2)],
            ],
        )
        + inside(body_inside, strokes=[strap_a + strap_a[:1], strap_b + strap_b[:1]], width=1.3),
        "SLEEVE_SHORT": inside(arm, polygons=[short]),
        "SLEEVE_SHORT_HEM": inside(arm, strokes=[[(48, 84), (78, 80.8)]]),
        "SLEEVE_SHORT_TRIM": inside(arm, strokes=[[(48, 81.6), (78, 78.4)]], width=1.5),
        "SLEEVE_LONG": inside(arm, polygons=[long]),
        "SLEEVE_LONG_CUFF": inside(arm, strokes=[[(45.6, 95.3), (56.4, 96.6)]]),
    }

    paths = {
        "SILHOUETTE": trace(silhouette),
        "BODY_INK": trace(body_ink),
        "ARM": trace(arm),
        "HEAD": trace(ndi.binary_fill_holes(head)),
        "HEAD_INK": trace(head_ink),
        "NOSE": trace(nose_ink),
        **clothes,
    }

    lines = [
        "/**",
        " * Contururile cangurului, scoase din desenul lui Daniel de `app/scripts/trace_kangaroo.py`.",
        " * Fișier generat: nu se editează de mână. Cutia desenului e 0..160 pe ambele axe.",
        " */",
        "",
    ]
    for name, d in paths.items():
        lines.append(f"export const {name} =\n  '{d}';\n")
        print(name, len(d))
    TARGET.write_text("\n".join(lines), encoding="utf-8")


if __name__ == "__main__":
    main()
