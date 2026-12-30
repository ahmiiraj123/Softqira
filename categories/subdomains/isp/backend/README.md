# Softqira ISP backend
Standalone ISP web application deployed through Softqira's existing subdomain publisher. Postgres schema: softqira_isp; Neon Function slug: isp.

- Operator self-registration and independent ISP accounts.
- Subscriber invitations expire after 48 hours and are single-use. Only the specific email can claim the invitation.
- Passwords use scrypt with unique random salts; session and connector keys are SHA-256 hashed. Sessions expire after 12 hours and can be revoked.
- Every request validates authenticated account and workspace membership; subscribers are filtered by account ownership. Database tables have RLS enabled and are not exposed via the browser or Data API.
- Service state starts Unverified. Operator commands must be queued for a paired compatible online local device; updates happen on verified acknowledgment, not just the button click.
- The first connector controls existing local MikroTik PPPoE secrets; default read-only and exact username allowlist. Generic connector protocol is available to future adapters. A separate FreeRADIUS/PostgreSQL pilot adapter uses the standard radcheck/radacct schema and authorised NAS disconnect requests. It has not been tested against a live RADIUS server. Vendor API adapters and production PPPoE traffic verification are not yet certified.
- No online payment processing or unattended jobs. Payments are manually recorded by authorised operators; customers cannot mark invoices paid. Billing checks are manual and network-changing policies default off.
- Production hardening pending: password recovery, email verification, edge rate limits, staff and reseller invitations, multi-connection customer accounts, payment webhooks, scheduled jobs, monitoring and backup procedures.

## Deploy
Apply schema.sql using an isolated branch first. Build index.mjs with esbuild and @neondatabase/serverless, zip bundle/index.mjs as index.mjs, deploy as a Neon Function on the appropriate branch. DATABASE_URL is injected; never add connection credentials to source. Deploy the frontend from categories/subdomains/isp. The QA test requires a disposable QA branch and creates synthetic data only.
