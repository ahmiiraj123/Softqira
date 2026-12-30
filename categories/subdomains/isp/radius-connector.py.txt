#!/usr/bin/env python3
"""FreeRADIUS PostgreSQL SQL adapter (pilot only). Requires psycopg and radclient."""
import argparse
import getpass
import ipaddress
import json
import os
import re
import ssl
import subprocess
import time
import urllib.request
import urllib.error
import psycopg
from psycopg.rows import dict_row

API = "https://br-sweet-art-bhqxcw1e-isp.compute.c-10.eu-central-1.aws.neon.tech"
SAFE_ATTRIBUTE = re.compile(r"^[A-Za-z0-9_.:@-]{1,128}$")
def cloud(path, payload, key):
    req = urllib.request.Request(API + path, data=json.dumps(payload).encode(), method="POST",
        headers={"Authorization":"Bearer "+key,"Content-Type":"application/json"})
    with urllib.request.urlopen(req, timeout=35, context=ssl.create_default_context()) as response:
        return json.load(response)

def auth_state(conn, user):
    rows = conn.execute("SELECT id,attribute,op,value FROM public.radcheck WHERE username=%s", (user,)).fetchall()
    if not rows:
        raise ValueError("Subscriber is not present in the configured RADIUS SQL realm")
    return "Suspended" if any(r["attribute"].lower()=="auth-type" and r["value"].lower()=="reject" for r in rows) else "Active"

def active_sessions(conn, user):
    return conn.execute("SELECT acctsessionid,nasipaddress::text AS nas FROM public.radacct WHERE username=%s AND acctstoptime IS NULL", (user,)).fetchall()

def verify_nas(rows, args):
    for row in rows:
        if not row["acctsessionid"] or not SAFE_ATTRIBUTE.fullmatch(row["acctsessionid"]):
            raise ValueError("Unsupported or missing accounting session ID; refusing disconnect")
        if str(ipaddress.ip_interface(row["nas"]).ip) != args.nas:
            raise ValueError("Active subscriber session belongs to a NAS outside this connector's authorised scope")

def disconnect(rows, user, args):
    for row in rows:
        attributes = 'User-Name = "' + user + '"\nAcct-Session-Id = "' + row["acctsessionid"] + '"\n'
        result = subprocess.run(["radclient","-r","1","-t","3","-S",args.nas_secret_file,
            args.nas+":"+str(args.coa_port),"disconnect"],input=attributes,text=True,
            capture_output=True,timeout=12,check=False)
        if result.returncode != 0 or "Disconnect-ACK" not in result.stdout:
            raise ValueError("RADIUS deny policy was saved but the NAS did not confirm session termination; inspect before retrying")

