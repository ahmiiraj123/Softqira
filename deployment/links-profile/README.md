# Central profile adapter for Softqira Links
This separately deployed Neon function reads and edits the canonical linked
Softqira profile without changing the existing Accounts authentication service.
Route: `/api/links-profile` (GET, PATCH). It requires an unexpired Links-specific
bearer proof issued by Accounts and the exact Links Origin. PATCH accepts only
`name` or `photo` (JPEG data URL or null). It returns only name, username,
email, photo, and linked state. Email stays private in Links management.
The proof must refer to an active, verified, non-impersonated provider session
and non-revoked central browser session. Mutation locks these grants/sessions
and the canonical issuer/subject-link owner; other app tokens and unlinked or
banned users cannot mutate. No schema migration or external secrets are required.
Bundle index.mjs (including pg) into a standalone index.mjs using esbuild:
```sh
npx esbuild index.mjs --bundle --platform=node --format=esm --external:pg-native \
  --banner:js='import {createRequire as __createRequire} from "node:module";var require=__createRequire(import.meta.url);' \
  --outfile=/tmp/links-profile-build/index.mjs
```
Zip the built index.mjs and package.json; deploy to the existing Softqira SaaS
main branch under function slug `linksprofile`. Runtime supplies DATABASE_URL;
shipping unbundled imports is unsupported.
Test: `node --test deployment/links-profile/profile.test.mjs`.
