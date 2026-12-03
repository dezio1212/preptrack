<p align="center">
  <img src="ikon/preptrack-256.png" alt="PrepTrack" width="96" height="96">
</p>

<h1 align="center">PrepTrack</h1>

<p align="center">
  <b>Self-hosted study tracker & calendar for exam preparation</b><br>
  <i>Pelacak belajar & kalender persiapan ujian yang berjalan di komputer Anda sendiri</i>
</p>

<p align="center">
  <a href="#english">English</a> · <a href="#bahasa-indonesia">Bahasa Indonesia</a> ·
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License: MIT" align="center"></a>
</p>

![Dashboard](docs/screenshots/dashboard.png)

---

## English

### What is PrepTrack?

PrepTrack helps you prepare for an exam in a structured, measurable way. You log every **practice test
(tryout)**, every **study session**, and every **question you got wrong**. PrepTrack then shows
where you stand against the passing grade, which topics cost you the most points, and what deadlines
are coming up.

It ships with a ready-to-use package for **CPNS 2026** (Indonesia's civil service selection: SKD with
TWK, TIU, TKP and the official SSCASN timeline). The engine itself knows nothing about CPNS. Every exam
is described by a JSON **exam package**, so the same app works for TOEFL, UTBK, professional
certifications, or any exam you define.

> The user interface is in Bahasa Indonesia.

### Why it helps your preparation

| Benefit | How PrepTrack does it |
|---|---|
| **Know exactly where you stand** | Every tryout is scored against per-section passing grades (e.g. TWK ≥ 65, TIU ≥ 80, TKP ≥ 166). Totals and pass/fail are calculated automatically, including how many points you are short. |
| **Study what actually costs you points** | Record the number of wrong answers per subtopic (e.g. *TIU › Numerical › Number Series*). PrepTrack ranks subtopics by error rate across all tryouts, so your weakest areas are always at the top. |
| **Learn from your mistakes** | Keep a personal bank of questions you got wrong, with options, the correct answer, and the explanation. Review them and mark each one as understood. |
| **See real progress** | Trend charts per section with the passing-grade line, best/average/latest scores, and the share of tryouts that passed each threshold. |
| **Build consistency** | Weekly targets for study hours and tryouts, a study streak, time distribution per section, and a weekly reflection journal. |
| **Never miss a deadline** | The official timeline is loaded into a calendar with countdowns. Desktop notifications (7, 3, 1 days before and on the day) arrive even when the tab is closed. You can also export to `.ics`. |
| **Get your paperwork done** | A registration document checklist with due dates and overdue warnings. |
| **Reuse it for the next exam** | Add a new exam package, archive the old exam, and keep its full history. |
| **Private by design** | Runs on your own machine via Docker. Data stays in a local SQLite volume and the port is bound to `127.0.0.1` only. |

### Features

- **Dashboard**: countdowns, latest tryout vs. passing grade, weekly targets, streak, weakest subtopics, upcoming agenda, checklist.
- **Calendar**: official timeline, personal agenda, tryouts, and study sessions in one view; custom reminders; `.ics` export.
- **Tryouts**: scores per section with live pass/fail; optional wrong-answer count per subtopic; evaluation notes.
- **Wrong questions**: question bank with explanations, filters, and "understood" status.
- **Study log**: duration, topic, source, and self-rated understanding (1–5).
- **Evaluation**: score trends, per-section statistics, subtopic weakness ranking, weekly study hours vs. target, weekly journal.
- **Checklist**: grouped tasks with due dates.
- **Topics & scoring**: edit sections, score ranges, passing grades, and topic trees from the UI, or edit the raw package JSON.
- **Multi-exam**: import, switch, archive, export exam packages.
- **Backup & restore** of all data as a single JSON file.

<p>
  <img src="docs/screenshots/evaluasi.png" alt="Evaluation" width="49%">
  <img src="docs/screenshots/tryout.png" alt="Tryout form" width="49%">
</p>

### Quick start

