# 10 · Analiză și propuneri

> **Ce e:** o citire critică a docurilor 00–09 și a codului, cerută de Daniel. Nu e doc de funcție.
> **Scris de:** Claude.
> **Statut:** tot ce e aici e `[PROPUS]`. Nicio decizie `[DECIS]` din `00-arhitectura.md` nu a fost schimbată.
> **Cum se închide:** fiecare propunere primește „acceptat”, „respins” sau „amânat” în tabelul din §3, de la omul din coloana „Cui”. Ce e acceptat se mută în docul lui.

## 1. Pe scurt

1. **Cangurul** are acum o arhitectură nouă, propusă în `04-avatar.md`: model 3D cu trăsături reglabile, pe care un selfie le poate completa, cu acord și fără să păstrăm poza.
2. **Mașina cu placa RTX 5090 nu mai există** în contul vast.ai, iar creditul e 0.80 USD. Trei locuri din docs pornesc de la ideea că o pornim la demo, iar al patrulea spune că nu self-hostăm.
3. **Regula „de la zero” și eticheta „L1”** se bat cap în cap pentru prieteni, cangur, magazin și partener: niciun calendar nu are ore pentru ele.
4. **Sunt două calendare** pentru aceleași 24 de ore (`00` §9 și `09` §5), cu ordine diferită.
5. **Trei teste** (T13, T14, T15) cer funcții care nu există și nu au ore de construit. Mai bine le tăiem acum decât la H18.

## 2. Ce am verificat

| Ce | Cum | Rezultat |
|---|---|---|
| Docs 00–09 | citite integral | — |
| Cumpărarea din magazin | `server/avatar.py`, `server/db.py` | citește punctele, apoi scade, fără condiție; `users.points` nu are `CHECK` |
| Clasamentul | `server/social.py`, liniile 75 și 99 | sortează după `users.points`, aceeași coloană din care scade magazinul |
| Harta | `server/city_pages.py`, linia 14 | MapLibre GL 5.24.1, încărcat de pe un CDN |
| Rotirea QR-ului | `server/partner.py` | nu există; există doar plafonul `cap` |
| Ce are aplicația | `app/package.json` | Expo 58, `react-native-webview`, `expo-camera`, `expo-image-picker`; nimic pentru 3D nativ |
| Detectorul de față | indexul pip | pachetul `mediapipe` 1.3.0 apare pentru Python 3.14; nu l-am instalat și nu l-am rulat |
| Contul vast.ai | API-ul lor | zero instanțe, credit 0.80 USD |

Ce **nu** am verificat: prețurile și numele modelelor din `06` și `00` §8, textele legale, și nimic pe un telefon.

## 3. Propuneri

| # | Propunere | Cui | Răspuns |
|---|---|---|---|
| P1 | Hotărâm ce înseamnă „de la zero” pentru prototip | Daniel + Vlad | Daniel cu Rava: avem în scris de la organizatori că putem folosi cod deja scris. Duce la varianta (b). Rândul `[DECIS]` din `00` §1 e încă neschimbat; îl schimbă Vlad. |
| P2 | Cangur 3D cu trăsături din selfie (`04`) | Daniel | Daniel cu Rava: da. Construcția începe în prototip, cu scena 3D. Măsurarea selfie-ului are loc și pe mașina de clipuri (`04` §3.4). |
| P3 | O singură cale pentru clipul live: hosted sau self-host | Vlad | — |
| P4 | Trecem în docs ce s-a măsurat | Vlad | — |
| P5 | Portofel separat de clasament + cumpărare atomică | Vlad | — |
| P6 | Invarianta I11, despre fețe în afara clipurilor | Daniel | — |
| P7 | Un singur calendar pe 24h | Vlad | — |
| P8 | Tăiem acum T13 și T15, micșorăm T14 | Daniel | — |
| P9 | Un singur număr pentru timp, clipuri pe perete, oameni la test | Vlad | — |
| P10 | Rezerva de pe perete poartă eticheta „pre-generat” | Vlad | — |
| P11 | Harta de pe scenă nu depinde de internet | Mihai | — |

