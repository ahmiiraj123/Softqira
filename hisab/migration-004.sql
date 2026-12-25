-- Expand the valid statuses in-place, preserving all entries, approvals and audit history.
ALTER TABLE hisab.entries DROP CONSTRAINT entries_status_check,
  ADD CONSTRAINT entries_status_check CHECK (status IN ('pending','confirmed','rejected','cancelled'));
ALTER TABLE hisab.email_outbox DROP CONSTRAINT email_outbox_kind_check,
  ADD CONSTRAINT email_outbox_kind_check CHECK (kind IN ('verify','approval_required','receipt_recorded','payment_confirmed','payment_rejected','payment_cancelled'));
-- Legacy sender-created requests cancelled by their sender were recorded as rejected.
-- Only correct records whose original audit event proves that classification.
UPDATE hisab.entries e SET status='cancelled'
WHERE e.status='rejected' AND e.creator=e.sender
  AND (SELECT a.actor FROM hisab.audit a
       WHERE a.family=e.family AND a.entry=e.id AND a.event='transaction_rejected'
       ORDER BY a.id DESC LIMIT 1)=e.creator;
