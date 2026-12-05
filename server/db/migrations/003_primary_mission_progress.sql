ALTER TABLE primary_missions
  ADD COLUMN current_value numeric NOT NULL DEFAULT 0,
  ADD COLUMN progress integer NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  ADD COLUMN manual_value numeric,
  ADD COLUMN progress_updated_at timestamptz NOT NULL DEFAULT now();

CREATE INDEX idx_ai_outputs_user_hour ON ai_outputs(user_id, generated_at DESC);
