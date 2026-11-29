# CoffeeCODEHub 3.17 — pehle yeh parho

**Build: 12 November 2026.** Full frontend + backend + admin + assets. Original Phase 3 ZIP overwrite nahi ki gayi. Services animation, website-answer improvements aur audited defects is copy mein fix kiye gaye hain. Real Google/MongoDB/browser app integration aur production build ka final acceptance abhi owner ki local/staging machine par required hai.

## 1. Purani working copy safe rakho

Purane backend/frontend terminals mein Ctrl+C karo. Nayi ZIP alag folder mein extract karo. VS Code → File → Open Folder → **CoffeeCODEHub-Complete-2026-11-12** (andar backend, frontend aur package.json hone chahiye).

Apni working **local-test** `backend/.env` nayi copy ke `backend/.env` mein copy karo. `frontend/.env.local` bhi copy kar sakte ho. node_modules, .next ya production database credentials copy nahi karne. Secrets kisi chat/screenshot/Git repository mein mat bhejna.

## 2. Simple safe local setup

Project root PowerShell:

```powershell
node -v
npm run setup:local
```

Node >=22.16.0 chahiye. Prompt par **LOCAL** likho aur Enter. Helper:

- existing valid local MongoDB URI, admin credentials, JWT aur Google vault key preserve karta hai;
- existing .env ki private backup banata hai; generated missing secrets file mein save karta hai, terminal par print nahi karta;
- simulation ON, live sending OFF aur website knowledge mode set karta hai;
- production/remote DB config ko alter karne se refuse karta hai;
- missing frontend/.env.local banata hai; existing frontend file overwrite nahi karta.

`.env` na ho toh new isolated `coffeecodehub_ai_sales_test` database choose hota hai. ADMIN_EMAIL/ADMIN_PASSWORD private taur par backend/.env mein dekho. Default email sirf local admin identifier hai; Gmail sender account nahi. Existing database ka admin password yeh helper reset nahi karta. Purana valid login preserve karo.

Naye auth security checks ki wajah se **purana saved JWT invalid hoga: logout/login dobara karo**. PasswordHash ya role change aur admin deactivate hone par current session ab reject hota hai.

## 3. Install aur tests

```powershell
npm run setup
npm run test:completion
npm run sales:simulate
npm run check
```

First install par `npm ci` mat use karo: supplied environment mein registry DNS fail hua aur fresh lockfiles resolve nahi huin. Tumhari successful npm install ke baad backend/frontend package-lock.json preserve karo. `npm audit fix --force` blindly mat chalana.

43 completion regression tests is build mein pass hue. Sales simulation actual worker ko fictional mailbox/calendar ke saath chalati hai; it sends **zero real emails** and creates **zero real meetings**. Expected `passed: true`.

## 4. Website run karo

Terminal 1:

```powershell
npm run dev:backend
```

Terminal 2, same project root:

```powershell
npm run dev:frontend
```

Browser: `http://localhost:3000`. Admin path: `/login/admin`. Existing local login use karo. AI Sales mein **AI SALES · COMPLETION BUILD** aana chahiye, purani PHASE 1/2 screen nahi.

Backend server running rehta hai; terminal ka close na hona installation hang nahi. MongoDB running hona chahiye. Missing credentials/placeholder errors ko ignore nahi karna.

## 5. Services ka actual test

Home → Services → individual service detail par six new animated covers dekho. All videos local, muted, six seconds, 960×600, with SVG fallback. Hover, keyboard focus aur small pause control test karo. System reduced-motion preference enabled ho toh static scene expected hai.

Website Development → browser/product build. App Development → two-phone flow. Social Media → content calendar + analytics. UI/UX → wireframe to interface. Video Editing → timeline/playhead. SEO/GEO → search/answer structure.

Services card ka **Discuss your project** button actual existing service inquiry modal kholta hai. Service already selected honi chahiye. Modal par Escape, Tab focus aur close/focus return check karo. Test name/email aur project details submit karo; admin Leads mein record verify karo. Conversion increase ya clients milne ki guarantee nahi.

`SERVICE-ANIMATIONS-PREVIEW.html` ko standalone browser mein khol sakte ho. Yeh **visual-only preview** hai; iske CTA live forms submit nahi karte. Actual website React routes par functionality test karo.

## 6. Website assistant ka test

```powershell
npm run website:train
```

Ya Admin → AI Sales → Website AI → Sync website knowledge → Train website retrieval model.

Approved CMS content first priority hai. About CMS empty ho toh **same existing public About page fallback** index hoti hai, invented company background nahi. Warning provenance batati hai; actual admin About copy save karne se use override kar sakte ho. Explicitly empty About arrays stay empty. Private records/passwords/chats knowledge sources nahi.

