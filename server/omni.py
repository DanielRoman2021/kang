"""Client mic pentru Gemini Omni Flash: text → clip scurt, prin Interactions API (cheie din Google AI Studio).

Verificat în documentația Google la 12 dec. 2026 (ai.google.dev/gemini-api/docs/omni):
  POST https://generativelanguage.googleapis.com/v1beta/interactions, cheia în antetul `x-goog-api-key`,
  corp {"model", "input", "response_format": {"type": "video", "aspect_ratio", "duration", "resolution"}};
  apelul e sincron, iar clipul vine în `steps[].content[]`, elementul cu type "video" și `data` în base64.
[DE VERIFICAT] cu primul apel adevărat: cât durează un clip, livrarea prin `uri` în loc de `data`,
  și dacă există limită de cereri pe minut. Până la data scrierii nu s-a făcut niciun apel real.
"""

import base64
import json
import os
import urllib.error
import urllib.request

from gemini import api_key

URL = "https://generativelanguage.googleapis.com/v1beta/interactions"
FILES_URL = "https://generativelanguage.googleapis.com/v1beta"
MODEL = os.environ.get("MISIUNI_OMNI_MODEL", "gemini-omni-1.2-flash")


class OmniError(Exception):
    """Orice motiv pentru care nu a ieșit un clip. Mesajul nu conține niciodată cheia."""


def available() -> bool:
    return api_key() is not None


def find_video(data) -> tuple[bytes | None, str | None]:
    """Caută în răspuns primul element video. Întoarce (octeți, None) sau (None, adresă de descărcat)."""
    if isinstance(data, dict):
        if data.get("type") == "video":
            if isinstance(data.get("data"), str) and data["data"]:
                try:
                    return base64.b64decode(data["data"]), None
                except ValueError as exc:
                    raise OmniError("clipul primit nu e base64 valid") from exc
            if isinstance(data.get("uri"), str) and data["uri"]:
                return None, data["uri"]
        data = list(data.values())
    if isinstance(data, list):
        for item in data:
            found = find_video(item)
            if found != (None, None):
                return found
    return None, None


def _error_text(exc: urllib.error.HTTPError) -> str:
    try:
        body = json.loads(exc.read().decode("utf-8", "replace"))
        message = body.get("error", {}).get("message") or ""
    except ValueError:
        message = ""
    return f"HTTP {exc.code}: {message[:300]}".strip()


def _open(req: urllib.request.Request, timeout: float) -> bytes:
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return resp.read()
    except urllib.error.HTTPError as exc:
        raise OmniError(_error_text(exc)) from None
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        raise OmniError(f"fără răspuns de la Google: {type(exc).__name__}") from None


MAX_REFS = 6  # atâtea imagini de referință primește modelul la o cerere (docs, secțiunea Limitations)


def generate_video(prompt: str, *, seconds: int = 5, aspect: str = "9:16", resolution: str = "720p",
                   timeout: float = 600, images: list[tuple[str, bytes]] | None = None) -> bytes:
    """Cere un clip și întoarce fișierul mp4. Durează cât durează modelul; se cheamă dintr-un fir separat.
    `images` = [(mime, octeți)], cel mult MAX_REFS: imagini de referință (moodboard-ul), puse înaintea promptului."""
    key = api_key()
    if not key:
        raise OmniError("lipsește cheia Google AI Studio")
    body = {
        "model": MODEL,
        "input": prompt if not images else [
            *({"type": "image", "data": base64.b64encode(data).decode("ascii"), "mime_type": mime}
              for mime, data in images[:MAX_REFS]),
            {"type": "text", "text": prompt}],
        "response_format": {"type": "video", "aspect_ratio": aspect, "duration": f"{seconds}s",
                            "resolution": resolution},
    }
    req = urllib.request.Request(URL, data=json.dumps(body).encode("utf-8"), method="POST",
                                 headers={"Content-Type": "application/json", "x-goog-api-key": key})
    try:
        data = json.loads(_open(req, timeout).decode("utf-8"))
    except ValueError:
        raise OmniError("răspuns care nu e JSON") from None
    video, uri = find_video(data.get("steps", data))
    if video is None and uri:
        # [DE VERIFICAT] forma adresei: nume de resursă „files/…” sau adresă întreagă.
        url = uri if uri.startswith("https://") else f"{FILES_URL}/{uri.lstrip('/')}:download?alt=media"
        if not url.startswith("https://generativelanguage.googleapis.com/"):
            raise OmniError("clipul e la o adresă neașteptată")  # cheia nu pleacă spre alt domeniu
        video = _open(urllib.request.Request(url, headers={"x-goog-api-key": key}), timeout)
    if not video:
        status = data.get("status") if isinstance(data, dict) else None
        raise OmniError(f"răspuns fără clip (status: {status})")
    if video[4:8] != b"ftyp":
        raise OmniError("ce a venit nu e un mp4")
    return video
