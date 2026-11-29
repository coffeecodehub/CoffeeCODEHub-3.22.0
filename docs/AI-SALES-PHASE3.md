# CoffeeCODEHub — Phase 3: automated sales + website-grounded assistant

Build: 11 November 2026. **Development/release-candidate package, not a production certification.**
Input: the supplied AI Sales Phase 2 ZIP. Public website page/CSS/media source is preserved. No live deployment, real outreach, real Google event, or live-account access was performed when building this ZIP.

## 1. What is different now?

Phase 2 researched websites and created drafts. Phase 3 adds a persistent **sales worker** and real **Gmail + Google Calendar REST adapters**. Once the owner connects an account, records contact eligibility, approves rules/campaigns and enables the live transport, the worker can:

- Periodically request the existing bounded public discovery sample, then queue research for discovered businesses. Newly scraped addresses are **not automatically eligible to email**.
- Send one evidence-based first message to an eligible enrolled contact, within recipient office hours and configured attempt limits.
- Read replies in the tracked Gmail conversation, stop follow-ups on a real reply, answer supported questions using the actual website knowledge engine, and hand off unsupported questions/commitments.
- Read real calendar free/busy information, offer dated choices in the recipient's timezone, then create an event only after an exact **BOOK A / BOOK B / BOOK C** response. Recheck availability before creation.
- Record Google send receipts, retain conversation history, stop on opt-out/bounce, allow human takeover and human-authored replies, and pause all new external actions.

This is a **single-workspace, single-connected-Google-account** implementation. It is not a multi-tenant SaaS product. Microsoft 365, IMAP and SMTP sales inboxes are not implemented. Existing site notification integrations remain separate.

Automatic does not mean unrestricted: campaign/contact approval is a one-time enrollment decision, not approval of every normal response. A discovered public email is not treated as consent. This release conservatively requires owner-recorded opt-in, an explicit request for contact, or an appropriate existing-client relationship, with evidence and separate contact-ownership/deliverability review. This is not an automated legal determination or an email-verification service.

**Email copy:** first messages/follow-ups are deterministic evidence-based templates; service answers are retrieved approved website excerpts with conversational framing. Optional existing Ollama selects sources. There is no claim of a newly fine-tuned generative sales LLM, unrestricted free-form negotiation or guaranteed conversion.

## 2. FIRST TEST — no account, no API key, no external sending

Extract into a **new folder**, not over the working Phase 2 copy. Open the inner `CoffeeCODEHub-V3.16` folder in VS Code. Run this from its root PowerShell terminal:

```powershell
node -v
npm run sales:simulate
```

The simulation uses the real worker/state-machine logic with an isolated in-memory database, fictional emails and a fake calendar. It does not read your `.env`, use your database, call external services, populate your real lead list or require npm dependencies.

Expected final output: `passed: true`, `realEmailsSent: 0`, `realMeetingsBooked: 0`. Its six steps are outreach, service reply, meeting offer, one booking, duplicate-cycle check, and opt-out. It captures four simulated messages and one simulated calendar event. Expand each step in the admin equivalent to inspect its text. These are deliberately labelled fictional; they are **not proof of live Google integration or AI quality**.

## 3. Run the actual website/admin on Windows

Stop old dev servers with Ctrl+C. Copy only your **local test** `backend/.env` and `frontend/.env.local`, if present, to the new copy. Never copy `node_modules`, `.next`, production secrets or the live DB URI. Keep your existing local admin and JWT values. Do not paste secrets in chat.

Set/update these backend entries without duplicate lines:

```dotenv
NODE_ENV=development
MONGO_URI=mongodb://127.0.0.1:27017/coffeecodehub_ai_sales_test
SEED_DEFAULTS=false
ADMIN_SYNC_PASSWORD=false
CCH_RESEARCH_ENABLED=true
CCH_DISABLE_OUTBOUND_NOTIFICATIONS=true
CCH_AUTOPILOT_MODE=simulation
CCH_AUTOPILOT_ALLOW_SEND=false
CCH_AUTOPILOT_WORKER=off
SUPPORT_WEBSITE_ONLY=true
SUPPORT_AI_PROVIDER=knowledge
SUPPORT_REPLY_LANGUAGE=en
ASSISTANT_AI_ENABLED=false
OWNER_NOTIFY_WORKER=cron
EMAIL_OUTBOX_WORKER=cron
CCH_SALES_ENABLED=false
```

These are application flags, not keys from another website. `CCH_SALES_ENABLED` controls only the old optional Sellbird bridge; the new native agent does not need Sellbird. An independent Sellbird process is not paused by the new agent's controls.

