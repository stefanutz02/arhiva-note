<div align="center">

# Arhiva Note

**Catalogul tău personal: note, absențe, orar, teme și rapoarte PDF, totul local, pe calculatorul tău.**

Aplicație desktop-web pentru elevi și părinți · Fără cont · Fără cloud · Creată de [Stefan Vasilescu](https://stefanvasilescu.com)

[![Node.js](https://img.shields.io/badge/Node.js-18+-5FA04E?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-5-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Express](https://img.shields.io/badge/Express-4-000000?style=flat-square&logo=express)](https://expressjs.com/)
[![SQLite](https://img.shields.io/badge/SQLite-local-003B57?style=flat-square&logo=sqlite&logoColor=white)](https://www.sqlite.org/)
[![Release](https://img.shields.io/github/v/release/stefanutz02/arhiva-note?style=flat-square&color=1f2de6)](https://github.com/stefanutz02/arhiva-note/releases/latest)
[![Licență: PolyForm Noncommercial](https://img.shields.io/badge/Licen%C8%9B%C4%83-PolyForm_Noncommercial_1.0-EF9421?style=flat-square)](#licență)

<br />

<img src="docs/screenshots/cover.webp" alt="Dashboard-ul unei clase în Arhiva Note, împărțit între tema întunecată și tema luminoasă" width="100%" />

</div>

---

## Prezentare

**Arhiva Note** ține evidența situației școlare a unui elev, an de an: note, absențe, medii, orar, structura anului școlar, teme, proiecte și lecții. Din datele introduse calculează automat mediile, câte note mai sunt necesare, riscul de a fi ascultat la fiecare materie și o predicție a mediei finale. La final de an generează rapoarte PDF gata de printat.

Aplicația rulează **100% local**. Nu are cont, nu are server extern și nu trimite date nicăieri. Totul stă într-un singur fișier SQLite (`data/archive.db`) pe care îl poți copia, salva sau muta oricând.

Am construit-o pentru mine, ca să nu mai țin evidența notelor în foi de calcul și ca să știu mereu, pe fiecare materie, unde stau și de ce mai am nevoie.

Interfața are un stil de **caiet de matematică și pix**: hârtie gri-rece cu un caroiaj discret, carduri albe, cerneală cobalt pentru accent și roșu doar acolo unde contează (note sub 5 și absențe nemotivate). Funcționează la fel de bine pe desktop, pe telefon, în tema luminoasă și în cea întunecată.

> **Date demo.** Toate capturile de ecran de mai jos folosesc date **fictive** (elevul „Andrei Ionescu”, „Liceul Teoretic Exemplu”, profesori inventați). Arhiva nu conține nicio bază de date reală.

## Cuprins

- [Capturi de ecran](#capturi-de-ecran)
- [Funcționalități](#funcționalități)
- [Tehnologii](#tehnologii)
- [De ce aceste alegeri](#de-ce-aceste-alegeri)
- [Structura proiectului](#structura-proiectului)
- [Cum funcționează](#cum-funcționează)
- [Instalare și pornire](#instalare-și-pornire)
- [Backup și restaurare](#backup-și-restaurare)
- [API](#api)
- [Personalizare](#personalizare)
- [Istoric versiuni](#istoric-versiuni)
- [Planuri de viitor](#planuri-de-viitor)
- [Contact](#contact)
- [Licență](#licență)

---

## Capturi de ecran

### Dashboard-ul clasei

<img src="docs/screenshots/dashboard-light.webp" alt="Dashboard-ul clasei în tema luminoasă: bandă de rezumat cu media generală, note, absențe motivate și nemotivate și zile până la vacanță, evoluția mediei cu linia notei 5 și distribuția notelor" width="100%" />

### Pagina unei materii

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/subject-dark.webp" alt="Pagina materiei Matematică în tema întunecată: media curentă, progresul notelor, riscul de ascultare, sugestii, simulare și predicție" /></td>
    <td width="50%"><img src="docs/screenshots/subject-light.webp" alt="Pagina materiei Matematică în tema luminoasă" /></td>
  </tr>
</table>

### Anul școlar, teme și proiecte

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/structure-light.webp" alt="Structura anului școlar: vizualizator săptămânal și calendar cu module, vacanțe, Săptămâna Verde și sărbători legale" /></td>
    <td width="50%"><img src="docs/screenshots/settings-dark.webp" alt="Setările clasei: date generale, elev, diriginte și orare actualizate" /></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/homeworks-dark.webp" alt="Lista de teme cu termene, materii și acțiuni rapide" /></td>
    <td width="50%"><img src="docs/screenshots/projects-light.webp" alt="Lista de proiecte cu termene" /></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/lessons-dark.webp" alt="Lecții pe materii, cu documente atașate" /></td>
    <td width="50%"><img src="docs/screenshots/home-light.webp" alt="Pagina de start cu toate clasele, pe ani școlari" /></td>
  </tr>
</table>

### Rapoarte, an încheiat și audit

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/reports-light.webp" alt="Pagina de rapoarte: raport detaliat, raport final, raport statistic, orar, structura anului și export JSON" /></td>
    <td width="50%"><img src="docs/screenshots/closed-light.webp" alt="Dashboard-ul unui an școlar încheiat, cu butonul pentru Raportul Final" /></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/audit-dark.webp" alt="Audit log cu toate operațiunile, în ordine cronologică inversă" /></td>
    <td width="50%"><img src="docs/screenshots/appsettings-dark.webp" alt="Setările aplicației: temă, backup, restaurare și export" /></td>
  </tr>
</table>

### Pe telefon

<img src="docs/screenshots/mobile.webp" alt="Aplicația pe telefon: pagina materiei în tema luminoasă și dashboard-ul clasei în tema întunecată, cu bară de sus și meniu lateral glisant" width="100%" />

### Rapoarte PDF

<img src="docs/screenshots/pdf-rapoarte.webp" alt="Prima pagină din Raportul Detaliat, Raportul Statistic și Raportul Final" width="100%" />

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/pdf-orar.webp" alt="Orarul săptămânal exportat în PDF, color-codat pe materii, cu pauze" /></td>
    <td width="50%"><img src="docs/screenshots/pdf-structura-an.webp" alt="Structura anului școlar exportată în PDF, ca un calendar pe 12 luni" /></td>
  </tr>
</table>

## Funcționalități

- **Clase pe ani școlari.** Fiecare an e o „clasă” separată (ex. *a XI-a B, 2026-2027*), cu profil, elev, școală și diriginte. Pagina de start le arată pe toate, iar anii vechi rămân în arhivă.
- **Structura anului școlar.** Module, vacanțe, Săptămâna Verde, Școala Altfel și sărbători legale, afișate într-un calendar anual și într-un vizualizator pe săptămâni (S1, S2, … cu săptămâna curentă evidențiată).
- **Note și absențe.** Note de la 1 la 10 cu dată și observație, absențe motivate sau nemotivate, plus **motivare în masă** pe un interval de date.
- **Calcul automat al mediilor.** Media pe materie (rotunjită), media generală (inclusiv purtarea), evoluția mediei în timp și distribuția notelor.
- **Numărul minim de note.** Calculat automat ca *ore pe săptămână + 3* (5 la purtare), cu bară de progres pe fiecare materie.
- **Risc de ascultare.** *Scăzut*, *Mediu* sau *Ridicat*, pe baza zilelor trecute de la ultima notă și a notelor care mai lipsesc, cu explicație.
- **Sugestii, simulare și predicție.** „Pentru media 9 trebuie cel puțin nota 9”, „Dacă iei 10, media devine 8,75”, plus o predicție a mediei finale care ține cont de tendință.
- **Orar cu versiuni.** Poți avea mai multe orare într-un an (ex. din semestrul II), fiecare activ de la o anumită dată, cu materii care alternează săptămânal (ex. engleză / franceză).
- **Prezență pe săptămâni.** O grilă care arată, pentru fiecare săptămână, câte ore ai avut la materie și la câte ai lipsit.
- **Teme, proiecte și lecții.** Cu termene, materie, descriere și **fișiere atașate** (PDF, Word, PowerPoint, imagini), salvate direct în baza de date. Temele apropiate apar și în bara laterală, cu zilele rămase.
- **Închiderea anului.** Un an încheiat devine doar-citire (se închide automat după ultimul modul) și deblochează **Raportul Final**. Poate fi redeschis oricând.
- **Rapoarte PDF.** *Raport Detaliat*, *Raport Final*, *Raport Statistic*, *Orar săptămânal* și *Structura anului școlar*, generate pe server cu PDFKit, fără browser headless.
- **Audit log complet.** Fiecare creare, modificare, ștergere și export e înregistrat cu data, entitatea, valoarea veche și cea nouă.
- **Backup automat.** La fiecare pornire se face o copie a bazei în `backups/` (se păstrează ultimele 10). Din interfață poți exporta și importa baza de date sau exporta totul în JSON.
- **Temă luminoasă, întunecată sau „Ca sistemul”**, aplicată înainte de prima afișare (fără flash alb). Poate fi forțată din URL cu `?theme=dark` sau `?theme=light`.
- **Dashboard compact.** O singură bandă de rezumat, o bară în două culori pentru absențe (culori verificate pentru daltonism), linie punctată la nota 5 pe grafice și notele sub 5 marcate cu roșu.
- **Simulare mai clară.** Tabelul „dacă iei 10 / 9 / 8 / 7” arată și cu cât urcă sau coboară media, iar riscul de ascultare are pictogramă și etichetă.
- **Dialoguri și notificări proprii.** Confirmările și mesajele sunt în aplicație, nu ferestre `confirm()` / `alert()` ale browserului: se închid cu Esc, țin focusul în dialog și îl readuc unde era.
- **Bară laterală reorganizată**, cu numărul de teme restante și o singură listă *Termene apropiate* pentru teme și proiecte.
- **Pe telefon:** bară de sus cu meniu glisant și butoane de cel puțin 40px pe ecranele tactile.
- **Accesibilitate:** link „Sari la conținut” la primul Tab, pictograme SVG în loc de emoji, animații reduse când sistemul cere mai puțină mișcare, schelete de încărcare și stări goale care explică ce ai de făcut.
- **Interfață în limba română**, cu date în format `zz.ll.aaaa`.

## Tehnologii

| Strat         | Alegere                                                                |
| ------------- | ---------------------------------------------------------------------- |
| Backend       | **Node.js** + **Express 4** + **TypeScript 5** (strict)                |
| Bază de date  | **SQLite** prin **better-sqlite3** (WAL, chei străine activate)        |
| PDF           | **PDFKit** (server-side, fără Chromium)                                |
| Upload        | **multer** (fișierele se salvează ca BLOB în SQLite)                   |
| Frontend      | **React 18** + **React Router 6** + **Vite 5**                         |
| Grafice       | **Recharts**                                                           |
| Stil          | CSS simplu cu design tokens pentru teme (`data-theme="light" / "dark"`) |
| Pictograme    | Set propriu de pictograme SVG (`components/Icon.tsx`)                  |
| Font          | **Instrument Sans** (cifre înguste pentru medii)                       |
| Calitate cod  | ESLint + Prettier în ambele proiecte                                   |

## De ce aceste alegeri

**Local, nu cloud.** Notele și absențele unui elev sunt date personale. Nu au ce căuta pe un server străin, iar o aplicație locală nu are nevoie de cont, parolă sau abonament. Un singur fișier `.db` e ușor de salvat pe un stick sau în Google Drive.

**SQLite + better-sqlite3.** Zero configurare, un singur fișier, tranzacții reale și interogări sincrone, rapide. Pentru un singur utilizator, e alegerea evidentă.

**PDFKit în loc de Puppeteer.** Rapoartele se desenează direct pe server, în câteva milisecunde, fără să descarce un Chromium de 150 MB. Am control total asupra paginării, tabelelor și culorilor.

**Express + Vite, separate.** Backend-ul e un API REST simplu, iar frontend-ul e un SPA React. În dezvoltare, Vite face proxy pentru `/api` către backend, deci nu există probleme de CORS sau porturi.

**Fără librării de UI.** Componentele (calendar, grilă săptămânală, câmpuri de dată și oră, modal, dialoguri, notificări, pictograme) sunt scrise de mână, ca aplicația să rămână mică și ușor de modificat. Animațiile sunt făcute doar cu CSS.

**Audit log pe tot.** Când modifici o notă greșită, vrei să știi ce era înainte. Fiecare operațiune salvează valoarea veche și cea nouă în JSON.

## Structura proiectului

```
.
├── backend/
│   ├── src/
│   │   ├── index.ts          # Serverul Express: toate rutele /api, blocarea anilor încheiați
│   │   ├── db.ts             # Schema SQLite, migrări, backup automat
│   │   ├── calculations.ts   # Medii, minim note, risc, simulare, predicție
│   │   ├── sessions.ts       # Orar activ, ore pe săptămâni, prezență, statistici an
│   │   ├── pdf.ts            # Toate rapoartele PDF (PDFKit)
│   │   └── audit.ts          # Scriere și citire audit log
│   ├── package.json
│   └── tsconfig.json
├── frontend/
│   ├── src/
│   │   ├── pages/            # Acasă, Clasă, Materie, Structură an, Teme, Lecții, Rapoarte, Audit, Setări
│   │   ├── components/       # Sidebar, YearCalendar, WeekVisualizer, Timetable, SessionsGrid, Attachments,
│   │   │                     # Icon (pictograme SVG), ui (schelete, stări goale, link înapoi, tooltip grafice)…
│   │   ├── lib/              # api.ts (client REST tipizat), theme, dialogs (confirmări + notificări), culori, date
│   │   ├── App.tsx           # Rutele aplicației
│   │   └── index.css         # Tot stilul + variabilele pentru cele două teme
│   ├── index.html
│   └── vite.config.ts        # Port 5173, proxy /api → 5174
├── docs/
│   ├── screenshots/          # Imaginile din README
│   └── releases/             # Notele fiecărei versiuni
├── data/                     # archive.db (creat automat, ignorat de git)
├── backups/                  # copii automate (create automat, ignorate de git)
├── run.bat                   # Pornire cu un dublu-click (Windows)
├── backup.bat                # Backup manual
├── restore.bat               # Restaurare dintr-un backup
└── LICENSE                   # PolyForm Noncommercial 1.0.0
```

## Cum funcționează

**Date.** `db.ts` creează schema la prima pornire (`classes`, `year_periods`, `subjects`, `grades`, `absences`, `schedules`, `schedule_entries`, `homeworks`, `lessons`, `attachments`, `audit_log`) și rulează migrările necesare pentru baze mai vechi, așa că poți actualiza aplicația fără să pierzi datele.

**Calcule.** `calculations.ts` conține toată logica școlară: media pe materie, media generală, minimul de note (`ore/săpt + 3`), nota necesară pentru o medie țintă, simularea următoarei note, predicția mediei finale (media curentă + tendința dintre prima și a doua jumătate a notelor) și scorul de risc.

**Orar și săptămâni.** `sessions.ts` alege orarul activ la o anumită dată, numără săptămânile școlare, sare peste vacanțe și sărbători și calculează câte ore ai avut efectiv la fiecare materie. De aici vin grila de prezență și statisticile anului.

**An încheiat.** Un middleware din `index.ts` blochează orice modificare (note, absențe, materii, orar, teme) pentru clasele închise. La pornire, clasele al căror ultim modul s-a terminat sunt închise automat, iar temele și lecțiile lor sunt arhivate.

**Rapoarte.** `pdf.ts` desenează fiecare raport direct cu PDFKit: antet cu școala și elevul, carduri cu rezumatul, tabele pe materii, grafice și calendarul anului. Diacriticele românești sunt redate corect.

**Frontend.** `lib/api.ts` e un client tipizat pentru toate rutele. Paginile folosesc Recharts pentru grafice. Tema e aplicată prin `data-theme` pe `<html>` și variabile CSS, iar un mic script din `index.html` o setează înainte de prima afișare. `lib/dialogs.tsx` oferă `confirmDialog()` și `toast()`, folosite în locul ferestrelor browserului.

## Instalare și pornire

**Cerințe:** [Node.js](https://nodejs.org/) 18 sau mai nou (recomandat 20 LTS sau 22 LTS) și npm.

### Windows (cel mai simplu)

1. Descarcă arhiva din [Releases](https://github.com/stefanutz02/arhiva-note/releases/latest) sau clonează repo-ul.
2. Dă dublu-click pe **`run.bat`**.

Scriptul verifică Node.js, instalează dependențele la prima rulare, pornește backend-ul (portul **5174**) și frontend-ul (portul **5173**) și deschide aplicația în browser. Pentru oprire, închide cele două ferestre de consolă.

### Manual (Windows, macOS, Linux)

```bash
git clone https://github.com/stefanutz02/arhiva-note.git
cd arhiva-note

# Terminal 1: backend
cd backend
npm install
npm run dev        # http://localhost:5174

# Terminal 2: frontend
cd frontend
npm install
npm run dev        # http://localhost:5173
```

Deschide **http://localhost:5173**. La prima pornire, baza `data/archive.db` se creează automat, goală. Apasă **+ Clasă nouă** și urmează pașii: date generale, structura anului, materii.

### Build de producție

```bash
cd backend  && npm run build && npm start     # compilează în backend/dist
cd frontend && npm run build                  # generează frontend/dist
```

Comenzi utile, în ambele foldere: `npm run lint` și `npm run format`.

> ⚠️ `better-sqlite3` este un modul nativ. Dacă `npm install` eșuează pe Windows, instalează Node.js LTS (are binare precompilate) sau bifează *„Tools for Native Modules”* în instalatorul Node.js.

## Backup și restaurare

- **Automat:** la fiecare pornire a backend-ului se creează `backups/archive-auto-<data>.db`. Se păstrează ultimele 10.
- **Din interfață:** *Setări → Exportă baza (.db)* / *Importă baza*. Înainte de import se face automat o copie `pre-import-<data>.db`.
- **Din linia de comandă (Windows):**

```bat
backup.bat                                   :: copiază baza în backups\archive-<data>.db
restore.bat backups\archive-2027-01-01.db    :: restaurează (face întâi o copie de siguranță)
```

- **Export JSON:** o clasă (*Rapoarte → Export JSON*) sau toată baza (*Setări → Tot (JSON)*).

## API

Backend-ul expune un API REST pe `http://localhost:5174/api`. Câteva rute importante:

| Metodă | Rută                                   | Ce face                                       |
| ------ | -------------------------------------- | --------------------------------------------- |
| GET    | `/classes`                             | Lista claselor                                |
| POST   | `/classes`                             | Creează o clasă (cu perioade și materii)      |
| GET    | `/classes/:id/dashboard`               | Rezumatul clasei (medii, absențe, grafice)    |
| GET    | `/subjects/:id`                        | Materia cu note, absențe, risc, predicții     |
| POST   | `/subjects/:id/grades`                 | Adaugă o notă                                 |
| POST   | `/subjects/:id/absences`               | Adaugă o absență                              |
| POST   | `/subjects/:id/absences/mass-motivate` | Motivează absențele dintr-un interval         |
| GET    | `/classes/:id/week-grid`               | Grila de prezență pe săptămâni                |
| POST   | `/classes/:id/close` · `/reopen`       | Închide sau redeschide anul școlar            |
| GET    | `/classes/:id/report.pdf`              | Raport Detaliat (și `report-final`, `report-statistic`, `report-orar`, `report-structura-an`) |
| GET    | `/backup/export` · POST `/backup/import` | Export / import al bazei SQLite             |
| GET    | `/audit`                               | Audit log                                     |

Lista completă e în `backend/src/index.ts`.

## Personalizare

> Înainte de a refolosi codul, citește [Licența](#licență): **utilizarea comercială nu este permisă**.

| Ce vrei să schimbi                         | Unde te uiți                                              |
| ------------------------------------------ | --------------------------------------------------------- |
| Regula pentru minimul de note              | `minGradesRequired` în `backend/src/calculations.ts`      |
| Formula de risc sau de predicție           | `riskOfBeingCalled`, `predictFinalAverage` în același fișier |
| Tipurile de perioade (module, vacanțe…)    | `PERIOD_META` în `frontend/src/components/YearCalendar.tsx` |
| Culorile materiilor                        | `frontend/src/lib/colors.ts`                              |
| Culorile temelor (hârtie, cerneală, roșu)  | variabilele CSS de la începutul `frontend/src/index.css`  |
| Pictogramele                               | `frontend/src/components/Icon.tsx`                        |
| Fontul                                     | link-ul Google Fonts din `frontend/index.html` și `--font` din `index.css` |
| Aspectul rapoartelor PDF                   | `backend/src/pdf.ts`                                      |
| Porturile                                  | `PORT` (backend) și `frontend/vite.config.ts`             |
| Lista de clase (a IX-a … a XII-a)          | `CLASS_OPTIONS` în `frontend/src/pages/CreateClass.tsx`   |

## Istoric versiuni

Notele complete sunt în [Releases](https://github.com/stefanutz02/arhiva-note/releases).

- **Interfață nouă** (după v1.0.0): stil „caiet și pix” cu Instrument Sans și accent cobalt, pictograme SVG, dashboard și pagină de materie reorganizate, dialoguri și notificări în aplicație, meniu pentru telefon, temă „Ca sistemul”, îmbunătățiri de accesibilitate.
- **v1.0.0**: prima versiune publică: clase pe ani, structura anului, note, absențe, medii, risc și predicții, orar cu versiuni, teme, proiecte, lecții cu fișiere atașate, cinci rapoarte PDF, audit log, backup automat, temă luminoasă și întunecată.

## Planuri de viitor

- [ ] Script de pornire pentru macOS / Linux (`run.sh`)
- [ ] Un singur executabil (backend care servește și frontend-ul) pentru instalare fără Node.js
- [ ] Mai mulți elevi în aceeași bază (ex. pentru părinți cu mai mulți copii)
- [ ] Import note din catalogul electronic (CSV)
- [ ] Notificări pentru teme și termene apropiate
- [ ] Versiune mobilă (PWA) cu sincronizare opțională, tot fără cloud obligatoriu

## Contact

- **Website**: [stefanvasilescu.com](https://stefanvasilescu.com)
- **Email**: [contact@stefanvasilescu.com](mailto:contact@stefanvasilescu.com)
- **LinkedIn**: [linkedin.com/in/stefanvasilescu](https://linkedin.com/in/stefanvasilescu)
- **GitHub**: [@stefanutz02](https://github.com/stefanutz02)
- **Vesko Software**: [vesko.ro](https://vesko.ro)
- **Era Innovations**: [erainnovations.ro](https://erainnovations.ro)

## Licență

Acest proiect este licențiat sub **[PolyForm Noncommercial License 1.0.0](LICENSE)**.

### ✅ Ai voie

- să **folosești** aplicația gratuit, în scop personal, educațional sau de cercetare;
- să **studiezi** codul și să **reconstruiești** aplicația;
- să **modifici** și să **adaptezi** codul, și să creezi proiecte noi pornind de la el;
- să **redistribui** codul, original sau modificat;
- școlile, ONG-urile și instituțiile publice o pot folosi liber, indiferent de sursa de finanțare.

**Condiția:** orice copie sau versiune modificată trebuie să păstreze licența (fișierul `LICENSE` sau link-ul ei) și nota de copyright:

```
Required Notice: Copyright (c) 2026 Stefan Vasilescu (https://stefanvasilescu.com)
```

### ❌ Nu ai voie

- să folosești aplicația sau codul în **scop comercial**: să o vinzi, să o oferi ca serviciu plătit (SaaS), să o incluzi într-un produs comercial sau să o folosești într-o firmă pentru a obține profit;
- să elimini nota de copyright sau să prezinți proiectul ca fiind al tău.

### TL;DR

> ✅ **Clonează, învață, modifică și adaptează, atâta timp cât păstrezi nota de copyright și nu câștigi bani din ea.**
>
> ❌ **Nu o vinde și nu o folosi comercial fără acordul meu.**

Pentru o licență comercială sau dacă nu ești sigur că utilizarea ta e permisă, [deschide un issue](https://github.com/stefanutz02/arhiva-note/issues) sau [scrie-mi pe email](mailto:contact@stefanvasilescu.com).

---

<div align="center">

**Construit cu grijă în România.**

Dacă Arhiva Note te-a ajutat să-ți ții situația școlară în ordine, un ⭐ ar însemna mult.

</div>
