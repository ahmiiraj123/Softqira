-- Additive only: push subscriptions and durable delivery queue. No ledger/account mutations.
CREATE TABLE IF NOT EXISTS hisab.push_subscriptions (
 endpoint_hash text PRIMARY KEY CHECK(length(endpoint_hash)=64),
 identity uuid NOT NULL,
 session_hash text NOT NULL CHECK(length(session_hash)=64),
 endpoint text NOT NULL CHECK(length(endpoint)<=2048),
 p256dh text NOT NULL CHECK(length(p256dh)<=100),
 auth text NOT NULL CHECK(length(auth)<=32),
 active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS hisab_push_identity ON hisab.push_subscriptions(identity,active);
CREATE INDEX IF NOT EXISTS hisab_push_session ON hisab.push_subscriptions(session_hash,active);
CREATE TABLE IF NOT EXISTS hisab.push_outbox (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 identity uuid NOT NULL,
 endpoint_hash text NOT NULL REFERENCES hisab.push_subscriptions(endpoint_hash),
 kind text NOT NULL CHECK(kind IN ('approval_required','receipt_recorded','payment_confirmed','payment_rejected','payment_cancelled','member_joined')),
 event_key text NOT NULL,
 state text NOT NULL DEFAULT 'queued' CHECK(state IN ('queued','sending','sent','failed')),
 attempts integer NOT NULL DEFAULT 0,
 next_attempt timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL DEFAULT now()+interval '1 day',
 lease_until timestamptz,
 sent_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(endpoint_hash,event_key)
);
CREATE INDEX IF NOT EXISTS hisab_push_queue ON hisab.push_outbox(state,next_attempt);
ALTER TABLE hisab.push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE hisab.push_outbox ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON hisab.push_subscriptions,hisab.push_outbox FROM PUBLIC;
