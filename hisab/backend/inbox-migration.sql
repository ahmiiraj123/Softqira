-- Additive only. Existing transactions, balances, membership and schedule choices are unchanged.
CREATE TABLE IF NOT EXISTS hisab.inbox_read_state (
 identity uuid PRIMARY KEY,
 read_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE hisab.inbox_read_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE hisab.recurring_payments ADD COLUMN IF NOT EXISTS inbox_status_at timestamptz;
