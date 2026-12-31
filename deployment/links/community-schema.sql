CREATE TABLE IF NOT EXISTS community_messages (
 id TEXT PRIMARY KEY, sender TEXT NOT NULL, recipient TEXT NOT NULL,
 sender_name TEXT NOT NULL, sender_handle TEXT NOT NULL,
 recipient_name TEXT NOT NULL, recipient_handle TEXT NOT NULL,
 body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 2000),
 created_at INTEGER NOT NULL, seen_at INTEGER,
 CHECK(sender<>recipient)
);
CREATE INDEX IF NOT EXISTS community_messages_inbox ON community_messages(recipient,created_at DESC);
CREATE INDEX IF NOT EXISTS community_messages_sent ON community_messages(sender,created_at DESC);
CREATE INDEX IF NOT EXISTS community_messages_expiry ON community_messages(seen_at) WHERE seen_at IS NOT NULL;
CREATE TABLE IF NOT EXISTS community_blocks (
 id TEXT PRIMARY KEY, owner TEXT NOT NULL, blocked TEXT NOT NULL,
 blocked_name TEXT NOT NULL,blocked_handle TEXT NOT NULL,created_at INTEGER NOT NULL,
 UNIQUE(owner,blocked)
);
CREATE TABLE IF NOT EXISTS community_subscriptions (
 id TEXT PRIMARY KEY, owner TEXT NOT NULL, subscriber TEXT NOT NULL,
 subscriber_name TEXT NOT NULL, subscriber_handle TEXT NOT NULL,
 subscriber_email TEXT,created_at INTEGER NOT NULL,
 UNIQUE(owner,subscriber), CHECK(owner<>subscriber)
);
CREATE INDEX IF NOT EXISTS community_subscriptions_owner ON community_subscriptions(owner,created_at DESC);
CREATE INDEX IF NOT EXISTS community_subscriptions_subscriber ON community_subscriptions(subscriber,created_at DESC);
CREATE TABLE IF NOT EXISTS community_updates (
 id TEXT PRIMARY KEY, owner TEXT NOT NULL,
 body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 1000), created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS community_updates_owner ON community_updates(owner,created_at DESC);
CREATE INDEX IF NOT EXISTS community_updates_expiry ON community_updates(created_at);

-- Public messaging is opt-in. Guest subscription requests are unverified and hold
-- only normalized email/token digests; each device can manage its own opt-in.
CREATE TABLE IF NOT EXISTS community_preferences (
 owner TEXT PRIMARY KEY, messaging_enabled INTEGER NOT NULL DEFAULT 0 CHECK(messaging_enabled IN (0,1)), updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS community_guest_subscriptions (
 id TEXT PRIMARY KEY, owner TEXT NOT NULL, email_hash TEXT NOT NULL, created_at INTEGER NOT NULL, UNIQUE(owner,email_hash)
);
CREATE INDEX IF NOT EXISTS community_guest_subs_owner ON community_guest_subscriptions(owner,created_at);
CREATE TABLE IF NOT EXISTS community_guest_keys (
 token_hash TEXT PRIMARY KEY, subscription_id TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS community_guest_keys_subscription ON community_guest_keys(subscription_id);
CREATE INDEX IF NOT EXISTS community_guest_keys_expiry ON community_guest_keys(created_at);
CREATE TABLE IF NOT EXISTS community_guest_rate (
 bucket_key TEXT PRIMARY KEY, day INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS community_guest_rate_day ON community_guest_rate(day);
