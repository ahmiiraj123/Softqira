#!/usr/bin/env python3
"""Softqira ISP local MikroTik PPPoE connector. Install routeros-api==0.21.0."""
import argparse
import getpass
import json
import os
import ssl
import time
import urllib.request
import urllib.error
import routeros_api

API = "https://br-sweet-art-bhqxcw1e-isp.compute.c-10.eu-central-1.aws.neon.tech"
def cloud(path, body, key):
    req = urllib.request.Request(API + path,
          data=json.dumps(body).encode(), method="POST",
          headers={"Authorization": "Bearer " + key, "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=35, context=ssl.create_default_context()) as res:
        return json.load(res)

def disabled(v):
    return str(v).lower() in ("yes", "true", "1")

def run_job(job, args, password):
    username = job.get("username")
    kind = job.get("kind")
    if username not in args.allow_user:
        raise ValueError("Subscriber is not explicitly allowlisted on the connector")
    if kind not in ("inspect", "suspend", "restore", "package"):
        raise ValueError("Unsupported command")
    if kind != "inspect" and not args.enable_writes:
        raise ValueError("This connector is read-only")
    options = dict(username=args.router_user, password=password,
                   port=8728 if args.isolated_lab else 8729,
                   plaintext_login=True, use_ssl=not args.isolated_lab)
    if not args.isolated_lab:
        options.update(ssl_verify=True, ssl_verify_hostname=True)
    conn = routeros_api.RouterOsApiPool(args.host, **options)
    try:
        api = conn.get_api()
        accounts = api.get_resource("/ppp/secret")
        sessions = api.get_resource("/ppp/active")
        profiles = api.get_resource("/ppp/profile")
        def lookup():
            matches = accounts.get(name=username)
            if len(matches) != 1:
                raise ValueError("Expected exactly one existing local PPPoE account")
            row = matches[0]
            if row.get("service") not in ("pppoe", "any"):
                raise ValueError("Account is not a PPPoE subscriber")
            return row
        row = lookup()
        if kind == "suspend":
            accounts.set(id=row["id"], disabled="yes")
            for session in sessions.get(name=username):
                sessions.remove(id=session["id"])
            if not disabled(lookup().get("disabled")) or sessions.get(name=username):
                raise ValueError("Router has not verified suspension and session termination")
        elif kind == "restore":
            accounts.set(id=row["id"], disabled="no")
            if disabled(lookup().get("disabled")):
                raise ValueError("Router has not verified restoration")
        elif kind == "package":
            profile = job.get("desired_profile")
            if not profile or len(profiles.get(name=profile)) != 1:
                raise ValueError("Existing router profile not found")
            accounts.set(id=row["id"], profile=profile)
            if lookup().get("profile") != profile:
                raise ValueError("Router profile change not verified")
        current = lookup()
        actual = "Suspended" if disabled(current.get("disabled")) else "Active"
        online = bool(sessions.get(name=username))
        return {"id":job["id"], "success":True, "actual":actual,
                "result":"Account " + actual + "; active PPPoE session " + ("present" if online else "not present") +
                         ("; profile saved; session reconnect may be required" if kind == "package" else "")}
    finally:
        conn.disconnect()

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--host", required=True, help="Private, authorised MikroTik management address")
    parser.add_argument("--router-user", required=True)
    parser.add_argument("--allow-user", action="append", required=True, help="Exact existing PPPoE username; repeat for each test user")
    parser.add_argument("--isolated-lab", action="store_true", help="Permit unencrypted API only on an isolated test network")
    parser.add_argument("--enable-writes", action="store_true", help="Allow service-changing jobs for explicitly allowlisted users")
    args = parser.parse_args()
    key = os.environ.get("ISP_CONNECTOR_KEY") or getpass.getpass("Softqira connector key: ")
    password = os.environ.get("MIKROTIK_PASSWORD") or getpass.getpass("Router password: ")
    if len(key) != 64:
        raise SystemExit("Connector key format invalid")
    capabilities = ["inspect"] + (["suspend", "restore", "package"] if args.enable_writes else [])
    print("Connector started in", "write-enabled allowlist mode" if args.enable_writes else "read-only mode")
    print("No public router port is required. Ctrl+C stops the connector.")
    # Fail closed after the initial router connection check.
    options = dict(username=args.router_user,password=password,port=8728 if args.isolated_lab else 8729,
                   plaintext_login=True,use_ssl=not args.isolated_lab)
    if not args.isolated_lab:
        options.update(ssl_verify=True,ssl_verify_hostname=True)
    conn=routeros_api.RouterOsApiPool(args.host,**options)
    try:
        conn.get_api().get_resource("/system/identity").get()
    finally:
        conn.disconnect()
    while True:
        try:
            res = cloud("/agent/poll", {"capabilities":capabilities}, key)
            job = res.get("job")
            if job:
                try:
                    result = run_job(job, args, password)
                except Exception as exc:
                    # Avoid logging exception bodies that may contain credentials.
                    safe = str(exc) if isinstance(exc, ValueError) else "Router command or connectivity failed"
                    result = {"id":job["id"], "success":False,"result":safe}
                cloud("/agent/ack", result, key)
                print(job["kind"], "verified" if result["success"] else "failed")
            time.sleep(15)
        except KeyboardInterrupt:
            break
        except urllib.error.HTTPError as exc:
            if exc.code in (401,403):
                raise SystemExit("Connector key rejected; create a new key in your ISP workspace")
            print("Cloud request rejected; next poll in 30 seconds")
            time.sleep(30)
        except Exception:
            print("Connection temporarily unavailable; retrying in 30 seconds")
            time.sleep(30)

if __name__ == "__main__":
    main()
