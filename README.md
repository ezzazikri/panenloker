# PanenLoker — Ekstensi Pengumpul Lowongan Kerja Indonesia

PanenLoker adalah ekstensi peramban (Manifest V3) untuk mengumpulkan lowongan kerja dari 12 portal Indonesia — LinkedIn, Glints, JobStreet, Kalibrr, Loker.id, Indeed, Karir.com, Jobs.id, Urbanhire, TopKarir, Dealls, dan Jooble — ke penyimpanan lokal, Google Sheets, dan Telegram, secara otomatis maupun manual.

Repository ini berisi dua bagian:

- `panenloker/` — ekstensi perambannya (siap dimuat di Firefox/Chrome)
- Aplikasi web Next.js di root — simulator dan panel pengujian logika inti ekstensi (`lib/panenloker-core.ts`, lengkap dengan unit test)

## Memuat Ekstensi

**Firefox 115 ke atas:** buka `about:debugging` → *This Firefox* → *Load Temporary Add-on...* → pilih `panenloker/manifest.json`.

**Chrome/Edge/Brave:** buka halaman ekstensi → aktifkan *Developer mode* → *Load unpacked* → pilih folder `panenloker/`.

Panduan lengkap integrasi Google Sheets (Apps Script) dan bot Telegram ada di [`panenloker/README.md`](panenloker/README.md).

## Menjalankan Simulator Web

```bash
npm install
npm run dev
```

Buka `http://localhost:3000`. File `.env.example` hanya diperlukan bila memakai fitur AI pada simulator.

## Catatan Keamanan

Token bot Telegram dan URL Google Apps Script milikmu disimpan di pengaturan ekstensi pada perambanmu sendiri. Jangan pernah mengunggah token tersebut ke repository.