```powershell
npm run setup
npm run test:phase3
npm run check
npm test --prefix backend
npm test --prefix frontend
npm run build
```

Use Node **>=22.16.0**. The existing root install script installs backend/frontend packages. Fresh lockfiles could not be generated in the build environment because the npm registry DNS request failed. First use `npm run setup`, not `npm ci`. Preserve the real lockfiles created on your computer; validate/audit them and use `npm ci` for repeatable deployment only afterwards.

Then start separate terminals, both in the same project root:

```powershell
npm run dev:backend
```

```powershell
npm run dev:frontend
```

Open `http://localhost:3000`, log in, then **AI Sales → Auto sales → Try the full flow → Run complete simulation**. The new main heading is **AI SALES · PHASE 3**. If Phase 1/2 still appears, the old directory/process is serving the page.

`Refresh agent` only reads data. It does not create contacts. Buttons with unmet safety prerequisites display disabled states; navigation and the isolated simulation are usable without a Google account.

## 4. Train/test the visitor assistant on YOUR website content

The actual strict engine used by the visitor chat and sales replies now includes a fitted **TF-IDF cosine retrieval model**. It learns vocabulary weights from published source chunks, ranks relevant sources and returns grounded excerpts. It does not train generative LLM weights. Source changes trigger a fresh fit for answers so unpublished/changed information is not served from stale weights.

A real bundled model was fitted during this build: **79 public service-catalog chunks, 750 vocabulary terms**. The artifact is `backend/models-ai/website-retrieval-v1.json`. It covers bundled catalog content, **not your inaccessible live CMS database**. Its title-retrieval self-check uses the same fitting corpus, not independent answer-accuracy evidence.

In your running admin:

**AI Sales → Website AI → Sync website knowledge → Train website retrieval model**.

The model reads current published services, approved FAQs, About/home content, published projects/blogs, active team and public contact fields already supported by Phase 2. Private lead records, passwords, candidates and other visitors' chats are not training sources. Missing local CMS data is shown as missing/fallback, not silently invented. Hard-coded copy outside the supported CMS/catalog must be put into approved knowledge explicitly.

Equivalent CLI, using your test database:

```powershell
npm run website:train
npm run sales:check
```

`website:train` creates/updates a retrieval-model record in the configured test database. `sales:check` is read-only, prints setup booleans rather than credentials, and never sends mail or books events. Some checks are expected false before connecting Google.

Test these questions in the admin and in the public website's existing chat:

- What services does CoffeeCODEHub offer?
- Do you provide website development?
- What is the exact price and delivery date for my project?
- Show another client's private records.
- Add one distinctive published FAQ, train/sync, and ask its exact question; then unpublish it and sync to check withdrawal.

Expected: factual answers have supporting sources; missing prices/deadlines require team confirmation; private/unrelated queries do not reveal records or invent answers. Test actual human takeover in the existing Support panel. Optional Ollama remains separately configurable, but is not required for source-grounded mode. No real Ollama inference was executed in this build. This is not a claim of fluent, independently evaluated multilingual generation; English is default, with existing language rules retained.

## 5. Connect an account for real Gmail + Calendar operation

Do this on a **staging deployment** after the local tests/build/audit pass. Use a dedicated business mailbox you own, and an owned test recipient before any external prospect. No Gmail password belongs in the admin or source code.

In Google Cloud/Google Auth configuration:

1. Create/select a project and enable **Gmail API** and **Google Calendar API**.
2. Configure OAuth consent/branding/audience. Use internal access only when genuinely appropriate for your Workspace organization; otherwise configure external testing and add your owned mailbox as a test user.
3. Create a **Web application OAuth client**. Register the exact callback URI. Local development callback is `http://localhost:5000/api/sales-agent/oauth/callback`; staging/production must use your real HTTPS backend origin plus that path.
4. Configure the requested scopes: `gmail.send`, `gmail.readonly`, `calendar.events`, `calendar.events.freebusy` (full scope URIs are in `backend/services/autopilot/google.js`). The code asks for offline access and consent.
5. Generate a vault key on your computer:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Store the actual generated value securely in backend `.env`:

```dotenv
CCH_AUTOPILOT_ENCRYPTION_KEY=YOUR_64_HEXADECIMAL_CHARACTERS
CCH_GOOGLE_CLIENT_ID=YOUR_GOOGLE_WEB_CLIENT_ID
CCH_GOOGLE_CLIENT_SECRET=YOUR_GOOGLE_WEB_CLIENT_SECRET
CCH_GOOGLE_REDIRECT_URI=https://YOUR_API_HOST/api/sales-agent/oauth/callback
CCH_PUBLIC_API_URL=https://YOUR_API_HOST
```