### P1 · Prototipul și regula „de la zero”

**Ce am găsit.** `00` §1 și `README` spun că build-ul pornește de la zero, fără cod din acest repo. În același timp, tabelul din `README` pune „L1” în demo la misiuni, prieteni, cangur, magazin și partener. Calendarul din `00` §9 și cel din `09` §5 nu au nicio oră pentru ele: cele 24 de ore sunt pline cu clipurile și cu harta.

Daniel a spus în chat că a vorbit cu organizatorii și că nu e nicio restricție despre când ne apucăm. Eu nu am văzut asta în scris.

**Propunere.** Alegem una și o scriem în `00` §1:

- **(a) „De la zero” rămâne.** Atunci prietenii, cangurul, magazinul și partenerul primesc „prototip, nu se reconstruiește” în loc de „L1”. Dacă apar la demo, apar din prototip, cu eticheta „construit înainte”.
- **(b) Serverul prototipului se refolosește:** motorul de misiuni, harta cu WebSocket, QR-ul, magazinul. Paginile de scenă sunt HTML simplu pe același server, iar aplicația Expo rămâne pentru telefoane. Cere confirmarea organizatorilor în scris.

**Recomandare:** (b) dacă există confirmarea în scris, altfel (a). În ambele cazuri, cangurul 3D se construiește în prototip, în afara celor 24 de ore.

### P2 · Cangurul

Detaliile sunt în `04-avatar.md`. Pe scurt:

- model 3D parametric într-un WebView, cu 10 reglaje și 4 alegeri pentru cap;
- selfie-ul completează aceleași reglaje; nu creează o imagine și nu creează un model;
- din selfie nu se iau culoarea pielii, vârsta, genul sau emoția;
- în liste se vede un instantaneu PNG, prin `avatar_image_url`, care există deja;
- lucrurile din magazin trec de la emoji la piese de geometrie: 17 în loc de 27.

Schimbă două lucruri scrise azi în docs: „Nu se construiește: avatar 3D” (fostul `04` §6) și întrebarea „Stilul rămâne flat sau merge spre 3D?”.

### P3 · Clipul live: hosted sau self-host

**Ce am găsit.** Patru locuri, două răspunsuri:

| Unde | Ce spune |
|---|---|
| `06` §7.1 | „Pentru demo nu self-hostăm.” |
| `00` D8 | „5090 pentru live, hosted ca fallback” |
| `00` §9, ora 0–1 | „instanță GPU pornită, modele în download” |
| `08`, T-60 | „Pornește 5090-ul, worker-ul și coada.” |

**Un fapt nou.** Contul vast.ai nu mai are nicio instanță. Mașina oprită, cu discul de 80 GB (ComfyUI, LTX-2.5, Gemma 4 12B, pagina `/poveste`), a dispărut. Nu știu când și de ce. Creditul rămas e 0.80 USD.

Self-host înseamnă deci: închiriere nouă, instalare, circa 60 GB de modele de descărcat. Scripturile de instalare sunt păstrate în `clipuri-test/` (folderul părinte al repo-ului). Cât durează instalarea de la zero nu am cronometrat. `[DE VERIFICAT]`

**Propunere.** Alegem o cale și o scriem la fel în toate cele patru locuri.

**Recomandare:** hosted pentru clipul live, cum spune `06` §7.1, iar self-host rămâne un slide cu cifrele măsurate (P4). Dacă echipa vrea self-host pe scenă, ora 0–1 din `00` §9 trebuie repetată o dată înainte, cu ceasul.

### P4 · Ce s-a măsurat deja

`06` spune „zero cod” și „30–90s (estimat)”. Am măsurat, pe un RTX 5090 închiriat:

