# KANG — Arhitectură

**Versiune:** 0.3 · **Status:** în lucru

> Sursa de adevăr pentru build. Codul se supune documentului, nu invers.
> Orice abatere se propune aici întâi, cu o intrare în changelog.

---

## 0. Cum se folosește documentul

- **Marcaje:** `[DECIS]` = înghețat, nu se schimbă fără o decizie nouă. `[DE VERIFICAT]` = ipoteză, se confirmă la build. `[RESPINS]` = nu facem, nu redeschide.
- **Numerotare:** deciziile au ID (`D1`, `D2`...). Invariantele au ID (`I1`, `I2`...). Se citează prin ID.
- **Dacă lipsește ceva:** agentul întreabă, nu inventează. O decizie nouă intră în §11 și în §13.
- **Documente surori:** `08-demo-si-pitch.md` (script și replici), `README.md` (indexul și starea funcțiilor).

---

## 1. Ce construim

**KANG** — un app cu două module independente, demo în 4 minute + 3 minute Q&A.

**Modulul A — Misiunea de oraș.** `[DECIS]`
O misiune care se joacă cu 11 zile înainte de festival. Puncte aparent aleatorii în oraș. Oamenii fac check-in și poze. Când pragul e atins, pornește o numărătoare inversă, iar la zero punctele se unesc. La unirea parțială, forma pare un cangur; la unirea completă, e o bufniță — simbolul primului artist. Ochii se aprind ultimii.

**Modulul B — Comentariu → clip.** `[DECIS]`
Artistul își încarcă piesa și direcția artistică. Fanii comentează. Un judecător decide ce merită. Un director compune un cadru de 5 secunde în lumea artistului. Un worker pe un RTX 5090 îl randează. Artistul aprobă.

**Regula de aur:** cele două module **nu se leagă narativ**. Trecerea e temporală — înainte de festival / după festival. Sunt două produse, un app.

**Build:** 24h, de la zero. Fără cod din repo-ul `nibiru-misiuni`. `[DECIS]`

---

## 2. Invariante

> Astea nu se încalcă niciodată, indiferent cât de comod ar fi în cod.

| ID | Invariant |
|---|---|
| **I1** | Cele două momente nu se leagă narativ în pitch. Trecerea e temporală. |
| **I2** | Niciun clip nu folosește fețe reale, voce clonată, sau muzică third-party fără permisiune. |
| **I3** | Vârsta și genul nu intră **niciodată** ca input de generare. Doar raport agregat. |
| **I4** | Starea e declarată de utilizator, nu dedusă. Se poate șterge cu un tap. |
| **I5** | Fiecare clip e stocat cu starea, seed-ul și promptul cu care a fost generat. Reproducibil. |
| **I6** | Textul brut al unui comentariu nu ajunge pe ecran până nu e judecat. |
| **I7** | Lista „don't" a artistului e constrângere hard, nu sugestie. |
| **I8** | Nimic din demo nu depinde de un login pe scenă. |
| **I9** | Eticheta „AI generated" e arsă în fișierul video, nu suprapusă în player. |
| **I10** | Datele simulate sunt etichetate ca simulate. Nicio cifră de tracțiune inventată. |

---

## 3. Cele două module

### 3.1 Granița

| | Modulul A — harta | Modulul B — clipurile |
|---|---|---|
| Când | cu 11 zile înainte | după festival |
| Durată | 11 zile, un reveal | continuu |
| Unitate | punctul de check-in | comentariul |
| Output | un simbol | un clip de 5s |
| Public | orașul | fanii artistului |

Nu împart cod. Împart identitatea vizuală și numele. `[DECIS]`

### 3.2 Modulul A — specificație

