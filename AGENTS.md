Baca AGENTS.md dulu. Lanjutkan pekerjaan tanpa berhenti kecuali ada konflik BARU dengan spesifikasi.

DB: pengguna menjalankan `db:migrate` dan tes server di terminal yang punya akses Postgres. Kalau terminal agen error (ENOMEM / env tidak terbaca / `connect EACCES`), minta pengguna menjalankan perintahnya, lalu lanjutkan pekerjaan lain.

Sprint X menggunakan provider xAI: `.env.local` berisi `XAI_API_KEY` dan `GROK_MODEL` (default `grok-4-1-fast-non-reasoning`). Jangan simpan nilai rahasia di repo.

## Aturan project

- Jangan berhenti meminta persetujuan. Analisis kode, putuskan, kerjakan. Catat tiap keputusan non-trivial di `docs/DECISIONS.md` (tanggal, keputusan, alasan, alternatif ditolak).
- Migrasi hanya aditif (tambah kolom/tabel/view). Dilarang DROP, TRUNCATE, atau menghapus data. Pakai nomor migrasi berikutnya yang kosong.
- Jangan ubah `src/validator.ts`. `detectBottlenecks()` hanya diubah bila perlu dan alasannya dicatat.
- Mesin deterministik menghitung semua angka; LLM hanya menafsirkan. Hanya angka agregat yang dikirim ke LLM.
- Tidak ada klaim palsu di UI: tidak ada testimoni atau statistik karangan, tidak ada klaim pembayaran nyata. Contoh persona diberi label "contoh".
- Selesai sprint: `npm test` hijau, `npm run build` sukses, perbarui AGENTS.md (status sprint) dan `docs/SCHEMA.md`, git commit `"<kode sprint>: <ringkasan>"`, tampilkan `git diff --stat`.
- Tes yang butuh database dilewati otomatis bila `DATABASE_URL` tidak ada. Bila tes gagal, perbaiki sampai 3 kali; bila masih gagal, commit yang hijau dan catat sisanya di `DECISIONS.md`.
- Laporan akhir sprint maksimal 15 baris.
- Bahasa UI: Bahasa Indonesia, sapaan "kamu". Tanggal dan angka format Indonesia.

## Status sprint

0, 1, 1B, 2, 3, R, T, L1, L2, 4, 5, 6, M1, M2, P1a, P1b, U1 selesai.

U1: tata letak dua kolom Beranda seimbang (`.home-left-col`/`.home-right-col` + urutan mobile 1..9), kartu Hambatan utama diperkaya (dimensi terkait + skor + arti + tombol Lihat diagnosis + copy khusus `healthy` saat misi tercapai), perbaikan `.data-basis-badge` agar tidak meregang, serta status misi `achieved` (`009_primary_mission_achieved.sql`, lencana `Tercapai`, `Naikkan target` batas aman 6 bulan, `Pilih lintasan lain`). Pemeriksaan visual manual 375/768/1280/1920 belum dikonfirmasi di browser host.

P1b: halaman publik `/harga` (3 paket, tabel perbandingan, FAQ singkat, label `Segera hadir`), halaman `/app/langganan` (butuh login, checkout mode uji & pembatalan), tautan & riwayat di Profil, paywall ke `/app/langganan`, serta penghapusan `PlusSheet`. Pemeriksaan visual manual 375/768/1280/1920 belum dikonfirmasi di browser host.

P1a: fondasi paket (`free`|`plus`|`pro`), tabel `subscriptions` (migrasi 008), penegakan server, kuota diagnosis, event, dan dua akun contoh.

M1+M2: baseline bulanan (migrasi 006) dan lintasan misi (migrasi 007) sudah diimplementasikan. Pemeriksaan visual manual 375, 768, 1280, dan 1920 belum dikonfirmasi di browser host.

Catatan historis sprint 4–D dan 0B/U/X tetap di git history; jangan mengulang tugas yang sudah selesai.
