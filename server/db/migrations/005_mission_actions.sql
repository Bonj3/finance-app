ALTER TABLE missions
  ADD COLUMN action_metric text CHECK (action_metric IN ('emergency_months', 'debt_ratio', 'cashflow', 'savings_rate', 'experiments_done')),
  ADD COLUMN planned_amount bigint CHECK (planned_amount IS NULL OR planned_amount >= 0),
  ADD COLUMN actual_amount bigint CHECK (actual_amount IS NULL OR actual_amount >= 0);
