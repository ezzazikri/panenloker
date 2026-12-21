# PanenLoker — Ekstensi Pengumpul Lowongan Kerja Indonesia

PanenLoker adalah ekstensi peramban WebExtensions Manifest V3 yang mengotomatiskan pengumpulan lowongan kerja dari **12 portal Indonesia** (LinkedIn Indonesia, Glints, JobStreet Indonesia, Kalibrr, Loker.id, Indeed Indonesia, Karir.com, Jobs.id, Urbanhire, TopKarir, Dealls, dan Jooble Indonesia) ke penyimpanan lokal, **Google Sheets**, dan **Telegram**.

---

## 1. Cara Memuat Ekstensi di Firefox (115 ke atas)

1. Buka peramban Mozilla Firefox dan ketik `about:debugging` pada bilah alamat.
2. Klik menu **This Firefox** (Firefox Ini) di panel kiri.
3. Klik tombol **Load Temporary Add-on...** (Muat Pengaya Sementara...).
4. Pilih berkas `panenloker/manifest.json`.
5. Ikon **PanenLoker** akan muncul di toolbar peramban.

---

## 2. Cara Memuat Ekstensi di Chrome, Edge, atau Brave

1. Buka halaman manajemen ekstensi (`chrome://extensions` atau `edge://extensions` atau `brave://extensions`).
2. Aktifkan sakelar **Developer mode** (Mode Pengembang) di pojok kanan atas.
3. Klik tombol **Load unpacked** (Muat yang belum dikemas).
4. Pilih folder `panenloker/`.

---

## 3. Panduan Integrasi Google Sheets (Apps Script)

1. Buat spreadsheet baru di Google Sheets.
2. Klik menu **Extensions > Apps Script**.
3. Salin seluruh isi berkas `panenloker/apps-script/Code.gs` ke editor Apps Script dan simpan (`Ctrl+S`).
4. Pilih fungsi `setupInitialSheet` pada toolbar atas lalu klik **Run** (Jalankan) satu kali untuk memberikan izin akses spreadsheet.
5. Klik tombol **Deploy > New deployment**.
6. Pilih jenis **Web app**:
   - **Execute as**: `Me` (Saya)
   - **Who has access**: `Anyone` (Siapa saja) — *Wajib diset ke Anyone agar ekstensi menerima balasan JSON, bukan halaman HTML login.*
7. Salin URL Web App yang muncul dan tempelkan pada bagian **Google Sheets** di halaman Pengaturan PanenLoker.

---

## 4. Panduan Integrasi Bot Telegram

1. Buka Telegram dan cari `@BotFather`, kirim perintah `/newbot`, lalu salin **Bot Token** yang diberikan.
2. Buka bot baru Anda di Telegram dan tekan tombol **START** (atau kirim pesan `/start`).
3. Tempelkan Bot Token di halaman Pengaturan PanenLoker, lalu klik tombol **Deteksi Otomatis Chat ID**.
4. Klik **Kirim Pesan Uji** untuk memastikan notifikasi sudah masuk ke Telegram Anda.
