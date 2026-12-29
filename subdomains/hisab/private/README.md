# Hisab

Private multi-member family lending and repayment ledger. This directory is independent of the Softqira portfolio.

## Deployment

- Frontend: https://hisab.softqira.com/ (canonical); legacy GitHub Pages /Softqira/hisab/ remains for compatibility
- Backend: isolated Neon project `Hisab`, main branch; Neon Functions slug `hisab`.
- SQL: `schema.sql`; applied to the project's dedicated database. No public Data API is needed.
- Backend source: `../backend/api.mjs`; requires Node 24, pg and Nodemailer. Build with esbuild into index.mjs, zip that file at archive root, and deploy using Neon Functions. DATABASE_URL is injected by Neon. Never commit passwords, invite codes or session tokens. The additive migration `migration-002.sql` adds standalone registration and persistent account sessions; `migration-004.sql` distinguishes cancelled from rejected entries and corrects the documented legacy cancellations.

## How it works

Anyone can sign up with a name, username and password. After signing in, they can create their own private family circle or join one using a private invitation. Accounts and sessions registered before this change continue to work. The circle owner can generate single-use invitations without a fixed member limit. Passwords are salted and scrypt-hashed; opaque bearer sessions are hashed at rest and persist for 90 days of inactivity. Sign out revokes the current session. Each family sees only its own entries, members, receipts and audit log.

Every transaction records actual money transferred from sender to recipient. All new loans, repayments and settlements follow receipt-based confirmation: recording money received confirms immediately; recording money given requires only the recipient's confirmation. Older pending records can be resolved by the recipient without asking another person. Pending, rejected and cancelled entries never affect balances. A sender may cancel their own pending request; a recipient may reject it. Confirmed entries are immutable through the API. Amounts are stored in integer minor units; GBP and PKR are never combined. Settlement instructions are recommendations, not payments initiated by the app.

The web app refreshes from Neon every 30 seconds while visible and when it returns to the foreground. Receipts are optional images up to 500 KB. The installable static shell does not cache private API responses. It does not work offline for financial records.

No automated bank transfers, SMS/push notices or self-service password recovery are configured. Email verification and transaction notices containing the amount, participants, type, date and status use Gmail SMTP (preferred; see GOOGLE-MAIL.md), or the optional Google Apps Script relay. Delivery requires configuring a server-side sender and app password. Use strong unique passwords and keep invitation links private. GitHub Pages shares an origin with sibling Softqira sites, so avoid untrusted scripts on that origin.

## Verification

The Neon-backed smoke test covered public registration, private circle creation, multiple independent users, single-use invites, role/access checks, duplicate protection, recipient-only approvals, partial repayment, group settlement, rejection, separate currencies, login and session revocation. The synthetic test family was isolated from real family data; credentials were random and sessions revoked.
