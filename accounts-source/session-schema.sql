-- Additive only. Central broker stores one hashed browser credential per live Neon Auth session.
CREATE TABLE IF NOT EXISTS softqira_sso.account_browser_sessions (
 session_id uuid PRIMARY KEY, subject uuid NOT NULL, cookie_hash text UNIQUE NOT NULL CHECK(length(cookie_hash)=64),
 created_at timestamptz NOT NULL DEFAULT now(), revoked_at timestamptz
);
CREATE TABLE IF NOT EXISTS softqira_sso.account_app_grants (
 token_hash text PRIMARY KEY CHECK(length(token_hash)=64), session_id uuid NOT NULL REFERENCES softqira_sso.account_browser_sessions(session_id) ON DELETE CASCADE,
 audience text NOT NULL CHECK(audience IN ('main','admin','tools','hisab','kamyti')), expires_at timestamptz NOT NULL DEFAULT now()+interval '15 minutes'
);
CREATE INDEX IF NOT EXISTS account_app_grant_session ON softqira_sso.account_app_grants(session_id,audience,expires_at);
ALTER TABLE softqira_sso.account_browser_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE softqira_sso.account_app_grants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON softqira_sso.account_browser_sessions,softqira_sso.account_app_grants FROM PUBLIC;

-- Links uses a separately scoped grant table; preserve earlier deployed tokens.
CREATE TABLE IF NOT EXISTS softqira_sso.links_app_grants (
 token_hash text PRIMARY KEY CHECK(length(token_hash)=64),
 session_id uuid NOT NULL REFERENCES softqira_sso.account_browser_sessions(session_id) ON DELETE CASCADE,
 expires_at timestamptz NOT NULL DEFAULT now()+interval '15 minutes'
);
CREATE INDEX IF NOT EXISTS links_app_grant_session ON softqira_sso.links_app_grants(session_id,expires_at);
ALTER TABLE softqira_sso.links_app_grants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON softqira_sso.links_app_grants FROM PUBLIC;
