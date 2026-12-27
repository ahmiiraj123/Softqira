ALTER TABLE sq_sessions ADD COLUMN IF NOT EXISTS auth_kind text NOT NULL DEFAULT 'legacy' CHECK(auth_kind IN ('legacy','central'));
ALTER TABLE sq_sessions ADD COLUMN IF NOT EXISTS auth_at timestamptz NOT NULL DEFAULT now();
CREATE TABLE IF NOT EXISTS sq_app_deployments (slug text PRIMARY KEY CHECK (slug ~ '^[a-z0-9][a-z0-9-]{0,62}$'), project text NOT NULL, name text NOT NULL, description text NOT NULL DEFAULT '', domain text UNIQUE NOT NULL, status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','active','blocked')), created_by uuid NOT NULL REFERENCES sq_users(id), error text, lock_until timestamptz, updated_at timestamptz NOT NULL DEFAULT now(), created_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE sq_app_deployments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON sq_app_deployments FROM PUBLIC;
ALTER TABLE sq_app_deployments ADD COLUMN IF NOT EXISTS repo text;
