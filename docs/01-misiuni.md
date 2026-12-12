# 01 · Misiuni

> **Stare:** parțial — motorul și două tipuri merg; poza, postarea și offline lipsesc.
> **Demo:** L1 (pe scenă intră doar harta și clipurile — vezi `08-demo-si-pitch.md`)
> **Proprietar:** _de completat_
> **Ultima actualizare:** 2026-12-12
> **Cod:** `server/engine.py`, `server/mission_types.py`, `server/city.py`, `server/main.py`, `server/db.py`, `server/seed.py`
> **Ecrane:** `app/src/app/(fan)/missions.tsx`, `app/src/app/mission/[id].tsx`, `app/src/app/scan.tsx`

## 1. Ce face

Fanul vede lista de misiuni, alege una, dă dovada cerută de tipul ei și primește puncte.
Punctele se dau o singură dată, în limita plafonului și a intervalului.
Toate tipurile trec prin același motor: un tip nou înseamnă o funcție de verificare, nu un flux nou.

Tipuri cerute:

- `stand_qr` — fanul scanează codul QR al standului. **Există.**
- `city_light` — fanul aprinde un punct pe harta orașului. **Există.**
- `photo` — fanul face o poză la stand sau la locație, iar AI-ul o verifică. **Lipsește.**
- `post` — fanul postează clipul în Story cu mențiune, iar dovada se verifică. **Lipsește.**
- offline — dovada pleacă la server când revine semnalul. **Lipsește.**
- zonă — misiune de festival vs. misiune de oraș. **Lipsește.**

## 2. Stare azi

| Componentă | Unde | Ce face |
|---|---|---|
| Motorul | `server/engine.py` | `mission_state`, `complete_mission`; ordinea verificărilor; o singură tranzacție |
| Tipurile | `server/mission_types.py` | `MissionType`, `@mission_type`, `TYPES`, `normalize_code`; doar `stand_qr` |
| Harta | `server/city.py` | `city_light`, punctele orașului, mod demo, WebSocket |
| API | `server/main.py` | `GET /api/missions`, `GET /api/missions/{id}`, `POST /api/missions/{id}/complete`, `POST /api/scan` |
| Date | `server/db.py` | `missions`, `completions` |
| Postări | `server/posts.py` | misiunea de postat (dovada `post` a tipului `custom`): `POST /api/missions/{id}/post` cu linkul postării și/sau o captură; verificare prin link public (X, TikTok, Bluesky), altfel captură citită de Gemini; la îndoială așteaptă în `post_reviews`, fără puncte, până o aprobă partenerul |
| Misiuni de probă | `server/seed.py` | `LIMO-2026`, `MERCH-2026`, `ECO-2026`, `AFTER-2026` |
| App | `app/src/app/(fan)/missions.tsx`, `mission/[id].tsx`, `scan.tsx` | listă, detaliu, scanare |

Ce e simulat sau demo-only:

- Autentificarea: id-ul utilizatorului ține loc de token.
- Codurile de stand sunt scurte, ca să poată fi scrise de mână.
- Paginile `/stands` și `/stands/{id}` sunt publice.
- `MISIUNI_CITY_DEMO=1` aprinde un punct aleator când nu ești lângă unul.

## 3. Reguli

1. Ordinea la o încercare: misiunea există și e `published` → e în interval → omul nu a făcut-o deja → plafonul nu e atins → tipul verifică dovada.
2. `mission_state` întoarce `open`, `upcoming`, `ended` sau `full`.
3. Un om face o misiune o singură dată: `UNIQUE (mission_id, user_id)` în `completions`.
4. `cap` numără toate completările; `NULL` înseamnă fără plafon.
5. `starts_at`/`ends_at` sunt ISO UTC; `NULL` înseamnă fără limită.
6. Completarea și punctele se scriu în aceeași tranzacție (`BEGIN IMMEDIATE`), ca plafonul să nu poată fi depășit de două cereri simultane.
7. `verify` întoarce **dovada de păstrat**, nu tot ce a trimis clientul. `public_mission` ascunde codul QR.
8. După commit rulează `settle_groups_for_mission` și `after`. O eroare acolo se loghează și nu anulează misiunea.
9. Un tip nou nu atinge motorul: se înregistrează cu `@mission_type` și o funcție `verify`.
10. Clientul nu decide punctele; serverul le ia din misiune.

