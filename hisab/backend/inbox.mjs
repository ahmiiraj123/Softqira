// Private, account-scoped notification inbox. The ledger remains the source of truth.
export const inboxSQL=`
WITH my AS (
 SELECT m.id,m.family,m.created_at,f.name AS circle
 FROM hisab.members m JOIN hisab.families f ON f.id=m.family
 WHERE COALESCE(m.account_identity,m.id)=$1 AND m.left_at IS NULL AND f.archived_at IS NULL
), snapshot AS (
 SELECT date_trunc('milliseconds',now()) AS at,COALESCE((SELECT read_at FROM hisab.inbox_read_state WHERE identity=$1),now()-interval '30 days') AS read_at
), payment_events AS (
 SELECT e.id AS target,e.family AS circle_id,m.circle,e.currency,e.amount,
  CASE WHEN e.status='pending' THEN e.created_at ELSE COALESCE(e.decided_at,e.created_at) END AS at,
  (e.status='pending') AS actionable,
  CASE WHEN e.status='pending' AND e.recipient=m.id THEN 'payment_approval'
       WHEN e.recurring_id IS NOT NULL AND e.status='confirmed' THEN 'recurring_recorded'
       WHEN e.status='confirmed' AND e.sender=m.id AND e.creator=e.recipient THEN 'receipt_recorded'
       WHEN e.status='confirmed' AND e.sender=m.id THEN 'payment_confirmed'
       WHEN e.status='rejected' AND e.sender=m.id THEN 'payment_rejected'
       WHEN e.status='cancelled' AND e.recipient=m.id THEN 'payment_cancelled' END AS kind,
  CASE WHEN e.sender=m.id THEN recipient.name ELSE sender.name END AS person,'activity'::text AS view
 FROM my m JOIN hisab.entries e ON e.family=m.family AND m.id IN (e.sender,e.recipient)
 JOIN hisab.members sender ON sender.id=e.sender AND sender.family=e.family
 JOIN hisab.members recipient ON recipient.id=e.recipient AND recipient.family=e.family
 WHERE (e.status='pending' AND e.recipient=m.id)
 OR (e.status='confirmed' AND (e.sender=m.id OR e.recurring_id IS NOT NULL))
 OR (e.status='rejected' AND e.sender=m.id) OR (e.status='cancelled' AND e.recipient=m.id)
), recurring_events AS (
 SELECT r.id AS target,r.family AS circle_id,m.circle,r.currency,r.amount,
  CASE WHEN r.status='pending' THEN r.created_at WHEN r.status IN ('paused','stopped') THEN r.inbox_status_at ELSE r.decided_at END AS at,
  (r.status='pending') AS actionable,
  CASE WHEN r.status='pending' AND r.approver=m.id THEN 'recurring_approval'
       WHEN r.status='rejected' AND r.creator=m.id THEN 'recurring_rejected'
       WHEN r.status='cancelled' AND r.approver=m.id THEN 'recurring_cancelled'
       WHEN r.status='stopped' AND r.stopped_by IS DISTINCT FROM m.id THEN 'recurring_stopped'
       WHEN r.status='paused' THEN 'recurring_paused'
       WHEN r.status IN ('active','completed') AND r.creator=m.id THEN 'recurring_approved' END AS kind,
  CASE WHEN r.creator=m.id THEN approver.name ELSE creator.name END AS person,'recurring'::text AS view
 FROM my m JOIN hisab.recurring_payments r ON r.family=m.family AND m.id IN (r.creator,r.approver)
 JOIN hisab.members creator ON creator.id=r.creator AND creator.family=r.family
 JOIN hisab.members approver ON approver.id=r.approver AND approver.family=r.family
 WHERE (r.status='pending' AND r.approver=m.id)
 OR (r.status IN ('rejected','active','completed') AND r.creator=m.id)
 OR (r.status='cancelled' AND r.approver=m.id)
 OR (r.status='stopped' AND r.stopped_by IS DISTINCT FROM m.id) OR r.status='paused'
), joins AS (
 SELECT p.id AS target,m.family AS circle_id,m.circle,NULL::text AS currency,NULL::integer AS amount,
 p.created_at AS at,false AS actionable,'member_joined'::text AS kind,p.name AS person,'family'::text AS view
 FROM my m JOIN hisab.members p ON p.family=m.family AND p.id<>m.id AND p.created_at>m.created_at AND p.left_at IS NULL
), events AS (
 SELECT * FROM payment_events UNION ALL SELECT * FROM recurring_events UNION ALL SELECT * FROM joins
), prepared AS (
 SELECT e.*,COALESCE(NOT e.actionable AND e.at>s.read_at AND e.at<=s.at,false) AS unread
 FROM events e CROSS JOIN snapshot s WHERE e.kind IS NOT NULL
), shown AS (
 (SELECT * FROM prepared WHERE actionable ORDER BY at DESC,target LIMIT 100)
 UNION ALL
 (SELECT * FROM prepared WHERE NOT actionable ORDER BY at DESC NULLS LAST,target LIMIT 60)
)
SELECT (SELECT at FROM snapshot) AS "snapshotAt",
 (SELECT count(*)::int FROM prepared WHERE actionable) AS pending,
 (SELECT count(*)::int FROM prepared WHERE unread) AS unread,
 COALESCE((SELECT jsonb_agg(to_jsonb(shown) ORDER BY actionable DESC,at DESC NULLS LAST,target) FROM shown),'[]'::jsonb) AS items
`;
export async function loadInbox(db,id){
 const {rows}=await db.query(inboxSQL,[id]);
 return rows[0]||{snapshotAt:null,pending:0,unread:0,items:[]};
}
export async function markInboxRead(db,id,through){
 if(typeof through!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(through)||!Number.isFinite(Date.parse(through)))throw Object.assign(Error('Refresh notifications and try again.'),{status:400});
 await db.query('INSERT INTO hisab.inbox_read_state(identity,read_at) VALUES($1,LEAST($2::timestamptz,now())) ON CONFLICT(identity) DO UPDATE SET read_at=GREATEST(hisab.inbox_read_state.read_at,EXCLUDED.read_at)',[id,through]);
 return loadInbox(db,id);
}
