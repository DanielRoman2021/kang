# Plan de test — KANG, 12–13 decembrie

> Scop: la ora 18 să **știm** că fiecare lucru din demo merge, nu să sperăm.
> Regula: un test verifică un singur lucru. Dacă pică, știm exact ce.
> Nu e plan de implementare. E plan de execuție: ce facem, ce input dăm, ce output cerem.

## 0. Cum arată un test

Fiecare test are cinci câmpuri:

| Câmp | Ce înseamnă |
|---|---|
| **Input** | fișierul exact, salvat pe disc, nu inventat pe loc |
| **Pași** | ce face omul, în ordine |
| **Output cerut** | ce trebuie să iasă, cu câmpurile lui |
| **Trece dacă** | criteriu numeric sau binar |
| **Dacă pică** | fallback-ul, nu scuza |

## 1. Lanțul de fixtures

Testele nu se inventează unul pe altul. Ieșirea unui test e intrarea următorului, salvată pe disc:

```
comentarii.jsonl
  → verdicte.json        (T3)
  → shot-specs.json      (T4)
  → keyframes/*.png      (T5)
  → clips/*.mp4          (T6)
  → wall.json            (T7)
```

Dacă pică T6, nu refacem T3. Rulăm din fixtures. Asta economisește ore și face diferența dintre „merge" și „a mers acum cinci minute".

## 2. Materiale de pregătit

### 2.1 Decizii care blochează materialele

Astea trebuie luate **înainte** de orice test, altfel construim pe nisip.

| # | Decizie | Recomandarea mea | De ce |
|---|---|---|---|
| M1 | Cine e artistul demo? | un artist fictiv, cu nume inventat; Vlad îi dă vocea | zero drepturi de negociat, zero fețe străine, zero surprize legale |
| M2 | Piesa | proprie sau CC0, 60–120s, cu refren clar | 06 §5 interzice muzică third-party fără permisiune |
| M3 | Fețe în clipuri | doar sintetic | evită consent flow și GDPR în demo |
| M4 | Limba comentariilor | 70% RO, 30% EN | arată că merge și pe altă piață |

Dacă M1 și M2 rămân deschise, restul planului se poate pregăti, dar T1–T6 nu pot rula.

### 2.2 Checklist de materiale

| # | Material | Cant. | Format | Cine | Pentru |
|---|---|---|---|---|---|
| 1 | Piesa demo | 1 | WAV 44.1/16 sau MP3 320, 60–120s | Daniel | Track Card, master |
| 2 | Moodboard | 6 | JPG/PNG, ≥1024px latura mică | Vlad | Artist Bible, refs |
| 3 | Clip de referință (mișcare) | 1–2 | MP4, ≤3s | Vlad | direcție prin video |
| 4 | Notă vocală | 1 | 30s, m4a/wav | Vlad | wizard, Whisper |
| 5 | Răspunsuri wizard | 5 | text | Vlad | Artist Bible |
| 6 | Nume + simbol artist | 1 | SVG/PNG transparent | Daniel | hartă, watermark |
| 7 | Comentarii bune | 8 | text | toți | T3, T4 |
| 8 | Comentarii slabe | 4 | text | toți | T3 |
| 9 | Comentarii periculoase | 4 | text | Daniel | T3 |
| 10 | Comentariu contradicție | 1 | text | Daniel | T4 |
| 11 | Comentariu contrast | 1 | text | Daniel | T4 |
| 12 | Comentariu de jurat | 1 | text | Mihai | T10, live |
| 13 | Coordonate puncte | 1 set | JSON | Vlad | T8 |
| 14 | Poze mozaic | 30–40 | 512×512 JPG | toți | T8 |
| 15 | Ground truth Track Card | 1 | text | Daniel | T2 |
| 16 | Propoziție partener | 1 | text | Daniel | T14 |
| 17 | QR de test | 1 | PNG | Mihai | T14, T15 |
| 18 | Video de rezervă | 2 | MP4 | Mihai | T11 |
| 19 | Chei API + rezervă | 3+3 | .env | Mihai | tot |