- **Puncte aparent aleatorii** `[DECIS]` — pozițiile se aleg ca să susțină ambele forme, dar nu trasează niciun contur vizibil; aprinderea e în ordine aleatoare; numărul și așezarea se stabilesc la design, nu se moștenesc din prototip.
- **Unire în două lecturi** `[DECIS]` — liniile se desenează întâi ca un cangur, apoi se închid ca o bufniță. Cangurul e pista falsă; bufnița e secretul.
- **Prag:** bara se umple pe măsură ce punctele se aprind. La prag → countdown 10..1. `[DECIS]`
- **Reveal:** liniile se desenează, pozele umplu forma ca mozaic, ochii se aprind **ultimii**. `[DECIS]`
- **Test obligatoriu:** arată unirea parțială la 10 oameni. Dacă majoritatea nu zic „cangur", forma intermediară nu e clară; dacă văd bufnița înainte de final, secretul e pierdut. `[DE VERIFICAT]`

### 3.3 Modulul B — specificație

- **Track workspace**, nu platformă de streaming. `[DECIS]` (D13)
- O pagină per piesă: cover, preview 30s, direcție, comentarii, clipuri.
- **Directorul** primește comentariu + Artist Bible + Track Card + stare.
- **Clip:** 5s, 9:16, 1080×1920, 24fps, 121 frames, cu piesa lipită. `[DECIS]`
- **Aprobare:** artistul vede grila, aprobă, exportă. `[DECIS]`

---

## 4. Arhitectura tehnică

```
[telefon / QR] ──► pagină comentarii ─┐
                                      ├─► FastAPI (laptop) ──► SQLite
[proiector] ◄── wall + player ────────┘        │
                                               │ long-poll (outbound)
                             ┌─────────────────┘
                             ▼
                   worker (vast.ai, 5090) ── ComfyUI ── FLUX + LTX
                             │
                             └── POST mp4 ──► media/ (servit local)
```

**Componente** `[DECIS]`

| Componentă | Unde | Rol |
|---|---|---|
| `web` | laptop | FastAPI + static + WebSocket |
| `db` | laptop | SQLite WAL — coadă și stare |
| `media` | laptop | mp4 + poster, servite local |
| `worker` | vast.ai | preia joburi, randează, urcă rezultatul |
| `comfy` | vast.ai | workflow FLUX + LTX |
| `director` | hosted | LLM multimodal → shot spec |

**Reguli de rețea** `[DECIS]`
- Worker-ul inițiază **toate** conexiunile. Long-poll 25s. Zero porturi deschise în sala de festival.
- Clipurile stau local. Zero CDN, zero buffering pe proiector.
- Un singur proces pe laptop. Se repornește în 2 secunde.

---

## 5. Model de date

### 5.1 Tabele

```sql
tracks(id, artist_id, title, audio_path, cover_path, bpm, key, hook_start,
       duration, lyrics, mood_tags, created_at)

artist_bible(id, artist_id, world, palette_json, motifs_json, camera_json,
             do_json, dont_json, refs_json, negative, created_at, updated_at)

comments(id, track_id, author, text, status, score, reason_ro, scene_json,
         safety_json, ip_hash, created_at, judged_at)

states(id, user_id, date, mood, prop, note, created_at)

jobs(id, comment_id, status, preset, attempts, worker_id, started_at,
     finished_at, error)

clips(id, comment_id, job_id, path, poster_path, seed, state_snapshot_json,
      prompt_json, approved, created_at)

events(id, type, payload_json, created_at)
```

### 5.2 Artist Bible `[DECIS]`

```json
{
  "world": "noapte urbană, neo-noir, 16mm",
  "palette": ["#0B0B0F", "#C6FF3D", "#FF4D6D"],
  "motifs": ["cagulă", "neoane", "asfalt ud"],
  "camera": ["slow push-in", "handheld micro-shake"],
  "do": ["fețe acoperite", "lumină practică"],
  "dont": ["sânge", "arme", "text pe ecran"],
  "refs": [{ "asset": "ref_02.jpg", "role": "palette", "weight": 0.8 }],
  "negative": "clean, studio, daylight"
}
```

