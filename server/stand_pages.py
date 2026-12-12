"""Paginile standurilor: codul QR al unei misiuni, mare, de pus pe un ecran sau de printat."""

import sqlite3
from html import escape

import segno

from mission_types import QR_PREFIX

STYLE = """
body{margin:0;font-family:system-ui,Segoe UI,sans-serif;background:#0C0A1F;color:#F4F2FF;
     display:flex;flex-direction:column;align-items:center;gap:20px;padding:32px 16px;text-align:center}
h1{margin:0;font-size:34px} .muted{color:#A19DC4} a{color:#C6FF3D}
.pts{color:#C6FF3D;font-weight:800;font-size:26px}
.qr{background:#fff;padding:18px;border-radius:24px;line-height:0}
.qr svg{width:min(70vw,420px);height:auto}
.code{font-family:ui-monospace,Consolas,monospace;font-size:28px;letter-spacing:2px;
      background:#17142F;border:1px solid #2E2A55;border-radius:12px;padding:8px 18px}
.list{display:flex;flex-direction:column;gap:12px;width:min(92vw,520px)}
.item{display:block;background:#17142F;border:1px solid #2E2A55;border-radius:16px;padding:16px;
      text-decoration:none;color:#F4F2FF;text-align:left}
.count{font-size:20px}
"""


def _page(title: str, body: str) -> str:
    return (
        '<!doctype html><html lang="ro"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1">'
        f"<title>{escape(title)}</title><style>{STYLE}</style></head><body>{body}</body></html>"
    )


def stands_index(missions: list[sqlite3.Row]) -> str:
    items = "".join(
        f'<a class="item" href="/stands/{escape(m["id"])}"><b>{escape(m["title_ro"])}</b>'
        f'<br><span class="muted">{escape(m["partner_name"] or "")} · {m["points"]} puncte · cod {escape(m["code"])}</span></a>'
        for m in missions
    )
    return _page("Standuri", f'<h1>Standuri</h1><p class="muted">Alege un stand ca să-i vezi codul QR.</p><div class="list">{items}</div>')


def stand_page(m: sqlite3.Row) -> str:
    # micro=False: pentru texte scurte segno ar face un „Micro QR”, pe care camerele de telefon nu îl citesc.
    qr_svg = segno.make(QR_PREFIX + m["code"], error="m", micro=False).svg_inline(border=2, dark="#000", light="#fff", omitsize=True)
    mission_id = escape(m["id"])
    body = f"""
<div class="muted">{escape(m["partner_name"] or "NIBIRU: Misiuni")}</div>
<h1>{escape(m["title_ro"])}</h1>
<div class="pts">+{m["points"]} puncte</div>
<div class="qr">{qr_svg}</div>
<div class="muted">Scanează din aplicație. Nu merge camera? Scrie codul:</div>
<div class="code">{escape(m["code"])}</div>
<div class="count"><b id="n">…</b> <span class="muted">oameni au trecut pe aici</span></div>
<a href="/stands">Toate standurile</a>
<script>
async function tick() {{
  try {{
    const r = await fetch('/api/missions/{mission_id}');
    if (r.ok) document.getElementById('n').textContent = (await r.json()).completions;
  }} catch (e) {{}}
}}
tick(); setInterval(tick, 2000);
</script>"""
    return _page(m["title_ro"], body)