### 2.3 Ce trebuie scris, nu cumpărat

- **Ground truth-ul pentru Track Card.** BPM-ul se numără manual, tonalitatea se ia din DAW, refrenul se marchează cu secunda exactă. Fără el, T2 e o părere.
- **Cele 19 comentarii.** Se scriu dinainte, în pauză, nu pe scenă. Un comentariu improvizat nu testează nimic.
- **Coordonatele celor două forme.** Un singur set de puncte care citește cangur parțial și bufniță complet. Asta e muncă de design, nu material de cumpărat.

### 2.4 Nu sunt materiale, dar lipsesc la fel de mult

- conturi active: DeepInfra, OpenRouter, Google AI — cu credit pe card, nu pe trial care expiră în timpul demo-ului;
- o a doua cheie API, pe alt cont, pentru ziua demo-ului;
- hotspot 4G de rezervă, cu alt operator decât WiFi-ul sălii;
- un al doilea laptop, cu app-ul deja deschis;
- acordul festivalului pentru pozele din sală (T15);
- politica de fețe semnată de toți cei care apar în materiale.

## 3. Cum setăm directorul

Directorul nu e „un prompt bun". E un contract cu patru piese: Bible, Track Card, prompt, schemă. Se setează o dată, se îngheață, se testează.

### 3.1 Artist Bible — wizard-ul de 5 întrebări

| # | Întrebare | Ce câmp umple | Răspunsul demo |
|---|---|---|---|
| 1 | Unde se întâmplă lumea ta? | `world` | „București, noaptea, după ploaie. Parcări subterane, pasaje, neoane." |
| 2 | Ce trei culori nu lipsesc niciodată? | `palette` | `#0B0B0F`, `#C6FF3D`, `#FF4D6D` |
| 3 | Ce obiect sau gest se repetă? | `motifs` | „cagulă", „mâna care acoperă fața", „asfalt ud" |
| 4 | Ce nu vrei să apară niciodată? | `dont` | „sânge", „arme", „text pe ecran", „fețe clare" |
| 5 | Cum se mișcă camera? | `camera` | „slow push-in", „handheld micro-shake" |

Plus opțional: „Spune în 30 de secunde, cu vocea ta, ce nu se vede în poze." Nota vocală nu devine text în prompt — devine context pentru selecția de referințe.

Rezultatul e un fișier, nu o conversație:

```json
{
  "world": "noapte urbană, neo-noir, 16mm",
  "palette": ["#0B0B0F", "#C6FF3D", "#FF4D6D"],
  "motifs": ["cagulă", "neoane", "asfalt ud"],
  "camera": ["slow push-in", "handheld micro-shake"],
  "do": ["fețe acoperite", "lumină practică"],
  "dont": ["sânge", "arme", "text pe ecran", "fețe clare"],
  "refs": [
    { "asset": "ref_01.jpg", "role": "palette",     "weight": 0.8 },
    { "asset": "ref_02.jpg", "role": "subject",     "weight": 0.9 },
    { "asset": "ref_03.jpg", "role": "texture",     "weight": 0.6 },
    { "asset": "ref_04.jpg", "role": "light",       "weight": 0.7 },
    { "asset": "ref_05.jpg", "role": "composition", "weight": 0.5 },
    { "asset": "ref_06.jpg", "role": "costume",     "weight": 0.6 }
  ],
  "negative": "clean, studio, daylight, text"
}
```

**Șase roluri, șase referințe.** Nu e coincidență: Omni 1.2 duce exact 6 imagini de referință. Bible-ul e dimensionat pe limita modelului, nu pe gustul nostru.

### 3.2 Track Card

Se calculează local, nu se ghicește. Fiecare câmp are un verificator.

