# 04 · Cangurul (avatarul)

> **Stare:** merge, dar arată slab. Arhitectura din §3 (cangur 3D cu trăsăturile omului) e `[PROPUS]`: nimic din ea nu e în cod.
> **Demo:** L1 (apare în profil, prieteni, clasament, grupuri, antet)
> **Proprietar:** _de completat_
> **Cerința:** Daniel — „un model 3d full customizabil, si sa aiba fata utilizatorului, adaptata dupa selfie - in continuare cap de cangur, dar trasaturile userului, daca isi da acordul”
> **Cod:** `server/avatar.py`, `server/db.py`, `app/src/components/kangaroo.tsx`, `app/src/constants/kangaroo.ts`
> **Ecrane:** `app/src/app/avatar.tsx`, `app/src/app/shop.tsx`, `app/src/app/(fan)/profile.tsx`

`[PROPUS]` = propunere scrisă de Claude la cererea lui Daniel, în așteptarea unei decizii. Devine `[DECIS]` doar după ce o acceptă proprietarul docului.

## 1. Ce face (ținta propusă)

Fiecare fan are un cangur 3D pe care îl poate roti și schimba cap-coadă: forma capului, ochii, botul, sprâncenele, urechile, părul, blănița și ce poartă.

Dacă vrea și își dă acordul, își face un selfie, iar cangurul îi ia trăsăturile: rămâne cap de cangur, dar cu proporțiile feței lui, culoarea ochilor și a părului. Selfie-ul doar completează aceleași reglaje pe care omul le poate mișca și de mână. Poza nu se păstrează.

Lucrurile din magazin (haine, pălării, ochelari, obiecte) se pun pe același model, deci orice cangur poate purta orice lucru.

Cangurul apare în profil, în lista de prieteni, în clasament, în grupuri și în antetul misiunilor.

## 2. Stare azi

| Componentă | Unde | Ce face |
|---|---|---|
| Catalogul | `server/avatar.py` | 5 categorii (`fur`, `outfit`, `hat`, `glasses`, `accessory`), 27 de lucruri, prețuri între 0 și 130 de puncte |
| Blănițele | `server/avatar.py` | 8 blănițe, dintre care 4 gratuite (`rust`, `sand`, `grey`, `snow`) |
| Cumpărare | `server/avatar.py` | `POST /api/avatar/{user_id}/buy`; scade punctele, scrie în `user_items`, echipează |
| Echipare | `server/avatar.py` | `POST /api/avatar/{user_id}/equip`; `item_id` lipsă înseamnă „fără” |
| Starea | `server/avatar.py` | `GET /api/avatar/{user_id}` întoarce puncte, config, catalog cu `owned` și `equipped` |
| Date | `server/db.py` | `users.avatar_config` (JSON), `users.avatar_image_url`, `user_items` |
| Desenul | `app/src/components/kangaroo.tsx` | forme plate într-o cutie de 100×100, scalate la `size` |
| Scena 3D | `server/avatar_pages.py`, `server/static/vendor/three/` | pagina `/avatar/scene`: cangur din forme, cele 10 reglaje și 4 alegeri, rotire cu degetul, `?edit=1` pentru reglaje, PNG 256×256 la cerere. Încercată doar în browser pe PC; nu e legată de aplicație, de magazin sau de baza de date |
| Constante | `app/src/constants/kangaroo.ts` | `FUR_LOOKS`, `OUTFIT_LOOKS`, `HAT_LOOKS`, `GLASSES_LOOKS`, `ACCESSORY_LOOKS` |
| Ecrane | `avatar.tsx`, `shop.tsx` | personalizare, magazin, link către itemii blocați |

De ce arată slab (verificat în cod):

- **Toți cangurii au aceeași față.** Diferă doar culoarea blăniței. Nu există niciun reglaj de trăsături.
- **Pălăriile, ochelarii și obiectele sunt emoji** (`data.emoji` în catalog). Un emoji arată altfel pe Android, pe iPhone și în browser, nu poate sta sub urechi sau peste bot și nu se scalează ca restul desenului.
- **Pozițiile sunt puse de mână pe fiecare lucru:** `kangaroo.tsx` are coordonate separate pentru minge (`accessory.emoji === '🏀'`). Fiecare lucru nou cere cod nou în desen.
- **`users.avatar_image_url` e rezervat, dar nimic nu-l produce.** Componenta îl arată dacă există: din cele 8 fișiere care folosesc `KangarooAvatar`, 6 îi dau deja `imageUrl`; `login.tsx` și `shop.tsx` nu.
- Nu există animații sau stări.

## 3. Arhitectura propusă `[PROPUS]`

