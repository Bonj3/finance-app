-- Penyelarasan schema Ascent: snap_date harian, primary_missions, relasi missions, hapus weekly_actions, constraint email lowercase, dan hapus index redundan.

-- a. score_snapshots: tambah snap_date (zona waktu Asia/Jakarta) + unique index (user_id, snap_date)
ALTER TABLE score_snapshots
  ADD COLUMN snap_date date NOT NULL DEFAULT ((now() AT TIME ZONE 'Asia/Jakarta')::date);

CREATE UNIQUE INDEX idx_score_snapshots_user_snap_date
  ON score_snapshots(user_id, snap_date);

-- b. primary_missions: maksimal satu mission aktif per pengguna + RLS deny-all
CREATE TABLE primary_missions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  bottleneck_id text NOT NULL,
  objective text NOT NULL,
  metric_key text NOT NULL,
  start_value numeric NOT NULL,
  target_value numeric NOT NULL,
  deadline date NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'done', 'replaced')),
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_primary_missions_user_id ON primary_missions(user_id);
CREATE UNIQUE INDEX idx_primary_missions_one_active
  ON primary_missions(user_id)
  WHERE status = 'active';

ALTER TABLE primary_missions ENABLE ROW LEVEL SECURITY;

-- c. missions: relasi opsional ke primary_missions
ALTER TABLE missions
  ADD COLUMN primary_mission_id uuid REFERENCES primary_missions(id) ON DELETE SET NULL;

-- d. pastikan weekly_actions kosong sebelum dihapus
DO $$
BEGIN
  IF (SELECT count(*) FROM weekly_actions) > 0 THEN
    RAISE EXCEPTION 'Tabel weekly_actions tidak kosong, batalkan DROP TABLE';
  END IF;
END $$;

DROP TABLE weekly_actions;

-- e. users: pastikan email selalu huruf kecil
ALTER TABLE users
  ADD CONSTRAINT email_lowercase CHECK (email = lower(email));

-- f. profiles: hapus index yang redundan dengan constraint UNIQUE(user_id)
DROP INDEX idx_profiles_user_id;
