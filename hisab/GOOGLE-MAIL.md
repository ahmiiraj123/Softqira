# Connect Google Mail (one-time)

## Preferred: direct Gmail SMTP

Hisab supports Gmail SMTP over encrypted TLS on port 465. A live connectivity probe from the Neon Hisab function received Gmail's SMTP greeting on ports 465 and 587. No Gmail login password is stored or needed.

1. In the sender's Google Account, enable 2-Step Verification if it is not already enabled.
2. Open https://myaccount.google.com/apppasswords while signed into the sender account. Generate an app password named **Hisab**. Do not share the app password in chat, email, GitHub, or any frontend code.
3. In the Neon Console, open project **Hisab**, main branch, function **hisab**, and its environment variables/settings. Add these as **secret** variables and redeploy the current function:
   - `HISAB_SMTP_USER`: the full Gmail address (if not already configured).
   - `HISAB_SMTP_APP_PASSWORD`: the generated 16-character App Password; spaces are ignored.
4. Sign into Hisab → Family → Email notifications. Add your own email or request a new verification link if you previously saved one. Look for the verification email and open its link. Test an approval request with a consenting family member.
5. If you rotate/revoke the Google App Password, update the Neon secret and redeploy.

Only an app password, not your normal Gmail password, belongs in this secret. Google requires 2-Step Verification and may disable app passwords for certain account security settings: https://support.google.com/accounts/answer/185833

The SMTP sender prioritises direct Gmail SMTP when both variables are configured, with a maximum of 85 SMTP attempts per UTC day. The existing queue uses stable message IDs, bounded retry/backoff, and validates notification preferences. A retry following an uncertain SMTP acknowledgement may rarely yield a duplicate email. Transaction notices include the amount, sender, recipient, type, date and status and are sent only to the involved member at their opted-in saved email. Private notes and receipt images are not attached.

## Alternative: Google Apps Script relay (send-only permission)

If a send-only Google MailApp permission is preferred, use the existing `google-mail-Code.gs` relay:

1. Open https://script.google.com/home and create **Hisab Mail Relay**. Replace Code.gs with the provided relay and save.
2. Generate a cryptographically random 32-byte hexadecimal secret (e.g. `openssl rand -hex 32`). Add it to Project Settings → Script properties as `HISAB_MAIL_SECRET`.
3. Deploy → New deployment → Web app, Execute as **Me**, access **Anyone**. Authorize the send-only MailApp permission. The shared secret guards all send requests. Copy the /exec URL.
4. Configure the corresponding Neon function secrets `HISAB_GOOGLE_MAIL_URL` and `HISAB_GOOGLE_MAIL_SECRET`. Redeploy. The relay is used only when the SMTP configuration is not complete.

Never put secrets in source code, the browser frontend or GitHub.