### 3.1 Schema

```
selfie (opțional, cu acord) ─► măsurători pe față ─┐
reglaje de mână (mereu) ───────────────────────────┼─► trăsături ─┐
magazin ─────────────────────────────► ce poartă ──┘              │
                                                                  ▼
                                                   avatar_config v2 (JSON)
                                                                  │
                         ┌────────────────────────────────────────┤
                         ▼                                        ▼
            scena 3D (editor, profil)                 instantaneu PNG (liste)
            three.js într-un WebView                  salvat în avatar_image_url
```

Un singur model, trei intrări. Selfie-ul nu produce o imagine și nu produce un model nou: produce valori pentru aceleași reglaje pe care le are editorul.

### 3.2 De ce parametric și nu generat

| | Parametric (propus) | Generat (selfie → imagine → model 3D) |
|---|---|---|
| Personalizare completă | da, fiecare trăsătură e un reglaj | nu, modelul iese cum iese |
| Poartă lucrurile din magazin | da, același model pentru toți | nu, fiecare model are altă formă |
| Timp | sub o secundă | zeci de secunde pe GPU, de persoană |
| Cost | zero | GPU sau API la fiecare om |
| Unde ajunge poza | măsurată și aruncată | intră într-un model generativ |
| Asemănare | de caricatură: proporții, ochi, păr | mai mare, dar inegală |
| Același rezultat a doua oară | da | nu |

Varianta generată rămâne cel mult pentru un „portret de afiș” (L3), nu pentru avatarul din aplicație.

### 3.3 Trăsăturile

Zece numere și patru alegeri. Fiecare număr are cinci trepte, de la −2 la +2; 0 e cangurul standard.

| Trăsătură | Ce se măsoară pe față | Ce schimbă la cangur | Din selfie |
|---|---|---|---|
| `face_width` | lățimea feței față de înălțime | lățimea capului | da |
| `jaw` | lățimea maxilarului față de pomeți | cât de plini sunt obrajii | da |
| `chin` | lungimea treimii de jos a feței | lungimea botului | da |
| `eye_size` | deschiderea ochiului față de distanța dintre ochi | mărimea ochilor | da |
| `eye_spacing` | distanța dintre ochi față de lățimea feței | cât de depărtați sunt ochii | da |
| `eye_tilt` | colțul exterior față de cel interior | înclinarea ochilor | da |
| `brow` | grosimea sprâncenelor | smocul de deasupra ochilor | da |
| `nose` | lățimea nasului | lățimea nasului de pe bot | da |
| `mouth` | lățimea gurii față de lățimea feței | lățimea gurii | da |
| `ear_size` | — | mărimea urechilor | nu, doar de mână |
| `hair_color` | culoarea medie a părului, adusă la o paletă de 10 | culoarea smocului dintre urechi | da |
| `eye_color` | culoarea irisului, adusă la o paletă de 6 | culoarea ochilor | da |
| `hair_style` | — | forma smocului: fără, scurt, mediu, lung, creț, prins | nu, omul alege |
| `facial_hair` | — | blană pe bărbie: fără, scurtă, barbă, mustață | nu, omul alege |

Ce **nu** se ia din selfie, intenționat:

- **Culoarea pielii.** Blănița rămâne o alegere din magazin. Altfel am transforma originea unui om în culoarea unui animal.
- **Vârsta, genul, emoția.** Aceeași regulă ca I3 și I4 din `00-arhitectura.md`.
- **Ochelarii și barba.** Omul le spune cu două atingeri. E mai simplu decât un model în plus și e „declarat, nu dedus”.

### 3.4 Selfie → trăsături

1. Ecranul de acord (§4, regulile 8–14), înainte să se deschidă camera.
2. O poză, cu o singură față. Zero fețe sau mai multe: refuz, cu motiv.
3. Un detector de repere faciale dă punctele feței; din ele se calculează cele nouă rapoarte, iar din pixeli culoarea părului și a ochilor.
4. Rapoartele se aduc pe trepte de la −2 la +2 și se exagerează puțin, ca la caricatură. Un cangur „aproape standard” nu seamănă cu nimeni.
5. Ecranul „Așa te-am citit”: cangurul, cu toate reglajele deschise. Omul schimbă ce vrea, alege părul, barba, ochelarii și apasă „Salvează”.
6. Poza se aruncă. Rămân doar treptele.

Unde rulează măsurarea:

