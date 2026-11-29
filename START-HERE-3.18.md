> **3.18.1 update:** the specific metadata-loader path defect is now corrected. Start with **START-HERE-BUILD-FIX.md**. The v3.18 functional instructions below remain applicable; their earlier undiagnosed-build section is historical.

# CoffeeCODEHub 3.18 — Autoplay + immediate quiz + admin certificate

**Full source update, not a production certification.** Input: CoffeeCODEHub-Complete-2026-11-12.zip (3.17). Original archive unchanged. No live database, real applicant, external message or deployment was used during this update.

## 1. What changed

Service covers now use six newly rendered studio-style product/interface videos, not the previous dark violet motion studies. Each is 1200 × 750, 24 fps, 8 seconds, muted/no audio. Combined MP4 size: 552,290 bytes. Posters: 498,162 bytes. No extra AI/video subscription is needed to play bundled assets.

The Home, Services and service-detail components reuse the existing LoopVideo player: visible videos autoplay and loop without hover/click or visible play/pause/source controls. Returning to the viewport resumes them; background tabs and offscreen covers may pause to avoid wasting resources. The owner-requested video autoplay is not disabled by OS reduced-motion. Browsers can still refuse autoplay; gesture retries and posters remain. This does not hide downloadable media or promise conversion gains.

Recruitment is now: apply → saved role-relevant quiz immediately in the same modal → one submission → admin review → preview → Issue & email certificate. Correct-answer indices never go to candidate responses. Scoring uses saved server-side questions, not a supplied score. Matching is by admin-managed role category, not an AI-generated quiz on every request. Unknown roles use a general assessment. Current built-in templates contain six questions; custom saved templates can differ.

Existing service inquiry forms, public design outside covers, website knowledge engine, sales automation safeguards and previous regression fixes are retained. Certificate artwork, rendering layout and signature assets are unchanged. New certificate records use the Completion type matching the existing printed template. No existing certificate snapshot is overwritten.

## 2. The build issue is NOT diagnosed from your summary

The supplied output only says `build: FAIL`. It does not contain the compiler/prerender/configuration error. This release does **not** claim to have fixed an unseen production-build failure.

`npm run build:diagnose` now runs the actual build and prints an error excerpt plus exit status. `verify:release` also prints failed-gate excerpts. No build check was disabled; no speculative dependency upgrade was applied. Logs redact known local secret values and credential-bearing URLs; still review logs before sharing.

In this execution environment, Next/Express/Resend are not installed and the registry hostname does not resolve. Its `next: not found` is this environment's limitation, NOT a diagnosis of your PC, where dependencies/tests already worked.

## 3. Open the new copy safely

Extract `CoffeeCODEHub-3.18-Full-Project.zip` into a **new folder**. Open the inner `CoffeeCODEHub-3.18` folder in VS Code; backend, frontend and package.json must be directly inside it.

Copy your working **local test** `backend/.env` and `frontend/.env.local` to the same paths. Keep your existing database, JWT, admin password and Google encryption key. Do not regenerate them every release. Do not copy node_modules or .next. Do not use the live MongoDB URI.

Package dependency declarations are unchanged from 3.17; only package versions/scripts changed. If your working 3.17 copy has the audited backend/frontend package-lock.json files, copy those two locks into their corresponding new folders before setup to retain that resolution. npm install may update package metadata. Preserve the resulting real locks; this ZIP does not fabricate lockfiles.

Keep these test guards:

```dotenv
CCH_AUTOPILOT_MODE=simulation
CCH_AUTOPILOT_ALLOW_SEND=false
CCH_AUTOPILOT_WORKER=off
CCH_DISABLE_OUTBOUND_NOTIFICATIONS=true
SUPPORT_WEBSITE_ONLY=true
SUPPORT_AI_PROVIDER=knowledge
OWNER_NOTIFY_WORKER=cron
EMAIL_OUTBOX_WORKER=cron
```

The quizzes are an **admin site setting**, not a new API key or .env variable.

## 4. Commands — one at a time, from the project root

```powershell
npm run setup
npm run test:repair
npm run test:completion
npm run hiring:simulate
npm run sales:simulate
npm run check
```

`hiring:simulate` requires no account and does not load .env. It exercises actual route handlers with memory persistence, fake PDF rendering and a fake mail adapter: application, immediate quiz, submission, review, issuance, recipient binding and duplicate protection. Expected `passed: true`, `realEmailsSent: 0`, `realCertificatesRendered: 0`, `realDatabaseWrites: 0`. It is not proof of real MongoDB, authentication middleware, PDF attachment delivery or browser behavior.

For the build error:

```powershell
npm run build:diagnose
```

If this fails, the actual error is now printed. Its file is `release-checks/build.log`. Do not run `npm audit fix --force` or deploy merely to hide the failure.

Start the website in separate terminals:

```powershell
npm run dev:backend
```

```powershell
npm run dev:frontend
```

Open `http://localhost:3000`. Admin: `/login/admin`. Use the existing local login. Running servers stay running; that is not an unfinished installation.

## 5. Enable the requested application flow