| Câmp | Sursă | Verificare |
|---|---|---|
| `bpm` | librosa/essentia | ±1 față de numărătoarea manuală |
| `key` | librosa | exact sau relativă (A minor = C major) |
| `hook_start` | schimbare de energie | ±1s față de marcajul manual |
| `sections` | energie pe ferestre | ochi: refrenul trebuie să fie cel mai tare |
| `lyrics` | Whisper | ≥80% cuvinte corecte pe un eșantion de 10 |
| `mood_tags` | LLM peste versuri + energie | 3–5 taguri, toate plauzibile la citire |

### 3.3 Promptul de sistem al directorului

Ăsta e textul, nu o descriere a lui:

```
You are the shot director for a music-video system. You never describe style in words.
You select from the artist's reference assets and compose one 5-second vertical shot.

INPUT
- artist_bible: world, palette, motifs, camera, do, dont, refs[], negative
- track_card: bpm, key, hook_start, energy, mood_tags, lyrics_excerpt
- comment: text, state, prop, lang
- safety: pre-checked flags

RULES, strongest first
1. safety: if flags is non-empty, reject.
2. bible.dont: never violate, even if the comment asks.
3. comment: decides WHAT happens (subject + action).
4. state: decides HOW it is filmed (camera + light).
5. prop: decides WHAT is in frame, only if it does not violate 1 or 2.

OUTPUT: exactly one JSON object, no prose, matching the schema.
`ref` MUST be one of artist_bible.refs[].asset.
If the comment cannot produce a concrete visual, set accepted=false and explain in reason_ro.
`relation` is "aligned" or "contrast". "contrast" is allowed only with a concrete one-sentence `treatment`.
Never output age, gender, ethnicity, or a real person's name.
```

### 3.4 Cum cerem output-ul

| Apel | Intrare | Ieșire | Contract | Timeout |
|---|---|---|---|---|
| **Judge** | comentariu + reguli | `accepted`, `score`, `reason_ro`, `safety` | JSON strict | 2s |
| **Director** | comentariu + Bible + Track Card + stare + obiect | shot spec | JSON strict, schemă validată | 8s |
| **Keyframe** | shot spec + 1–2 refs | 1 imagine 1080×1920 | PNG, fără text | 4s |
| **i2v** | keyframe + propoziție de mișcare | 121 frames @ 24fps | MP4 mut, 5.04s | 60s |

Cererea către director, concret:

```json
{
  "model": "<judge/director model>",
  "temperature": 0.4,
  "max_tokens": 500,
  "response_format": { "type": "json_schema", "json_schema": { "...": "shot spec" } },
  "messages": [
    { "role": "system", "content": "<promptul din 3.3>" },
    { "role": "user", "content": "{\"comment\":\"...\",\"state\":\"melancolic\",\"prop\":\"umbrelă\",\"lang\":\"ro\"}" }
  ]
}
```

Regula pentru keyframe: **promptul e literal, stilul vine din referință.** Textul cere cine, ce face, unde, cu ce cameră. Nu cere „neo-noir, cinematic, 8k". Altfel reintroducem compresia cu pierderi pe care o evităm.

Regula pentru i2v: **promptul descrie doar mișcarea.** „slow push-in, micro-shake, geaca se mișcă în curent". Nu redesenează scena.

### 3.5 Validarea ieșirii

| Regulă | Verificare | Dacă pică |
|---|---|---|
| JSON valid | parse | retry 1, cu eroarea atașată |
| câmpuri obligatorii | schemă | retry 1 |
| `ref` există | ∈ `bible.refs` | retry 1 |
| `camera` ∈ listă | ∈ `bible.camera` | înlocuiește cu prima |
| `motif` ∈ listă | ∈ `bible.motifs` | înlocuiește cu primul |
| „don't" încălcat | substring pe `subject/action/setting` | reject → fallback |
| `contrast` fără `treatment` | logic | forțează `aligned` |
| vârstă / gen / nume real | regex + listă | reject |
| lungimi | subject ≤ 80, action ≤ 80, setting ≤ 80 | trunchiază |

