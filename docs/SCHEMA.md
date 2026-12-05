# Skema Database Ascent (Postgres)

Dokumen ini menjadi rujukan pemetaan antara tabel database Postgres (migrasi `001_init.sql` + `002_align_schema.sql`) dan `State` aplikasi di `src/lib.ts`.

## Konvensi Umum

- **Isolasi & RLS**: Semua tabel mengaktifkan `ROW LEVEL SECURITY` tanpa policy (`deny-all` untuk akses publik Supabase API). Semua query dari backend Express wajib memfilter `user_id` dari sesi aktif.
- **Tipe Angka**: Nominal rupiah memakai `bigint`, skor/rasio memakai `numeric`, dan driver `pg` di `server/db/pool.ts` mem-parse OID `20` (`bigint`) dan OID `1700` (`numeric`) menjadi `number`.
- **Waktu**: Kolom timestamp memakai `timestamptz`. Kolom `updated_at` **diisi oleh kode aplikasi** pada setiap `UPDATE` (tidak memakai trigger database).
- **Migrasi**: Tabel `schema_migrations` mencatat file migrasi yang sudah dijalankan (`version`, `applied_at`).

---

## Pemetaan Tabel → Bidang `State`

| Tabel | Bidang `State` / Peran | Catatan Kunci |
| --- | --- | --- |
| `users` | Akun autentikasi | `email` wajib huruf kecil (`email_lowercase`: `email = lower(email)`). |
| `sessions` | Sesi login server | `token_hash` unik, `user_id` FK `ON DELETE CASCADE`. |
| `profiles` | `State.onboarded` + `State.profile` + `State.evidence` | 1 baris per user (`user_id` `UNIQUE`). Kolom `evidence` bertipe `jsonb` (`Partial<Record<HypId, number>>`). |
| `subscriptions` | Langganan uji per user | `plan` (`plus\|pro`), `status` (`active\|cancelled`), `price_idr`, `mode` (default `'test'`). Maksimal 1 baris `status = 'active'` per user (`idx_subscriptions_one_active`). |
| `transactions` | `State.txs` (`Tx[]`) | `amount` bertipe `bigint`, `tx_date` bertipe `date` (`YYYY-MM-DD`). Ringkasan bulanan dibaca melalui view `monthly_summary` dan bulan kalender dihitung dalam zona `Asia/Jakarta`. |
| `monthly_summary` (view) | Rekap aliran bulanan | Satu baris per `user_id` dan bulan: `income`, `essential`, `non_essential`, `record_days`, `is_complete`. Lengkap berarti bulan kalender sudah lewat dan memiliki minimal 14 hari transaksi berbeda. Tidak membuat tabel baru. |
| `missions` | `State.week` & `State.history` (`Week` / `Mission[]`) | `is_current = true` → `State.week.missions`; `is_current = false` dikelompokkan per `week_start` → `State.history`. Mendukung `primary_mission_id` (`ON DELETE SET NULL`). |
| `primary_missions` | Mission utama (tujuan terukur) | Maksimal 1 baris `status = 'active'` per `(user_id, track)` (`idx_primary_missions_active_track`); jumlah lintasan aktif dibatasi paket (Gratis 1, Plus/Pro 3). `track` menentukan lintasan `dana_darurat`, `naikkan_penghasilan`, atau `rem_pengeluaran`; baseline pendapatan/kebutuhan berasal dari `computeMetrics()`. |
| `score_snapshots` | Riwayat skor keuangan | Maksimal 1 snapshot per user per hari WIB (`snap_date`, default `(now() AT TIME ZONE 'Asia/Jakarta')::date`, unique `(user_id, snap_date)`). |
| `ai_outputs` | `State.ai` (`AiResult \| null`) | Menyimpan `sig`, `model`, `note`, `hyps` (`jsonb`), `report` (`jsonb`), `generated_at`. |
| `events` | Log aktivitas/event server | Audit event per `user_id` (`event_name`, `payload` `jsonb`). |

---

## Detail Kolom Penting & Bentuk JSON `breakdown`

### 1. `profiles` → `State.onboarded`, `State.profile`, `State.evidence`

