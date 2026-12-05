# Catatan Keputusan

## 2026-12-06 — Sidebar mode terang ikut halaman

- Keputusan: mode terang memakai sidebar `#f7faff` dengan teks `#0b1f4a` / `#3d5278`, item aktif `#e0edff`, dan bar `#2563eb`. Mode gelap tetap rail `#060d18` dengan aksen `#38bdf8`.
- Alasan: rail navy di samping halaman `#f0f6ff` terlihat seperti mode gelap yang tertinggal. Teks putih di atas bidang sky juga tidak terbaca di latar terang.
- Alternatif ditolak: mempertahankan navy di kedua mode, atau memakai `#38bdf8` sebagai bar di mode terang (kontrasnya lemah di atas putih).

## 2026-12-06 — Sidebar Oceanic Blue

- Keputusan: sidebar (`.nav.nav-side` saja) memakai dasar `#0a1628` / dark `#060d18`, item aktif `rgba(56,189,248,.12)` dengan bar dan ikon `#38bdf8`. Tombol "Catat transaksi" memakai `#2563eb` (hover `#1d4ed8`), bukan `#3b82f6`.
- Alasan: putih di atas `#3b82f6` hanya sekitar 3,7:1, di bawah WCAG AA untuk teks 14px. `#2563eb` dengan teks putih sekitar 5,2:1. Lime pada indikator aktif dihapus dari sidebar.
- Alternatif ditolak: mempertahankan `#3b82f6` persis (gagal kontras) atau mengubah nav ponsel (di luar permintaan).

## 2026-12-06 — Sidebar aplikasi lebih gelap

- Keputusan: sidebar setelah login (lebar ≥768px) memakai tinta `#0c1424`, item aktif `#17263d` dengan garis lime, dan baris akun (inisial + nama + label Profil). Lime hanya pada tombol Catat transaksi. Kurung `@media (hover: hover)` yang tertinggal ditutup agar aturan ini tidak tersangkut di dalam blok hover.
- Alasan: biru solid `#1d4ed8` terlalu terang. Item menu dan akun terlihat datar karena tidak punya permukaan yang terpisah. Navy `#101a30` sebelumnya kalah oleh latar `--solid` selama kurung media hover belum ditutup.
- Alternatif ditolak: mengubah token `--solid` global (ikut mengubah hero publik dan nav ponsel) atau membuat item aktif menjadi pil putih cerah.

## 2026-12-06 — Status `achieved` dan kenaikan target misi utama (U1)

- Keputusan: tambahkan status `'achieved'` dan kolom `achieved_at` secara aditif di `primary_missions` (migrasi `009_primary_mission_achieved.sql`). Saat metrik mencapai target pada pemuatan state normal (`getPrimaryMission`), status menjadi `'achieved'` tanpa membuat misi baru otomatis; misi baru hanya dibuat saat pengguna memilih `Naikkan target` (`POST /api/primary-mission/raise-target`, dengan batas aman dana darurat 6 bulan) atau `Pilih lintasan lain` (`PATCH /api/primary-mission/track`). `evaluatePrimaryMission` saat `reassess` mingguan tetap memfinalkan misi tercapai menjadi `'done'`.
- Alasan: memisahkan momen pencapaian (`achieved`) dari pilihan tindak lanjut menjaga pengguna sadar bahwa target sudah tercapai, sekaligus tetap kompatibel dengan alur `reassess` mingguan yang mengarsipkan misi sebagai `'done'`.
- Alternatif ditolak: langsung membuat misi baru di belakang layar saat target tercapai (membuat angka progres langsung turun tanpa konfirmasi pengguna), atau mengizinkan target dana darurat naik melebihi 6 bulan.

## 2026-12-06 — Tata letak dua kolom Beranda & urutan mobile (U1)

- Keputusan: pisahkan `.home-left-col` (`span-7`: skor, misi utama, 6 dimensi) dan `.home-right-col` (`span-5`: hambatan utama, misi minggu ini, arus kas bulanan) serta `.home-bottom-side` (`span-4`: bulan ini, batas belanja) dengan `grid-template-rows: auto; align-self: start;` pada layar `>= 1100px`, sementara pada `< 1100px` ketiga pembungkus memakai `display: contents` dengan CSS `order: 1..9` agar urutan mobile tepat: skor, hambatan, misi utama, dimensi, misi minggu ini, arus kas, bulan ini, catatan terakhir, batas belanja.
- Alasan: `align-items: stretch` dan `height: 100%` sebelumnya memaksa kartu Hambatan utama meregang setinggi kolom kiri; menumpuk kartu kanan dalam grid terpisah menyeimbangkan tinggi kolom sekaligus mempertahankan urutan baca mobile yang diinginkan.
- Alternatif ditolak: memindahkan elemen secara terpisah di DOM saja (tidak bisa membuat kolom kanan menumpuk rapat di desktop sambil menyisipkan Hambatan di antara Skor dan Misi utama di mobile).
- Pemeriksaan responsif 375/768/1280/1920 px: aturan CSS tata letak, `.data-basis-badge`, dan urutan mobile sudah diverifikasi lewat `src/home.test.tsx` dan build produksi; verifikasi visual langsung di browser host tetap menunggu Chrome dengan `DevToolsActivePort` aktif.

