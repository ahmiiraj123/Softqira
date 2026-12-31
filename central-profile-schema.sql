-- Canonical central profiles created during verified Hisaab identity migration.
-- Never store account values, passwords or authentication codes in source control.
CREATE TABLE IF NOT EXISTS softqira_sso.profiles (
 user_id uuid PRIMARY KEY REFERENCES public.sq_users(id) ON DELETE CASCADE,
 legacy_hisaab_id uuid UNIQUE NOT NULL,
 username text NOT NULL, display_name text NOT NULL, email text NOT NULL, phone text NOT NULL,
 source_email_verified boolean NOT NULL DEFAULT true, source_phone_verified boolean NOT NULL DEFAULT false,
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS softqira_profiles_username_ci ON softqira_sso.profiles (lower(username));
ALTER TABLE softqira_sso.profiles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON softqira_sso.profiles FROM PUBLIC;
