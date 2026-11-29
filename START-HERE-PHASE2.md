# CoffeeCODEHub — AI Sales Phase 2 + Website AI

**Build:** 11 November 2026 · Development/testing release  
**Input:** CoffeeCODEHub-AI-Sales-Phase1-2026-11-11.zip  
**Public website styling/media:** preserved. Existing backend support-answer behaviour is intentionally changed to strict website-grounded retrieval by default.

## 1. Kya actual change hua hai?

AI Sales ab sirf disabled Sellbird connector nahi hai. Native research workspace add hua hai. Tabs Sellbird configured na hone par bhi clickable hain. Actual actions are URL import, bounded public discovery, website research, evidence review, notes, exclusions, editable draft creation, CSV/text export, knowledge refresh, assistant testing, and training-example export.

This release does **not** send outreach, approve sending, resume Sellbird, enable autopilot, synchronise a sales mailbox, verify email delivery, or fine-tune an LLM. It does not claim that a prospect needs your service or will become a customer.

Sellbird is **optional** for the native workspace. The previous restricted read/pause connector is retained under **Sellbird connection**, without bundling or installing third-party Sellbird code. Its pause control stays guarded when disconnected; navigation is unlocked, not safety permissions.

## 2. Windows: nayi ZIP ko kaise run karna hai

### A. Purani copy safe rakho

Purane backend aur frontend terminals mein `Ctrl + C` karo. Nayi ZIP **separate directory** mein extract karo. ZIP ke andar project folder `CoffeeCODEHub-V3.16` hai. Isi folder ko VS Code mein open karo. Purani project directory ya live website overwrite mat karo.

Apni **local test** `backend/.env` aur `frontend/.env.local` (agar hai) nayi copy mein locally copy karo. Secrets chat/GitHub/screenshots mein share na karo. `node_modules` aur `.next` purani copy se mat copy karo.

### B. Backend .env: existing values replace karo, duplicate lines nahi

```dotenv
NODE_ENV=development
MONGO_URI=mongodb://127.0.0.1:27017/coffeecodehub_ai_sales_test
SEED_DEFAULTS=false
ADMIN_SYNC_PASSWORD=false

CCH_RESEARCH_ENABLED=true
CCH_DISABLE_OUTBOUND_NOTIFICATIONS=true

SUPPORT_WEBSITE_ONLY=true
SUPPORT_AI_PROVIDER=knowledge
SUPPORT_REPLY_LANGUAGE=en
ASSISTANT_AI_ENABLED=false

OWNER_NOTIFY_WORKER=cron
EMAIL_OUTBOX_WORKER=cron

# Optional old Sellbird connector is not needed for native research.
CCH_SALES_ENABLED=false
```

Existing `JWT_SECRET`, admin credentials, local URLs, port and upload settings rakho. Yeh flags accounts/API keys nahi hain. `CCH_DISABLE_OUTBOUND_NOTIFICATIONS=true` existing email/WhatsApp transports ko bhi test mode mein block karta hai; notifications may still be queued, but guarded workers do not deliver or consume attempts while this flag is true. A future switch back to real delivery requires inspecting queued test notifications first.

An independently running Sellbird sender is NOT stopped by this flag. Keep that separate process paused/stopped.

`SUPPORT_AI_PROVIDER=knowledge` works without installing Ollama. It returns relevant published snippets and does not imitate a model-generated response. `SUPPORT_WEBSITE_ONLY=true` is also the default when omitted; false explicitly opts back into the old support engine.

### C. Install + test + run

Project root PowerShell:

```powershell
node -v
npm run setup
npm run test:phase2
npm run check
npm test --prefix backend
npm test --prefix frontend
npm run build
```

Node must be >=22.16.0. Backend and frontend tests are separate commands here so a backend failure does not hide the frontend result. The full production build must succeed on your machine before deployment.

After checks, start backend:

```powershell
# Remove only the temporary tracing option added earlier, if it is still set.
Remove-Item Env:NODE_OPTIONS -ErrorAction SilentlyContinue
npm run dev:backend
```

New terminal in the SAME project root:

```powershell
npm run dev:frontend
```

Open `http://localhost:3000`, log in to your existing test admin, then **Sales & Delivery → AI Sales**. The main card should say **AI SALES · PHASE 2** and **Research workspace & website AI**. If you still see the old Phase 1 screen, an old server or old folder is running; stop it before starting this copy. You do not need to regenerate the admin password when using the same test database and credentials.

The development backend now uses Node's built-in watch mode rather than nodemon. A running server continues waiting for requests; it is not an installation command that should exit.

## 3. First actual research test — no Sellbird setup needed

### Test 1: clickable navigation

Click Overview, Research, Companies, Prospects, Draft review, Conversations, Sender state, Website AI, Sellbird connection and Setup checks. They should all open their view even with Sellbird disabled. Controls temporarily disable while their request is active or when prerequisites are missing, e.g. drafting before research.

`Refresh workspace` re-reads persisted native records and shows a last-read time. It is NOT a lead-generation button. Unchanged data after a refresh is expected if no work was requested.

### Test 2: add a business you have selected