`refs` intră ca **condiționare de imagine** la keyframe, nu ca text în prompt. (D6)

### 5.3 Track Card `[DECIS]`

| Câmp | Sursă |
|---|---|
| bpm, key | analiză locală (librosa/essentia) |
| energie pe secțiuni | analiză locală |
| hook_start | detectare schimbare de energie |
| versuri | Whisper |
| mood_tags | LLM peste versuri + energie |

Analiza e locală, nu prin LLM. Un LLM care „ghicește" bpm-ul e o halucinație scumpă.

### 5.4 Shot spec `[DECIS]`

```json
{
  "accepted": true,
  "reason_ro": "Are o imagine concretă și o emoție care se potrivește cu refrenul.",
  "relation": "aligned",
  "dominant": "comment",
  "treatment": null,
  "shot": {
    "subject": "o fată cu cagulă, spate la cameră",
    "action": "se întoarce încet spre lumină",
    "setting": "parcare subterană, neoane",
    "camera": "slow push-in",
    "ref": "ref_02.jpg",
    "motif": "cagulă",
    "audio_in": 42.0
  },
  "safety": { "ok": true, "flags": [] }
}
```

---

## 6. Contract API

```
POST /api/comments            {track_id, author, text} → {id, status}
GET  /api/comments/{id}       → stare + verdict + clip_url
GET  /api/tracks/{id}/wall    → comentarii acceptate + clipuri
GET  /api/tracks/{id}/queue   → coada artistului

GET  /api/jobs/next           (worker, token) → job sau 204 (long-poll 25s)
POST /api/jobs/{id}/result    (worker) → multipart mp4 + meta
POST /api/jobs/{id}/fail      (worker) → motiv

POST /api/admin/clips/{id}/approve
POST /api/admin/clips/{id}/reject
GET  /api/admin/directions    → Artist Bible

WS   /ws                      → {type: comment.new|judged|render.start|
                                      render.progress|clip.ready}
```

**Stări** `[DECIS]`

```
received → judging → accepted ─┬→ queued → rendering → rendered → approved
                   └ rejected   └ (rămâne pe wall, fără clip)
```

**Progres:** pași reali raportați de worker — `judecat → compus → animat → masterizat`. Fără procente inventate.

---

## 7. Pipeline-ul de generare

### 7.1 Flux

```
comentariu
   │
   ├─► [judge]  ── verdict + scenă (LLM mic, hosted)
   │
   ├─► [director] ── shot spec (LLM multimodal + Artist Bible + Track Card + stare)
   │
   ├─► [keyframe] ── FLUX.1 Klein-9b / schnell (cu referință) → 768×1344
   │
   ├─► [motion]   ── LTX-2.5 22B / LTX-2.3 i2v → 121 frames @ 24fps
   │
   └─► [master]   ── upscale 1080×1920 + mux piesă + watermark
```

### 7.2 Timpi țintă `[DE VERIFICAT la build]`

| Etapă | live | batch |
|---|---|---|
| judge | 0.5–1.5s | idem |
| director | 1–3s | idem |
| keyframe | 2–4s | 4–6s |
| motion | 25–35s | 60–90s |
| master | 3–5s | 3–5s |
| **total** | **≤45s** | 90–120s |

### 7.3 Preseturi

| preset | rezoluție | pași | frames |
|---|---|---|---|
| `live` | 448×768 | 8 | 121 |
| `batch` | 576×1024 | 12 | 121 |

### 7.4 Contradicția comentariu ↔ stare `[DECIS]` (D10)

Trei inputuri, trei slujbe: comentariul dă **ce se întâmplă**, starea dă **cum e filmat**, obiectul dă **ce e în cadru**.

| `relation` | Când | Ce face |
|---|---|---|
| `aligned` | se potrivesc | render normal |
| `contrast` | contradicție cu sens | scena folosește ambele |
| `conflict` | ireconciliabil | se renunță la stare, se spune |

