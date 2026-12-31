# Softqira Links
Dedicated Cloudflare Worker, with DB binding to the existing Links D1 database. The Accounts service issues audience-scoped session proof; do not deploy or change Accounts as part of Links updates.
Private edits are autosaved to drafts; explicit Publish atomically stores a public profile snapshot and draft. Direct phone, email and SMS links are not tracked as redirects. Dashboard pages have distinct URLs and share a component template.
To regenerate the served JS from client.js:
```sh
node --input-type=module -e 'import fs from "node:fs"; fs.writeFileSync("client-source.mjs","export const client="+JSON.stringify(fs.readFileSync("client.js","utf8"))+";\n")'
```
Run node test.mjs from this directory. The worker upload must include worker.mjs, icons.mjs, and client-source.mjs as JavaScript modules; apply schema.sql additively before deployment. Icon sources and licenses are documented in ICON-LICENSES.md.

## Advanced profile and community
Profile-specific display name and compressed JPEG avatar/thumbnail uploads remain in private drafts until publishing; the shared Softqira login/username is unchanged. Appearance presets and design settings use a validated schema. Public share/QR and cookie preference controls are local to Links. QR Code Generator (Kazuhiko Arase, MIT) is bundled; see qr-vendor.mjs header.
Apply community-schema.sql additively before deploying. Upload all imported Worker modules alongside worker.mjs. Configure the Worker cron hourly (0 * * * *) to physically purge seen messages after seven days; inbox reads also exclude and purge expired records. Unread messages remain. Subscriptions are opt-in, can be removed, and updates stay within Links, not email. Public email is never exposed unless a subscriber explicitly chooses to share it with the subscribed-to owner.
Tests: node test.mjs; node public.test.mjs; node community.test.mjs; node customization.test.mjs.