## 4. Ce lipsește

| # | Ce | Gata când | Depinde de |
|---|---|---|---|
| 1 | **Misiunea cu poză** (făcută pe 12 dec. ca dovadă `photo`, vezi jurnalul; fără verificarea locului) — upload, stocare în `server/data/files`, verificare că locul e cel cerut, calitate și siguranță | o poză corectă primește puncte, una greșită e refuzată cu motiv, iar aceeași poză încărcată de două ori nu dă puncte de două ori | — |
| 2 | **Acordul oamenilor din poză** — QR pe ecran, fiecare om scanează, își atinge fața, „Sunt de acord”; fotograful confirmă „Da, el e”; fețele fără acord se blurează; retragere oricând; jurnal cu cine a apăsat și când | o poză cu doi oameni are o față clară și una blurată; retragerea blurează la următoarea afișare | 1 |
| 3 | **Misiunea cu postare** (făcută pe 12 dec., vezi jurnalul; verificarea e automată, omul vede doar cazurile nesigure) — dovadă = captură sau link Story cu mențiune; verificare manuală în demo, AI doar ca sugestie | un clip postat cu mențiune primește puncte după confirmare; unul fără mențiune e refuzat | 06 |
| 4 | **Coada offline** — listă și hartă cache, dovezi în coadă locală, retrimitere la revenirea netului, cheie de idempotență | mod avion → misiune făcută → net → punctele apar o singură dată; reload în timpul trimiterii nu dublează | 1 |
| 5 | **Zona** — `missions.zone` (`city` / `festival`) și filtrare în listă și pe hartă | o misiune de festival nu apare în oraș și invers | — |
| 6 | **Anti-abuz** — rate limit pe `/api/scan` și `/complete`, cod lung în QR plus cod scurt separat, limită de încercări | 20 de coduri greșite într-un minut primesc `429` | — |
| 7 | **Verificare pe server** — dimensiune, MIME, EXIF, re-encode; nu te baza pe client | un fișier text redenumit `.jpg` e refuzat | 1 |

Notă: `photo` și `post` nu sunt „aproape gata”. Nu există upload, storage, model de vedere sau coadă. Sunt funcții noi.

## 5. Decizii deschise

| Întrebare | De ce contează | Cui |
|---|---|---|
| Cine verifică poza: VLM local pe 5090, API hosted sau reguli plus om? | cost, latență, fiabilitate | Vlad |
| Poza se păstrează sau doar verdictul? | GDPR și spațiu pe disc | Daniel |
| Offline: cache-uim și țigla de hartă (Protomaps) sau doar lista? | demo de 10 secunde vs. complexitate | Vlad |
| Postarea: verificare manuală sau API? | Instagram nu are API public pentru Story mention | Daniel |
| Zona: poligon pe hartă sau listă de puncte? | cât de repede se desenează festivalul | Vlad |
| Misiunea de hartă e reală sau simulată în pitch? | invariantul I10 | Daniel |

## 6. Scop la hackathon

- **L1:** motorul, `stand_qr`, `city_light`, puncte, clasament. Poza doar dacă intră în demo.
- **L2:** offline, zona de festival.
- **L3:** postarea prin Story, puncte la achiziții.
- **Nu se construiește:** moderare în producție, cont real, verificare AI perfectă.

## 7. Jurnal de implementare

Se completează din conversația în care s-a lucrat funcția. Rândurile deja existente în cod au fost făcute înainte de acest set de docs.