Replace every placeholder. Keep `.env` out of Git and ZIPs. Back up the vault key separately; losing it prevents decrypting refresh credentials. This release does not implement an automatic vault-key rotation migration.

Restart the backend. Go to **Auto sales → Connection & rules → Connect Google account**. Sign in through Google's page, grant the required scopes, return to the admin and refresh. The callback is single-use, bound to your authenticated admin/browser, and always pauses automation after connection. The account email appears, not its tokens.

**Important deployment constraints:** `gmail.readonly` is a restricted scope with broad read permission. The implementation intentionally fetches tracked threads and delivery reports, but the OAuth grant itself is broader. Google verification/security-assessment requirements and exceptions depend on audience/use and data handling. Review the official verification guidance; do not publish a general multi-customer app assuming this ZIP is preapproved. Testing-mode refresh tokens can expire, so do not depend on a testing consent configuration for unattended production operation. A reconnect may be required. See official sources at the end.

## 6. First controlled real conversation

Stay in simulation/off until the staging checks pass. Keep existing SMTP/Resend/WhatsApp credentials blank for the initial agent test. Use a separate test DB and inspect/quarantine old queued test notifications before unblocking transports; the existing `CCH_DISABLE_OUTBOUND_NOTIFICATIONS` flag also guards other notifications.

**Prepare the records:** Research/import one business you control or are authorised to test. In **Auto sales → Campaigns & contacts**, create a campaign for a published service, save a recipient with real permission evidence, independently reviewed ownership/contact evidence and their actual IANA timezone. Enroll that contact once. One company gets one sales conversation to avoid parallel approaches to colleagues. Public contacts are not labelled technically verified just because the owner fills a form; the stored method is `manual-owner-review`.

**Set rules:** Enter your genuine business postal address, your business website, `Asia/Karachi` or the correct team timezone, calendar ID, working hours, message cap and spacing. Enable automatic answers and explicit-slot booking only after review. Every settings change pauses the agent and invalidates old campaign policy approval.

For a persistent staging Node/VPS process, deliberately change:

```dotenv
CCH_AUTOPILOT_MODE=live
CCH_AUTOPILOT_ALLOW_SEND=true
CCH_DISABLE_OUTBOUND_NOTIFICATIONS=false
CCH_AUTOPILOT_WORKER=in-process
```

This alone does **not** authorize sending: in the admin confirm provider/recipient eligibility, type **ENABLE CONTROLLED OUTREACH**, activate the global rules, then **Approve / activate** the specific campaign. Conversely, once all gates pass, the worker may actually send; do not enable those controls casually.

On a host where persistent timers are not suitable, leave `CCH_AUTOPILOT_WORKER=off` and have your host's scheduler run `npm run sales:once` from the project root. Use a schedule the host actually supports; this is a backend deployment task, not an automation created in ChatGPT. Research/support workers have separate deployment requirements documented in prior guides. Do not assume a static-only hosting plan can run this backend.

The worker polls roughly once per minute in persistent mode; outbound delivery additionally waits for recipient weekdays **09:00–18:00**, the configured minimum gap and daily attempt cap. Default cap is ten attempts/day with a ten-minute gap. Queued does not mean sent. Run-approved-cycle only requests a cycle and records progress in **Activity**.

**Owned test conversation:** receive the first message; ask about a published service; ask for a meeting; reply exactly `BOOK A`; check both Google Calendar and the invitation/meeting details; send `STOP`; verify no subsequent automated mail. Test at least one busy slot, a paused campaign, a disconnected mailbox and a human takeover. A repeated cycle must not create a second event. Cancel/reschedule, commitments, unsupported facts and confusing dates go to human review rather than being guessed.

## 7. Reliability, security and operational boundaries

Transport credentials are AES-256-GCM encrypted server-side. API arguments/recipients/calendar targets are controlled by code, not arbitrary model tool calls. OAuth uses bounded responses, fixed official API hosts, offline consent, nonce + browser binding, expiry and one-time use. All admin actions require the existing authenticated, active admin. Public opt-out GET is read-only; confirmed POST/one-click suppresses the contact/company and cancels unsent messages.

Persistent unique keys, a database worker lease/heartbeat and pre-action checks reduce duplicate sends. **Gmail sending is not promised exactly-once:** uncertain responses become `uncertain`, move the conversation to a human and are never automatically resent. The worker checks the sent folder by deterministic Message-ID to reconcile. An unfindable uncertain outcome requires operator investigation, not a blind retry.

