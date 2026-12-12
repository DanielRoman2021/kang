# 08 · Demo și pitch — 4 minute + 3 minute Q&A

> **Stare:** nou — scriptul există, repetiția nu.
> **Demo:** tot
> **Proprietar:** Vlad (prezintă), Mihai (tehnic), Daniel (cronometru și Q&A)
> **De citit înainte de scenă:** §6 (replicile de ținut minte) și §8 (runbook-ul)

## 1. Ce e

Un demo cu două momente independente și o trecere temporală între ele. Nu se leagă narativ: harta e înainte de festival, clipurile sunt după. Sunt două module, un app.

- **Deschiderea (0:00–0:20):** o frază despre artist și direcție.
- **Momentul 1 (0:20–1:40):** harta orașului: cangurul care se dovedește bufniță.
- **Momentul 2 (1:50–3:40):** comentariu → judecător → clip de 5 secunde.
- **Închiderea (3:40–4:00):** ce e produsul și cine plătește.
- **Q&A (4:00–7:00).**

## 2. Reguli

1. Cele două momente nu se leagă narativ în pitch. Trecerea e temporală (I1).
2. Nimic din demo nu depinde de un login pe scenă (I8).
3. Datele simulate se etichetează ca simulate. Nicio cifră de tracțiune inventată (I10).
4. Dacă ceva pică, nu te scuzi: povestești ce s-ar fi întâmplat.
5. Nu explici trucul (cangur → bufniță). Publicul trebuie să le vadă singur. Dacă îl explici, moare.
6. Nu spui „prototip”. Spui „modul” sau „campanie”.

## 3. Scriptul de 4 minute

### 0:00–0:20 · Deschiderea

**Ecran:** slide cu KANG, fără demo încă.

> „Artistul nu scrie prompturi. Își încarcă lumea o dată — piesa, imaginile, regulile — iar lumea aceea răspunde la fiecare comentariu.”

> „Misiunea mea preferată nu se întâmplă la festival. Se întâmplă cu 11 zile înainte.”

### 0:20–1:20 · Harta

**Ecran:** `/city` pe ecranul mare, punctele aprinzându-se.

> „Puncte aparent random. Oamenii se check-in, fac poze, ca la orice misiune. Nu știu ce desenează.”

> „Când ultimul punct s-a aprins, a pornit numărătoarea.”

**Tehnic:** simularea pornește din `/city/control`; bara se umple; countdown 10..1; la zero, liniile pornesc și se opresc pe cangur.

### 1:20–1:40 · Reveal-ul

**Ecran:** liniile s-au oprit pe un cangur. Pauză. Apoi ultimele linii se închid, pozele umplu forma, ochii se aprind ultimii.

> „Nu aveți cum să vă dați seama ce simbol e înainte să se unească. Vedeți un cangur, nu?”

**Publicul:** „Da.”

> *(pauză 1s, deadpan)* „Că eu nu.”

**Ultimele linii se închid. Ochii se aprind. 3 secunde de tăcere. Nu atingi nimic.**

> „Prima misiune de artist. O bufniță. App-ul se numește KANG.”

> „Orașul a desenat o bufniță din pozele voastre.”

> „Un label poate rula asta pentru orice artist. 11 zile, un oraș, un simbol.”

### 1:40–1:50 · Trecerea

> „Asta e înainte de festival. După festival, rămân comentariile.”

### 1:50–2:30 · Comentariul și judecătorul

**Ecran:** pagina piesei, comentariul juratului, canvas-ul apare instant ca stare de încărcare.

> „AI-ul nu face video din orice. Alege ce merită, apoi face video.”

> „Uite ce a respins.” *(arăți comentariul respins — 5 secunde, apoi treci mai departe)*

> „Nu facem un clip pentru fiecare comentariu. Facem un clip pentru fiecare comentariu care merită.”

> „5 secunde e unitatea de conținut. Se vede în buclă.”

### 2:30–3:10 · Direcția artistică

**Ecran:** Artist Bible, moodboard-ul, referințele, starea și obiectul.

> „«În stilul lui X» e o compresie cu pierderi; pixelii din moodboard nu sunt.”

> „Artistul nu scrie prompturi. Dă direcția o dată: text, imagini, video, audio.”