Requirements: [Docker Desktop](https://www.docker.com/products/docker-desktop/).

```bash
git clone https://github.com/dezio1212/preptrack.git
cd preptrack
docker compose up -d
```

Open **http://127.0.0.1:3790**. On Windows you can simply double-click `start.bat`. A desktop icon is
included in `ikon/preptrack.ico`.

To get reminders as desktop notifications, open **Pengaturan (Settings) → Aktifkan notifikasi** and
allow notifications in your browser.

| Command | What it does |
|---|---|
| `docker compose up -d` | start |
| `docker compose up -d --build` | rebuild after changing code (tests run during the build) |
| `docker compose down` | stop (data is kept in the `preptrack-data` volume) |

### A study routine that works well with PrepTrack

1. **After every tryout (2–3 minutes):** enter the section scores and the number of wrong answers per subtopic.
2. **Same day:** add the questions you got wrong, together with the explanation.
3. **Every study session:** log the duration and topic.
4. **Once a week:** open *Evaluasi*, look at the weakest subtopics and the trend, write a short weekly note, and plan next week around your weakest areas.

### Exam packages

An exam package is a JSON file in `paket/`. Two examples are included:
[`paket/cpns-2026.json`](paket/cpns-2026.json) and [`paket/contoh-toefl-itp.json`](paket/contoh-toefl-itp.json).
Import new packages from **Kelola Ujian** (upload, paste, or drop them into `paket/`).

| Section | Contents |
|---|---|
| `tahap[]` | Stages (e.g. SKD, SKB). `aturanLulus`: `setiap-komponen` (every section must pass), `total`, `setiap-komponen-dan-total`, `tanpa-ambang` (no threshold). `agregasi`: `jumlah` (sum) or `rata-rata` (average), with optional `faktorTotal` and `pembulatanTotal` |
| `tahap[].komponen[]` | Sections with `skorMin`, `skorMaks`, `step` (score increment), `ambangBatas` (passing grade), `jumlahSoal`, and `topik` (strings or `{ nama, sub: [...] }`) |
| `jenisEvent[]` | Event types with a color and default reminders (`{ hari, acuan: "mulai" \| "selesai" }`) |
| `timeline[]` | Official dates (`mulai`, `selesai`, `jenis`) |
| `hitungMundur[]` | Dashboard countdowns that point to timeline items |
| `checklist[]`, `sumberResmi[]`, `sumberLatihan[]`, `target` | Checklist, official links, practice links, weekly targets |

The bundled CPNS package covers SKD only, because SKB material differs for every agency and position.
Add an SKB stage for your own position from **Materi & Penilaian**.

### Tech stack

TypeScript everywhere · React, Vite, Tailwind CSS, FullCalendar, Chart.js · Fastify and SQLite (`node:sqlite`) ·
Web Push (VAPID keys generated automatically) · Zod schemas shared between server and web · multi-stage Docker image.

```
paket/    exam packages (JSON)
shared/   package schema, scoring & weakness analysis, date utilities (used by server and web)
server/   REST API, SQLite, reminder scheduler, Web Push, iCalendar export, backup
web/      React single-page app
```

The engine must stay exam-agnostic: `npm run check:generic` fails if exam-specific terms appear in source
code, and the Docker build runs this check together with type checking and tests.

### Development

```bash
npm install
npm run dev:server   # API on :3790
npm run dev:web      # Vite on :5173 (proxies /api to :3790)
npm run verify       # generic check + type check + tests
```

### Disclaimer

PrepTrack is not affiliated with BKN, SSCASN, or any exam provider. Dates and passing grades in the bundled
package come from public announcements at the time of writing. Always check them against official sources.

### License

Released under the [MIT License](LICENSE). You are free to use, modify, and share PrepTrack, including for
your own exam packages, as long as the copyright notice is kept.

---

## Bahasa Indonesia

### Apa itu PrepTrack?

PrepTrack membantu Anda mempersiapkan ujian secara terstruktur dan terukur. Anda mencatat setiap
**tryout**, setiap **sesi belajar**, dan setiap **soal yang salah**. PrepTrack lalu menunjukkan posisi
Anda terhadap passing grade, topik mana yang paling banyak menggerus nilai, dan tenggat apa yang
sudah dekat.

Aplikasi ini sudah membawa paket siap pakai untuk **CPNS 2026**: SKD (TWK, TIU, TKP) dan timeline resmi
SSCASN. Mesinnya sendiri tidak terikat pada CPNS. Setiap ujian dideskripsikan oleh **paket ujian**
berformat JSON, sehingga aplikasi yang sama bisa dipakai untuk TOEFL, UTBK, ujian sertifikasi profesi,
atau ujian apa pun yang Anda definisikan.

### Manfaat untuk persiapan ujian

| Manfaat | Cara PrepTrack mewujudkannya |
|---|---|
| **Tahu persis posisi Anda** | Setiap tryout dinilai terhadap passing grade per komponen (mis. TWK ≥ 65, TIU ≥ 80, TKP ≥ 166). Total dan status lolos/tidak dihitung otomatis, termasuk berapa poin yang masih kurang. |
| **Belajar pada bagian yang benar-benar merugikan nilai** | Catat jumlah salah per subtopik (mis. *TIU › Numerik › Deret Angka*). PrepTrack mengurutkan subtopik berdasarkan persentase salah dari semua tryout, sehingga titik terlemah selalu terlihat di atas. |
| **Belajar dari kesalahan** | Simpan bank soal yang pernah salah lengkap dengan opsi, jawaban benar, dan pembahasan. Ulangi lalu tandai yang sudah dipahami. |
| **Melihat kemajuan nyata** | Grafik tren per komponen dengan garis passing grade, skor terbaik/rata-rata/terakhir, dan persentase tryout yang lolos ambang. |
| **Membangun konsistensi** | Target mingguan jam belajar dan jumlah tryout, streak belajar, distribusi waktu per komponen, dan catatan evaluasi mingguan. |
| **Tidak ada tenggat yang terlewat** | Timeline resmi langsung masuk kalender lengkap dengan hitung mundur. Notifikasi desktop (H-7, H-3, H-1, dan hari H) tetap muncul walau tab ditutup. Kalender juga bisa diekspor ke `.ics`. |
| **Berkas pendaftaran beres** | Checklist dokumen pendaftaran dengan tenggat dan peringatan bila terlambat. |
| **Bisa dipakai lagi untuk ujian berikutnya** | Tambahkan paket ujian baru, arsipkan ujian lama, dan riwayatnya tetap tersimpan. |
| **Privasi terjaga** | Berjalan di komputer Anda sendiri lewat Docker. Data tersimpan di volume SQLite lokal dan port hanya terbuka di `127.0.0.1`. |

### Fitur

- **Dashboard**: hitung mundur, tryout terakhir vs passing grade, target mingguan, streak, subtopik terlemah, agenda terdekat, checklist.
- **Kalender**: timeline resmi, agenda pribadi, tryout, dan sesi belajar dalam satu tampilan; pengingat kustom; ekspor `.ics`.
- **Tryout**: skor per komponen dengan status lolos langsung terlihat; jumlah salah per subtopik (opsional); catatan evaluasi.
- **Soal salah**: bank soal beserta pembahasan, filter, dan status "sudah paham".
- **Log belajar**: durasi, topik, sumber, dan tingkat pemahaman (1–5).
- **Evaluasi**: tren skor, statistik per komponen, peringkat kelemahan subtopik, jam belajar mingguan vs target, catatan mingguan.
- **Checklist**: daftar tugas berkelompok dengan tenggat.
- **Materi & penilaian**: ubah komponen, rentang skor, passing grade, dan pohon topik dari antarmuka, atau edit JSON paketnya langsung.
- **Banyak ujian**: impor, ganti, arsipkan, dan ekspor paket ujian.
- **Cadangan & pemulihan** seluruh data dalam satu file JSON.

### Cara cepat menjalankan

Kebutuhan: [Docker Desktop](https://www.docker.com/products/docker-desktop/).

```bash
git clone https://github.com/dezio1212/preptrack.git
cd preptrack
docker compose up -d
```

Buka **http://127.0.0.1:3790**. Di Windows cukup klik dua kali `start.bat`. Ikon untuk shortcut desktop
tersedia di `ikon/preptrack.ico`.

Agar pengingat muncul sebagai notifikasi desktop, buka **Pengaturan → Aktifkan notifikasi** lalu izinkan
notifikasi di browser.

| Perintah | Fungsi |
|---|---|
| `docker compose up -d` | menjalankan |
| `docker compose up -d --build` | build ulang setelah kode diubah (tes ikut dijalankan saat build) |
| `docker compose down` | menghentikan (data tetap aman di volume `preptrack-data`) |

### Rutinitas belajar yang cocok dengan PrepTrack

1. **Setiap selesai tryout (2–3 menit):** isi skor per komponen dan jumlah salah per subtopik.
2. **Di hari yang sama:** catat soal-soal yang salah beserta pembahasannya.
3. **Setiap sesi belajar:** catat durasi dan topiknya.
4. **Seminggu sekali:** buka *Evaluasi*, lihat subtopik terlemah dan tren skor, tulis catatan mingguan singkat, lalu susun rencana minggu depan dengan fokus pada bagian terlemah.

### Paket ujian

Paket ujian adalah file JSON di folder `paket/`. Ada dua contoh:
[`paket/cpns-2026.json`](paket/cpns-2026.json) dan [`paket/contoh-toefl-itp.json`](paket/contoh-toefl-itp.json).
Paket baru diimpor dari menu **Kelola Ujian** (unggah, tempel, atau taruh file di `paket/`).

| Bagian | Isi |
|---|---|
| `tahap[]` | Tahap ujian (mis. SKD, SKB). `aturanLulus`: `setiap-komponen`, `total`, `setiap-komponen-dan-total`, `tanpa-ambang`. `agregasi`: `jumlah` atau `rata-rata`, dengan `faktorTotal` dan `pembulatanTotal` opsional |
| `tahap[].komponen[]` | Komponen penilaian: `skorMin`, `skorMaks`, `step` (kelipatan skor), `ambangBatas`, `jumlahSoal`, dan `topik` (teks atau `{ nama, sub: [...] }`) |
| `jenisEvent[]` | Jenis agenda dengan warna dan pengingat bawaan (`{ hari, acuan: "mulai" \| "selesai" }`) |
| `timeline[]` | Tanggal resmi (`mulai`, `selesai`, `jenis`) |
| `hitungMundur[]` | Hitung mundur di dashboard yang merujuk ke item timeline |
| `checklist[]`, `sumberResmi[]`, `sumberLatihan[]`, `target` | Checklist, tautan resmi, tautan latihan, target mingguan |

Paket CPNS bawaan hanya mencakup SKD, karena materi SKB berbeda untuk setiap instansi dan formasi.
Tambahkan tahap SKB sesuai formasi Anda dari menu **Materi & Penilaian**.

### Teknologi

TypeScript di semua lapisan · React, Vite, Tailwind CSS, FullCalendar, Chart.js · Fastify dan SQLite (`node:sqlite`) ·
Web Push (kunci VAPID dibuat otomatis) · skema Zod dipakai bersama server dan web · image Docker multi-stage.

Mesin aplikasi wajib tetap generik: `npm run check:generic` gagal bila ada istilah ujian tertentu di kode
sumber, dan build Docker menjalankan pemeriksaan ini bersama typecheck dan tes.

### Pengembangan

```bash
npm install
npm run dev:server   # API di :3790
npm run dev:web      # Vite di :5173 (proxy /api ke :3790)
npm run verify       # cek generik + typecheck + tes
```

### Catatan

PrepTrack tidak berafiliasi dengan BKN, SSCASN, maupun penyelenggara ujian mana pun. Tanggal dan passing grade
di paket bawaan diambil dari pengumuman publik saat paket dibuat. Selalu cocokkan dengan sumber resmi.

### Lisensi

Dirilis di bawah [Lisensi MIT](LICENSE). Anda bebas memakai, memodifikasi, dan membagikan PrepTrack, termasuk
membuat paket ujian sendiri, selama pemberitahuan hak cipta tetap disertakan.