| | Pe server, în memorie | Pe mașina de clipuri (GPU) | Pe telefon |
|---|---|---|---|
| Cum | poza urcă la server, e măsurată cu MediaPipe Face Landmarker în Python și nu se scrie pe disc | serverul trimite poza mai departe, la un serviciu mic de pe mașina de clipuri, care întoarce aceleași trepte | același model, în WebView, prin WebAssembly |
| Ce spune ecranul de acord | „poza ajunge la serverul nostru, e măsurată și ștearsă pe loc” | „poza ajunge la serverul nostru și la o mașină închiriată, e măsurată și ștearsă pe loc” | „poza nu pleacă din telefon” |
| Efort | mic | mediu: un serviciu în plus pe mașină, legătură criptată | mai mare; `[DE VERIFICAT]` în Expo Go pe Android și iPhone |
| Depinde de | serverul aplicației | mașina de clipuri să fie pornită | nimic |
| Când | L1 | L1, dacă mașina e pornită oricum | L2 |

Textul de pe ecranul de acord trebuie să descrie calea care rulează de fapt.

**Loc pentru mașina de clipuri** (cerut de Rava). Măsurarea stă în spatele unei singure funcții din server, aleasă cu `MISIUNI_FACE_MODE` = `mock` | `local` | `gpu`, la fel ca `MISIUNI_AI_MODE` din `server/ai.py`. Aplicația, endpointul `/traits/from-selfie` și forma răspunsului nu se schimbă între variante, deci se poate începe cu `local` și trece pe `gpu` fără cod nou în aplicație.

Ce cere varianta `gpu`:

- **Un serviciu separat de coada de clipuri.** Un clip ține zeci de secunde; un selfie nu poate aștepta după el.
- **Poza nu se scrie pe discul mașinii** și nu apare în loguri (regula 10 se aplică și acolo).
- **Rezervă:** când mașina e oprită, serverul trece singur pe `local`. Azi mașina nu există (`06-clipuri.md` §7.2), iar P3 propune clipul live pe un serviciu găzduit; în acel caz la demo nu e nicio mașină de clipuri.
- **Reperele feței nu au nevoie de GPU**: modelul e mic și merge pe procesor. Mașina de clipuri aduce ceva doar dacă acolo rulează un model mai greu, de exemplu unul care vede imagini și citește ce nu dau reperele (tunsoarea, barba, ochelarii). `[DE VERIFICAT]` ce model și cât durează.
- **Dacă se vrea mai mult decât trepte** (de exemplu o textură generată pentru față), răspunsul poate primi un câmp în plus, dar §3.2 și regula 10 trebuie rediscutate întâi.

`[DE VERIFICAT]` Pachetul `mediapipe` 1.3.0 apare în indexul pip pentru Python 3.14, versiunea de pe laptop. Nu l-am instalat și nu l-am rulat, deci nici API-ul, nici viteza nu sunt confirmate.

### 3.5 Scena 3D și instantaneele

- **Scena** e o pagină a serverului (`/avatar/scene`), cu three.js, pusă în aplicație într-un WebView. La fel e făcută harta orașului, deci WebGL în WebView merge deja în aplicație. Aceeași pagină merge și în frontend-ul simplu din `00-arhitectura.md` §8.1.
- **three.js stă pe server, nu pe un CDN.** Wi-Fi-ul sălii e un risc din `00` §10.
- **O singură scenă vie pe ecran:** în editor și în profil. Nouă ecrane cu liste nu pot ține câte un WebView pe rând.
- **În liste se vede un instantaneu.** La „Salvează”, scena se desenează o dată la 256×256, iar PNG-ul urcă la server și ajunge în `users.avatar_image_url`. `KangarooAvatar` arată deja imaginea când există, deci listele nu se schimbă.
- **Magazinul și ecranul de intrare** arată cangurul înainte să existe un instantaneu (probă înainte de cumpărare, alegerea blăniței). Acolo e nevoie de scena vie sau de desenul plat.
- **Rezervă:** fără instantaneu, rămâne desenul plat de azi.

Modelul, două căi cu aceleași date:

| | (a) Din forme, în cod | (b) Sculptat, cu forme de amestec |
|---|---|---|
| Ce e | cap, bot, urechi, ochi, corp din sfere și capsule, cu material de jucărie și contur | un fișier GLB făcut în Blender, cu câte o formă pentru fiecare trăsătură |
| Cine îl face | se scrie în cod, fără asset-uri | cineva care știe Blender |
| Cum arată | stilizat, ca o jucărie de vinil | mai fin |
| Când | acum | după hackathon |

`avatar_config` e același pentru amândouă, deci trecerea de la (a) la (b) nu atinge datele, magazinul sau ecranele.

### 3.6 Lucrurile din magazin