> „Comentariul decide ce se întâmplă. Starea decide cum e filmat. Obiectul decide ce e în cadru.”

### 3:10–3:40 · Clipul live și peretele

**Ecran:** clipul început în fundal apare; peretele cu povești.

> „Cât vorbim, AI-ul lucrează la ultima.”

> „Și aceasta e a voastră.”

> „Artistul aprobă. Exportă. Gata.”

### 3:40–4:00 · Închiderea

> „Nu distribuim muzică. Transformăm audiența unei piese în conținut care arată ca piesa.”

> „Două module, un app.”

> „Un artist, un simbol, un oraș. Și 100 de comentarii, 10 clipuri.”

> „Dacă pică GPU-ul, comutăm pe hosted în 30 de secunde. Douăzeci de cenți pe hosted, doi pe GPU-ul nostru."

## 4. Q&A de 3 minute

| Întrebare | Răspuns |
|---|---|
| Ați rulat misiunea real? | „Am simulat datele pentru demo; campania e gata de rulat.” |
| De ce o bufniță? | „Unii dintre voi știu.” *(zâmbet, nimic altceva)* |
| Cum ați făcut cangurul? | „Același set de puncte, două forme. Trucul e în ordinea liniilor.” |
| Cum se leagă harta cu clipurile? | „Nu se leagă. Sunt două module: înainte și după festival.” |
| De ce nu Sora / Veo? | „Costă mai mult pe clip și nu știu cine e artistul.” |
| Cum controlați calitatea? | „Artistul dă direcția o dată. Modelul o aplică la fiecare comentariu.” |
| Ce faceți cu comentariile rele? | „Le respinge judecătorul, cu motivul afișat. Textul brut nu ajunge niciodată pe ecran.” |
| Cine răspunde pentru comentariile riscante? | „Judge-ul le oprește; un operator on-call, supervizat, le vede. În demo rulează doar judge-ul.” |
| GDPR / AI Act? | „Comentarii text, personaje sintetice, etichetă «AI generated», fără fețe reale.” |
| Cât costă un clip? | „Aproximativ doi cenți pe GPU-ul nostru, douăzeci pe hosted (LTX ieftin).” |
| De ce 5 secunde? | „La 96 bpm sunt exact 2 măsuri. Se vede în buclă.” |
| Cum scalați la 10.000 de clipuri? | „Stilul se antrenează o dată per artist și se refolosește. Coada și workerii sunt separați.” |
| Ce faceți dacă artistul nu are imagini? | „Wizard-ul de 5 întrebări construiește Artist Bible; referințele sunt opționale.” |
| De ce nu un prompt bun direct? | „«În stilul lui X» e o compresie cu pierderi; pixelii din moodboard nu sunt.” |
| Cum câștigați bani? | „Sponsorul plătește pe vizită verificată; festivalul poate lua licență; artistul plătește pentru clipuri.” |
| Ce e diferit de GooseChase? | „Acolo misiunea e chestionar. Aici dovada e verificată, iar comentariul devine clip.” |
| YouTube / TikTok? | „Share sheet și deep link acum; upload prin API e următorul pas, nu promisiunea demo-ului.” |
| Merge offline? | „Lista și harta se cache-uiesc, dovezile stau în coadă și pleacă la revenirea netului.” |

## 5. Anexă — varianta de 3 minute din documentul HACKSTAGE

Documentul HACKSTAGE are 7 pași. Dacă timpul se scurtează, se taie în ordinea de mai jos.

| Timp | Ce se vede |
|---|---|
| 0:00–0:20 | Notița despre premiile care nu-ți plac, spusă de Vlad: „Am făcut din asta un joc.” |
| 0:20–0:40 | Misiunea de poveste: un jurat spune o amintire, Mihai o scrie, clipul lui începe. |
| 0:40–1:20 | Misiune la un „stand” din sală: poză, acordul colegului, puncte și „suc” pe ecran; clasamentul se mișcă. |
| 1:20–1:55 | Partenerul: o misiune dintr-o propoziție apare pe hartă; raportul arată câți au ajuns și cât costă. Modelul de business se vede aici, fără slide. |
| 1:55–2:10 | Numele artistului aprins pe harta Bucureștiului și clasamentul orașelor. |
| 2:10–2:40 | Peretele piesei: 8 povești + a juratului în mijloc. |
| 2:40–3:00 | Modelul de business și încheierea. |