| Data | Commit | Funcție | Ce s-a schimbat | Ce a rămas | Conversația sursă |
|---|---|---|---|---|---|
| — | — | motor | — | — | pasul 2 |
| — | — | `stand_qr` | — | — | pasul 2 |
| — | — | `city_light` | — | — | pasul 4 |
| — | — | `photo` | — | — | — |
| — | — | offline | — | — | — |
| — | — | zonă | — | — | — |
| 2026-12-12 | — | offline | lista de misiuni și festivalul se țin pe telefon; un cod scanat fără internet intră într-o coadă și pleacă singur la revenirea conexiunii (`app/src/lib/offline.ts`) | neîncercat pe telefon; răspunsurile de tip text/variantă nu intră în coadă | firul „Build fan app rehearsal” |
| 2026-12-12 | — | zonă | festival cu geofence, hartă schematică și zone cu misiuni (`server/festival.py`, `festivals.json`, `festival-map.tsx`); detectarea se face pe telefon, locația nu pleacă la server | centrul festivalului de probă trebuie pus pe sala hackathonului (`MISIUNI_FESTIVAL_CENTER`); neîncercat pe telefon | firul „Build fan app rehearsal” |
| 2026-12-12 | — | `post` | misiuni de postat generate din propoziția partenerului (hashtaguri, conturi scrise de el, text gata de copiat; merge și fără model, din reguli); verificare în `server/posts.py`: linkul postării publice citit fără cont (X prin oEmbed, TikTok din pagina clipului, Bluesky prin API-ul public), altfel captură de ecran citită de Gemini, cu cerințele comparate în cod; aceeași postare, același cont sau aceeași captură nu trec de două ori la o misiune; raportul partenerului numără postările verificate (prin link / din captură) și pe cele „de văzut”, pe care așteaptă fără puncte până le aprobă el (o postare respinsă nu mai poate fi trimisă din nou; trei respingeri și fanul nu mai poate încerca) | Instagram și Facebook nu se pot citi prin link fără cont, deci acolo rămâne captura, care se poate falsifica; nu verificăm că are contul lui; o postare aprobată după ce misiunea s-a încheiat sau s-a umplut e refuzată de motor; neîncercat pe telefon (alegerea capturii) | firul „misiuni de postat” |
| 2026-12-12 | — | `post`, `photo` | Instagram, Facebook și Threads se verifică acum prin link: oEmbed-ul oficial Meta fără token confirmă că postarea e publică, iar textul se citește din embed-ul oficial desenat de Edge/Chrome fără fereastră de pe mașina serverului (`posts.render`, `MISIUNI_BROWSER`); dovadă nouă `photo`: partenerul scrie ce trebuie să se vadă, fanul face sau alege poza, Gemini o judecă (sigur da = verificată, sigur nu = refuzată, altfel sau dacă pare captură/generată o vede partenerul); raportul numără pozele verificate | story-urile nu au embed, deci rămân pe captură; la Facebook textul lung e tăiat în plugin (un hashtag de la coadă cere captură); la Threads se uită și partenerul; citirea embed-ului e bună pentru demo, în producție calea e contul Instagram Business al partenerului (webhook de mențiuni); judecata pozei nu a fost încercată cu o poză reală de telefon (imaginile de probă, generate, au fost recunoscute ca atare); fără acordul oamenilor din poză (rândul 2) poza nu se publică nicăieri | firul „misiuni de postat” |
| 2026-12-12 | — | `post` | portiță găsită de Daniel la probă: al doilea cont a trecut cu o captură a aceleiași postări (contul citit din captură avea două litere lipsă, deci nu se potrivea cu cel din link). Acum captura singură merge doar pentru story, iar la o postare obișnuită se cere și linkul (`post_link_required`); conturile de autor se compară lejer când una dintre dovezi e captură (`mission_types.same_post`) | o captură a story-ului altcuiva, de pe un cont nefolosit încă, trece în continuare; punctele date pe captură înainte de corecție rămân | firul „misiuni de postat” |
