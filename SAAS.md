# Softqira platform

GitHub Pages hosts the public site. Neon Functions hosts the API on the dedicated Softqira SaaS database; no Render service is required. The existing portfolio is retained at portfolio.html. Hisab is unchanged. 

New HTML tools under tools/ are automatically discovered from the public GitHub repository (cache refresh every five minutes, with last-known database fallback). See tools/README.md. Admin-controlled locks/hiding are enforced by the API and tool directory; public client-only HTML and independently hosted projects cannot be made inaccessible by Softqira's catalogue controls alone. Passwords are scrypt-hashed; opaque sessions expire after 24h. Create the owner account via a single-use claim link. Email ownership verification, password recovery and cloud video storage are not configured. Video processing and downloads stay local; history is save-authorisation actions, not stored video files. No WhatsApp. 

Backend source: server.mjs. Schema: neon-schema.sql. npm run build produces build/index.mjs; zip this file at archive root and deploy to the platform Neon Function. DATABASE_URL is injected by Neon. Owner-claim variables live only in the Function secret store. Never commit actual secrets.

Advanced controls: password-protected tool grants (12 hours, revoked on password change); per-page and whole-site off/maintenance; user deletion/name editing, isolated ad-code iframes, and admin routing. New reel templates live in tools/reel/templates/*.html. The former /reel/ URL redirects to /tools/reel/ on the main Softqira site. Independent sites and unmanaged static HTML are outside Softqira's control. Ad scripts may be incompatible with sandboxed frames; no guarantee of ad-network approval or revenue.
