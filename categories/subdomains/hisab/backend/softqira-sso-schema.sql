CREATE SCHEMA IF NOT EXISTS softqira_sso;
REVOKE ALL ON SCHEMA softqira_sso FROM PUBLIC;
CREATE TABLE IF NOT EXISTS softqira_sso.identity_links (
 issuer text NOT NULL, subject text NOT NULL, local_id uuid UNIQUE NOT NULL,
 linked_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (issuer, subject)
);
CREATE TABLE IF NOT EXISTS softqira_sso.link_grants (
 token_hash text PRIMARY KEY, binding_hash text NOT NULL,
 issuer text NOT NULL, subject text NOT NULL, email text NOT NULL,
 expires_at timestamptz NOT NULL DEFAULT now() + interval '5 minutes',
 consumed_at timestamptz
);
CREATE INDEX IF NOT EXISTS sso_grant_expiry ON softqira_sso.link_grants(expires_at);
ALTER TABLE softqira_sso.identity_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE softqira_sso.link_grants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA softqira_sso FROM PUBLIC;
CREATE TABLE IF NOT EXISTS softqira_sso.oauth_requests (
 state_hash text PRIMARY KEY, binding_hash text NOT NULL,
 nonce text NOT NULL, verifier text NOT NULL, challenge text NOT NULL,
 expires_at timestamptz NOT NULL DEFAULT now() + interval '10 minutes',
 consumed_at timestamptz
);
CREATE INDEX IF NOT EXISTS sso_request_expiry ON softqira_sso.oauth_requests(expires_at);
ALTER TABLE softqira_sso.oauth_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON softqira_sso.oauth_requests FROM PUBLIC;
