"""Run against an isolated QA branch only; creates synthetic accounts and invoices."""
import os, secrets, json, urllib.request, urllib.error, datetime
base=os.environ["QA_BASE"].rstrip("/")
assert "br-steep-boat-bhr74qbz" in base, "Do not run mutable test on production"
def call(path,body=None,token=None,want=200):
    headers={"Content-Type":"application/json"}
    if token:headers["Authorization"]="Bearer "+token
    req=urllib.request.Request(base+path,data=None if body is None else json.dumps(body).encode(),headers=headers)
    try:
        with urllib.request.urlopen(req,timeout=40) as r: code=r.status; value=json.load(r)
    except urllib.error.HTTPError as ex:code=ex.code;value=json.load(ex)
    if code!=want: raise AssertionError((path,code,want,value.get("error")))
    return value
def action(w,t,a,d={}):return call("/action",{"workspace":w,"action":a,"data":d},t)
nonce=secrets.token_hex(5);pw=secrets.token_urlsafe(28)
assert call("/health")["ok"];call("/snapshot",want=401)
operator=call("/auth/register",{"email":f"qa-owner-{nonce}@example.test","name":"QA owner","isp":"QA ISP","password":pw},want=201)
w,t=operator["workspace"],operator["token"]
snap=call("/snapshot",token=t);assert snap["workspace"]["id"]==w and snap["workspace"]["role"]=="owner"
print("PASS auth and workspace",flush=True)
action(w,t,"plan-save",{"name":"QA 20 Mbps","download":20,"upload":10,"price_minor":180000,"router_profile":"test-20"})
p=call("/snapshot",token=t)["plans"][0]["id"]
action(w,t,"subscriber-save",{"name":"QA Customer","email":f"qa-customer-{nonce}@example.test","phone":"000","address":"Test","username":"softqira-test-001","plan_id":p})
s=call("/snapshot",token=t)["subscribers"][0]["id"]
inv=action(w,t,"invite",{"id":s})
customer=call("/auth/invite",{"email":inv["email"],"name":"QA Customer","password":pw,"invite":inv["invitation"]},want=201)
ct=customer["token"]
sc=call("/snapshot",token=ct);assert sc["workspace"]["role"]=="customer" and len(sc["subscribers"])==1
call("/action",{"workspace":w,"action":"plan-save","data":{"name":"Unauthorized","download":1,"upload":1,"price_minor":10}},ct,want=403)
print("PASS invitation, customer scope, role denial",flush=True)
action(w,t,"invoice-create",{"subscriber_id":s,"amount_minor":180000,"period":"2026-12","due_date":"2026-12-05"})
inv_id=call("/snapshot",token=ct)["invoices"][0]["id"]
call("/action",{"workspace":w,"action":"payment-record","data":{"id":inv_id,"method":"QA"}},ct,want=403)
action(w,t,"payment-record",{"id":inv_id,"method":"QA receipt"})
assert call("/snapshot",token=ct)["invoices"][0]["status"]=="Paid"
action(w,ct,"ticket-create",{"subject":"QA issue","detail":"Synthetic support ticket"})
assert len(call("/snapshot",token=t)["tickets"])==1
print("PASS invoices, owner-only payment, customer support ticket",flush=True)
op2=call("/auth/register",{"email":f"qa-other-{nonce}@example.test","name":"QA other","isp":"QA OTHER","password":pw},want=201)
call("/snapshot?workspace="+w,token=op2["token"],want=403)
call("/action",{"workspace":op2["workspace"],"action":"subscriber-save","data":{"name":"Attempt","email":"test@example.test","username":"test","plan_id":p}},op2["token"],want=404)
print("PASS cross-tenant access denied",flush=True)
action(w,t,"device-save",{"name":"QA CHR","vendor":"MikroTik","method":"RouterOS API","location":"Test"})
dev=call("/snapshot",token=t)["devices"][0]["id"]
key=action(w,t,"pair-device",{"id":dev})["connector_key"]
action(w,t,"subscriber-save",{"id":s,"name":"QA Customer","email":inv["email"],"phone":"000","address":"Test","username":"softqira-test-001","plan_id":p,"device_id":dev})
call("/action",{"workspace":w,"action":"network","data":{"id":s,"kind":"suspend"}},t,want=409)
call("/agent/poll",{"capabilities":["inspect","suspend","restore","package"]},key)
act=action(w,t,"network",{"id":s,"kind":"inspect"})
job=call("/agent/poll",{"capabilities":["inspect","suspend","restore","package"]},key)["job"]
assert job["id"]==act["job"]
call("/agent/ack",{"id":job["id"],"success":True,"actual":"Active","result":"QA simulated connector result"},key)
assert call("/snapshot",token=t)["subscribers"][0]["status"]=="Active"
print("PASS connector queue, offline denial, acknowledgement (synthetic agent only)",flush=True)
call("/auth/logout",{},t);call("/snapshot",token=t,want=401)
print("PASS session revoke",flush=True)
