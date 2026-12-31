# Softqira Links
Dedicated Cloudflare Worker, with DB binding to the existing Links D1 database. The Accounts service issues audience-scoped session proof; do not deploy or change Accounts as part of Links updates.
Private edits are autosaved to drafts; explicit Publish atomically stores a public profile snapshot and draft. Direct phone, email and SMS links are not tracked as redirects. Dashboard pages have distinct URLs and share a component template.
To regenerate the served JS from client.js:
```sh
node --input-type=module -e 'import fs from "node:fs"; fs.writeFileSync("client-source.mjs","export const client="+JSON.stringify(fs.readFileSync("client.js","utf8"))+";\n")'
```
Run node test.mjs from this directory. The worker upload must include worker.mjs, icons.mjs, and client-source.mjs as JavaScript modules; apply schema.sql additively before deployment. Icon sources and licenses are documented in ICON-LICENSES.md.