## 2026-12-05 — Pemeriksaan visual & alur P1b

- Keputusan: jangan mengklaim pemeriksaan visual browser di 375, 768, 1280, dan 1920 px sudah lolos karena subagent `browser` gagal terhubung ke Chrome (`DevToolsActivePort` tidak aktif di profil host). Simpan daftar uji manual untuk verifikasi pengguna di browser host, sementara verifikasi render SSR, proteksi route, dan checkout end-to-end dijalankan lewat `src/pricing.test.tsx` dan `server/subscription.test.ts`.
- Daftar cek manual P1b di browser (`http://localhost:5173`):
  - `375 px`: `/harga` (3 kartu menumpuk 1 kolom, tabel perbandingan scroll horizontal rapi di `.pub-table-wrap`, tanpa overflow angka) dan `/app/langganan` (kartu status + pilih paket + ringkasan + riwayat menumpuk rapi).
  - `768 px`: `/harga` (3 kolom kartu paket `.pub-pricing-grid`, tautan `Harga` tampil di navbar & footer) dan `/app/langganan` (2 kolom pilihan paket, nav rail 72 px).
  - `1280 px` & `1920 px`: `/harga`, `/app/langganan`, dan tab Profil (tautan ke `/app/langganan` + riwayat tanggal Indonesia + label `uji`), kontras badge `"Mode uji — tanpa transaksi nyata"` dan `"Segera hadir"`, serta fokus keyboard.
- Alternatif ditolak: melaporkan pemeriksaan CSS sebagai verifikasi visual browser yang sudah lolos.

## 2026-12-05 — Pembatalan langganan kembali ke Gratis langsung (P1a)

- Keputusan: `DELETE /api/subscription` langsung membatalkan langganan aktif (`status = 'cancelled'`, `cancelled_at = now()`) dan menurunkan `profiles.plan` ke `'free'` dalam satu transaksi, tanpa menunggu akhir periode `renews_at`.
- Alasan: di mode uji localhost tanpa pembayaran nyata, pengguna dan penguji harus bisa melihat efek penurunan paket (penegakan batas AI/misi/lintasan) seketika. Jika tetap mempertahankan akses sampai akhir periode, perilaku downgrade sulit diverifikasi dalam uji lokal.
- Alternatif ditolak: menunda downgrade sampai `renews_at` lewat scheduler/grace period (kompleksitas tinggi dan tidak perlu sebelum pembayaran nyata).

## 2026-12-05 — Penegakan `plan` di profil & dua akun demo (P1a)

- Keputusan: `PUT /api/profile` dan `PATCH /api/profile` menghapus `plan` dari skema pembaruan profil dan selalu mempertahankan `profiles.plan` yang tersimpan di DB; perubahan `plan` hanya lewat `POST /api/subscription` dan `DELETE /api/subscription`. Selain itu, `seed:demo` menyiapkan dua akun contoh: `demo@ascent.id` (`plus`) dan `gratis@ascent.id` (`free`).
- Alasan: `App.tsx` masih mengirim objek `profile` utuh ke `/api/profile`, sehingga mengabaikan `plan` di skema Zod (bukan `.strict()` yang melempar 400) mencegah klien memalsukan paket tanpa memutus sinkronisasi profil normal. Dua akun contoh memudahkan pengujian UI Gratis dan Plus/Pro secara paralel.
- Alternatif ditolak: menolak seluruh `PUT /api/profile` jika ada kunci `plan` (akan mematahkan `flushProfile`), atau hanya menyediakan satu akun demo.

## 2026-12-05 — Tidak membuat commit ulang M1+M2

- Keputusan: biarkan commit `4bf773b` (`update`) sebagai commit kumulatif M1+M2; jangan amend atau membuat commit kedua dengan pesan "M1+M2: baseline bulanan dan lintasan misi".
- Alasan: `git status` bersih; worktree sudah berisi migrasi 006/007 dan kode terkait. Amend dilarang karena commit itu bukan milik sesi ini dan sudah di `origin/main`.
- Alternatif ditolak: `git commit --amend` atau reset + commit ulang (mengubah history yang sudah di-push).

## 2026-12-05 — Memulai M2 di atas M1 yang belum di-commit

