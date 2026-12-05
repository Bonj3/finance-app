-- U1: tambah status 'achieved' dan kolom achieved_at pada primary_missions tanpa menghapus data lama.

ALTER TABLE primary_missions DROP CONSTRAINT IF EXISTS primary_missions_status_check;
ALTER TABLE primary_missions
  ADD CONSTRAINT primary_missions_status_check CHECK (status IN ('active', 'achieved', 'done', 'replaced'));

ALTER TABLE primary_missions
  ADD COLUMN IF NOT EXISTS achieved_at timestamptz;