1. Admin → Recruitment/Hiring (the sidebar may group this under People).
2. At the top, click **Enable instant quiz & certificate portal** if either status is OFF. Existing intentionally disabled settings are not silently overridden by installation.
3. **Edit quiz templates** opens the existing Quizzes manager. Review engineering/design/marketing/video/operations/general templates and save the approved questions/options/correct answers. The server stores a snapshot per attempt, so later template changes do not alter an applicant's saved quiz.
4. Open the public Team page → **Join our team**. Complete a test application using an email you own. Select/type a role such as Frontend Developer or Video Editor.
5. On successful submit, the same modal immediately shows the matching saved quiz. Confirmation email is not required to start. Keep the private portal link; do not share it publicly.
6. Answer every question → **Submit quiz for review**. The score is recorded server-side. A repeated/concurrent submit cannot overwrite it. A network failure prompts a portal read before retry.
7. Admin → Recruitment → **Quiz awaiting review**. The list refreshes every 15 seconds while visible; Refresh applications is also available. Unsaved review fields in the selected application are retained. Open the applicant and inspect every saved answer and correct option.
8. Select Employee or Intern, enter review notes, then **Approve review & open certificate**. Decline is also available. Approval records a human decision but does **not** issue a certificate itself.
9. Certificate Center selects that applicant. Confirm saved recipient email/name/role, preview the existing template and configured signatures, then click **Issue & email certificate**.
10. The issued certificate retains a number and settings snapshot. Email goes to the original saved application email, not a browser-supplied alternate recipient. The applicant can also see certificate status in their private portal.

Legacy applications with no assigned quiz can open a quiz via the private portal after the feature is enabled, or be managed through the legacy Generate/Send controls. Existing submitted/issued records are not silently reset.

## 6. Email configuration and truthful delivery status

**Certificate/application emails use website SMTP or Resend. They do not use the Google OAuth AI Sales mailbox.** Connecting Google alone cannot enable certificate email delivery.

During initial tests leave `CCH_DISABLE_OUTBOUND_NOTIFICATIONS=true`: certificate issuance can succeed with email status **blocked**. That is deliberate. It is not an email-delivery error and the certificate is not lost.

For a later owned-recipient mail test, configure ONE existing provider in backend/.env: either `RESEND_API_KEY` plus verified `EMAIL_FROM`, or `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` and appropriate `EMAIL_FROM`. Obtain provider-specific credentials from your actual mail provider; do not put your ordinary Gmail password into SMTP_PASS.

Set `NOTIFICATION_EMAIL` to your controlled owner inbox for quiz-submission notices. Owner notices are queued separately; the quiz/result is visible in Recruitment even if owner email delivery is unavailable. Application acknowledgements are also queued; the immediate quiz is independent of that queue.

Before deliberately unblocking website mail, inspect old test outboxes and remove/quarantine unintended queued messages. Keep sales mode simulation, allow-send false, sales worker off and website workers cron. Only then, in an isolated mail test, change the notification block to false, restart backend and use **Email certificate** for your own test application. The direct certificate action does not need a background outbox worker. Queue-processing commands can send other pending acknowledgements/notifications, so do not run them blindly.

Statuses:
- **sent** means the configured provider accepted the message, not that the recipient's inbox placement/read was confirmed.
- **blocked** means local test guard or missing website-mail configuration prevented transport.
- **failed** means preparation failed before the transport attempt; the issued certificate is retained.
- **uncertain** means provider acceptance could not be confirmed. Check provider logs/inbox before explicitly authorizing one resend.
- **sending** with a live lease blocks another attempt. Never keep clicking Issue to retry mail. An already issued certificate is not issued twice.

No automatic resend of uncertain certificate messages is added. Issued documents can be revoked using the existing action; an already emailed attachment cannot be recalled.

## 7. Validation and remaining deployment gates

Executed here:
- **51 new targeted tests passed** (38 backend, 13 frontend), including actual route handlers through an in-memory fixture, duplicate state transitions, recipient binding, mail failure/lock handling, and build-log redaction.
- Full backend **529 passed, 3 dependency-blocked failures** (missing Express/Resend); one blocked file may contain unexecuted cases.
- Full frontend **158 passed, 0 failed**. Combined full-suite pass count **687**; targeted counts are included, not added again.
- Previous completion suite **43 passed**; source syntax **302 JS-family files**, **50 JSON files**, zero parser diagnostics; imports/casing passed.
- Sales and hiring simulations passed, zero real mail/meetings.
- All six new MP4 files probed; standalone Chromium video preview autoplayed without an autoplay-policy override, kept looping, showed no playback controls, and had no horizontal overflow at 1440/768/390 px. Owner-requested autoplay also continued under reduced-motion emulation.
- Original certificate PNG renderer ran with default local signature assets and simulated CMS settings. **Real PDF library integration and email delivery were not executed here.**

Not verified here: your PC's production build error, a complete live Next.js browser session, real MongoDB application persistence, SMTP/Resend delivery, real Google OAuth/Calendar, hosting/DNS/HTTPS and a fresh installed-dependency audit. Browser preview is visual-only, not an E2E application test. No security or production certification is claimed.

Run on your machine after the actual build error is resolved:

```powershell
npm run verify:release
```

Then perform the owned-email end-to-end application flow above, plus public service form/chat and controlled sales/account checks. Keep production disabled until build, real integrations and acceptance pass. This source update is not authorization to send prospect campaigns or modify the live site.

The authoring script `tools/render-studio-covers.py` is included for editing/regenerating videos, but Python/ffmpeg are NOT required to run the website because finished MP4s/posters are bundled. No fonts are distributed.
