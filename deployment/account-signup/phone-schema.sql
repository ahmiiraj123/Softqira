CREATE TABLE IF NOT EXISTS softqira_sso.profile_phone_challenges (
 token_hash text PRIMARY KEY, user_id uuid NOT NULL REFERENCES sq_users(id) ON DELETE CASCADE,
 phone text NOT NULL, gateway_challenge uuid, created_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL DEFAULT now()+interval '5 minutes',
 attempts integer NOT NULL DEFAULT 0, consumed_at timestamptz,
 CHECK (attempts BETWEEN 0 AND 5)
);
CREATE INDEX IF NOT EXISTS profile_phone_challenges_user_time ON softqira_sso.profile_phone_challenges(user_id,created_at);
CREATE INDEX IF NOT EXISTS profile_phone_challenges_number_time ON softqira_sso.profile_phone_challenges(phone,created_at);
ALTER TABLE softqira_sso.profile_phone_challenges ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON softqira_sso.profile_phone_challenges FROM PUBLIC;