**Regula de concretețe:** `contrast` e permis doar dacă `treatment` e o imagine concretă într-o propoziție. Dacă e abstract, se respinge și se rulează `aligned`.

**Ierarhie:** siguranță > „don't"-ul artistului > comentariu > stare > obiect.

### 7.5 Siguranță `[DECIS]`

- Comentariile de risc nu produc clip.
- Mesaj de suport + review uman. (Vezi `idei-de-verificat.md` §1.)
- Prag conservator: operatorul decide, nu modelul.

---

## 8. Stack și cost

### 8.1 Stack `[DECIS]`

| Strat | Alegere |
|---|---|
| backend | FastAPI + SQLite (WAL) |
| frontend | HTML/CSS/JS simplu, fără build step |
| render | ComfyUI headless + workflow API |
| modele | FLUX.1-schnell sau Klein-9b (keyframe), LTX-2.5 22B / LTX-2.3 (i2v) |
| director | Gemini Flash (OpenRouter) + fallback Qwen/Gemma |
| audio | librosa (local) + Whisper (DeepInfra) |

### 8.2 Prețuri de referință

| Model | Unde | Preț |
|---|---|---|
| Gemini 3 Flash | OpenRouter | $0.50/M in · $3.00/M out |
| Qwen3.8-Omni-Flash | OpenRouter | $0.15/M in · $0.47/M out |
| Gemma-4-31B-it | DeepInfra | $0.20/M in · $0.40/M out |
| Whisper large-v3 | DeepInfra | $0.0000075/s |
| FLUX.1-schnell | DeepInfra | $0.0005/img |
| FLUX.1-Kontext-dev (deprecated) | DeepInfra | $0.01/img |
| FastWan2.2-TI2V-5B (t2v, nu animă keyframe) | DeepInfra | $0.0225 / 5s 720p |
| LTX-2.3-Fast | DeepInfra | $0.03/s → $0.15 / 5s |

### 8.3 Cost pe clip

| | 5090 self-host | hosted LTX-2.3-Fast | hosted Omni 1.2 720p |
|---|---|---|---|
| **un clip** | **~$0.022** | **~$0.21** | **~$0.35** |
| 10.000 clipuri | ~$53–467 | ~$2.100 | ~$3.480 |

O placă 5090 pentru 8–12h costă 4–9 USD. Buget demo: **sub $5**. GPU doar în fereastra de demo, nu 24/7.

---

## 9. Ordine de build

| Oră | Ce | Criteriu de ieșire |
|---|---|---|
| 0–1 | instanță GPU pornită, modele în download | `nvidia-smi` + ComfyUI răspunde |
| 1–4 | schelet: submit, wall, SQLite | un comentariu apare pe ecran |
| 4–6 | **primul mp4 din pipeline** | clip de 5s, cu textul tău |
| 6–9 | harta: puncte, prag, countdown | animația de bază rulează |
| 9–12 | reveal: cangur, bufniță, ochi, audio | reveal-ul complet |
| 12–15 | director + stare + contradicție | două clipuri, două stări |
| 15–18 | aprobare, mux, watermark, QR | demo complet, cap-coadă |
| 18–22 | repetiție, fallback, test pe proiector | 3 rulări fără crash |
| 22–24 | submit, somn | intri odihnit |

**Regula de tăiere:** la ora 6 trebuie să ai un mp4 de 5s ieșit din pipeline. Dacă nu — tai rezoluția, pașii, frames. Nu tai niciodată: audio, watermark, posterul.

**Demo-ready la ora 18.** Ultimele 6 ore sunt regie, nu features.

---

## 10. Riscuri

