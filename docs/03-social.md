# 03 · Social — prieteni, clasament, grupuri

> **Stare:** merge în demo.
> **Demo:** L1 (clasamentul se mișcă la pasul cu standul)
> **Proprietar:** _de completat_
> **Cod:** `server/social.py`, `server/groups.py`, `server/db.py`
> **Ecrane:** `app/src/app/(fan)/friends.tsx`, `app/src/app/friend-scan.tsx`, `app/src/app/group-new.tsx`, `app/src/app/group/[id].tsx`

## 1. Ce face

Fiecare cont are un cod de șase caractere. Prietenii se adaugă scriind codul, scanând QR-ul sau alegând o poză cu codul. O cerere stă `pending` până o acceptă cel care a primit-o. În fila „Prieteni” vezi prietenii și clasamentul între voi.

Pentru o misiune se poate face un grup. Membrii intră cu codul grupului sau sunt adăugați de organizator. Când toți au făcut misiunea, fiecare primește bonusul o singură dată.

## 2. Stare azi

| Componentă | Unde | Ce face |
|---|---|---|
| Prieteni | `server/social.py` | `GET /api/social/overview`, `POST /request`, `POST /accept`, `POST /decline`, `DELETE /friends/{friend_id}`, `GET /qr.png` |
| Codul de prieten | `server/db.py` | 6 caractere, fără `0/O` și `1/I`, ca să poată fi citit cu voce tare |
| Clasamentul | `server/social.py` | prietenii acceptați plus eu, sortați după puncte, cu `rank` și `is_me` |
| Grupuri | `server/groups.py` | `GET/POST /api/groups`, `POST /join`, `POST /{id}/invite`, `POST /{id}/leave`, `DELETE /{id}`, `GET /{id}` |
| Date | `server/db.py` | `friendships`, `mission_groups`, `mission_group_members` (`bonus_points`, `bonus_paid`) |
| App | `friends.tsx`, `friend-scan.tsx`, `group-new.tsx`, `group/[id].tsx` | cod, QR, cereri, clasament, grupuri |

Ce e simulat sau demo-only:

- Codurile sunt scurte și nu sunt secrete: cine are codul poate trimite cerere sau intra în grup.
- „Un singur grup deschis pe misiune” și „bonusul se dă o dată” sunt verificate în cod, nu printr-o constrângere atomică în bază.
- Nu există blocare sau raportare a unui utilizator.

## 3. Reguli

1. O singură relație per pereche, în ordinea în care a fost trimisă cererea. `UNIQUE (requester_id, addressee_id)`.
2. O cerere `pending` devine `accepted` când o acceptă cel care a primit-o.
3. Dacă amândoi își trimit cerere, a doua o acceptă automat.
4. Refuzul șterge cererea `pending`; scoaterea unui prieten șterge relația acceptată.
5. Clasamentul conține doar prietenii acceptați plus utilizatorul curent.
6. Un grup are minim 2 membri și maxim 8 (`MAX_MEMBERS = 8`).
7. Un om poate fi într-un singur grup deschis pentru o misiune, ca bonusul să nu se ia de mai multe ori.
8. Bonusul este fix pe misiune, ales de partener (`group_bonus_percent`, între 10 și 50). Fanul nu îl poate schimba.
9. Bonusul se dă o singură dată fiecărui membru, când toți membrii au completat misiunea. `bonus_paid` marchează plata.
10. Organizatorul poate invita doar prietenii lui.

## 4. Ce lipsește

| # | Ce | Gata când |
|---|---|---|
| 1 | **Feed de activitate** — „X a aprins un punct”, „Y a terminat misiunea” | feed-ul arată doar fapte reale, fără date inventate (I10) |
| 2 | **Clasament pe oraș sau global** — acum doar între prieteni | un clasament pe oraș se vede în app și pe ecranul mare |
| 3 | **Clasament de grup** — acum doar progresul grupului | grupurile se văd ordonate după puncte |
| 4 | **Notificări** — cerere nouă, bonus primit, prieten care te-a depășit | notificarea ajunge fără să deschizi fila |
| 5 | **Blocare și raportare** — README o notează ca lipsă | un om blocat nu mai poate trimite cereri |
| 6 | **Constrângeri atomice** — mută „un grup deschis” și „bonus o dată” în schemă, cu teste de concurență | două cereri simultane nu pot lua bonusul de două ori |
| 7 | **Coduri de festival** — mai lungi, cu expirare și aprobare | un cod expirat nu mai intră |
| 8 | **Profil public de prieten** — istoric de misiuni, nu doar puncte | se vede ce a făcut, fără date private |
| 9 | **Confidențialitate** — cine vede lista mea de prieteni | există o setare, nu doar implicitul |

## 5. Decizii deschise

| Întrebare | De ce contează | Cui |
|---|---|---|
| Feed-ul intră în demo? | e altceva decât peretele de clipuri | Daniel |
| Clasament global sau doar prieteni? | la festival, globalul poate descuraja | Daniel |
| Maxim 8 membri e potrivit? | grupul mare nu mai e „grup” | Vlad |
| Bonusul rămâne 10–50% sau se fixează la 20%? | claritate pentru partener | Daniel |
| Clasamentul folosește punctele curente sau totalul câștigat? | cumpărăturile te coboară în clasament — vezi `05-marketplace.md` | Daniel |

## 6. Scop la hackathon

- **L1:** ce există deja — prieteni, clasament, grupuri, bonus.
- **L2:** feed, notificări, constrângeri atomice.
- **L3:** clasament global, profil public.
- **Nu se construiește:** moderare, blocare reală, aprobare de coduri.

## 7. Jurnal de implementare

| Data | Commit | Funcție | Ce s-a schimbat | Ce a rămas | Conversația sursă |
|---|---|---|---|---|---|
| — | — | cod de prieten | — | — | pasul 6 |
| — | — | cereri | — | — | pasul 6 |
| — | — | clasament | — | — | pasul 6 |
| — | — | grupuri + bonus | — | — | pasul 6 |
| — | — | feed | — | — | — |
| — | — | notificări | — | — | — |
