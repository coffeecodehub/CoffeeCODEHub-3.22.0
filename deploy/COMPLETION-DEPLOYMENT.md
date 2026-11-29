# Deployment acceptance — CoffeeCODEHub

No deployment performed. The domain is user-owned on Hostinger; the actual hosting plan/runtime support is not known. Domain registration alone does not run Express, Next.js, MongoDB or worker timers. Existing PM2 example is a starting point for a host supporting persistent Node processes; it is not an instruction to use an unsupported shared/static plan.

## Gate 1: local code/build
Run `npm run setup`, then `npm run verify:release`. Resolve all failing intended tests and advisories. Preserve freshly generated frontend/backend lockfiles; use npm ci in the same two package directories for repeatable deployment only after locks exist. Do not ship node_modules, .next, private .env or local backup files. Build with actual NEXT_PUBLIC_* origins; changing those after build requires rebuild.

## Gate 2: staging data and website
Use an authorised staging DB, not the production DB for testing. Exercise admin login/disable/password changes, public services hide/show, menu hide/save/read-back, absolute uploaded video, Contact fallback service selection, service modal, hiring/quiz/certificates and source-grounded chat. Check desktop/mobile, form errors, pause/reduced motion, keyboard focus, media load failure. Review all company facts and remove sample portfolio records before production.

Run website:train against the approved staging CMS. Check source withdrawals and unknowns with held-out questions. A public-chat meeting request must appear in Support as a human request, not a confirmed booking.

## Gate 3: Google account test
Use an owned dedicated mailbox + owned recipient and test calendar. OAuth callback must exactly match Google's authorised redirect URI. Configure server-only client ID, secret, stable encryption key and real public API origin. Current scopes/audience/use determine Google's verification requirements; do not assume external testing consent is an unattended production configuration.

Keep simulation/off until reviewed. Connecting an account does not activate a campaign. When deliberately enabling live staging, first inspect old queues, set genuine sender identity/postal address and authenticated sender account, record real permission and separate contact review, preview the exact first email, approve the campaign, use conservative limits.

Acceptance: first email → service question → grounded reply → explicit meeting request → available slots → BOOK A → one event + verified invitation → STOP → no more outreach. Also test negative meeting intent, human Gmail reply then hand-back, disconnect/reconnect same account, reject different account with threads, stale edited-draft preview, paused state, busy slot, uncertain send, uncertain calendar creation and retry cycle with no duplicates. Automatic retries must never blindly repeat uncertain sends.

## Gate 4: actual host
Frontend: Next build/start; backend: persistent Express or a supported separately scheduled worker design. MongoDB accessible only as intended, strong credentials, backups + restore test. Upload storage persistent or configured Cloudinary; do not rely on ephemeral filesystem. Place a reverse proxy/managed ingress in front of app processes; enforce HTTPS and correct frontend/CORS/API origins. Do not expose MongoDB or Ollama directly to the internet.

Example origin *format only*, not verified deployment:

```dotenv
CLIENT_URL=https://www.coffeecodehub.com
FRONTEND_URL=https://www.coffeecodehub.com
SITE_URL=https://www.coffeecodehub.com
API_PUBLIC_URL=https://api.coffeecodehub.com
CCH_GOOGLE_REDIRECT_URI=https://api.coffeecodehub.com/api/sales-agent/oauth/callback
CCH_PUBLIC_API_URL=https://api.coffeecodehub.com
```

Use actual configured origins rather than creating DNS guesses. A same-origin reverse-proxy deployment is also possible, but callback, browser API and server API configuration must match that choice. Public API origin has no /api suffix; NEXT_PUBLIC_API_URL and API_INTERNAL_URL normally include /api.

Keep public website launch and automatic sales activation separate. A validated website can launch with sales simulation/off. Sales activation additionally requires owned-account acceptance and an appropriate recipient/provider policy. Never infer deployment readiness solely from this ZIP or green mocked tests.

Monitoring: restart/error logs, failed jobs, token expiry/revocation, bounce/opt-out suppression, human attention backlog, backups, storage usage and actual meetings. Redact secrets. Retention/deletion and data subject controls are operational responsibilities not an automatic legal certification.
