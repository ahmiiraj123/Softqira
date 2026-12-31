-- Run only against an isolated test database initialized with the canonical profiles schema.
-- These synthetic fixtures and assertions are rolled back.
BEGIN;
INSERT INTO public.sq_users(id) VALUES ('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002');
INSERT INTO softqira_sso.profiles(user_id,legacy_hisaab_id,username,display_name,email,phone,source_phone_verified)
VALUES ('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000003','fixture-verified','Fixture Verified','verified@example.invalid','+447700900001',true);
INSERT INTO softqira_sso.profiles(user_id,legacy_hisaab_id,username,display_name,email,phone)
VALUES ('00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000004','fixture-pending','Fixture Pending','pending@example.invalid','+447700900002');
DO $$ BEGIN
 IF (SELECT source_phone_verified FROM softqira_sso.profiles WHERE username='fixture-pending') IS DISTINCT FROM false THEN
  RAISE EXCEPTION 'new phone must default to pending, not verified';
 END IF;
 IF (SELECT source_phone_verified FROM softqira_sso.profiles WHERE username='fixture-verified') IS DISTINCT FROM true THEN
  RAISE EXCEPTION 'existing verified numbers must remain verified';
 END IF;
 UPDATE softqira_sso.profiles SET display_name='Changed Name' WHERE username='fixture-verified';
 IF (SELECT source_phone_verified FROM softqira_sso.profiles WHERE username='fixture-verified') IS DISTINCT FROM true THEN
  RAISE EXCEPTION 'unrelated profile edits must preserve verified state';
 END IF;
 UPDATE softqira_sso.profiles SET phone='+447700900003',source_phone_verified=true WHERE username='fixture-verified';
 IF (SELECT source_phone_verified FROM softqira_sso.profiles WHERE username='fixture-verified') IS DISTINCT FROM false THEN
  RAISE EXCEPTION 'changed phone must reset verified state even when supplied as true';
 END IF;
 UPDATE softqira_sso.profiles SET source_phone_verified=true WHERE username='fixture-verified' AND phone='+447700900003';
 IF (SELECT source_phone_verified FROM softqira_sso.profiles WHERE username='fixture-verified') IS DISTINCT FROM true THEN
  RAISE EXCEPTION 'successful explicit verification on unchanged phone must be allowed';
 END IF;
END $$;
ROLLBACK;