| Ce | Rezultat |
|---|---|
| Gemma 4 12B scrie scena dintr-un comentariu, în ComfyUI | 2–5 s |
| 9 clipuri din același comentariu, cerute din browser | 72 s în total |
| Primul clip după repornirea mașinii | circa 26 s |
| Gemma E2B și E4B | pierd subiectul sau personajele secundare; 12B le păstrează |
| Fișierul `gemma4-12b-with-proj-ltx-2.5…` | nu poate scrie text |

Era text → video, la setările de test de atunci, nu keyframe → video la 1080×1920. Cifrele nu se transferă direct la lanțul din `06`.

**Propunere.** Trecem tabelul în `06` §7 ca „rezervă măsurată”. Dacă la ora 6 nu există un mp4 din lanțul cu referințe (regula de tăiere din `00` §9), calea text → video e rezerva. Încalcă D5 și regula centrală din `06` (stilul vine din referință, nu din cuvinte), deci e rezervă, nu plan.

### P5 · Portofel și clasament

**Ce am găsit.** `05` are deja itemii 5 și 6 pentru asta. Am verificat în cod că amândoi sunt reali: clasamentul și magazinul folosesc aceeași coloană, iar cumpărarea citește și apoi scade.

**Propunere.**

- `users.points_earned`: doar crește. Clasamentul și bonusul de grup citesc de aici.
- `users.points` rămâne portofelul, cu `CHECK (points >= 0)`.
- Cumpărarea: `UPDATE users SET points = points - :p WHERE id = :u AND points >= :p`, apoi se verifică faptul că s-a schimbat un rând, în aceeași tranzacție cu `INSERT`-ul în `user_items`.
- Un test cu două cumpărări simultane.

E o schimbare mică, de câteva zeci de linii.

### P6 · Fețe în afara clipurilor

**Ce am găsit.** I2 interzice fețele reale în clipuri. Fețe reale apar însă în alte trei locuri: misiunile cu poză (`01`, T15), pozele din mozaicul reveal-ului (`02`) și, din propunerea P2, selfie-ul pentru cangur.

**Propunere.** O invariantă nouă în `00` §2:

> **I11.** O față reală se folosește doar cu acordul omului, pentru un singur scop, spus pe ecran. Poza din care se iau măsurători nu se păstrează. Rezultatul se șterge cu o atingere. Cangurul unui om nu intră ca referință într-un clip.

I2, I3 și I4 rămân neschimbate.

### P7 · Un singur calendar

**Ce am găsit.**

| | `00` §9 | `09` §5 |
|---|---|---|
| Primul mp4 | ora 4–6 | H10–H13 |
| Harta | ora 6–12, construită | H15–H16, doar testată |
| Directorul | ora 12–15 | H6–H10 |
| Testul formei | 10 oameni, la ora 12 | 5 oameni, la H15 |

Regula de tăiere din `00` („la ora 6 trebuie să ai un mp4”) nu poate fi respectată în ordinea din `09`.

**Propunere.** Un singur calendar, în `09`; `00` §9 trimite la el. **Recomandare:** ordinea din `00` (piesa cea mai riscantă întâi), cu testele din `09` prinse de aceleași ore.

Testul formei cere oameni care nu știu trucul, iar echipa îl știe. Coordonatele sunt deja „material de pregătit” (`09` §2.3), deci testul „ce vezi?” se poate face din timp, pe o imagine cu punctele, cu prieteni.

### P8 · Teste fără funcții

| Test | Ce cere | Ce există în cod |
|---|---|---|
| T13 | țigle de hartă în cache, coadă de dovezi, sincronizare | nimic |
| T14 | „QR se rotește la 30s” | QR fix; există plafonul `cap` |
| T15 | blur automat, retragere, cont de festival pentru minori | nimic |

`09` spune „verzi sau tăiate explicit” la H18.

**Propunere.** Le tăiem acum:

- T13 și T15 devin câte o frază de Q&A.
- T14 rămâne cu ce există: propoziție → misiune în sub 10 s, publicare, QR, raport, oprire la plafon. `[DE VERIFICAT]` că plafonul chiar oprește la N.

