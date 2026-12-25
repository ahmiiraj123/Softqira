# Hisab

Private three-member family lending and repayment ledger. This directory is independent of the Softqira portfolio.

## Deployment

- Frontend: GitHub Pages /Softqira/hisab/
- Backend: isolated Neon project `Hisab`, main branch; Neon Functions slug `hisab`.
- SQL: `schema.sql`; applied to the project's dedicated database. No public Data API is needed.
- Backend source: `backend/api.mjs`; requires Node 24 and pg. Build with esbuild into index.mjs, zip that file at archive root, and deploy using Neon Functions. DATABASE_URL is injected by Neon. Never commit passwords, invite codes or session tokens. The additive migration `migration-002.sql` adds standalone registration and persistent account sessions.

## How it works

Anyone can sign up with a name, username and password. After signing in, they can create their own private three-member family circle or join one using a private invitation. Accounts and sessions registered before this change continue to work. The circle owner can generate two single-use invitations. Passwords are salted and scrypt-hashed; opaque bearer sessions are hashed at rest and persist for 90 days of inactivity. Sign out revokes the current session. Each family sees only its own entries, members, receipts and audit log.

Every transaction records actual money transferred from sender to recipient. Loan and repayment entries require the other affected member to approve; group settlements require everyone to approve. Pending and rejected entries never affect balances. Confirmed entries are immutable through the API. Amounts are stored in integer minor units; GBP and PKR are never combined. Settlement instructions are recommendations, not payments initiated by the app.

The web app refreshes from Neon every 30 seconds while visible and when it returns to the foreground. Receipts are optional images up to 500 KB. The installable static shell does not cache private API responses. It does not work offline for financial records.

No automated bank transfers, email/SMS/push notices or self-service password recovery are configured. Use strong unique passwords and keep invitation links private. GitHub Pages shares an origin with sibling Softqira sites, so avoid untrusted scripts on that origin.

## Verification

The Neon-backed smoke test covered public registration, private circle creation, three independent users, single-use invites, role/access checks, duplicate protection, mutual approvals, partial repayment, group settlement requiring all members, rejection, separate currencies, login and session revocation. The synthetic test family was isolated from real family data; credentials were random and sessions revoked.