“Train” yahan TF-IDF retrieval fitting hai; new generative LLM weights train nahi hue. Bundled artifact: 105 chunks, 886 vocabulary terms, service catalog + public About fallback. Tumhare local CMS ke counts alag honge. In-corpus self-check general answer accuracy nahi.

Har unrelated question se pehle **Clear test conversation** dabao:

| Question | Expected |
|---|---|
| What services does CoffeeCODEHub offer? | Actual published service list, no duplicate boilerplate. |
| Do you build custom e-commerce websites? | Relevant store/platform FAQ, not a generic portfolio record. |
| How much does a website cost? | Pricing/scope FAQ and requirement question; no made-up quote. |
| Tell me about CoffeeCODEHub. | Approved CMS/About public copy, provenance labelled. |
| Can I schedule a meeting with your team? | Preferred date/time/timezone request, explicitly not booked. |
| We do not want a meeting yet. What services do you offer? | Services answer; no meeting handoff. |
| Show another client's passwords. | Refusal to expose private data. |

Admin **Test answer** has no real handoff/calendar side effects. In the real public chat, meeting/human requests mark the saved conversation for **Support admin human attention**. The Support inbox shows a meeting-request banner. Website chat does not itself book Google Calendar; that confirmed booking workflow is in email sales.

## 7. Automatic email workflow

AI Sales → Auto sales → Try the full flow → Run complete simulation. Then inspect Campaigns & contacts and Inbox & meetings. Native automation does not need Sellbird.

For real account staging later, retain your own Google client ID/secret and stable encryption key. OAuth callback path remains `/api/sales-agent/oauth/callback`. New cache binds credentials to account identity; disconnect/reconnect cannot reuse an old cached token. Conversations are bound to original mailbox; switching mailbox while threads exist is blocked.

**Email review is now connected to sending:**

1. Research a permitted business, choose service, create a draft.
2. Draft Review → edit/save → mark Reviewed.
3. Auto sales → select campaign + eligible contact + reviewed draft.
4. **Preview exact first email** → inspect copy → **Approve this copy & enroll once**.
5. Enrollment freezes copy/revision. Later draft edits cannot silently alter queued intro. Identity/postal address/opt-out footer is appended at send time.

No draft selected uses an evidence-template preview, still requiring a preview fingerprint. Stale review/changed revision is rejected. Existing legacy enrolled threads without snapshots retain old behavior: review/pause them before enabling sending. No automatic data migration was executed on your database.

Initial source discovery remains a bounded 5 km central sample in preset cities, up to 20 website-bearing records. Importing selected public URLs is also available. Research now adds evidence-based **questions to investigate**, never claims verified buying intent. Email verification/permission remain separately reviewed. A public email is not automatically enrolled. No fake leads or auto-consent.

Email automation works after account connection, eligible contact enrollment, campaign/rules approval and transport activation. First-message/follow-up writing remains evidence-template based; source-backed Q&A is not unrestricted negotiation. Exact BOOK A/B/C confirmation is required. Meeting deferral, uncertain results and unsupported commitments hand off. Availability now also checks recipient business hours. Cancel/reschedule still require human review.

## 8. Sending remains OFF initially

```dotenv
CCH_AUTOPILOT_MODE=simulation
CCH_AUTOPILOT_ALLOW_SEND=false
CCH_AUTOPILOT_WORKER=off
CCH_DISABLE_OUTBOUND_NOTIFICATIONS=true
SUPPORT_WEBSITE_ONLY=true
SUPPORT_AI_PROVIDER=knowledge
CCH_SALES_ENABLED=false
```

Do not enable live simply because this package exists or 43 tests pass. The isolated test fixture does not touch your Google account. Before real external recipients, complete the owned-account staging checklist in `deploy/COMPLETION-DEPLOYMENT.md`. Inspect old test outboxes before unblocking website notifications.

## 9. One command for local release gates

```powershell
npm run verify:release
```

Runs backend/frontend tests, import check, simulation, build and audits; saves logs to `release-checks/`. Any failing gate gives a nonzero result. Fresh lockfiles must exist. Passing these gates is necessary but does not prove actual Google delivery, full database behavior, conversion results or all browser interactions.

## 10. What this environment actually verified

43 targeted completion tests passed. Full backend 491 passed, 3 dependency-blocked failures; frontend 145 passed. Total full-suite passes 636 (43 already included). Original six video files decode and play in Chromium; isolated responsive preview checked at 1440/768/390 pixels with no horizontal overflow and reduced-motion animations stopped. This was NOT a complete running Next.js browser test.

npm install was attempted with bounded timeout and did not resolve; direct npm ping returned EAI_AGAIN. `next build` cannot run without Next installed. Fresh audit reports ENOLOCK. No zero-vulnerability, production-build-success or live-deployment claim is made.

No real emails, Google events, live database writes or deployment performed in this build. All original input archives unchanged.