| Risc | Impact | Mitigare |
|---|---|---|
| LTX lent sau urât | mare | măsori la ora 2; cobori la 2B sau 384×640 |
| instanța GPU moare | mare | snapshot la ora 2; restore 2 min |
| Wi-Fi-ul sălii | mare | clipuri locale, worker outbound, judge cu fallback |
| troll pe QR | medie | wall-ul arată doar comentarii judecate |
| forma de cangur nu se citește | mare | test la ora 12 cu 10 oameni; ajustezi pozițiile și ordinea, nu renunți la truc |
| modelul se încarcă greu | medie | warm-up la T-5min |
| prompt injection | medie | schemă strictă + șablon server-side |
| timp depășit la build | mare | regula de tăiere la ora 6 și 18 |

---

## 11. Decizii

| ID | Decizie | Motiv |
|---|---|---|
| **D1** | Două module fără legătură narativă | fiecare trebuie să stea singur în pitch |
| **D2** | Cangurul e momeala; bufnița e adevărul; ochii ultimii | punchline-ul e vizual, nu verbal |
| **D3** | Puncte aparent aleatorii, unire în două lecturi: întâi cangur, apoi bufniță | secretul rezistă pentru că publicul crede că a ghicit |
| **D4** | Clip 5s, 9:16, 121 frames | unitatea de UGC, loop curat |
| **D5** | Keyframe → i2v, nu t2v direct | compoziție controlată, mai rapid |
| **D6** | Director cu slots + referințe, nu prompt liber | consistență + anti-injection |
| **D7** | Judge hosted mic + fallback determinist | demo-ul nu depinde de Wi-Fi |
| **D8** | 5090 pentru live, hosted ca fallback | cost la scară + siguranță la demo |
| **D9** | Starea declarată; vârsta/genul doar raport | semnal bun, zero risc de stereotip |
| **D10** | Contradicție = contrast cu regulă de concretețe | contradicția e material, nu eroare |
| **D11** | Worker outbound long-poll; media local | firewall de sală, zero buffering |
| **D12** | 3 clipuri pre-generate + 1 live | promisiunea „toate” + momentul live |
| **D13** | Track workspace, nu platformă de streaming | licențe + poziționare față de label |
| **D14** | Operatori on-call = slide, nu feature | impact în pitch, zero risc în demo |

---

## 12. Deschise

- Spotify embed: mai expune JSON pentru playlisturi publice? → `idei-de-verificat.md`
- AI Act: formularea sigură pentru stare declarată vs dedusă.
- LoRA per artist: feature de scară sau slide?
- Wrapped de campanie: merită în ultimele 2 ore?
- Dacă misiunea de hartă e reală sau simulată — de decis înainte de pitch.

### 12.1 Propuneri în așteptare `[PROPUS]`

Scrise de Claude la cererea lui Daniel. Nu schimbă nimic din §1–§11 până nu sunt acceptate. Detalii și dovezi: `10-analiza-si-propuneri.md`.

| # | Propunere | Ce ar schimba aici |
|---|---|---|
| P1 | Hotărâm ce înseamnă „de la zero” pentru prototip | §1 |
| P2 | Cangur 3D cu trăsături din selfie, cu acord (`04-avatar.md`) | — |
| P3 | O singură cale pentru clipul live; mașina 5090 nu mai există în contul vast.ai | D8, §9 ora 0–1, §10 |
| P6 | Invarianta I11: fețe reale în afara clipurilor | §2 |
| P7 | Un singur calendar pe 24h, în `09` | §9 |
| P9 | Un singur număr pentru timpul cap-coadă și pentru clipurile de pe perete | §7, D12 |

---

## 13. Changelog

| Versiune | Data | Ce s-a schimbat |
|---|---|---|
| 0.1 | — | prima versiune: arhitectură, invariante, decizii D1–D14 |
| 0.2 | — | reveal-ul în două lecturi: cangur, apoi bufniță; numărul de puncte se decide la design |
| 0.3 | — | costuri și modele aliniate: LTX-2.5 22B / LTX-2.3, FLUX.1 Klein-9b, self-host vs hosted |
| 0.4 | — | adăugat §12.1, propuneri în așteptare (P1–P11 din `10-analiza-si-propuneri.md`); nicio decizie schimbată |
