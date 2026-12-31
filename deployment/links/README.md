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

## Profile feedback release
Profile layouts now use a dedicated identity card wrapper and six distinct structures. Lens refraction starts off on presets and can be adjusted explicitly; only decorative background pixels are sampled. Public footer uses flex-bottom positioning. Share uses a profile card, icon actions and an optional QR panel.
Guest subscriptions are device-bound, private, email-hashed and expire after 30 days unless claimed through a verified account; no unverified address is exposed or emailed. Messaging defaults off and can be enabled in Community; server-side checks enforce this.
Shared name/photo edits proxy the verified Links proof to the dedicated Neon `linksprofile` function (see ../links-profile), then sync only the published profile's canonical identity without publishing drafts. No separate Links name/photo fields remain. Username/email stay linked to the canonical account.

## Pending phone verification
Settings fetches private canonical phone status through the dedicated signup service using the active Links proof. Show the reminder only for a saved unverified number; sending OTP requires a deliberate click, and verified accounts show the verified badge. No phone details are added to public profiles or OG images.

## Simple Appearance and public actions
The dashboard groups palette, gradient, and pattern in basic controls. Smart Theme chooses a different coordinated palette and layout each click; advanced settings are collapsed by default and all existing controls remain available. The private-draft/autosave and explicit Publish contract is unchanged. Public profile Share, Message (only if enabled), and Subscribe are grouped in one top row with icons. The subscription label changes without removing its icon. Main Softqira links include an allowlisted return context without exposing source query strings.