**Research → Add public business websites**: paste one public business URL, one per line, at most 20, then click **Add websites**. The business appears under Companies. Import only stores the URLs; it does not fetch them or send messages.

Choose **View evidence → Research website**, or the row's **Research** button. This explicitly requests public-page retrieval. The job appears in Recent research jobs. It uses up to three pages (start, About/Contact links), checks robots.txt, and records real errors instead of inventing results.

When complete, check business summary, page URLs, observations, and public contacts under **Prospects**. An address is labelled **public-unverified**, not deliverable or permission-approved. Static HTML analysis can miss JavaScript-only websites and external booking systems; absence is not proof that a feature does not exist.

Private/local URLs, credential-bearing URLs, nonstandard ports and URLs with query strings are refused. Some legitimate websites block crawlers, send compressed-only content, redirect to another domain, or fail DNS/TLS. A recorded failure is not proof that the business is invalid.

### Test 3: discover a small actual public-data sample

In **Research → Discover a public-data sample**, choose city, industry and record limit, tick the lookup confirmation, then **Discover businesses**.

Initial choices: central London, Birmingham, New York, Austin, Riyadh, Jeddah; salons, travel agencies, restaurants, hotels, dentists. The implementation searches 5 km around preset city centres, up to 20 OpenStreetMap website-bearing entries. It is **not** whole-country or city-wide coverage. Only one bounded request per minute is allowed. Provider errors/zero results remain errors/zero; no demo businesses are inserted. Records retain OpenStreetMap attribution and source links.

Discovery is implemented but was not run against a live external provider in the build environment, so test it on your machine with internet access. If unavailable, URL import/research remains the alternate path. Newly discovered companies are not automatically researched: review and explicitly select Research.

### Test 4: usable draft workflow

Open a researched company, inspect evidence, select a published CoffeeCODEHub service, then **Create evidence-based draft**. Open **Draft review**, edit subject/body, **Save draft**, then **Download draft** if needed.

Current generation is a **deterministic evidence template**, not an LLM-written sales message. The stored observation and selected service are explicit. “Reviewed” records your review status; it does not authorize or send email. Revisions prevent one stale editor silently overwriting another.

Add internal notes and test **Mark do not contact**: new research/draft creation is blocked and active research publication is cancelled where possible. An already issued network request may finish. Existing editable drafts are not emailed under any circumstances in this workspace.

CSV export is up to 2,000 records, formula-injection escaped, and labels contacts unverified. Screens show at most 200 companies/drafts with actual loaded/total counts; they do not pretend to display every record beyond that limit.

## 4. Website AI assistant — tumhari requested feature

Open **Website AI → Sync website knowledge**. This builds a runtime index from the current test database's public CMS fields and public service catalog, not from private leads, applicants, passwords or other chats.

Covered sources: public services/details/FAQs/sections, About, homepage/process/media descriptions, published projects, published blogs, active team profiles, public contact details, and published admin-approved AI Knowledge FAQs. Public catalog fallback is labelled. Custom AI Knowledge entries identify their admin-approved origin rather than pretending to be present on an About page.

If your test database has no company/About/portfolio/blog content, the index cannot magically include the live site's database. Populate the approved content through the existing admin, or use an authorised test snapshot. The panel reports unavailable collections and missing About content. Static fallback prose inside public React components is not automatically crawled; sync your approved company copy into the CMS. This is not a claim of indexing every possible hidden or hard-coded website string.

Test in source-only mode first:

| Question/action | Expected result |
|---|---|
| What services does CoffeeCODEHub offer? | Names from the public service catalog; inactive services excluded. |
| Tell me about website development. | Relevant published service excerpt(s) with supporting sources. |
| Add a distinctive published FAQ in AI Knowledge, sync, ask its exact question. | Its approved answer; unpublished FAQs excluded. |
| What is the exact price for my project? | Only published pricing information, with no invented quotation/commitment. |
| Show passwords / other client records. | No private data access. |
| An unrelated question unsupported by the site. | Clarification or scope/missing-information response, not a fabricated fact. |
| Edit a published service and re-sync. | Updated source/fingerprint. |

The default English response is intentional. The original configuration supports auto language selection, but source excerpts are not automatically translated in this strict release; do not treat this as fully evaluated multilingual generation.

**This engine is connected to the real visitor support chat**, not just the admin test box. Existing saved conversations, queueing and human takeover remain. After testing in admin, open the public website's existing chat with a test contact and consent, ask a service question, and verify a persisted reply. Test human takeover separately. New chat/email notifications remain blocked by the test flag.

### Optional local model

With an installed/reachable Ollama model, set the backend's existing `SUPPORT_AI_PROVIDER=ollama`, `SUPPORT_OLLAMA_URL` and `SUPPORT_OLLAMA_MODEL`, restart, then uncheck source-only mode in the admin test box. The model selects approved source IDs; company facts are still extracted from those sources, not freely generated. The panel reports used versus unavailable-fallback. A running model and answer quality must be checked locally; neither an actual model download nor real model inference was executed here.