Un emoji nu se poate pune pe un cap 3D. Fiecare lucru devine o piesă de geometrie prinsă într-un loc fix al modelului (cap, ochi, gât, spate, mână) sau o culoare a corpului.

Catalogul de pornire, 17 lucruri în loc de 27:

| Categorie | Lucruri |
|---|---|
| Blănițe | cele 4 gratuite + 4 plătite, neschimbate |
| Haine | tricou, hanorac, tricou de echipă |
| Pălării | șapcă, joben, coroană |
| Ochelari | rotunzi, de soare |
| Obiecte | fular, medalie, rucsac |

Un lucru cu marca unui partener (șapca sponsorului) e aceeași piesă cu altă textură. Leagă magazinul de raportul partenerului — vezi `05-marketplace.md`, itemul 9.

### 3.7 Date și API

`users.avatar_config`, versiunea 2 (versiunea 1 se citește în continuare și se completează cu trăsături 0):

```json
{
  "v": 2,
  "fur": "rust",
  "traits": {
    "face_width": 1, "jaw": 0, "chin": -1, "eye_size": 1, "eye_spacing": 0,
    "eye_tilt": 1, "brow": 2, "nose": 0, "mouth": 1, "ear_size": 0,
    "hair_color": "brown_dark", "eye_color": "green",
    "hair_style": "short", "facial_hair": "none"
  },
  "wear": { "outfit": "hoodie", "hat": null, "glasses": "round", "accessory": "scarf" },
  "traits_source": "selfie",
  "traits_consent_at": "2026-12-12T18:30:00Z"
}
```

```
GET    /api/avatar/{user_id}                      + traits, traits_source
POST   /api/avatar/{user_id}/traits               {traits, source} → salvează
POST   /api/avatar/{user_id}/traits/from-selfie   poză + consent=true → {traits}, fără să salveze
DELETE /api/avatar/{user_id}/traits               trăsături la 0, instantaneu șters
POST   /api/avatar/{user_id}/snapshot             PNG → avatar_image_url
GET    /avatar/scene                              pagina 3D (editare, vizualizare, planșă de test)
```

## 4. Reguli

Regulile de azi, neschimbate:

1. Blănițele de bază sunt gratuite și nu se trec în `user_items`.
2. Un lucru se cumpără o singură dată. A doua încercare întoarce `already_owned`.
3. Cumpărarea pune lucrul imediat pe cangur.
4. Un singur lucru per categorie.
5. Nu poți echipa un lucru pe care nu îl ai, cu excepția celor gratuite.
6. `avatar_image_url` are prioritate față de desen: dacă există, componenta arată imaginea.
7. Lucrurile sunt doar cosmetice. Nu schimbă punctele, misiunile sau clasamentul.

Reguli noi `[PROPUS]`:

8. Selfie-ul e opțional. „Îl fac de mână” stă lângă „Fă un selfie”, la fel de vizibil. Nimic din aplicație nu depinde de selfie.
9. Camera nu se deschide înainte de acord. Ecranul de acord spune ce se măsoară, ce se păstrează (treptele), ce nu se păstrează (poza), cine vede cangurul și cum se șterge totul.
10. Poza nu se scrie pe disc și nu apare în loguri. Nu se păstrează reperele feței și nimic altceva din care s-ar putea reface fața.
11. Din selfie nu se deduc vârsta, genul, originea sau emoția.
12. Trăsăturile se pot schimba de mână oricând și se pot șterge cu o atingere și o confirmare. Ștergerea aduce cangurul standard și șterge instantaneul.
13. O singură față în poză. Fața altcuiva nu se poate verifica; de aceea cangurul e o caricatură, nu un portret, și se șterge la cerere.
14. Selfie-ul e doar pentru conturile de 16 ani sau mai mult; sub această vârstă rămân reglajele de mână. `[DE VERIFICAT]` cu un jurist, împreună cu întrebarea dacă măsurarea feței fără scop de identificare e dată biometrică.

## 5. Ce lipsește

În ordinea de construcție.

