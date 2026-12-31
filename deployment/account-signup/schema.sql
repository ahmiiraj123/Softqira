CREATE TABLE IF NOT EXISTS softqira_sso.signup_phone_challenges (
 token_hash text PRIMARY KEY, email text NOT NULL, username text NOT NULL, phone text NOT NULL,
 gateway_challenge uuid, created_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL DEFAULT now()+interval '10 minutes',
 phone_verified_at timestamptz, consumed_at timestamptz,
 attempts integer NOT NULL DEFAULT 0, ip_hash text NOT NULL,
 CHECK (attempts BETWEEN 0 AND 5)
);
CREATE INDEX IF NOT EXISTS signup_phone_challenges_phone_time ON softqira_sso.signup_phone_challenges(phone,created_at);
CREATE INDEX IF NOT EXISTS signup_phone_challenges_ip_time ON softqira_sso.signup_phone_challenges(ip_hash,created_at);
CREATE INDEX IF NOT EXISTS signup_phone_challenges_email_time ON softqira_sso.signup_phone_challenges(email,created_at);
ALTER TABLE softqira_sso.signup_phone_challenges ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON softqira_sso.signup_phone_challenges FROM PUBLIC;
