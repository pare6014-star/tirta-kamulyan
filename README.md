# Tirta Kamulyan

Aplikasi web buku kas + peta 100 tempat + tiket per jam untuk usaha pemancingan. Mobile-first, data bersama antar perangkat, dengan jejak aktivitas user.

## Stack

- Frontend: Vite + React 19 + TypeScript + Tailwind CSS v4
- Backend: Supabase Auth + Postgres + RLS + Realtime
- API admin: Vercel Functions (`/api/admin/users`)
- Test: Vitest + Testing Library

## Prasyarat

- Node.js 20+
- npm
- Project Supabase
- Akun Vercel (untuk deploy)

## Setup Lokal

1. Install dependency:

   ```powershell
   npm install
   ```

2. Salin env contoh dan isi nilai:

   ```powershell
   Copy-Item .env.example .env.local
   ```

   `.env.local`:

   ```text
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=xxxx
   SUPABASE_URL=https://xxxx.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=xxxx
   ```

   Aturan penting:
   - `VITE_*` boleh terlihat di browser.
   - `SUPABASE_SERVICE_ROLE_KEY` **hanya** untuk Vercel Function dan script lokal.
   - **Jangan pernah** memberi prefix `VITE_` pada service role key.
   - Jangan commit `.env.local`.

3. Jalankan development server:

   ```powershell
   npm run dev
   ```

   Untuk menguji endpoint `/api/admin/users`, gunakan:

   ```powershell
   npx vercel dev
   ```

## Migrasi Supabase

1. Inisialisasi/link project (sekali):

   ```powershell
   npx supabase init
   npx supabase link --project-ref <project-ref>
   ```

2. Terapkan migrasi:

   ```powershell
   npx supabase db push
   ```

Migrasi ada di `supabase/migrations/` dan mencakup tabel, constraint/index, fungsi/RPC, RLS, reporting, realtime, dan seed helper.

## Bootstrap Data Awal

Script bootstrap membuat workspace, settings, kategori bawaan, 100 spot, dan dua admin awal. Script idempotent: username yang sudah ada akan dilewati.

Tambahkan env admin di `.env.local`:

```text
ADMIN1_USERNAME=...
ADMIN1_PASSWORD=...
ADMIN1_DISPLAY_NAME=...
ADMIN2_USERNAME=...
ADMIN2_PASSWORD=...
ADMIN2_DISPLAY_NAME=...
```

Jalankan setelah migrasi:

```powershell
npx tsx scripts/bootstrap.ts
```

Catatan: jangan mencetak password ke log. Service role key hanya dipakai di `scripts/` dan `api/`.

## Verifikasi

```powershell
npm run test
npm run build
npx tsc --noEmit
```

Verifikasi keamanan bundle:

- Pastikan `SUPABASE_SERVICE_ROLE_KEY` tidak memiliki prefix `VITE_`.
- Setelah build, pastikan string service role key tidak ada di `dist/`.

## Deploy Vercel

1. Set environment variables di Vercel:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`

2. Di Supabase Auth:
   - Matikan public signup.
   - Matikan email confirmation.
   - Set Site URL ke domain produksi.

3. Deploy:

   ```powershell
   npx vercel
   npx vercel --prod
   ```

4. Uji di HP: login, deep link (`/tempat`, `/laporan`, `/pengaturan`), dan API kelola user.

## Backup

- Ekspor CSV dari aplikasi untuk transaksi/laporan/tiket.
- CSV memakai BOM UTF-8, delimiter `;`, CRLF, escape field, dan proteksi formula injection.
- Simpan file CSV ke penyimpanan aman (mis. Google Drive) secara manual; backup otomatis ke Drive di luar scope v1.
- Backup database Supabase tetap mengikuti mekanisme/plan Supabase project.

## Catatan Keamanan

- RLS aktif di semua tabel.
- `SUPABASE_SERVICE_ROLE_KEY` hanya di `api/` dan `scripts/`, tidak pernah di bundle frontend.
- Transaksi tidak di-hard-delete; gunakan void/audit.
- User tidak di-hard-delete; nonaktifkan.