| Kolom DB | Tipe | Pemetaan `State` |
| --- | --- | --- |
| `onboarded` | `boolean` | `State.onboarded` |
| `name` | `text` | `State.profile.name` |
| `skill` | `text` | `State.profile.skill` |
| `skill_demand` | `text` (`low\|mid\|high\|unknown`) | `State.profile.skillDemand` |
| `hours_per_week` | `integer` | `State.profile.hoursPerWeek` |
| `assets` | `bigint` | `State.profile.assets` |
| `debts` | `bigint` | `State.profile.debts` |
| `debt_payment` | `bigint` | `State.profile.debtPayment` |
| `est_income` | `bigint` | `State.profile.estIncome` |
| `est_essential` | `bigint` | `State.profile.estEssential` |
| `budget` | `bigint` | `State.profile.budget` |
| `plan` | `text` (`free\|plus\|pro`) | `State.profile.plan` |
| `ai_consent` | `boolean` | `State.profile.aiConsent` |
| `evidence` | `jsonb` | `State.evidence` |

### 2. `transactions` → `State.txs` (`Tx`)

| Kolom DB | Tipe | Pemetaan `Tx` |
| --- | --- | --- |
| `id` | `uuid` | `tx.id` |
| `type` | `text` (`income\|expense`) | `tx.type` |
| `amount` | `bigint` | `tx.amount` |
| `category` | `text` | `tx.category` |
| `tx_date` | `date` | `tx.date` (`YYYY-MM-DD`) |
| `note` | `text \| null` | `tx.note` |

### 3. `missions` → `State.week` & `State.history`

| Kolom DB | Tipe | Pemetaan `Week` / `Mission` |
| --- | --- | --- |
| `id` | `uuid` | `mission.id` |
| `week_start` | `date` | `week.start` (`YYYY-MM-DD`, Senin) |
| `primary_mission_id` | `uuid \| null` | Relasi opsional ke `primary_missions.id` |
| `hyp_id` | `text` (`skill\|access\|time\|habit\|leak\|debt`) | `mission.hypId` |
| `kind` | `text` (`build\|experiment`) | `mission.kind` |
| `title` | `text` | `mission.title` |
| `detail` | `text` | `mission.detail` |
| `done` | `boolean` | `mission.done` |
| `result` | `text \| null` (`support\|against\|unclear`) | `mission.result` |
| `is_current` | `boolean` | `true` → `State.week`, `false` → `State.history` |
| `completed_at` | `timestamptz \| null` | Waktu misi diselesaikan |

### 4. `primary_missions` → Mission Utama

| Kolom DB | Tipe | Keterangan |
| --- | --- | --- |
| `id` | `uuid` | Primary key |
| `user_id` | `uuid` | FK `users(id) ON DELETE CASCADE` |
| `bottleneck_id` | `text` | ID bottleneck target (`income_ceiling`, `negative_cashflow`, `debt`, `leak`, `emergency`, `healthy`) |
| `track` | `text` | Lintasan aktif (`dana_darurat`, `naikkan_penghasilan`, `rem_pengeluaran`); default lama dipetakan dari bottleneck saat migrasi 007. |
| `objective` | `text` | Rumusan tujuan utama untuk user |
| `metric_key` | `text` | Kunci metrik otomatis: `emergency_months`, `monthly_income`, atau `non_essential_share`. |
| `start_value` | `numeric` | Nilai metrik saat mission dimulai |
| `target_value` | `numeric` | Target metrik yang ingin dicapai |
| `deadline` | `date` | Batas tanggal target (`YYYY-MM-DD`) |
| `status` | `text` (`active\|achieved\|done\|replaced`) | Partial unique index pada `(user_id, track) WHERE status = 'active'` (`idx_primary_missions_active_track`) |
| `achieved_at` | `timestamptz \| null` | Waktu target misi tercapai sebelum pengguna menaikkan target atau pindah lintasan (migrasi `009_primary_mission_achieved.sql`) |
| `completed_at` | `timestamptz \| null` | Waktu target selesai / diganti |

