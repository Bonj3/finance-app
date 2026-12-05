# Catatan Keputusan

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
