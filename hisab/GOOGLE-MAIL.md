# Connect Google Mail (one-time)

Hisab uses a Google Apps Script web app with MailApp so it does not need Gmail inbox access or a Gmail password. Google currently gives consumer accounts 100 email recipients per day via Apps Script; this relay limits itself to 85 messages per rolling 24 hours, and also checks Google's remaining quota.

1. Open https://script.google.com/home and create a **New project** named **Hisab Mail Relay**.
2. Replace Code.gs with the contents of `google-mail-Code.gs`. Save.
3. Generate a cryptographically random 32-byte hexadecimal secret (for example `openssl rand -hex 32`). Set it in the project's **Project Settings → Script properties** as `HISAB_MAIL_SECRET`. Keep it private.
4. Choose **Deploy → New deployment → Web app**. Execute as **Me**; access **Anyone** (anonymous callers cannot send mail without the secret). Authorize the send-only MailApp permission using the Google account intended to send emails. Copy the **/exec** deployment URL.
5. In Neon project **Hisab**, main branch, function **hisab**, set the following two **secret** environment variables and redeploy the current function:
   - `HISAB_GOOGLE_MAIL_URL` — the full Apps Script `https://script.google.com/macros/s/.../exec` URL.
   - `HISAB_GOOGLE_MAIL_SECRET` — the exact same secret from step 3.
6. Open Hisab, go to Family → Email notifications (or the account setup screen), add an email and request verification. Open the link in the email. Verified email can be used to sign in and receive generic notices about payments and confirmations.

The app queues notifications with stable IDs and bounded retries, and the relay deduplicates message IDs. No payment amounts, names, receipts, or family details are sent in notification emails; members sign in to see the ledger. Never put either secret in GitHub, HTML, or Apps Script source.

Official Google documentation: https://developers.google.com/apps-script/guides/services/quotas and https://developers.google.com/apps-script/guides/web