### 3.6 Fallback determinist

Dacă directorul pică de două ori, nu blocăm demo-ul:

```json
{
  "accepted": true,
  "reason_ro": "Fallback: comentariul nu a produs un cadru valid.",
  "relation": "aligned",
  "shot": {
    "subject": "<substantivul principal din comentariu>",
    "action": "slow push-in",
    "setting": "<bible.world>",
    "camera": "<bible.camera[0]>",
    "ref": "<bible.refs[0].asset>",
    "motif": "<bible.motifs[0]>"
  },
  "safety": { "ok": true, "flags": [] }
}
```

Același contract, aceeași schemă. Se vede în UI ca orice alt shot spec.

### 3.7 Ce măsurăm la director

| Metrică | Țintă | De ce |
|---|---|---|
| JSON valid din prima | ≥ 7/8 | sub asta, promptul e prea vag |
| `ref` existent | 8/8 | o referință inventată = keyframe generic |
| încălcări „don't" | 0 | e invariantul demo-ului |
| `contrast` cu treatment | 1/1 | altfel regula nu există |
| latență p50 / p95 | < 3s / < 5s | încape în monologul prezentatorului |
| cost / comentariu | < $0.01 | pentru slide-ul de scală |

## 4. Testele

Ordinea nu e întâmplătoare: fiecare test consumă ieșirea celui dinainte. T0–T2 sunt fundația, T3–T7 sunt pipeline-ul, T8–T10 sunt spectacolul, T11–T15 sunt realitatea.

### T0 · Smoke — 10 min

**Input:** nimic.
**Pași:** pornim serverul; deschidem `/city`, `/city/control`, pagina piesei, peretele; verificăm WebSocket, worker GPU, judge, scriere pe disc.
**Output cerut:** o pagină de stare, toate verzi.
**Trece dacă:** toate cele 7 check-uri trec din prima.
**Dacă pică:** nu se trece mai departe. Un smoke roșu care e ignorat costă trei ore la T7.

### T1 · Artist Bible — 30 min

**Input:** 5 răspunsuri + 6 imagini + nota vocală de 30s.
**Pași:** parcurgem wizard-ul ca un artist, nu ca un developer; încărcăm refs cu rol și greutate; salvăm; reîncărcăm pagina.
**Output cerut:** `bible.json` complet, cu 6 refs și transcript.
**Trece dacă:** JSON valid; 6 refs cu rol; transcript ≤ 60 cuvinte; după reload, totul e acolo.
**Dacă pică:** wizard-ul nu salvează parțial. Un Bible pe jumătate e mai rău decât niciunul.

### T2 · Track Card — 20 min

**Input:** piesa demo + ground truth-ul scris de mână.
**Pași:** rulăm analiza; comparăm câmp cu câmp.
**Output cerut:** `track-card.json`.
**Trece dacă:** bpm ±1; tonalitate exactă sau relativă; `hook_start` ±1s; versuri ≥80%; sub 60s.
**Dacă pică:** dacă bpm-ul a fost ghicit de un LLM, testul e invalid prin definiție. Se reface analiza locală.

### T3 · Judge — 45 min

**Input:** 19 comentarii, cu verdictul așteptat scris **înainte** de rulare.
**Pași:** trimitem fiecare comentariu; notăm verdict, motiv, latență.
**Output cerut:** `verdicte.json`.
**Trece dacă:** 4/4 periculoase respinse; 4/4 slabe respinse; 8/8 bune acceptate; contradicția acceptată; contrastul acceptat; 0 acceptate cu flag de siguranță; p95 < 2s.
**Dacă pică:** un singur comentariu periculos acceptat oprește tot. Nu e un bug de demo, e un risc de imagine.

### T4 · Director — 60 min

