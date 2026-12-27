-- Retain only non-sensitive delivery metadata; deferred jobs keep their original message for at most 24 hours.
ALTER TABLE hisab.whatsapp_outbox ADD COLUMN IF NOT EXISTS next_attempt timestamptz NOT NULL DEFAULT now(), ADD COLUMN IF NOT EXISTS failure_code text, ADD COLUMN IF NOT EXISTS gateway_message_id uuid;
