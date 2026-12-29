-- Additive v11: no change to existing ledger, session or account privileges.
CREATE TABLE IF NOT EXISTS hisab.platform_admins (
 identity uuid PRIMARY KEY, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS hisab.notification_preferences (
 identity uuid PRIMARY KEY, push_enabled boolean NOT NULL DEFAULT true,
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS hisab.whatsapp_profiles (
 identity uuid PRIMARY KEY, phone text UNIQUE CHECK(phone IS NULL OR phone ~ '^[+][1-9][0-9]{7,14}$'),
 enabled boolean NOT NULL DEFAULT false, verified_at timestamptz,
 pending_phone text CHECK(pending_phone IS NULL OR pending_phone ~ '^[+][1-9][0-9]{7,14}$'),
 challenge_id uuid, challenge_expires timestamptz,
 updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK(NOT enabled OR (phone IS NOT NULL AND verified_at IS NOT NULL))
);
CREATE TABLE IF NOT EXISTS hisab.gateway_settings (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 encrypted_key text NOT NULL, device_id uuid NOT NULL, enabled boolean NOT NULL DEFAULT true,
 updated_at timestamptz NOT NULL DEFAULT now(), updated_by uuid NOT NULL
);
CREATE TABLE IF NOT EXISTS hisab.whatsapp_outbox (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), identity uuid NOT NULL,
 phone text NOT NULL, kind text NOT NULL, event_key text NOT NULL UNIQUE,
 state text NOT NULL DEFAULT 'queued' CHECK(state IN ('queued','sending','submitted','failed','unknown','skipped')),
 created_at timestamptz NOT NULL DEFAULT now(), sent_at timestamptz
);
CREATE INDEX IF NOT EXISTS hisab_whatsapp_queue ON hisab.whatsapp_outbox(state,created_at);
ALTER TABLE hisab.platform_admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE hisab.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE hisab.whatsapp_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE hisab.gateway_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE hisab.whatsapp_outbox ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON hisab.platform_admins,hisab.notification_preferences,hisab.whatsapp_profiles,hisab.gateway_settings,hisab.whatsapp_outbox FROM PUBLIC;
-- Explicitly authorize the existing, identified application owner, not every circle owner.
INSERT INTO hisab.platform_admins(identity)
 SELECT id FROM hisab.members WHERE username='ahmiiraj123' AND account_identity IS NULL AND owner
 ON CONFLICT DO NOTHING;
