// Database owner-only queries. User identity comes solely from verified session + identity link, never email.
export function createSessionStore(pool,issuer){
 const q=(sql,args=[])=>pool.query(sql,args);const one=async(sql,args)=>((await q(sql,args)).rows[0]||null);
 const active=`JOIN neon_auth."session" s ON s.id=b.session_id AND s."userId"=b.subject AND s."expiresAt">now() AND s."impersonatedBy" IS NULL JOIN neon_auth."user" n ON n.id=b.subject AND n."emailVerified"=true AND NOT COALESCE(n.banned,false)`;
 const profileSql=`SELECT COALESCE(p.display_name,u.name,n.name) AS name,n.email,p.username,p.phone,u.profile_photo AS photo,COALESCE(u.role,'user') AS role,(u.id IS NOT NULL) AS linked FROM neon_auth."user" n LEFT JOIN softqira_sso.identity_links l ON l.issuer=$2 AND l.subject=n.id::text LEFT JOIN sq_users u ON u.id=l.local_id AND NOT u.banned LEFT JOIN softqira_sso.profiles p ON p.user_id=u.id WHERE n.id=$1 AND n."emailVerified" AND NOT COALESCE(n.banned,false)`;
 return {
 providerSession:(sid,subject)=>one(`SELECT s.id, s."userId" AS subject, s."expiresAt" AS "expiresAt" FROM neon_auth."session" s JOIN neon_auth."user" n ON n.id=s."userId" WHERE s.id=$1 AND s."userId"=$2 AND s."expiresAt">now() AND s."impersonatedBy" IS NULL AND n."emailVerified" AND NOT COALESCE(n.banned,false)`,[sid,subject]),
 getCookie:(hash)=>one(`SELECT b.session_id AS id,b.subject,s."expiresAt" AS "expiresAt" FROM softqira_sso.account_browser_sessions b ${active} WHERE b.cookie_hash=$1 AND b.revoked_at IS NULL`,[hash]),
 async setCookie(session,hash){const r=await q(`INSERT INTO softqira_sso.account_browser_sessions(session_id,subject,cookie_hash) SELECT s.id,s."userId",$3 FROM neon_auth."session" s JOIN neon_auth."user" n ON n.id=s."userId" WHERE s.id=$1 AND s."userId"=$2 AND s."expiresAt">now() AND s."impersonatedBy" IS NULL AND n."emailVerified" AND NOT COALESCE(n.banned,false) ON CONFLICT(session_id) DO UPDATE SET cookie_hash=excluded.cookie_hash WHERE account_browser_sessions.revoked_at IS NULL AND account_browser_sessions.subject=excluded.subject RETURNING session_id`,[session.id,session.subject,hash]);return r.rowCount===1},
 revoke:(hash)=>q(`UPDATE softqira_sso.account_browser_sessions SET revoked_at=now() WHERE cookie_hash=$1 AND revoked_at IS NULL`,[hash]),
 async listFavorites(subject){return (await q(`SELECT kind,item_id AS "itemId" FROM softqira_sso.account_favorites WHERE subject=$1 ORDER BY kind,item_id LIMIT 500`,[subject])).rows},
 async setFavorite(subject,{kind,itemId,saved}){
  if(!saved){await q(`DELETE FROM softqira_sso.account_favorites WHERE subject=$1 AND kind=$2 AND item_id=$3`,[subject,kind,itemId]);return true}
  const c=await pool.connect();try{
   await c.query('BEGIN');
   await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1::text, 438761))',[subject]);
   const r=await c.query(`SELECT EXISTS (SELECT 1 FROM softqira_sso.account_favorites WHERE subject=$1 AND kind=$2 AND item_id=$3) AS existing,(SELECT count(*) FROM softqira_sso.account_favorites WHERE subject=$1) AS total`,[subject,kind,itemId]);
   if(!r.rows[0].existing&&Number(r.rows[0].total)>=500){await c.query('ROLLBACK');return false}
   await c.query(`INSERT INTO softqira_sso.account_favorites(subject,kind,item_id) VALUES($1,$2,$3) ON CONFLICT DO NOTHING`,[subject,kind,itemId]);
   await c.query('COMMIT');return true;
  }catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}finally{c.release()}
 },
 async getProfile(subject){const p=await one(profileSql,[subject,issuer]);if(!p)return null;const history=p.linked?await q(`SELECT tool_id,created_at FROM sq_saves WHERE user_id=(SELECT local_id FROM softqira_sso.identity_links WHERE issuer=$2 AND subject=$1::text) ORDER BY created_at DESC LIMIT 8`,[subject,issuer]):{rows:[]};return {...p,history:history.rows}},
 async patchProfile(subject,patch){const c=await pool.connect();try{await c.query('BEGIN');const l=(await c.query(`SELECT u.id FROM softqira_sso.identity_links l JOIN sq_users u ON u.id=l.local_id AND NOT u.banned JOIN neon_auth."user" n ON n.id=$1 AND n."emailVerified" AND NOT COALESCE(n.banned,false) WHERE l.issuer=$2 AND l.subject=n.id::text FOR UPDATE OF u`,[subject,issuer])).rows[0];if(!l){await c.query('ROLLBACK');return null}if(Object.hasOwn(patch,'name')){await c.query('UPDATE sq_users SET name=$1 WHERE id=$2',[patch.name,l.id]);await c.query('UPDATE softqira_sso.profiles SET display_name=$1,updated_at=now() WHERE user_id=$2',[patch.name,l.id])}if(Object.hasOwn(patch,'photo'))await c.query('UPDATE sq_users SET profile_photo=$1 WHERE id=$2',[patch.photo,l.id]);await c.query('COMMIT');return this.getProfile(subject)}catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}finally{c.release()}},
 async issueProof(session,audience,hash){const r=await q(`INSERT INTO softqira_sso.account_app_grants(token_hash,session_id,audience) SELECT $1,b.session_id,$3 FROM softqira_sso.account_browser_sessions b ${active} WHERE b.session_id=$2 AND b.subject=$4 AND b.revoked_at IS NULL AND (SELECT count(*) FROM softqira_sso.account_app_grants g WHERE g.session_id=b.session_id AND g.audience=$3 AND g.expires_at>now())<30 RETURNING token_hash`,[hash,session.id,audience,session.subject]);return r.rowCount===1},
 getProof:(hash)=>one(`SELECT b.session_id AS id,b.subject,g.audience FROM softqira_sso.account_app_grants g JOIN softqira_sso.account_browser_sessions b ON b.session_id=g.session_id ${active} WHERE g.token_hash=$1 AND g.expires_at>now() AND b.revoked_at IS NULL`,[hash])
 };
}
