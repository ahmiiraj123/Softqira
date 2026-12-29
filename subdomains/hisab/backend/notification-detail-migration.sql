-- Store the event-time notification body only until delivery is resolved.
ALTER TABLE hisab.whatsapp_outbox ADD COLUMN IF NOT EXISTS body text;
