"""Instrumentalul reveal-ului, generat cu Lyria (Google AI Studio, aceeași cheie ca restul aplicației).

O piesă originală, descrisă doar prin gen, instrumente și structură (fără nume de artiști sau de piese):
20 de secunde de pregătire fără tobe, apoi dropul. Ecranul mare cântă pregătirea în buclă și pornește dropul
exact la reveal-ul final (vezi `city_pages.py`, „Sunetul reveal-ului"); momentele din fișier stau în
`static/audio/reveal-muzica.json`.

Verificat în documentația Google la 12 dec. 2026 (ai.google.dev/gemini-api/docs/music-generation):
  POST https://generativelanguage.googleapis.com/v1beta/interactions, corp {"model": "lyria-3.5", "input": text};
  sunetul vine în `steps[].content[]`, elementul cu type "audio" și `data` în base64 (MP3, 44,1 kHz stereo).
Fiecare rulare costă o generare. Se rulează de mână, din `server/`:
  .venv/Scripts/python.exe tools/make_reveal_music.py static/audio/reveal-a.mp3
"""

import base64
import json
import sys
import urllib.error
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from gemini import api_key  # noqa: E402

URL = "https://generativelanguage.googleapis.com/v1beta/interactions"
MODEL = "lyria-3.5"
PROMPT = """Create a 70-second instrumental trap beat. Instrumental only: no vocals, no lyrics, no spoken words, no ad-libs.
Tempo 125 BPM with a half-time trap feel, key of D minor. Dark, luxurious, confident, cinematic.

[0:00 - 0:20] Intro, the calm before something huge. Absolutely no drums, no kick, no 808, no hi-hats. A slow ominous
              minor-key piano motif with long reverb, a low sustained sub drone and a distant filtered choir pad.
              Sparse and tense, lots of space. In the last second everything drops to silence.
[0:20 - 1:00] The drop, hitting hard exactly at 0:20 with full energy from the very first beat. Massive distorted 808
              bass with long glides, punchy kick, a huge clap on the backbeat, fast rolling hi-hats with triplet rolls,
              bold victorious brass stabs and a big choir carrying the piano motif. Triumphant, heavy, stadium anthem.
[1:00 - 1:10] Outro: the drums stop, the brass and choir ring out and fade.
"""


def find_audio(data):
    if isinstance(data, dict):
        if data.get("type") == "audio" and isinstance(data.get("data"), str) and data["data"]:
            return base64.b64decode(data["data"])
        data = list(data.values())
    if isinstance(data, list):
        for item in data:
            found = find_audio(item)
            if found:
                return found
    return None


def main() -> None:
    out = Path(sys.argv[1])
    key = api_key()
    if not key:
        sys.exit("lipsește cheia Google AI Studio")
    body = {"model": MODEL, "input": PROMPT}
    req = urllib.request.Request(URL, data=json.dumps(body).encode("utf-8"), method="POST",
                                 headers={"Content-Type": "application/json", "x-goog-api-key": key})
    try:
        with urllib.request.urlopen(req, timeout=900) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:  # mesajul serviciului, fără antete (cheia nu apare)
        sys.exit(f"HTTP {exc.code}: {exc.read().decode('utf-8', 'replace')[:600]}")
    audio = find_audio(data)
    if not audio:
        sys.exit(f"răspuns fără sunet: {json.dumps(data)[:600]}")
    out.write_bytes(audio)
    print(f"scris {out} ({len(audio)} octeți); usage: {json.dumps(data.get('usage'))[:300]}")


if __name__ == "__main__":
    main()
