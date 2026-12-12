# 07 · Fața partenerului

> **Stare:** merge în `mock` — reguli simple, nu model.
> **Demo:** L1 (pasul cu partenerul din documentul HACKSTAGE; nu intră în cele 2 momente)
> **Proprietar:** _de completat_
> **Ultima actualizare:** 2026-12-12
> **Cod:** `server/partner.py`, `server/ai.py`, `server/main.py`, `server/seed.py`
> **Ecrane:** `app/src/app/(partner)/partner.tsx`, `app/src/app/(partner)/partner-profile.tsx`, `app/src/app/partner-mission/[id].tsx`

## 1. Ce face

Partenerul nu completează un formular. Scrie o propoziție, de exemplu „Primii 100 care vin sâmbătă dimineață primesc o cafea”, iar sistemul o transformă într-o misiune gata completată: tip, puncte, plafon, interval, dovadă. Partenerul ajustează titlul, punctele și plafonul, apoi apasă „Publică”.

După publicare, partenerul vede un raport: codul QR de arătat fanilor, câți oameni au ajuns, câți au cont de festival, câte puncte s-au dat, vizitele pe ore și costul estimat.

## 2. Stare azi

| Componentă | Unde | Ce face |
|---|---|---|
| Ciorna | `server/partner.py` | `POST /api/partner/draft` |
| Publicarea | `server/partner.py` | `POST /api/partner/missions`, `GET /api/partner/missions` |
| Raportul | `server/partner.py` | `GET /api/partner/missions/{id}/report` |
| QR-ul | `server/partner.py` | `GET /api/partner/missions/{id}/qr.png`, cu `segno` și `micro=False` |
| Regulile | `server/ai.py` | `draft_mission` prinde numere și ore din propoziție; `MISIUNI_AI_MODE=mock` |
| Prețul | `server/partner.py` | `MISIUNI_PRICE_PER_VISIT_EUR`, implicit 0,50 EUR |
| Ecrane | `partner.tsx`, `partner-profile.tsx`, `partner-mission/[id].tsx` | ciornă, publicare, raport |

Ce e simulat sau demo-only:

- Autentificarea partenerului: contul trebuie doar să existe și să fie pe fața de partener.
- Modelul nu există. `MISIUNI_AI_MODE=comfy` e doar un comentariu în `server/ai.py:31`.
- Costul e calculat, nu facturat.

## 3. Reguli

1. Doar un cont cu `role = 'partner'` poate publica.
2. Ciorna nu e publicată până la „Publică”.
3. Titlul, punctele și plafonul pot fi ajustate înainte de publicare.
4. Punctele au un maxim de 500 (`MAX_POINTS`); plafonul, un maxim de 10.000 (`MAX_CAP`).
5. Codul QR conține `MISIUNI:<cod>`. Se generează cu `micro=False`, altfel camerele nu îl citesc.
6. Raportul e read-only și se reîmprospătează la 3 secunde în client.
7. Costul estimat = vizite verificate × prețul pe vizită.
8. Misiunea publicată apare imediat în lista fanilor și la `/stands`.

## 4. Ce lipsește

| # | Ce | Gata când |
|---|---|---|
| 1 | **Modelul real** — o propoziție liberă în română produce o misiune validă | `MISIUNI_AI_MODE=comfy` sau un API hosted răspunde, iar la eroare cade pe reguli |
| 2 | **Validare și mesaje** — propoziție prea vagă, numere imposibile, interval în trecut | partenerul primește un motiv clar, nu o misiune stricată |
| 3 | **Ciornă salvată și reluată** — acum ciorna trăiește cât ecranul | închizi app-ul și reiei ciorna |
| 4 | **QR rotativ la 30 de secunde** — ca să nu poată fi trimis într-o poză | codul vechi expiră și unul nou apare |
| 5 | **Export** — raport CSV sau PDF | partenerul poate trimite raportul mai departe |
| 6 | **Autentificare reală** — acum contul e simulat | un partener nu poate vedea raportul altuia |
| 7 | **Mai multe misiuni și șabloane** — acum fiecare se creează de la zero | un partener are liste și șabloane |
| 8 | **Zonă pe hartă** — misiunea partenerului are loc | punctul apare pe hartă, nu doar în listă |
| 9 | **Pozele pentru partener** — doar cu acordul din `01-misiuni.md` | partenerul vede doar pozele cu acord și fără fețe neacoperite |
| 10 | **Facturare** — cost real, monedă, perioadă | raportul spune ce se facturează, nu doar ce se estimează |

## 5. Decizii deschise

| Întrebare | De ce contează | Cui |
|---|---|---|
| Modelul rulează local pe 5090 sau hosted? | cost, latență, calitate în română | Vlad |
| Prețul de 0,50 EUR pe vizită e confirmat? | e propunerea lui Claude, neconfirmată | Daniel |
| QR-ul rotativ intră în demo? | securitate vs. 10 secunde de demo | Vlad |
| Partenerul vede pozele? | GDPR și scopul raportului | Daniel |
| Costul se afișează în EUR sau RON? | publicul e român | Daniel |

## 6. Scop la hackathon

- **L1:** ciornă, publicare, raport, QR.
- **L2:** modelul real, validarea.
- **L3:** QR rotativ, export, facturare.
- **Nu se construiește:** plată reală, integrare Festipay, cont real de partener.

## 7. Jurnal de implementare

| Data | Commit | Funcție | Ce s-a schimbat | Ce a rămas | Conversația sursă |
|---|---|---|---|---|---|
| — | — | ciornă + publicare | — | — | pasul 3 |
| — | — | raport + QR | — | — | pasul 3 |
| — | — | model real | — | — | — |
| — | — | validare | — | — | — |
| — | — | QR rotativ | — | — | — |
| 2026-12-12 | — | model real | `ai.draft_mission` cheamă Gemini când există cheie și verifică tot ce primește; la orice eroare cade pe reguli și spune asta | niciun apel real până nu există cheia | firul „Build fan app rehearsal” |
| 2026-12-12 | — | misiuni din prompt | tipul `custom`: partenerul descrie orice, modelul alege dovada dintre cod QR, cuvânt/răspuns, variante, „am făcut” (nedovedit, marcat în raport) | fără dovadă cu poză (nu există încărcare) | firul „Build fan app rehearsal” |
