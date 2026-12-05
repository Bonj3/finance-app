ALTER TABLE primary_missions ADD COLUMN track text;

UPDATE primary_missions
SET track = CASE
  WHEN bottleneck_id = 'income_ceiling' THEN 'naikkan_penghasilan'
  WHEN bottleneck_id IN ('leak', 'negative_cashflow') THEN 'rem_pengeluaran'
  ELSE 'dana_darurat'
END
WHERE track IS NULL;

ALTER TABLE primary_missions
  ALTER COLUMN track SET DEFAULT 'dana_darurat',
  ALTER COLUMN track SET NOT NULL,
  ADD CONSTRAINT primary_missions_track_allowed CHECK (track IN ('dana_darurat', 'naikkan_penghasilan', 'rem_pengeluaran'));
