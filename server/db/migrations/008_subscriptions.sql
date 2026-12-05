-- P1a: paket free|plus|pro, tabel langganan uji, dan beberapa lintasan aktif sesuai paket.
-- Constraint plan diganti tanpa menghapus baris. Index satu misi aktif diganti index unik per lintasan
-- supaya plus/pro bisa punya hingga 3 lintasan aktif tanpa menghapus data lama.

ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_plan_check;
ALTER TABLE profiles ADD CONSTRAINT profiles_plan_check CHECK (plan IN ('free', 'plus', 'pro'));

CREATE TABLE subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan text NOT NULL CHECK (plan IN ('plus', 'pro')),
  status text NOT NULL CHECK (status IN ('active', 'cancelled')),
  price_idr bigint NOT NULL CHECK (price_idr >= 0),
  mode text NOT NULL DEFAULT 'test',
  started_at timestamptz NOT NULL DEFAULT now(),
  renews_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_subscriptions_user_id ON subscriptions(user_id);
CREATE UNIQUE INDEX idx_subscriptions_one_active ON subscriptions(user_id) WHERE status = 'active';

ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;

DROP INDEX IF EXISTS idx_primary_missions_one_active;
CREATE UNIQUE INDEX IF NOT EXISTS idx_primary_missions_active_track
  ON primary_missions (user_id, track)
  WHERE status = 'active';