Pemetaan rekomendasi lintasan: `emergency`/`debt`/`healthy` → `dana_darurat`, `income_ceiling` → `naikkan_penghasilan`, serta `leak`/`negative_cashflow` → `rem_pengeluaran`. Pilihan lintasan tersimpan di `primary_missions.track`. Koreksi metrik mentah lama tidak dipakai; progres dibaca ulang dari metrik dan baseline terbaru.

### 5. `score_snapshots` → Riwayat Skor & Bentuk JSON `breakdown`

| Kolom DB | Tipe | Keterangan |
| --- | --- | --- |
| `score` | `numeric(5,2)` | Skor total (`0..100`) hasil perhitungan deterministik |
| `snap_date` | `date` | Tanggal snapshot (WIB `Asia/Jakarta`), unik per `(user_id, snap_date)` |
| `bottleneck_id` | `text \| null` | Bottleneck utama saat snapshot |
| `income` | `bigint` | Ringkasan pemasukan bulanan |
| `expense` | `bigint` | Ringkasan pengeluaran bulanan |
| `cashflow` | `bigint` | Arus kas (`income - expense`) |
| `net_worth` | `bigint` | Kekayaan bersih (`assets - debts`) |
| `emergency_months` | `numeric(6,2)` | Kecukupan dana darurat (bulan) |
| `basis` | `smallint` (`0..3`) | Tingkat dasar data: estimasi, estimasi + transaksi bulan berjalan, 1–2 bulan catatan, atau 3 bulan catatan. |
| `basis_months` | `smallint` (`0..3`) | Jumlah bulan kalender selesai yang memenuhi minimal 14 hari catatan dan dipakai sebagai baseline. |
| `breakdown` | `jsonb` | Rincian sub-skor + metrik dasar (format di bawah) |
| `recorded_at` | `timestamptz` | Waktu pencatatan snapshot |

Bentuk JSON `score_snapshots.breakdown`:

```json
{
  "cashflow": 0,
  "liquidity": 0,
  "debt": 0,
  "wealth": 0,
  "resilience": 0,
  "earning": 0,
  "metrics": {
    "income": 0,
    "expense": 0,
    "essential": 0,
    "nonEssential": 0,
    "cashflow": 0,
    "savingsRate": 0,
    "debtPayment": 0,
    "debtRatio": 0,
    "emergencyMonths": 0,
    "netWorth": 0,
    "maxSurplus": 0,
    "monthsToEF": 0,
    "incomeSources": 0,
    "recordDays30": 0,
    "basisLevel": 0,
    "basisMonths": 0,
    "currentMonthIncome": 0,
    "currentMonthExpense": 0,
    "currentMonthEssential": 0,
    "currentMonthDays": 0
  }
}
```

> Catatan: `metrics.monthsToEF` bisa `null` pada JSON bila `monthsToEF === Infinity` di JavaScript.

### 6. `ai_outputs` → `State.ai` (`AiResult`)

| Kolom DB | Tipe | Pemetaan `AiResult` |
| --- | --- | --- |
| `sig` | `text` | `ai.sig` |
| `model` | `text` | `ai.model` |
| `note` | `text` | `ai.note` |
| `hyps` | `jsonb` | `ai.hyps` (`Hypothesis[]`) |
| `report` | `jsonb` | `ai.report` (`Report`) |
| `generated_at` | `timestamptz` | `ai.at` (ISO string) |

### 7. `subscriptions` → Langganan Uji (Migrasi `008_subscriptions.sql`)

| Kolom DB | Tipe | Keterangan |
| --- | --- | --- |
| `id` | `uuid` | Primary key |
| `user_id` | `uuid` | FK `users(id) ON DELETE CASCADE` |
| `plan` | `text` (`plus\|pro`) | Paket berbayar uji |
| `status` | `text` (`active\|cancelled`) | Partial unique index `idx_subscriptions_one_active` pada `(user_id) WHERE status = 'active'` |
| `price_idr` | `bigint` | Harga uji bulanan dalam rupiah |
| `mode` | `text` | Default `'test'` (bukan pembayaran nyata) |
| `started_at` | `timestamptz` | Waktu langganan dimulai |
| `renews_at` | `timestamptz \| null` | Perkiraan perpanjangan uji |
| `cancelled_at` | `timestamptz \| null` | Waktu pembatalan (diisi saat downgrade ke `free`) |
