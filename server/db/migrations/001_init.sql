-- Migrasi awal Ascent: tabel inti, index user_id, foreign key CASCADE, dan RLS deny-all.

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  name text NOT NULL,
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_sessions_user_id ON sessions(user_id);

CREATE TABLE profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  onboarded boolean NOT NULL DEFAULT false,
  name text NOT NULL DEFAULT '',
  skill text NOT NULL DEFAULT '',
  skill_demand text NOT NULL DEFAULT 'unknown' CHECK (skill_demand IN ('low', 'mid', 'high', 'unknown')),
  hours_per_week integer NOT NULL DEFAULT 5,
  assets bigint NOT NULL DEFAULT 0,
  debts bigint NOT NULL DEFAULT 0,
  debt_payment bigint NOT NULL DEFAULT 0,
  est_income bigint NOT NULL DEFAULT 0,
  est_essential bigint NOT NULL DEFAULT 0,
  budget bigint NOT NULL DEFAULT 0,
  plan text NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'plus')),
  ai_consent boolean NOT NULL DEFAULT false,
  evidence jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_profiles_user_id ON profiles(user_id);

CREATE TABLE transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('income', 'expense')),
  amount bigint NOT NULL CHECK (amount >= 0),
  category text NOT NULL,
  tx_date date NOT NULL,
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_transactions_user_id ON transactions(user_id);
CREATE INDEX idx_transactions_user_date ON transactions(user_id, tx_date DESC);

CREATE TABLE score_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  score numeric(5,2) NOT NULL CHECK (score >= 0 AND score <= 100),
  bottleneck_id text,
  income bigint NOT NULL DEFAULT 0,
  expense bigint NOT NULL DEFAULT 0,
  cashflow bigint NOT NULL DEFAULT 0,
  net_worth bigint NOT NULL DEFAULT 0,
  emergency_months numeric(6,2) NOT NULL DEFAULT 0,
  breakdown jsonb NOT NULL DEFAULT '{}'::jsonb,
  recorded_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_score_snapshots_user_id ON score_snapshots(user_id);
CREATE INDEX idx_score_snapshots_user_recorded ON score_snapshots(user_id, recorded_at DESC);

CREATE TABLE missions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  week_start date NOT NULL,
  hyp_id text NOT NULL CHECK (hyp_id IN ('skill', 'access', 'time', 'habit', 'leak', 'debt')),
  kind text NOT NULL CHECK (kind IN ('build', 'experiment')),
  title text NOT NULL,
  detail text NOT NULL,
  done boolean NOT NULL DEFAULT false,
  result text CHECK (result IN ('support', 'against', 'unclear')),
  is_current boolean NOT NULL DEFAULT true,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_missions_user_id ON missions(user_id);
CREATE INDEX idx_missions_user_week ON missions(user_id, week_start DESC);

CREATE TABLE weekly_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mission_id uuid REFERENCES missions(id) ON DELETE SET NULL,
  week_start date NOT NULL,
  action_type text NOT NULL,
  title text NOT NULL,
  done boolean NOT NULL DEFAULT false,
  result text CHECK (result IN ('support', 'against', 'unclear')),
  notes text,
  performed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_weekly_actions_user_id ON weekly_actions(user_id);
CREATE INDEX idx_weekly_actions_user_week ON weekly_actions(user_id, week_start DESC);

CREATE TABLE ai_outputs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sig text NOT NULL,
  model text NOT NULL,
  note text NOT NULL DEFAULT '',
  hyps jsonb NOT NULL,
  report jsonb NOT NULL,
  generated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_ai_outputs_user_id ON ai_outputs(user_id);
CREATE INDEX idx_ai_outputs_user_generated ON ai_outputs(user_id, generated_at DESC);

CREATE TABLE events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event_name text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_events_user_id ON events(user_id);
CREATE INDEX idx_events_user_created ON events(user_id, created_at DESC);

-- Aktifkan RLS tanpa policy (deny-all untuk akses publik Supabase API).
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE score_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE missions ENABLE ROW LEVEL SECURITY;
ALTER TABLE weekly_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_outputs ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