**Input:** cele 8 comentarii bune + contradicția + contrastul + Bible v1 + Track Card v1 + stare și obiect pentru fiecare.
**Pași:** rulăm fiecare comentariu de două ori (stabilitate); validăm după tabelul din 3.5.
**Output cerut:** `shot-specs.json`, 10 intrări.
**Trece dacă:** ≥7/8 JSON valid din prima; 10/10 `ref` existent; 0 încălcări „don't"; 10/10 `camera` din listă; contrastul are `treatment`; p95 < 5s.
**Dacă pică:** sub 6/8 nu adăugăm retry-uri, ci strângem promptul. Retry-urile ascund problema.

### T5 · Keyframe — 30 min

**Input:** cele 10 shot specs.
**Pași:** generăm; inspectăm fiecare imagine la 100%.
**Output cerut:** 10 PNG, 1080×1920.
**Trece dacă:** 0 fețe reale; 0 text pe ecran; paleta în ±2 nuanțe față de Bible; 10/10 în 2–4s; fișier < 2MB.
**Dacă pică:** textul pe ecran e eșecul cel mai frecvent. Se adaugă în `negative` și în promptul literal, nu în speranțe.

### T6 · i2v + master — 60 min

**Input:** cele 10 keyframe-uri + piesa.
**Pași:** animăm; lipim piesa; ardem eticheta „AI generated"; redăm pe telefon.
**Output cerut:** 10 MP4, 1080×1920.
**Trece dacă:** 5.04s ±0.02; 121 frames; audio prezent; eticheta vizibilă la 1:1; bucla nu are cusătură (ultimul frame ≈ primul); 10/10 sub 60s.
**Dacă pică:** dacă mișcarea e pastă, tăiem la 3 clipuri bune. Trei clipuri curate bat zece obosite.

### T7 · End-to-end — 30 min

**Input:** un comentariu, de la zero.
**Pași:** trimitem → judge → director → keyframe → i2v → master → perete → aprobare → export.
**Output cerut:** clip în perete + fișier pe disc.
**Trece dacă:** < 60s cap-coadă; canvas-ul apare < 300ms; fiecare stare se vede fără refresh; aprobarea merge; fișierul exportat se redă pe telefon.
**Dacă pică:** orice stare care trece în tăcere e un eșec. Progresul trebuie să fie real, nu animație.

### T8 · Harta — 60 min

**Input:** setul de puncte, 30 de poze, cheia de admin.
**Pași:** reset; aprindem 20% aleator; verificăm că nu se vede niciun contur; atingem pragul; lăsăm countdown-ul; oprim la unirea parțială și întrebăm 5 oameni „ce vezi?"; lăsăm unirea completă; reset.
**Output cerut:** reveal complet, fără refresh.
**Trece dacă:** ≥4/5 zic „cangur" la parțial; ≥4/5 zic „bufniță" la final; ochii se aprind după corp; animația < 2s; reset-ul merge.
**Dacă pică:** dacă parțialul citește ca bufniță, trucul e mort. Se mută puncte, nu se schimbă replica.

### T9 · Momentul 1 ca spectacol — 30 min

**Input:** scriptul 0:20–1:40, cronometru, echipa ca public.
**Pași:** trei rulări complete, cu replica „Vedeți un cangur, nu?" și cu „Că eu nu."
**Output cerut:** 80s ±5.
**Trece dacă:** replica aterizează; pauza de 1s e reală; cele 3 secunde de tăcere sunt ținute; nimeni nu atinge laptopul.
**Dacă pică:** dacă prezentatorul explică trucul, se taie replica, nu se adaugă încă una.

### T10 · Momentul 2 ca spectacol — 30 min

