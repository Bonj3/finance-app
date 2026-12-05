Baca AGENTS.md dulu. Lanjutkan Sprint 4 tanpa berhenti kecuali ada konflik BARU dengan spesifikasi.
DB: saya yang menjalankan db:migrate dan tes server di terminal saya. Kalau terminalmu error
(ENOMEM / env tidak terbaca), minta saya menjalankan perintahnya, lalu lanjutkan pekerjaan lain.

1. Perbaiki src/score.test.ts (score.ts JANGAN diubah, rumusnya sudah sesuai spec):
   - State kosong: harapan = 40. Tulis perhitungannya di komentar
     (cashflow 30, liquidity 0, debt 100, wealth 50, resilience 33, earning 43 → 39,55 → 40).
   - Tes /cara-kerja: ambil persentase yang diharapkan dari SCORE_DIMENSIONS, jangan hardcode '25%'.
   - Tambah kasus batas tiap rumus (0, tengah, ≥ maksimum) dan tidak ada NaN saat income = 0.
2. Server: fungsi upsertSnapshot(userId) memakai computeScore + detectBottlenecks
   (INSERT ... ON CONFLICT (user_id, snap_date) DO UPDATE). Panggil setelah onboarding selesai,
   setelah transaksi dibuat/diubah/dihapus, dan setelah reassess. GET /api/state mengembalikan
   `scores` (urut snap_date). Tes: upsert dua kali di hari yang sama = 1 baris.
3. Beranda: isi .home-score dengan skor besar + selisih vs snapshot sebelumnya, 6 bar dimensi
   (token --c-*), dan kartu bottleneck dari detectBottlenecks()[0] + BOTTLENECK_DIMENSION.
   Jika belum onboarding: tampilkan "Lengkapi datamu dulu untuk melihat skor", bukan angka.
4. "Mengapa skor saya berubah?" memakai explainScoreChange() untuk 2 snapshot terakhir.
5. Stats: grafik skor per snapshot (tanpa library baru jika bisa, responsif).
6. Akhiri: build lolos, tes src lolos, sebutkan perintah tes server yang harus saya jalankan,
   laporan singkat, lalu perbarui "Status sprint" di AGENTS.md.
Status sprint: Sprint 4 dan Sprint 0B selesai. Build lolos; tes unit (8/8) lolos. Tes server terakhir yang dikonfirmasi: state 4/4 dan auth 7/7. Sprint 0B menambahkan tes engine, pemisahan script tes, README, dan mengeluarkan iklan-ascent dari git tanpa menghapus folder lokal. Perilaku engine yang dicatat ada di NOTES.md.

Sprint X menggunakan provider xAI: `.env.local` berisi `XAI_API_KEY` dan `GROK_MODEL` (default `grok-4-1-fast-non-reasoning`). Jangan simpan nilai rahasia di repo. Status Sprint X menunggu satu panggilan nyata yang dikonfirmasi pengguna.

Status sprint: Implementasi Sprint 6 privasi, disclaimer/rekomendasi, event, metrik admin, dokumentasi uji pengguna, dan pembaruan README selesai. Build lolos dan tes unit src 18/18 lolos. Seluruh `npm test` belum lolos karena tes server tidak dapat tersambung ke PostgreSQL dari lingkungan ini (`connect EACCES` ke port 5432); jalankan ulang dari terminal yang memiliki akses DATABASE_URL. Uji visual viewport 375, 768, 1280, dan 1920 belum dapat diverifikasi karena browser automation tidak tersedia; pemeriksaan kode responsif dilakukan, tanpa klaim lulus visual. Tidak ada bug tampilan yang terkonfirmasi; sisa verifikasi di atas masih terbuka.

Status sprint: Implementasi Sprint U selesai. Konsistensi basis data dan label hambatan, aksi mingguan yang terhubung ke metrik misi, pembaruan Beranda/Misi/Statistik/Diagnosis, disclosure perubahan skor, dan navigasi aktif sudah diperbarui. `npm run build` lolos dan `npm run test:unit` lolos (25 tes). Tes server belum terverifikasi: lingkungan kerja gagal menyambung ke PostgreSQL (`connect EACCES` pada port 5432); migrasi `005_mission_actions.sql` dan tes server perlu dijalankan dari terminal pengguna. Pemeriksaan breakpoint CSS dilakukan untuk 390, 768, 1280, dan 1920; pemeriksaan visual belum dapat dilakukan karena akses DB/server UI tidak tersedia. Sisa verifikasi server/visual masih terbuka.

Status Sprint D: Perapian markup dan CSS selesai untuk Beranda, Misi, Statistik, Diagnosis, field, tombol, kartu, dan navigasi. `npm run build` lolos; `npm run test:unit` lolos (25 tes). Tes server `server/state.test.ts` dan `server/auth.test.ts` dicoba, tetapi setup schema terhalang `connect EACCES` ke PostgreSQL port 5432 (20 tes dilewati). Pemeriksaan visual di browser belum dapat dilakukan di lingkungan ini; daftar cek 390, 768, 1280, dan 1920 disertakan dalam laporan. Belum menandai verifikasi Sprint D penuh sampai tes server dan tampilan dikonfirmasi.

Status Sprint M1 dan M2: baseline bulanan dan lintasan misi telah diimplementasikan. Migrasi 006 dan 007 diterapkan; seluruh tes `npm test` lolos (50/50) dan `npm run build` lolos. M2 menambahkan pilihan lintasan, aksi mingguan deterministik, progres otomatis, penyuntingan tabungan untuk lintasan dana darurat, dan syarat minimum hipotesis kebiasaan. Perubahan ini dikomit kumulatif karena perubahan M1 dan sprint sebelumnya belum committed saat M2 dimulai. Pemeriksaan visual manual 375, 768, 1280, dan 1920 belum dapat dilakukan karena browser access host tidak tersedia; pemeriksaan CSS saja tidak dianggap verifikasi visual.