def run_job(job,args,dsn):
    user=job.get("username","")
    kind=job.get("kind")
    if user not in args.allow_user or not SAFE_ATTRIBUTE.fullmatch(user):
        raise ValueError("Exact subscriber is not allowlisted")
    if kind not in ("inspect","suspend","restore"):
        raise ValueError("This adapter does not implement that operation")
    if kind!="inspect" and not args.enable_writes:
        raise ValueError("This adapter is read-only")
    with psycopg.connect(dsn,row_factory=dict_row,connect_timeout=8) as conn:
        actual=auth_state(conn,user)
        rows=active_sessions(conn,user)
        if kind=="inspect":
            return {"id":job["id"],"success":True,"actual":actual,"result":"RADIUS SQL authorisation: "+actual+"; "+str(len(rows))+" open accounting session(s)"}
        if kind=="suspend":
            verify_nas(rows,args)
            with conn.transaction():
                conn.execute("SELECT pg_advisory_xact_lock(hashtextextended(%s,0))",(user,))
                actual=auth_state(conn,user)
                if actual!="Suspended":
                    new=conn.execute("INSERT INTO public.radcheck(username,attribute,op,value) VALUES(%s,'Auth-Type',':=','Reject') RETURNING id",(user,)).fetchone()
                    conn.execute("INSERT INTO public.softqira_isp_radius_blocks(username,radcheck_id) VALUES(%s,%s)",(user,new["id"]))
            conn.commit()
            # Re-check every active session after the authorisation rule is committed.
            rows=active_sessions(conn,user)
            verify_nas(rows,args)
            disconnect(rows,user,args)
            conn.commit()
            for _ in range(6):
                rows=active_sessions(conn,user)
                conn.commit()
                if not rows:
                    break
                time.sleep(2)
            if rows:
                raise ValueError("Reject policy saved; accounting still reports active sessions, so disconnection is unverified")
            if auth_state(conn,user)!="Suspended":
                raise ValueError("RADIUS deny policy could not be verified")
            return {"id":job["id"],"success":True,"actual":"Suspended","result":"Reject rule verified; no open accounting sessions after NAS acknowledgement"}
        with conn.transaction():
            conn.execute("SELECT pg_advisory_xact_lock(hashtextextended(%s,0))",(user,))
            blocker=conn.execute("SELECT radcheck_id FROM public.softqira_isp_radius_blocks WHERE username=%s FOR UPDATE",(user,)).fetchone()
            if not blocker:
                if auth_state(conn,user)=="Suspended":
                    raise ValueError("External deny policy exists; connector will not remove it")
            else:
                row=conn.execute("DELETE FROM public.radcheck WHERE id=%s AND username=%s AND attribute='Auth-Type' AND op=':=' AND value='Reject' RETURNING id",(blocker["radcheck_id"],user)).fetchone()
                if not row:
                    raise ValueError("Tracked reject rule no longer matches; inspect manually")
                conn.execute("DELETE FROM public.softqira_isp_radius_blocks WHERE username=%s AND radcheck_id=%s",(user,blocker["radcheck_id"]))
        conn.commit()
        actual=auth_state(conn,user)
        if actual!="Active":
            raise ValueError("Another deny policy remains; authorisation was not restored")
        return {"id":job["id"],"success":True,"actual":"Active","result":"Softqira-owned reject rule removed; no SQL Reject rule found. Actual authentication requires client reconnect."}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--allow-user",action="append",required=True)
    p.add_argument("--nas",required=True,help="Authorised IPv4 NAS address")
    p.add_argument("--coa-port",type=int,default=3799)
    p.add_argument("--nas-secret-file",help="Private file readable only by connector owner")
    p.add_argument("--enable-writes",action="store_true")
    p.add_argument("--initialize-tracking",action="store_true",help="Create a tracking table in the authorised local RADIUS database")
    args=p.parse_args()
    args.nas=str(ipaddress.IPv4Address(args.nas))
    if args.enable_writes and not args.nas_secret_file:
        raise SystemExit("Write-enabled mode requires authorised NAS shared secret file")
    if not all(SAFE_ATTRIBUTE.fullmatch(x) for x in args.allow_user):
        raise SystemExit("Unsupported username characters")
    key=os.environ.get("ISP_CONNECTOR_KEY") or getpass.getpass("Softqira connector key: ")
    dsn=os.environ.get("RADIUS_DATABASE_URL") or getpass.getpass("Local RADIUS PostgreSQL connection string: ")
    if len(key)!=64:
        raise SystemExit("Invalid connector key")
    with psycopg.connect(dsn,row_factory=dict_row,connect_timeout=8) as conn:
        conn.execute("SELECT id,username,attribute,op,value FROM public.radcheck LIMIT 0")
        conn.execute("SELECT username,acctsessionid,nasipaddress,acctstoptime FROM public.radacct LIMIT 0")
        if args.initialize_tracking:
            conn.execute("CREATE TABLE IF NOT EXISTS public.softqira_isp_radius_blocks(username text PRIMARY KEY,radcheck_id bigint UNIQUE NOT NULL)")
        if args.enable_writes:
            conn.execute("SELECT username,radcheck_id FROM public.softqira_isp_radius_blocks LIMIT 0")
    capabilities=["inspect"]+(["suspend","restore"] if args.enable_writes else [])
    print("RADIUS pilot connector started; plaintext RADIUS transport must stay in your private NAS management network.")
    while True:
        try:
            job=cloud("/agent/poll",{"capabilities":capabilities},key).get("job")
            if job:
                try:
                    result=run_job(job,args,dsn)
                except Exception as exc:
                    result={"id":job["id"],"success":False,"result":str(exc) if isinstance(exc,ValueError) else "RADIUS database or NAS command failed; inspect before retrying"}
                cloud("/agent/ack",result,key)
                print(job["kind"],"verified" if result["success"] else "failed")
            time.sleep(15)
        except KeyboardInterrupt:
            break
        except urllib.error.HTTPError as exc:
            if exc.code in (401,403):
                raise SystemExit("Connector key rejected")
            time.sleep(30)
        except Exception:
            print("Connection unavailable; retrying")
            time.sleep(30)

if __name__=="__main__":
    main()
