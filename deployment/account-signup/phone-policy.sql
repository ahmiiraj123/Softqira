-- Fail closed for all future shared profile records and phone number edits.
-- Does not rewrite existing profiles or reset their current verification state.
ALTER TABLE softqira_sso.profiles ALTER COLUMN source_phone_verified SET DEFAULT false;

CREATE OR REPLACE FUNCTION softqira_sso.reset_phone_verification_on_number_change()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
 NEW.source_phone_verified := false;
 RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER reset_phone_verification_on_number_change
BEFORE UPDATE OF phone ON softqira_sso.profiles
FOR EACH ROW WHEN (OLD.phone IS DISTINCT FROM NEW.phone)
EXECUTE FUNCTION softqira_sso.reset_phone_verification_on_number_change();
