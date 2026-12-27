ALTER TABLE hisab.members ADD COLUMN IF NOT EXISTS left_at timestamptz;
ALTER TABLE hisab.families ADD COLUMN IF NOT EXISTS archived_at timestamptz;
