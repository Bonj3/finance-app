# Ascent

Ascent adalah aplikasi lokal untuk mencatat arus kas dan memahami kekuatan keuangan. Semua metrik dan skor dihitung deterministik di kode; AI opsional hanya menafsirkan angka agregat.

## Persiapan

1. Pasang Node.js dan PostgreSQL yang sudah berjalan.
2. Dari folder proyek, pasang dependensi:

   ```bash
   npm install
   ```

3. Buat `.env.local` berdasarkan `.env.example`. Isi variabel koneksi lokal, tanpa membagikan kredensial:

   ```dotenv
   DATABASE_URL=postgresql://USER:PASSWORD@HOST:PORT/DATABASE
   # Opsional untuk analisis AI
   XAI_API_KEY=
   GROK_MODEL=grok-4-1-fast-non-reasoning
   ADMIN_EMAIL=
   GOOGLE_CLIENT_ID=
   GOOGLE_CLIENT_SECRET=
   GOOGLE_REDIRECT_URI=http://localhost:5173/api/auth/google/callback
   APP_URL=http://localhost:5173
   ```

   Ganti placeholder dengan nilai lokal milikmu. Untuk Google OAuth, daftarkan `GOOGLE_REDIRECT_URI` yang sama sebagai Authorized redirect URI pada kredensial OAuth Google. Jangan commit `.env.local`.

## Menyiapkan database

Jalankan migrasi:

```bash
npm run db:migrate
```

Opsional, isi akun contoh:

```bash
npm run seed:demo
```

Akun contoh:
- Paket Plus: `demo@ascent.id`, kata sandi `ascent123`
- Paket Gratis: `gratis@ascent.id`, kata sandi `ascent123`

## Menjalankan lokal

```bash
npm run dev
```

Buka alamat Vite yang tampil di terminal (umumnya `http://localhost:5173`). Server API berjalan bersama Vite.

## Build dan tes

```bash
npm run build
npm run test:unit
npm test
```

`test:unit` menjalankan tes dalam `src/` tanpa database. `test` menjalankan seluruh tes, termasuk tes server yang membutuhkan `DATABASE_URL` dan koneksi PostgreSQL.

## Struktur folder

- `src/`: frontend React, layar aplikasi, mesin aturan deterministik, skor, dan tes unit.
- `server/`: API Express, autentikasi, integrasi xAI, akses database, migrasi, dan tes server.
- `server/db/migrations/`: migrasi skema berurutan.
- `docs/`: panduan uji dan dokumen proyek.
- `public/`: aset statis aplikasi.

`ADMIN_EMAIL` opsional. Jika diisi, hanya akun dengan email tersebut dapat membuka `/admin/metrics`.