- Keputusan: pertahankan semua perubahan M1 dan sprint sebelumnya di worktree; jangan membuat commit parsial M1 sebelum M2 selesai. Setelah tes dan build M2 lolos, buat satu commit kumulatif dengan pesan M2 yang diminta.
- Alasan: riwayat Git yang diperiksa hanya memiliki `90c08e1` dan `09a4c19`; perubahan M1 belum committed. Kode M2 bergantung pada file dan perubahan lintas sprint yang sudah ada. Commit M1 terpisah sekarang akan memerlukan pengambilan ulang/pemisahan banyak hunk dan berisiko memutus dependensi atau memasukkan perubahan lama dengan batas yang keliru.
- Alternatif ditolak: membuang perubahan lama atau menganggap M1 sudah committed; keduanya bertentangan dengan status aktual dan berisiko kehilangan pekerjaan.

## 2026-12-05 — Target awal tiap lintasan

- Keputusan: `dana_darurat` memakai target 2 bulan (3 bulan untuk bottleneck `healthy`); `naikkan_penghasilan` menargetkan baseline pendapatan naik 10%, dengan kenaikan minimum Rp50.000 saat baseline sangat kecil/nol; `rem_pengeluaran` menurunkan porsi non-pokok terhadap total pengeluaran sebesar 10 poin persentase, minimum nol.
- Alasan: spesifikasi menentukan metrik dan contoh, tetapi belum menentukan target kuantitatif lintasan penghasilan/pengeluaran. Target 10% dan 10 poin persentase memberi nilai terukur tanpa menjanjikan hasil; batas kenaikan minimum mencegah target nol ketika belum ada pendapatan.
- Alternatif ditolak: mengukur penghasilan lewat jumlah eksperimen (tidak sesuai metrik baseline pendapatan) dan menurunkan non-pokok sebagai persentase pendapatan (tidak sesuai porsi pengeluaran).

## 2026-12-05 — Aksi mingguan mengikuti lintasan aktif

- Keputusan: aksi dana darurat memakai nominal `(kebutuhan pokok baseline × target bulan − aset/tabungan) ÷ minggu tersisa`, dibulatkan ke Rp5.000 terdekat dengan minimum Rp5.000. Lintasan penghasilan menghasilkan eksperimen skill/kanal/jam; rem pengeluaran membatasi kategori non-pokok terbesar berdasarkan catatan baseline.
- Alasan: aksi harus dihasilkan kode dan paling tidak satu aksi mingguan harus tetap tertaut ke lintasan aktif. Untuk dua lintasan non-tabungan, hasil diukur otomatis dari baseline berikutnya; tidak meminta angka dampak mentah.
- Alternatif ditolak: nominal dari LLM, atau mempertahankan aksi pertama yang dipilih dari hipotesis lama setelah lintasan diganti.

## 2026-12-05 — Syarat hipotesis kebiasaan

- Keputusan: gunakan `users.created_at` yang dimuat bersama state; hipotesis kebiasaan masuk hanya jika akun berumur minimal tujuh hari dan memiliki minimal satu transaksi.
- Alasan: tanggal transaksi tertua tidak membuktikan umur akun, sedangkan tanggal pembuatan akun sudah tersedia dan dapat difilter berdasarkan ID pengguna sesi.
- Alternatif ditolak: memakai tanggal transaksi pertama sebagai umur akun.

## Pemeriksaan visual M2

- 375 px: belum diverifikasi visual; browser access host menyatakan tidak tersedia. Saat pemeriksaan manual, cek kartu lintasan menumpuk, input tabungan, dan navigasi bawah.
- 768 px: belum diverifikasi visual; cek grid dimensi 3 kolom dan satu logo.
- 1280 px: belum diverifikasi visual; cek misi utama tepat di bawah skor dan tidak ada celah kolom.
- 1920 px: belum diverifikasi visual; cek lebar konten, keterbacaan kartu, dan format tanggal.
- Keputusan: jangan melaporkan pemeriksaan CSS sebagai pemeriksaan visual yang lolos. Browser host gagal disediakan oleh lingkungan, sehingga checklist tetap untuk uji manual pengguna.
- Alternatif ditolak: menyatakan semua ukuran lolos berdasarkan inspeksi stylesheet saja, karena itu tidak mendeteksi clipping/overflow aktual di browser.

## 2026-12-05 — Verifikasi migrasi dan tes M2

- Keputusan: jalankan migrasi 007 dan seluruh tes server bersama unit melalui proses dengan akses database; hasilnya 50 tes lulus.
- Alasan: sandbox awal menolak koneksi database, tetapi proses dengan akses yang disetujui dapat menjangkau DB; hasil akhir lebih bermakna daripada melewati tes server.
- Alternatif ditolak: menandai server suite dilewati atau hanya melaporkan hasil unit.