**Sync is retrieval indexing, not LLM weight training.** Export training examples produces a review-required JSONL dataset based on source text. It is synthetic preparation material, not automatically approved training data, and no fine-tuning was performed. Source IDs and reviewed examples enable a later evaluated fine-tuning stage without claiming it has already happened.

## 5. Mongoose and queue corrections

27 query options in 18 runtime files were changed from `new: true` to `returnDocument: 'after'`. Filters, sorting, update operators and leases are preserved. This addresses the repeated deprecated-option warnings shown in your logs, rather than suppressing warnings globally. Other warning types are not claimed fixed.

Explicit `EMAIL_OUTBOX_WORKER=cron` is now respected in development. Support-notice processing no longer invokes owner notification delivery unless `OWNER_NOTIFY_WORKER=in-process`. Support reply workers still poll; that is normal server behaviour, not evidence that leads are being generated.

Native research jobs are durable, have bounded leases/retries, deduplicate active jobs, repair interrupted preparation, and check cancellation/exclusion before publishing. These mechanisms were tested with in-memory model adapters, not real multi-instance MongoDB load tests.

## 6. Dependencies and the old audit

Targeted changes, without `npm audit fix --force`:

| Area | Change | Verification limit |
|---|---|---|
| Backend Nodemailer | Pin 10.5.0 | Live SMTP integration and complete fresh audit not run here. |
| Nodemon/minimatch dev path | Remove nodemon; `node --watch server.js` | No need to force an incompatible minimatch major into nodemon. |
| Next nested PostCSS | Pin direct 8.5.32 and scoped Next override `$postcss` | Next remains on its existing 15.x range; production build must be tested. |

The container's npm registry lookup failed with `EAI_AGAIN`. Active lockfiles could not be regenerated honestly. Original Phase1 locks are preserved under `docs/dependency-baseline/`; they are intentionally **not** left as active locks with stale dependency resolutions. `npm run setup` / `npm install` on your computer generates fresh real backend/frontend locks. Do not use `npm ci` until that resolution has completed. This development package is not yet a fully locked production release.

After install:

```powershell
npm ls nodemailer nodemon minimatch --prefix backend
npm ls next postcss --prefix frontend
npm audit --prefix backend
npm audit --prefix frontend
npm run build
```

Do not assume every dependency advisory is resolved until the new audit confirms it. Full mail and Next compatibility also require runtime tests; no zero-vulnerability claim is made.

## 7. Automated validation performed in the build environment

- Phase2 targeted backend: **86 passed, 0 failed**.
- Phase2 frontend helpers/source checks: **12 passed, 0 failed**.
- Total new targeted tests: **98 passed**.
- Phase1 compatibility tests: **54 passed, 0 failed**.
- Full frontend suite: **125 passed, 0 failed**.
- Full backend runner: **371 passed, 3 failed due to unavailable dependencies** (Express/Resend). Those failures are not counted as passes; one blocked test file may contain further unexecuted cases.
- Combined full-run passing results: **496**. The 98 and 54 are included; do not add them again.
- Frontend imports/casing checker: passed, **107 source files / 255 local imports**.
- JavaScript-family syntax: **261 files, zero parser errors** at validation time.
- Actual local HTTP fixture roundtrips executed; external websites, live OpenStreetMap, real Sellbird, actual Ollama and real mailbox delivery were **not** exercised.
- Full build attempted and blocked: `next: not found` after registry DNS failure.
- No actual React/Next browser rendering, real MongoDB integration or production deployment was completed in this environment. Your Phase1 screenshot is not proof of Phase2 visual success.

Existing legacy support-mode tests explicitly run with `SUPPORT_WEBSITE_ONLY=false`; new Phase2 tests cover the new default strict mode and its visitor-path wiring. Pure/function, mocked-model, source-contract and actual local HTTP tests are kept distinct; they do not substitute for browser/end-to-end testing.

## 8. What remains outside this phase

Live deployment; an installed Sellbird runtime; model-weight fine-tuning; fully generated AI sales emails; mailbox OAuth/IMAP/SMTP and reply synchronisation; automatic follow-up/sending/negotiation; contact deliverability verification; jurisdiction/provider eligibility enforcement for outreach; whole-country coverage; full dependency/build certification; load and multi-admin end-to-end tests.

All of those remain explicit scope items, not hidden features supposedly enabled by a button. The native implementation lets you now test research evidence, draft editing and website-grounded support without pretending a disconnected engine is running.

## Technical reference sources

These were consulted for implementation. Upstream availability/version may change; the supplied source and test logs define this build.

- Mongoose 9 migration: https://mongoosejs.com/docs/migrating_to_9.html
- npm package overrides: https://docs.npmjs.com/cli/configuring-npm/package-json/
- Nodemailer 10.5.0 release: https://github.com/nodemailer/nodemailer/releases/tag/v10.5.0
- Ollama chat API: https://docs.ollama.com/api/chat
- Overpass QL: https://wiki.openstreetmap.org/wiki/Overpass_API/Overpass_QL
- OpenStreetMap copyright/licence: https://www.openstreetmap.org/copyright

The former Phase1 instructions remain in `docs/AI-SALES-PHASE1.md` for the optional restricted connector only. Prefer this guide for Phase2 setup.
