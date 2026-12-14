# Arsip Surat dan Notulen — UPTD Puskesmas Kebonagung

Aplikasi terpadu **Notulen Rapat**, **Laporan Rapat**, dan **Arsip Surat** untuk UPTD Puskesmas Kebonagung berbasis React + Vite + Cloudflare Workers + Cloudflare D1 (tanpa R2 dan tanpa Firebase).

## Struktur Proyek

- `src/` — Antarmuka React + Tailwind CSS (Dasbor Terpadu, Notulen Rapat, Laporan Rapat, Arsip Surat, Pratinjau Cetak, dan Ekspor/Cadangan).
- `worker/` — Backend Cloudflare Worker (`worker/index.ts`) dengan binding `DB` (Cloudflare D1) dan `ASSETS` (`run_worker_first = true`).
- `migrations/` — Skema SQL D1 (`0001_init.sql`) dan data contoh awal (`0002_seed.sql`).
- `wrangler.toml` — Konfigurasi Cloudflare Workers + Static Assets + D1.
- `server.ts` — Server pengembangan lokal (Express + `node:sqlite`) yang menjalankan file migrasi SQL yang sama pada port `3000`.

## Persiapan Deploy lewat GitHub ke Cloudflare Workers + D1

1. **Buat database D1 di Cloudflare** (cukup sekali):
   ```bash
   npx wrangler d1 create puskesmas_kebonagung_arsip
   ```
   Salin nilai `database_id` yang muncul, lalu tempelkan pada `wrangler.toml`:
   ```toml
   [[d1_databases]]
   binding = "DB"
   database_name = "puskesmas_kebonagung_arsip"
   database_id = "<DATABASE_ID_ANDA>"
   migrations_dir = "migrations"
   ```

2. **Dorong kode ke repositori GitHub** Anda.

3. **Hubungkan repositori di Cloudflare Dashboard (Workers & Pages -> Create -> Import a repository)**:
   - **Build command**:
     ```bash
     npm install && npm run build
     ```
   - **Deploy command**:
     ```bash
     npx wrangler d1 migrations apply puskesmas_kebonagung_arsip --remote && npx wrangler deploy
     ```
     *(Catatan: jika Anda hanya memakai `npx wrangler deploy`, Worker juga akan membuat tabel D1 dan akun awal karyawan secara otomatis saat permintaan API pertama masuk.)*
   - Pastikan Anda menambahkan D1 Binding (`DB` -> `puskesmas_kebonagung_arsip`) bila diminta atau langsung dibaca otomatis dari `wrangler.toml`.

4. Setelah deploy selesai, aplikasi frontend statis (`dist/`) dan seluruh endpoint `/api/*` berjalan pada satu domain Worker dengan `run_worker_first = true`.
