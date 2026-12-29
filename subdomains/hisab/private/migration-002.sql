CREATE TABLE IF NOT EXISTS hisab.accounts(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL CHECK(length(name) BETWEEN 1 AND 50), username text NOT NULL UNIQUE CHECK(username ~ '^[a-z0-9_.-]{3,40}$'), password_hash text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), claimed_at timestamptz);
CREATE TABLE IF NOT EXISTS hisab.account_sessions(hash text PRIMARY KEY, account uuid NOT NULL REFERENCES hisab.accounts, expires_at timestamptz NOT NULL DEFAULT now()+interval '90 days', last_seen timestamptz NOT NULL DEFAULT now(), revoked boolean NOT NULL DEFAULT false);
CREATE INDEX IF NOT EXISTS hisab_account_sessions_account ON hisab.account_sessions(account);
ALTER TABLE hisab.accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE hisab.account_sessions ENABLE ROW LEVEL SECURITY;