| # | Ce | Gata când |
|---|---|---|
| 1 | **Scena 3D** — cangurul din forme, pagina `/avatar/scene`, rotire cu degetul | se vede și se rotește pe Android, pe iPhone (Expo Go) și în browser |
| 2 | **Trăsăturile ca reglaje** — cele 10 numere și cele 4 alegeri | fiecare reglaj schimbă vizibil capul la −2 și la +2; planșa cu extremele nu are forme care se străpung |
| 3 | **Instantaneul** — PNG la „Salvează”, pus în `avatar_image_url` | prietenii, clasamentul, grupurile și antetul arată cangurul nou fără cod nou în ele |
| 4 | **Lucrurile ca geometrie** — cele 17 din §3.6 | planșa „fiecare lucru pe capul cel mai mic și pe cel mai mare” arată acceptabil |
| 5 | **Acordul și măsurarea** — ecranul de acord, selfie → trăsături pe server, în memorie | un selfie dă trăsături în sub 2 secunde; după cerere, în folderul de date nu a apărut niciun fișier; zero sau două fețe sunt refuzate cu motiv |
| 6 | **„Așa te-am citit” și ștergerea** | omul schimbă un reglaj înainte de salvare; ștergerea aduce cangurul standard și șterge instantaneul |
| 7 | **Testul de asemănare** | 5 oameni: fiecare își găsește cangurul printre cei 5 în cel puțin 4 cazuri. Dacă pică, se exagerează treptele, nu se adaugă un model |
| 8 | **Măsurarea pe telefon** — același detector în WebView | poza nu mai pleacă din telefon; ecranul de acord e schimbat |
| 9 | **Animații** — stat pe loc, salt la primirea punctelor | o animație simplă, doar în scena vie |

## 6. Decizii deschise

**Răspuns (Daniel, cu Rava):** mergem pe arhitectura din §3 și construcția începe în prototip, cu scena 3D (itemul 1 din §5).

| Întrebare | De ce contează | Cui |
|---|---|---|
| Cangurul 3D intră în build-ul de hackathon sau rămâne în prototip? | depinde de statutul prototipului, vezi `10-analiza-si-propuneri.md`, P1 | Daniel |
| Modelul: din forme (a) sau sculptat (b)? | (b) cere cineva care știe Blender | Vlad |
| Unde rulează măsurarea la demo: pe server, pe mașina de clipuri sau pe telefon? | schimbă textul ecranului de acord și de ce depinde selfie-ul | Daniel, cu Rava |
| Ce rulează pe mașina de clipuri pentru cangur: doar măsurarea sau și ceva generat? | reperele nu au nevoie de GPU; ceva generat schimbă §3.2 și regula 10 | Rava |
| Selfie pentru cei sub 16 ani? | acord și date sensibile | Daniel, cu un jurist |
| Catalogul scade la 17 lucruri? | fiecare lucru devine o piesă 3D | Vlad |
| Mascota se numește KANG sau NIBIRU? | numele echipei și numele festivalului nu sunt același lucru | Daniel |
| Desenul plat rămâne ca rezervă? | unde nu merge WebView-ul sau lipsește instantaneul | Vlad |

## 7. Scop la hackathon

Cangurul 3D nu intră în cele 24 de ore: calendarele din `00` §9 și `09` §5 sunt pline cu clipurile și cu harta. Se construiește în prototip. Dacă se vede la demo, se vede din prototip, în funcție de decizia P1 din `10-analiza-si-propuneri.md`.

Ordinea în prototip:

- **Întâi:** scena 3D din forme, reglajele, instantaneul, cele 17 lucruri (itemii 1–4 din §5).
- **Apoi:** acordul și selfie → trăsături pe server (itemii 5–7).
- **Mai târziu:** măsurarea pe telefon, animații, modelul sculptat.
- **Nu se construiește:** un model 3D generat pentru fiecare om, recunoaștere facială, păstrarea pozelor.

Pe scenă nu e un al treilea moment (I1 și cele 4 minute rămân cum sunt). E un răspuns bun la Q&A și întărește pista falsă din `02-harta-si-reveal.md`: fiecare fan are un cangur, deci nimeni nu se așteaptă la bufniță.

## 8. Jurnal de implementare

| Data | Commit | Funcție | Ce s-a schimbat | Ce a rămas | Conversația sursă |
|---|---|---|---|---|---|
| — | — | catalog + config | — | — | pasul 7 |
| — | — | cumpărare + echipare | — | — | pasul 7 |
| — | — | desenul plat al cangurului | — | — | pasul 7 |
| — | — | arhitectura 3D + selfie | doar docul; propunere | tot ce e în §5 | cererea lui Daniel |
| — | — | scena 3D (itemul 1 și partea de scenă din 2) | `/avatar/scene` cu three.js 0.187 servit local; reglajele schimbă capul la −2 și la +2; instantaneu PNG din pagină | de încercat pe Android și iPhone; cangurul seamănă încă a iepure la urechi mari; părul lung arată ca niște urechi căzute; pagina nu e pusă în aplicație; serverul nu păstrează `traits` | „da” la întrebări |
| — | — | măsurarea pe mașina de clipuri | doar docul: a treia variantă în §3.4 și comutatorul `MISIUNI_FACE_MODE` | ce model rulează acolo | mesajul lui Rava |
