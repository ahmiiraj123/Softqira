-- Additive migration; run with the Accounts backend's database owner.
CREATE TABLE IF NOT EXISTS softqira_sso.account_favorites (
  subject uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('app', 'tool')),
  item_id text NOT NULL CHECK (item_id ~ '^[a-z0-9]([a-z0-9-]{0,98}[a-z0-9])?$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (subject,kind,item_id)
);
ALTER TABLE softqira_sso.account_favorites ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE softqira_sso.account_favorites FROM PUBLIC;