### P9 · Numere care diferă între docs

| Ce | Valori găsite | Recomandare |
|---|---|---|
| Timp cap-coadă pentru un clip | `00` §7: ≤45 s · `06` §7.1: 30–90 s · `09` T7: <60 s · `09` §3.4: 60 s doar pentru i2v | țintă 45 s, limită 60 s; scriptul lasă 80 s (1:50 → 3:10) |
| Clipuri pe perete | `00` D12 și `06` item 11: 3 + 1 live · `09` T10: 8 + 1 | 8 + 1 doar dacă T6 dă 8 clipuri bune, altfel 3 + 1 |
| Oameni la testul formei | `00` §10: 10 · `09` T8: 5 | 5, cu pragul 4 din 5 |

Și un criteriu din T6 care probabil pică: „bucla nu are cusătură (ultimul frame ≈ primul)”. Un clip animat dintr-un singur keyframe nu se întoarce singur la primul cadru. Variante: același keyframe pus și ca ultim cadru (`[DE VERIFICAT]` dacă LTX-2.5 acceptă), o trecere de 0.3 s făcută în ffmpeg, sau scoatem criteriul.

### P10 · Rezerva de pe perete

`09` T10: dacă clipul live nu e gata la 3:10, „peretele arată rezerva și nu se menționează”. Clipul live e cel făcut din comentariul juratului, deci rezerva nu are cum să-i semene. I10 cere ca datele simulate să fie etichetate.

**Propunere.** Clipurile pre-generate au pe perete o etichetă mică, „pre-generat”. Prezentatorul nu trebuie să spună nimic, iar eticheta ne acoperă.

### P11 · Harta și internetul

Biblioteca hărții vine de pe un CDN, iar țiglele de pe internet. `00` §10 trece Wi-Fi-ul sălii la riscuri mari, iar reveal-ul e momentul 1.

**Propunere.** Biblioteca se servește de pe laptop. Pagina de scenă are o rezervă fără țigle: punctele și liniile pe fundal închis, cu conturul orașului ca imagine. Forma se citește la fel.

## 4. Document cu document

| Doc | Ce e bun | Ce aș schimba |
|---|---|---|
| `00` | invariantele I1–I10; regula de tăiere de la ora 6 | P1, P3, P6, P7 |
| `01` | motorul într-o singură tranzacție | tipul `photo` și modul offline ies din cele 24 de ore (P8) |
| `02` | trucul în două lecturi; regulile de locație | P11; testul formei din timp (P7) |
| `03` | coduri de prieten, grupuri cu bonus | clasamentul citește punctele câștigate (P5) |
| `04` | — | rescris: P2 |
| `05` | lista de lipsuri e corectă și cinstită | P5; lucruri cu marca unui partener |
| `06` | regula „stilul vine din referință”; contractul JSON strict | P3, P4, P9 |
| `07` | fluxul propoziție → ciornă → publicare | prețul de 0.50 EUR pe vizită e tot neconfirmat |
| `08` | scriptul pe secunde; lista „ce nu spunem” | T-60 depinde de P3 |
| `09` | lanțul de fixtures; „dacă pică” la fiecare test | P7, P8, P9, P10 |

Toate antetele au „Proprietar: _de completat_”, iar jurnalele sunt goale. Regula din `README` cere un proprietar pe doc.

## 5. Ce am schimbat în docs azi

| Fișier | Schimbare |
|---|---|
| `04-avatar.md` | rescris |
| `10-analiza-si-propuneri.md` | nou |
| `00-arhitectura.md` | §12.1 „Propuneri în așteptare” și rândul 0.4 din changelog; nimic altceva |
| `05-marketplace.md` | notă sub tabelul de lipsuri (P5 și lucrurile de partener) |
| `06-clipuri.md` | notă în §7 (P3, P4) |
| `README.md` | rândul 04, rândul 10 |

Docs-urile sunt în git.