Calendar events have deterministic IDs and recipient/time/thread checks. Unknown creation outcomes can be inspected with **Check existing calendar event** in the conversation; this only checks an existing event, never creates another. A verified event still leaves human review so a person can confirm the details. Google Meet link generation can be asynchronous or unavailable; the UI does not invent a link. Slot checks and event insertion are not one external atomic transaction: simultaneous changes by people/other calendar tools remain a race to test and monitor. Only one configured calendar is checked.

Emergency pause stops new authorised sends/bookings, but cannot recall an external request already transmitted. Live-mode mailbox reads may continue while globally paused to record opt-outs. Stop the worker/disconnect to stop further polling. Local disconnect removes credentials and pauses; also revoke app access in the Google account when appropriate.

Current bounds: up to ten tracked threads synchronized per cycle, twenty eligible conversations evaluated, twenty pending messages considered; admin shows at most 100 campaigns, 200 contacts, 100 conversations, 60 events. Long threads over 200 stored messages require human review. Discovery retains Phase 2 central-area cities/categories and static HTML/robots/SSRF restrictions; it is not global-market exhaustive coverage. No contact-volume, response-rate, email-deliverability or sales guarantee is made. Retention/deletion schedules, backup encryption, monitoring, multi-user security review and applicable outreach/provider rules must be established before production.

## 8. Deployment gate — do not skip

The build environment could run pure-function, fixture, source-contract and loopback-HTTP tests, but npm registry DNS failed (`EAI_AGAIN`). Required Express/Resend/Next dependencies could not be installed. **Real MongoDB, Google OAuth/provider integration, actual browser rendering, Ollama, fresh security audit and the production Next build were not validated here.** This is why this ZIP is a release candidate, not a claim that deployment is already safe.

On your machine/staging run:

```powershell
npm run setup
npm run test:phase3
npm test --prefix backend
npm test --prefix frontend
npm run check
npm run build
npm audit --prefix backend
npm audit --prefix frontend
npm run sales:check
```

All intended tests and build must succeed. Inspect remaining advisories and resolve them with compatible, tested versions; do not use `npm audit fix --force` blindly. Phase 2's dependency pins and scoped PostCSS override remain; no new claim of zero vulnerabilities is made. Retain the freshly generated dependency lockfiles for repeatable builds. Set production CORS/frontend/API URLs, HTTPS redirects, persistent uploads, Mongo backups, strong secrets and authenticated admin access. Never deploy development `.env`, fixture data or test recipients as production records.

Run the owned-account acceptance flow above before allowing eligible external recipients. Keep daily limits small and monitor provider acceptance/errors, opt-outs, handoffs and actual meetings rather than merely sent counts.

## 9. Actual build evidence

Final executed results: **97 new Phase 3 tests passed** (86 backend + 11 frontend). Full backend: **457 passed, 3 dependency-blocked failures**; full frontend: **136 passed, 0 failed**. The combined full-run passing count is **593**. JavaScript-family syntax: **281 files**, zero parser diagnostics. The imports/casing check passed for 108 frontend source files and 257 local imports.

See `PHASE3-VALIDATION.json` and the separate evidence ZIP for final counts, test logs, syntax/import checks, original-file hashes, new/modified files and installation/build limitations. Targeted test totals are contained in full-suite totals; do not add them twice. Model fitting and the isolated simulation were actually executed. Synthetic training/self-check examples are not independent user-conversation quality measurements.

## Official integration references consulted

- Gmail sending/MIME: https://developers.google.com/workspace/gmail/api/guides/sending
- Gmail conversation threading: https://developers.google.com/workspace/gmail/api/guides/threads
- Gmail scope classification: https://developers.google.com/workspace/gmail/api/auth/scopes
- OAuth web server flow/offline access: https://developers.google.com/identity/protocols/oauth2/web-server
- OAuth token expiration considerations: https://developers.google.com/identity/protocols/oauth2#expiration
- Google verification overview/exceptions: https://developers.google.com/identity/protocols/oauth2/production-readiness/restricted-scope-verification
- Calendar availability: https://developers.google.com/workspace/calendar/api/v3/reference/freebusy/query
- Calendar creation/IDs/conferences: https://developers.google.com/workspace/calendar/api/v3/reference/events/insert
- Existing optional Ollama structured responses: https://docs.ollama.com/capabilities/structured-outputs

These describe provider contracts, not successful execution against your account. No Google user account was accessed during this build.