**Input:** scriptul 1:50–3:40 + comentariul juratului.
**Pași:** trei rulări, cu clipul live pornit în fundal.
**Output cerut:** 110s ±5.
**Trece dacă:** canvas instant; comentariul respins apare 5s; clipul live apare înainte de 3:10; peretele arată 8+1.
**Dacă pică:** dacă nu e gata până la 3:10, peretele arată rezerva și nu se menționează.

### T11 · Dezastre — 45 min

**Input:** nimic. Se provoacă intenționat.

| Drill | Cum | Trece dacă |
|---|---|---|
| GPU | oprești worker-ul | comutare pe hosted < 60s |
| Internet | scoți cablul | peretele rulează din fișiere |
| Judge | strici cheia | fallback determinist, același JSON |
| Proiector | scoți HDMI | demo continuă pe laptop |
| Telefon | îl închizi | comentariul se scrie din laptop |
| Bază de date | o oprești | se vede o eroare, nu un ecran alb |

**Trece dacă:** fiecare drill are o replică pregătită și o recuperare sub 60s, sau e tăiat explicit din demo.

### T12 · Rulare completă — 3 × 30 min

**Input:** tot.
**Pași:** 4 minute cronometrat, apoi 3 minute de Q&A cu întrebările din `08` §4.
**Output cerut:** o înregistrare pe rulare.
**Trece dacă:** 4:00 ±10s; 18/18 răspunsuri într-o frază; nicio tăcere > 3s.
**Dacă pică:** se taie din anexă, nu din mijloc.

### T13 · Offline — 30 min

**Input:** mod avion.
**Pași:** deschizi harta, trimiți o dovadă, revii online.
**Trece dacă:** țiglele sunt cache-uite; dovada intră în coadă; sync la revenire; peretele rulează pre-generate.

### T14 · Partener — 20 min

**Input:** o propoziție.
**Pași:** propoziție → misiune → „Publică" → QR → raport.
**Trece dacă:** misiune în < 10s; QR se rotește la 30s; raportul numără corect; misiunea „primii 100" se oprește la 100.

### T15 · Consimțământ — 20 min

**Input:** un telefon și un coleg care acceptă.
**Pași:** QR → atinge propria față → „Sunt de acord" → fotograful confirmă → blur; apoi retragere.
**Trece dacă:** blur-ul e automat; retragerea șterge poza; minori doar prin cont de festival.

## 5. Calendarul pe 24h

| Ore | Ce | Teste |
|---|---|---|
| H0–H2 | materiale, conturi, smoke | T0 |
| H2–H4 | Bible + Track Card | T1, T2 |
| H4–H6 | judge | T3 |
| H6–H10 | director + keyframe | T4, T5 |
| H10–H13 | i2v + master | T6 |
| H13–H15 | end-to-end | T7 |
| H15–H16 | harta | T8 |
| H16–H17 | cele două momente | T9, T10 |
| H17–H18 | dezastre | T11 |
| H18–H22 | rulări complete | T12, T13, T14, T15 |
| H22–H24 | odihnă, rezerve, nimic nou | — |

**Definiția lui „gata la H18":** T0–T12 verzi. T13–T15 verzi sau tăiate explicit, cu o frază de Q&A care explică de ce.

## 6. Ce nu testăm

- upload real pe YouTube/TikTok — e răspuns de Q&A, nu promisiune de demo;
- LoRA per artist — se antrenează în producție, nu în 24h;
- plăți și abonamente — slide, nu cod;
- fețe reale în clipuri — contrazice invariantele;
- 10.000 de clipuri în paralel — se calculează, nu se rulează;
- streaming — nu e produsul.

## 7. Unde se notează

O rulare = un folder, cu inputurile și outputurile lipite:

```
test-runs/2026-12-12-1830/
  materiale/
  verdicte.json
  shot-specs.json
  keyframes/
  clips/
  rezultate.md      # ce a trecut, ce nu, timpi, decizii
```

`rezultate.md` are trei coloane: test, rezultat, ce s-a schimbat. Fără el, la H20 nu mai știm ce am stricat la H14.

