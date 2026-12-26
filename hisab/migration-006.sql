-- Add circle memberships while preserving all existing account/session/member IDs.
-- NULL means the original root membership; other memberships link to that root.
ALTER TABLE hisab.members ADD COLUMN IF NOT EXISTS account_identity uuid REFERENCES hisab.members(id);
CREATE UNIQUE INDEX IF NOT EXISTS hisab_one_membership_per_circle
  ON hisab.members(family, (COALESCE(account_identity,id)));
CREATE INDEX IF NOT EXISTS hisab_members_account_identity
  ON hisab.members(account_identity) WHERE account_identity IS NOT NULL;
ALTER TABLE hisab.push_outbox ADD COLUMN IF NOT EXISTS family uuid REFERENCES hisab.families(id);