**Replici din varianta veche, încă valabile:**

- „Toate sunt tipuri de misiune pe același motor. O misiune nouă costă puțin.”
- „Nouă propoziții de la nouă oameni arată ca o comunitate. Aceeași propoziție scrisă de nouă ori arată ca o mașină.”

**Tăieri, în ordine:** pasul 5 (numele artistului pe hartă), apoi misiunea din propoziție de la pasul 4. Raportul rămâne. Modul avion intră doar dacă merge la toate repetițiile.

## 6. Replici de ținut minte

- „Artistul nu scrie prompturi. Își încarcă lumea o dată.”
- „«În stilul lui X» e o compresie cu pierderi; pixelii din moodboard nu sunt.”
- „Nu facem un clip pentru fiecare comentariu. Facem un clip pentru fiecare comentariu care merită.”
- „Comentariul decide ce se întâmplă. Starea decide cum e filmat. Obiectul decide ce e în cadru.”
- „Nu distribuim muzică. Transformăm audiența unei piese în conținut care arată ca piesa.”
- „Două module, un app.”
- „Dacă pică GPU-ul, comutăm pe hosted în 30 de secunde.”

## 7. Ce NU spui

- Nu explica trucul (cangur → bufniță).
- Nu spune „prototip”. Spune „modul” sau „campanie”.
- Nu spune „vrem să facem un Spotify”. Spune „un workspace pentru o piesă”.
- Nu promite upload real pe YouTube / TikTok în demo.
- Nu inventa cifre de tracțiune.
- Nu spune „AI magic” sau „AI face totul”. AI-ul alege și compune; artistul decide.

## 8. Runbook tehnic

| Moment | Ce se face |
|---|---|
| T-60 | Pornește 5090-ul, worker-ul și coada. Deschide `/city`, `/city/control`, pagina piesei și peretele. |
| T-30 | Generează cele 3 clipuri de rezervă. Verifică fișierele. Testează proiectorul și telefonul. |
| T-15 | Trimite un comentariu de test. Verifică verdictul, keyframe-ul și clipul. |
| T-10 | Rulează reveal-ul o dată; verifică trecerea cangur → bufniță și durata pauzei. |
| T-5 | Notificări oprite, fullscreen, cronometru pornit, apă lângă scenă. |
| T-0 | Pornește simularea hărții. |

Fallback-uri:

| Dacă pică | Ce faci |
|---|---|
| GPU-ul | Comută pe hosted; clipul juratului se face prin API. |
| Internetul | Rulează peretele cu clipurile pre-generate. |
| Judge-ul | Fallback determinist local, același contract JSON. |
| Reveal-ul hărții | Rulează video-ul înregistrat; spune că e aceeași animație. |
| Proiectorul | Arată pe laptop; spune ce s-ar fi văzut. |
| Telefonul | Comentariul se scrie din laptop; nu depinde de login. |

Roluri: Vlad prezintă, Mihai ține tehnica, Daniel cronometrează și acoperă Q&A.

## 9. Ce lipsește

| # | Ce | Gata când |
|---|---|---|
| 1 | Script cuvânt cu cuvânt și repetiție | o rulare completă în 4:00 ± 10s |
| 2 | Cele 3 clipuri pre-generate | fișierele sunt pe disc și se văd în wall |
| 3 | Un clip live testat cap-coadă | de la comentariu la fișier în sub 60s |
| 4 | Cronometru și teleprompter | Vlad vede timpul fără să întoarcă capul |
| 5 | Video de rezervă | dacă tot pică, se rulează un clip înregistrat |
| 6 | Repetiție de Q&A | 18 întrebări, răspunsuri de o frază |
| 7 | Împărțirea rolurilor | fiecare știe ce face la fiecare semnal |
| 8 | Fără login pe scenă | demo-ul pornește dintr-o sesiune deja deschisă |

## 10. Jurnal de implementare

| Data | Commit | Ce s-a schimbat | Ce a rămas | Conversația sursă |
|---|---|---|---|---|
| — | — | script 4 min | — | — |
| — | — | Q&A | — | — |
| — | — | repetiție | — | — |
| — | — | rezerve | — | — |
