-- Additive: account profile photos and consented recurring ledger schedules.
CREATE TABLE IF NOT EXISTS hisab.profiles (
 identity uuid PRIMARY KEY,
 photo text CHECK(photo IS NULL OR length(photo)<=90000),
 completed_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS hisab.recurring_payments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 family uuid NOT NULL REFERENCES hisab.families(id),
 sender uuid NOT NULL, recipient uuid NOT NULL, creator uuid NOT NULL, approver uuid NOT NULL,
 kind text NOT NULL CHECK(kind IN ('loan','repayment','settlement')),
 currency text NOT NULL CHECK(currency IN ('GBP','PKR')),
 amount integer NOT NULL CHECK(amount BETWEEN 1 AND 1000000000),
 note text NOT NULL DEFAULT '' CHECK(length(note)<=300),
 frequency text NOT NULL CHECK(frequency IN ('daily','weekly','monthly','yearly')),
 timezone text NOT NULL CHECK(length(timezone) BETWEEN 1 AND 80),
 start_date date NOT NULL, end_date date, next_due date,
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','active','rejected','cancelled','stopped','completed','paused')),
 last_error text,
 created_at timestamptz NOT NULL DEFAULT now(),
 decided_at timestamptz,
 stopped_by uuid,
 UNIQUE(family,id),
 FOREIGN KEY(family,sender) REFERENCES hisab.members(family,id),
 FOREIGN KEY(family,recipient) REFERENCES hisab.members(family,id),
 FOREIGN KEY(family,creator) REFERENCES hisab.members(family,id),
 FOREIGN KEY(family,approver) REFERENCES hisab.members(family,id),
 FOREIGN KEY(family,stopped_by) REFERENCES hisab.members(family,id),
 CHECK(sender<>recipient AND creator IN (sender,recipient) AND approver IN (sender,recipient) AND creator<>approver),
 CHECK(end_date IS NULL OR end_date>=start_date),
 CHECK(next_due IS NULL OR next_due>=start_date)
);
CREATE INDEX IF NOT EXISTS hisab_recurring_family ON hisab.recurring_payments(family,created_at DESC);
CREATE INDEX IF NOT EXISTS hisab_recurring_due ON hisab.recurring_payments(next_due) WHERE status='active';
ALTER TABLE hisab.entries ADD COLUMN IF NOT EXISTS recurring_id uuid;
ALTER TABLE hisab.entries ADD COLUMN IF NOT EXISTS recurring_due date;
CREATE UNIQUE INDEX IF NOT EXISTS hisab_recurring_once ON hisab.entries(recurring_id,recurring_due) WHERE recurring_id IS NOT NULL;
ALTER TABLE hisab.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE hisab.recurring_payments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON hisab.profiles,hisab.recurring_payments FROM PUBLIC;
ALTER TABLE hisab.entries ADD CONSTRAINT hisab_recurring_entry_family_fk FOREIGN KEY(family,recurring_id) REFERENCES hisab.recurring_payments(family,id);
ALTER TABLE hisab.entries ADD CONSTRAINT hisab_recurring_entry_dates_check CHECK ((recurring_id IS NULL AND recurring_due IS NULL) OR (recurring_id IS NOT NULL AND recurring_due IS NOT NULL AND recurring_due=occurred AND status='confirmed'));
