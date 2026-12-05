-- Ringkasan transaksi per bulan kalender; tanggal transaksi adalah DATE dan mengikuti zona Asia/Jakarta.
CREATE OR REPLACE VIEW monthly_summary AS
SELECT
  user_id,
  date_trunc('month', tx_date)::date AS month_start,
  SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END)::bigint AS income,
  SUM(CASE WHEN type = 'expense' AND category IN ('makan', 'tinggal', 'transport', 'tagihan', 'kesehatan', 'pendidikan', 'cicilan') THEN amount ELSE 0 END)::bigint AS essential,
  SUM(CASE WHEN type = 'expense' AND category NOT IN ('makan', 'tinggal', 'transport', 'tagihan', 'kesehatan', 'pendidikan', 'cicilan') THEN amount ELSE 0 END)::bigint AS non_essential,
  COUNT(DISTINCT tx_date)::integer AS record_days,
  (date_trunc('month', tx_date)::date < date_trunc('month', (now() AT TIME ZONE 'Asia/Jakarta')::date)::date
    AND COUNT(DISTINCT tx_date) >= 14) AS is_complete
FROM transactions
GROUP BY user_id, date_trunc('month', tx_date)::date;

ALTER TABLE score_snapshots
  ADD COLUMN basis smallint NOT NULL DEFAULT 0 CHECK (basis BETWEEN 0 AND 3),
  ADD COLUMN basis_months smallint NOT NULL DEFAULT 0 CHECK (basis_months BETWEEN 0 AND 3);
