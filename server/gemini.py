"""Client minimal pentru Gemini API (cheie din Google AI Studio), doar bibliotecă standard.

Endpoint (docs ai.google.dev -> aistudio.google.com/docs, verificat 12 dec 2026):
  POST https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent
  cheia în antetul `x-goog-api-key` (niciodată în URL), corp cu `systemInstruction`,
  `contents` și `generationConfig.responseMimeType` + `responseJsonSchema`.
Calea `generateContent` e marcată „legacy, încă suportată” (cea nouă e Interactions API);
am păstrat-o fiindcă forma răspunsului e documentată. Cheia nu se loghează și nu se afișează.
"""

import base64
import json
import os
import urllib.error
import urllib.request
from pathlib import Path

BASE_URL = "https://generativelanguage.googleapis.com/v1beta"
# Modelul rapid/ieftin recomandat în docs pentru proiecte noi (stabil).
TEXT_MODEL: str = os.environ.get("MISIUNI_GEMINI_MODEL", "gemini-3.5-flash-lite")
_KEY_FILE = Path(__file__).parent / "data" / "gemini_key.txt"


class GeminiError(Exception):
    pass


def api_key() -> str | None:
    if os.environ.get("MISIUNI_AI_OFF") == "1":  # pentru probe: niciun apel la Google, chiar dacă există cheia
        return None
    key = os.environ.get("GEMINI_API_KEY", "").strip()
    if key:
        return key
    try:
        key = _KEY_FILE.read_text(encoding="utf-8").strip()
    except OSError:
        return None
    return key or None


def available() -> bool:
    return api_key() is not None


def _extract_text(data: dict) -> str:
    """Scoate textul din răspunsul generateContent; ridică GeminiError dacă e blocat/gol."""
    if not isinstance(data, dict):
        raise GeminiError("răspuns neașteptat")
    block = (data.get("promptFeedback") or {}).get("blockReason")
    if block:
        raise GeminiError(f"cerere blocată ({block})")
    cands = data.get("candidates") or []
    if not cands:
        raise GeminiError("fără candidați în răspuns")
    cand = cands[0]
    reason = cand.get("finishReason")
    if reason not in (None, "STOP", "FINISH_REASON_UNSPECIFIED"):
        raise GeminiError(f"răspuns oprit ({reason})")
    parts = (cand.get("content") or {}).get("parts") or []
    text = "".join(p.get("text", "") for p in parts if isinstance(p, dict) and not p.get("thought"))
    if not text.strip():
        raise GeminiError("răspuns gol")
    return text


def parse_response(data: dict) -> dict:
    """Text -> dict (JSON); GeminiError dacă nu e un obiect JSON valid."""
    text = _extract_text(data).strip()
    if text.startswith("```"):  # plasă de siguranță dacă modelul pune gard de cod
        text = text.strip("`")
        if text[:4].lower() == "json":
            text = text[4:]
    try:
        out = json.loads(text)
    except ValueError as exc:
        raise GeminiError("JSON ne-parsabil") from exc
    if not isinstance(out, dict):
        raise GeminiError("JSON-ul nu e un obiect")
    return out


def generate_json(system: str, user: str, schema: dict, *, model: str | None = None,
                  timeout: float = 20, images: list[tuple[str, bytes]] | None = None,
                  temperature: float = 0.4) -> dict:
    """`images` = [(mime, octeți)]: imagini puse înaintea textului (de pildă moodboard-ul regizorului)."""
    key = api_key()
    if not key:
        raise GeminiError("lipsește cheia Gemini")
    body = {
        "systemInstruction": {"parts": [{"text": system}]},
        "contents": [{"role": "user", "parts": [
            *({"inlineData": {"mimeType": mime, "data": base64.b64encode(data).decode("ascii")}}
              for mime, data in images or []),
            {"text": user}]}],
        "generationConfig": {
            "responseMimeType": "application/json",
            "responseJsonSchema": schema,
            "temperature": temperature,
        },
    }
    url = f"{BASE_URL}/models/{model or TEXT_MODEL}:generateContent"
    req = urllib.request.Request(
        url,
        data=json.dumps(body).encode("utf-8"),
        headers={"Content-Type": "application/json", "x-goog-api-key": key},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        raise GeminiError(f"HTTP {exc.code}") from None  # fără corpul erorii: nu riscăm să expunem cheia
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        raise GeminiError(f"rețea: {type(exc).__name__}") from None
    except ValueError as exc:
        raise GeminiError("răspuns ne-JSON") from exc
    return parse_response(data)
