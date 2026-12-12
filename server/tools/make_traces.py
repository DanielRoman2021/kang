"""Scoate din desenele corectate (`make_overlays.build()`) traseele liniilor, ca harta să le poată trasa.

Rezultatul e `shapes/kang-trasee.json`: `middle` = traseele primelor linii, `owl` = restul bufniței,
`dots` = petele pline (pupilele), `stroke` = grosimea liniei; totul în coordonatele formei (0..100).
Liniile ies curate: scheletul desenului, fără cioturi, netezit; harta le desenează cu capete rotunde.
Ce ține de primele linii se hotărăște după desenul primelor linii (cu tăieturile și adaosurile lui).

Unealtă de dezvoltare: cere numpy și scipy, pe care mediul serverului nu le are. Din `server/`:
    python tools/make_traces.py            (un Python cu Pillow, numpy și scipy)
"""

import json
import sys
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

sys.path.insert(0, str(Path(__file__).resolve().parent))
import make_overlays as mo  # noqa: E402

K, STROKE = mo.K, mo.STROKE
N8 = [(-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (-1, 1), (1, -1), (1, 1)]


def neighbours(img):
    """P2..P9 în ordinea Zhang-Suen: N, NE, E, SE, S, SV, V, NV."""
    r = np.roll
    return [r(img, 1, 0), r(r(img, 1, 0), -1, 1), r(img, -1, 1), r(r(img, -1, 0), -1, 1),
            r(img, -1, 0), r(r(img, -1, 0), 1, 1), r(img, 1, 1), r(r(img, 1, 0), 1, 1)]


def thin(mask):
    img = mask.astype(np.uint8)
    while True:
        removed = 0
        for step in (0, 1):
            p = neighbours(img)
            b = sum(p)
            a = sum((p[i] == 0) & (p[(i + 1) % 8] == 1) for i in range(8))
            if step == 0:
                c = (p[0] * p[2] * p[4] == 0) & (p[2] * p[4] * p[6] == 0)
            else:
                c = (p[0] * p[2] * p[6] == 0) & (p[0] * p[4] * p[6] == 0)
            kill = (img == 1) & (b >= 2) & (b <= 6) & (a == 1) & c
            removed += int(kill.sum())
            img[kill] = 0
        if not removed:
            return img.astype(bool)


def farthest(start, cells):
    dist, queue, last = {start: 0}, deque([start]), start
    prev = {}
    while queue:
        cur = queue.popleft()
        last = cur
        for dy, dx in N8:
            nxt = (cur[0] + dy, cur[1] + dx)
            if nxt in cells and nxt not in dist:
                dist[nxt] = dist[cur] + 1
                prev[nxt] = cur
                queue.append(nxt)
    return last, prev


def chain(cells):
    """Pixelii unei bucăți de schelet, în ordine, de la un capăt la celălalt (drumul cel mai lung)."""
    a, _ = farthest(next(iter(cells)), cells)
    b, prev = farthest(a, cells)
    path = [b]
    while path[-1] != a:
        path.append(prev[path[-1]])
    return path


def smooth(pts, win=12):
    pts = np.asarray(pts, float)
    if len(pts) < 5:
        return pts
    out = pts.copy()
    for i in range(1, len(pts) - 1):
        w = min(win, i, len(pts) - 1 - i)
        out[i] = pts[i - w:i + w + 1].mean(0)
    return out


def simplify(pts, tol):
    if len(pts) < 3:
        return pts
    a, b = pts[0], pts[-1]
    d = b - a
    n = np.hypot(*d)
    rel = pts - a
    dist = np.abs(d[0] * rel[:, 1] - d[1] * rel[:, 0]) / n if n > 0 else np.hypot(*rel.T)
    i = int(dist.argmax())
    if dist[i] <= tol:
        return np.array([a, b])
    return np.vstack([simplify(pts[:i + 1], tol)[:-1], simplify(pts[i:], tol)])


def main() -> None:
    gray = mo.build()
    owl = np.asarray(gray["kang-bufnita.png"]) < 128
    mid = ndi.binary_erosion(np.asarray(gray["kang-intermediar.png"]) < 128, iterations=5)  # doar miezul liniilor

    # petele pline (pupilele): mai groase decât o linie; ies din schelet și rămân ca discuri
    edt = ndi.distance_transform_edt(owl)
    lab, n = ndi.label(edt > STROKE * 0.85)
    print("pete candidate (raza in pixeli):", sorted(round(float(edt[lab == i].max()), 1) for i in range(1, n + 1)))
    dots = []
    yy, xx = np.mgrid[:owl.shape[0], :owl.shape[1]]
    for i in range(1, n + 1):
        cy, cx = ndi.center_of_mass(lab == i)
        r = float(edt[lab == i].max())
        if r < STROKE * 1.2:
            continue  # îngroșare la o întâlnire de linii, nu o pată plină
        dots.append([round(cx / K, 2), round(cy / K, 2), round(r / K, 2)])
        owl = owl & (np.hypot(xx - cx, yy - cy) > r + 3)

    skel = thin(owl)
    p = neighbours(skel.astype(np.uint8))
    crossings = sum((p[i] == 0) & (p[(i + 1) % 8] == 1) for i in range(8))
    junction = ndi.binary_dilation(skel & (crossings >= 3), structure=np.ones((3, 3))) & skel
    jlab, jn = ndi.label(junction, structure=np.ones((3, 3)))
    jcent = {i: ndi.center_of_mass(jlab == i) for i in range(1, jn + 1)}
    clab, cn = ndi.label(skel & ~junction, structure=np.ones((3, 3)))
    jgrow = ndi.grey_dilation(jlab, size=(5, 5))  # ce nod e lângă un capăt de bucată

    paths = []
    for i in range(1, cn + 1):
        cells = set(zip(*np.where(clab == i)))
        pix = chain(cells)
        ends = [jgrow[pix[0]], jgrow[pix[-1]]]
        length = len(pix)
        if ends[0] == 0 and ends[1] == 0 and length < len(cells) * 0.7 and length > 20:  # inel închis
            pix = pix + [pix[0]]
        if (ends[0] == 0) != (ends[1] == 0) and length < STROKE * 1.7:
            continue  # ciot: un capăt liber, scurt
        if ends[0] == 0 and ends[1] == 0 and length < STROKE:
            continue  # fir de praf
        pts = [(x, y) for y, x in pix]
        if ends[0]:
            pts.insert(0, jcent[ends[0]][::-1])
        if ends[1]:
            pts.append(jcent[ends[1]][::-1])
        first = [bool(mid[min(int(round(y)), mid.shape[0] - 1), min(int(round(x)), mid.shape[1] - 1)]) for x, y in pts]
        paths.append((pts, first))

    out = {"middle": [], "owl": []}
    for pts, first in paths:
        # bucăți scurte de altă culoare (la noduri) trec la vecinul lor
        runs, start = [], 0
        for j in range(1, len(pts) + 1):
            if j == len(pts) or first[j] != first[start]:
                runs.append([start, j, first[start]])
                start = j
        changed = True
        while changed and len(runs) > 1:
            changed = False
            for r in runs:
                if r[1] - r[0] < STROKE * 1.3:
                    j = runs.index(r)
                    other = runs[j - 1] if j > 0 else runs[j + 1]
                    other[0], other[1] = min(other[0], r[0]), max(other[1], r[1])
                    runs.remove(r)
                    changed = True
                    break
        for a, b, is_first in runs:
            seg = smooth(pts[max(0, a - 1):b + 1] if a else pts[a:b + 1])
            seg = simplify(seg, 1.0) / K
            if is_first and b - a < STROKE * 2.2 and len(runs) == 1:
                is_first = False  # bucățică singură prinsă sub primele linii la o întâlnire: e a bufniței
            if len(seg) >= 2:
                out["middle" if is_first else "owl"].append([[round(float(x), 2), round(float(y), 2)] for x, y in seg])

    out["dots"] = dots
    out["stroke"] = round(STROKE / K, 2)
    (mo.SHAPES / "kang-trasee.json").write_text(json.dumps(out, separators=(",", ":")), encoding="utf-8")
    length = lambda ps: sum(float(np.hypot(*(np.diff(np.array(q), axis=0)).T).sum()) for q in ps)
    print(f"middle: {len(out['middle'])} trasee, {length(out['middle']):.0f} unități; owl: {len(out['owl'])} trasee, "
          f"{length(out['owl']):.0f} unități; {len(dots)} pete; {(mo.SHAPES / 'kang-trasee.json').stat().st_size} octeți")

    # previzualizare: primele linii singure, apoi tot desenul (restul cu altă culoare, doar aici)
    S = 1100
    img = Image.new("RGB", (S * 2 + 10, S), (11, 10, 32))
    draw = ImageDraw.Draw(img)
    points = json.loads((mo.SHAPES / "kang.json").read_text(encoding="utf-8"))["points"]
    w = int(out["stroke"] * S / 100)
    for col, sets in enumerate(((("middle", (255, 255, 255)),), (("owl", (255, 120, 220)), ("middle", (255, 255, 255))))):
        ox = col * (S + 10)
        for key, rgb in sets:
            for q in out[key]:
                xy = [(ox + x * S / 100, y * S / 100) for x, y in q]
                draw.line(xy, fill=rgb, width=w, joint="curve")
                for x, y in (xy[0], xy[-1]):
                    draw.ellipse((x - w / 2, y - w / 2, x + w / 2, y + w / 2), fill=rgb)
        if col:
            for x, y, r in dots:
                draw.ellipse((ox + (x - r) * S / 100, (y - r) * S / 100, ox + (x + r) * S / 100, (y + r) * S / 100), fill=(255, 120, 220))
        for name, (x, y) in points.items():
            draw.ellipse((ox + x * S / 100 - 7, y * S / 100 - 7, ox + x * S / 100 + 7, y * S / 100 + 7), fill=(198, 255, 61))
            draw.text((ox + x * S / 100 + 9, y * S / 100 - 13), name[1:], fill=(150, 150, 150))
    img.save(sys.argv[1] if len(sys.argv) > 1 else "trasee-previzualizare.png")


if __name__ == "__main__":
    main()
