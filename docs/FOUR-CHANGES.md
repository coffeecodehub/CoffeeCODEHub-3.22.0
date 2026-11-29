# CoffeeCODEHub — Four requested changes

Date: 2026-11-06

## Source and scope

Built from the latest available `CoffeeCODEHub-V3.16-AI-Video-Fixes.zip` (SHA-256 `822e50c567e4bcbbb74f07f4178c97e3d4660bb52679f1176dc98fd4047a218c`). The source contained 455 files. No live database, hosting account or email account was changed.

This is a **complete project**, not just a patch. Internal folder/package versions remain unchanged deliberately: the request prohibited renaming and dependency upgrades. The new source manifest is `docs/FOUR-CHANGES-FILES.json`; it distinguishes changed, added and unchanged files with checksums.

Only these areas were changed: chat understanding/history/first-message email, six service videos/icons/detail content, removal of the navbar Portal item, and the homepage hero. Tests and this report document those changes. No package manifest, lockfile, existing video, logo, certificate, employee-card implementation, admin view, global stylesheet, Contact page or other page was edited. The portion of `Home.jsx` after the first hero section is byte-identical. Its service previews consume the shared, requested six-service catalog; their markup/layout is untouched.

## Inspection findings

The existing stack is Next.js 15 / React 19 with Tailwind, an Express backend, MongoDB, JWT admin authentication, an Ollama/optional Claude support adapter and a persistent notification queue. Existing server/client routing and styles were reused.

- Model history was limited in several places. Long chats and delayed replies could lose context before inference.
- The existing notification path allowed alerts on creation and later visitor messages instead of one first-message email.
- Service detail server routing could return 404 before useful defaults were considered, and saved service records could lack description/process/FAQs.
- Service footage was already locally generated animation, not earlier external stock footage. Autoplay was restricted to visible cards, with retries. The current request required new relevant media and no user-facing source/player links.
- Portal was in the shared desktop/mobile navbar list.
- The homepage hero used a two-column showcase, unlike the supplied one-column reference.

## 1. Chat and one first-message email

### Conversation

Every model request includes the full saved session history up to that visitor turn, including human replies and previous website-information fallbacks. There is no last-10/12/80-message slicing and no per-message 500-character truncation. Delayed answers stay with the visitor turn they answer. The latest visitor message is sent once, not twice. System notices in history are treated as conversation data, not privileged instructions. Contact details/secrets are redacted before model transmission; their records remain in the admin inbox.

The system prompt lists exactly:

1. App Development
2. Website Development
3. Social Media Marketing
4. UI/UX Design
5. Video Editing
6. SEO / GEO

It supplies a guide per service, insists on simple helpful English, answers the precise question first and allows one useful follow-up. Website comparison answers distinguish WordPress, React and Next.js by blog/business-site/store/custom-app use case. Process, tools, deliverables, maintenance, revisions and timing are covered for all six categories.

Published/admin facts take precedence over corresponding defaults. Numeric timelines are clearly labelled **illustrative planning estimates**, not commitments. No fixed prices, unlimited revisions, guaranteed rankings or invented private project status are promised. An exact quote/revision entitlement must be confirmed in the proposal. Irrelevant or unclear questions get a short clarification or redirect to the six services.

Chat stays inside the existing support widget. Human takeover remains in-chat. Model/fallback replies may not direct the visitor to WhatsApp. The unused legacy project-assistant component now opens the same support chat instead of its old WhatsApp redirect flow. Normal Contact/footer details and non-chat form notifications were not removed.

### Email

Saving email/phone contact details alone does not trigger the email. The first real visitor message creates one database-deduplicated **email-only** job:

- Recipient: `CHAT_NOTIFY_EMAIL`, default `coffeecodehub@gmail.com`.
- Subject: `New chat started on website`.
- Body: full first message, timestamp, session ID, visitor details, page URL and existing admin conversation link.
- Later messages, duplicate HTTP retries, human requests and contact mentions do not create a second session email.

The request acknowledges saved chat data without waiting for SMTP/Resend. The existing notification worker logs delivery errors and retries with backoff. There is one logical job per session; as with ordinary SMTP, an ambiguous provider/network failure after acceptance cannot provide an absolute exactly-once inbox guarantee. No email is claimed delivered until provider acceptance is returned, and provider acceptance is not an inbox-delivery guarantee.

The unique `OwnerNotification.dedupeKey` index already exists in the project schema. Keep automatic indexes or deploy that existing unique index according to your production database policy.

### Configure Gmail SMTP (backend only)

Preserve your working `.env`; update existing values rather than duplicating them:

```dotenv
CHAT_NOTIFY_EMAIL=coffeecodehub@gmail.com
RESEND_API_KEY=
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=YOUR_SENDING_GMAIL_ADDRESS
SMTP_PASS=YOUR_GOOGLE_APP_PASSWORD
EMAIL_FROM=CoffeeCODEHub <YOUR_SENDING_GMAIL_ADDRESS>
```

Replace the placeholders on your own computer/server. A Google App Password, where your account allows one, is separate from your ordinary account password and requires 2-Step Verification. Gmail may still reject suspicious locations or exceed sending limits. Keep `EMAIL_FROM` consistent with the authenticated sender. Alternatively retain a valid Resend key and verified sender; the existing email service gives Resend precedence. `NOTIFICATION_EMAIL` for other forms is unchanged.

Do not put SMTP/API credentials in `NEXT_PUBLIC_*`, frontend files, Git or screenshots. `backend/.env.example` contains the names and comments, not secrets.

### Ollama / full-history limits

Keep your working local Ollama setup. No new model download or paid key is required by these changes. The code passes all prior messages and grows the requested context rather than silently dropping early messages. Optional server setting:

```dotenv
SUPPORT_OLLAMA_MAX_CONTEXT=32768
```

This is a limit, not a promise that your hardware/model supports fast inference at that context. The byte-based budget is conservative, not an exact tokenizer. If history exceeds configured capacity, the saved chat receives an explicit explanation and can continue with a human; it is not silently truncated. Full history and richer answers can need more RAM and CPU time than previous short prompts. Existing first-token/total deadlines and labelled website-information fallback remain. No Qwen generative weights were trained in this task, and real Qwen quality/speed was not measured here.

## 2. Six services, videos and icons

The public service catalog now covers exactly the six requested categories. Each has an overview, six inclusion points, tools, four process stages, illustrative timeline with caveats, four deliverables, five FAQs and a Contact CTA. Existing admin-authored nonempty content, custom sections, form fields, IDs and explicit unpublished state are preserved. Defaults fill missing content; the database is not reset or reseeded. Familiar saved slugs and legacy aliases remain usable rather than renaming existing routes. The public default list is six services, not the earlier eight categories.

Service content lives in `knowledge/services.json` and the matching `frontend/src/lib/service-catalog.json`. They are tested for equality. Normal CMS editing still takes precedence; edit both bundled files when changing the built-in defaults directly.

Six **original, service-specific animated demonstrations** and posters are bundled under `frontend/public/assets/videos/requested/`:

| File | Visual subject |
|---|---|
| `website.mp4` | Responsive storefront, page navigation and mobile view |
| `app.mp4` | Mobile navigation, bookings and screen transitions |
| `social.mp4` | Content calendar, publishing and social preview |
| `uiux.mp4` | Wireframe-to-prototype/interface work |
| `editing.mp4` | Editing timeline, moving playhead and preview |
| `seo.mp4` | Search preview, page checks and optimization |

These are **not downloaded Pexels/Pixabay clips or recordings of client work**. External binary downloads were unavailable in this environment; reliable original self-hosted files were used instead. No external hotlinks or fabricated stock credits are included. They are 1280×720 H.264/yuv420p, 24 fps, eight seconds, without audio, with fast-start metadata; each MP4 is below 0.2 MB. Existing About media files are untouched.

Native playback is muted, autoplaying, inline and looping while visible; it pauses off-screen and resumes on return. The player has no visible source link, native controls, Play overlay or external click-through. `controlsList="nodownload ..."`, disabled picture-in-picture/remote playback and context-menu suppression reduce casual download UI. They do **not** make publicly served video files impossible to download. A blocked browser retains its poster and retries on user interaction. Browser/OS restrictions can still prevent autoplay.

Icons use the existing icon set and blue theme, with 90-pixel rounded gradient tiles (82 pixels on mobile), 42-pixel glyphs and a small hover lift. The card grid and remaining global styles stay the same.

## 3. Navbar

`Navbar.jsx` removes Portal from the shared desktop/mobile list and rejects a persisted Portal override. All other items/classes/styles remain. The application portal route, footer/contact links and certificate workflow are not deleted.

## 4. Home hero

Only the hero is replaced with the reference's single-column composition: left-aligned large white heading, gold kicker, existing dark background footage/overlay, gold Start Your Project button and outlined Explore Our Work button. The old right-side showcase is absent from the hero. Mobile/tablet styling is in a new scoped CSS module rather than global overrides. Existing header-height measurement is used. Everything following the hero in `Home.jsx` is unchanged.

## Validation actually performed

| Check | Result and scope |
|---|---|
| Backend automated tests | **268/268 pass**, including full-history, service API, first-message email, duplicates, later messages and provider failures |
| Frontend automated tests | **99/99 pass**, including six-service media, content, nav and scoped hero checks |
| Source/import/casing | Pass: 22 critical files, 102 frontend source files, 246 local imports |
| JS/JSX/CJS/MJS syntax | **236 files, zero parse errors**; new CSS parsed too |
| Browser component tests | **30/30 pass**; desktop/tablet/mobile, six details, local video playback/loop, actual chat components with real Express route/worker logic and test stores |
| Browser errors | No uncaught JavaScript exceptions or console errors during that harness run |
| MP4 decode/animation | **6/6 pass**, differing frames, H.264/yuv420p, silent, compact |
| HTTP video serving | Local Express static test: **206 Partial Content**, `video/mp4`, matching byte range |
| SMTP transport | Real Nodemailer sent a first-message email to a local SMTP capture server; recipient, subject, ID, time and content verified |
| Scope | All package manifests/locks unchanged; hero's following content identical; changed-file checksums supplied |
| Production Next.js build | **Not completed**: missing Linux SWC dependency download failed with `getaddrinfo EAI_AGAIN registry.npmjs.org` |

Browser checks used actual React 19 source components and public video files with a local HTTP API fixture. Because managed Chromium blocks top-level local navigation, the test page was loaded with `set_content`; it was **not** the full hydrated Next.js application. Database tests use in-memory stores. Model-provider tests capture requests/use fixtures, not actual Qwen/Claude. No real MongoDB, Gmail/Resend delivery, deployed hosting or live customer account was tested. Dependencies were reused from the supplied project archives; no upgrades were made. Do not interpret these tests as a production acceptance or security certification.

The full Next build was genuinely attempted after restoring executable permissions to the QA dependency launcher. It reached Next.js 15.5.29, then failed downloading `@next/swc-linux-x64-gnu`. This environment issue does not prove that a production build will pass elsewhere; run it on your connected machine before deployment.

## Run / deploy check

Extract the full ZIP to a separate folder. Copy your existing `backend/.env`, `frontend/.env.local` and local uploads into their corresponding locations. Do not replace working credentials with placeholders. Do not reset MongoDB or re-run destructive seeding. No new dependency is required.

From the project root:

```powershell
npm run setup
npm run check
npm test
```

Keep Ollama running (only start another instance if the port is not already in use):

```powershell
& "$env:LOCALAPPDATA\Programs\Ollama\ollama.exe" serve
```

In separate project-root terminals:

```powershell
npm run dev:backend
```

```powershell
npm run dev:frontend
```

Open `http://localhost:3000`, refresh with Ctrl+F5 and create a fresh test chat. Check Admin Human Agent Available is OFF when testing AI. Confirm the six service pages, all clips, desktop/mobile navigation and hero. Send a first message and inspect the email queue/log; later messages must not enqueue another session email. With real SMTP configured, verify receipt at `coffeecodehub@gmail.com`. Check human takeover stays inside chat. Use `npm run ai:diagnose` for a real model test; website-information fallback is not proof of Qwen output.

Before deployment:

```powershell
npm run build
```

Do not deploy over your working site until the production build, real database, actual SMTP/Resend delivery and the intended model pass staging checks. Existing Hostinger deployment instructions remain unchanged.

## File -> change summary

### Chat
- `backend/services/supportHistory.js` -> complete turn-aware history and full model message arrays.
- `backend/services/supportReplyQueue.js` -> remove history window limits, preserve queue/human cancellation.
- `backend/services/supportModel.js` -> six-service system prompt, complete model context, specific grounded fallbacks, no WhatsApp suggestions.
- `backend/services/claudeSupport.js` -> complete history for the optional Claude adapter.
- `backend/services/supportServiceGuide.js` (new) -> service facts, comparison/timeline/process fallback, in-chat language rules.
- `knowledge/services.json` (new) -> detailed six-service guide.
- `backend/routes/supportRoutes.js` -> first visitor message, not contact-only creation, drives notification work.
- `backend/services/supportNotices.js` -> one durable session email job, no per-message chat WhatsApp jobs.
- `backend/services/ownerNotifications.js` -> specific first-message email recipient/subject/body; other form adapters unchanged.
- `backend/.env.example` -> server-side chat notification recipient, Gmail setup comments and full-history context limit.
- `frontend/src/components/SupportChatPanel.jsx` -> keep conversation/contact language inside chat/email; no layout change.
- `frontend/src/components/ProjectAssistant.jsx` -> legacy entry point uses existing support chat instead of WhatsApp redirect flow.

### Services / video / icons
- `backend/services/serviceCatalog.js` (new) -> fill incomplete public records and preserve unpublished/admin content.
- `backend/routes/serviceRoutes.js` -> public six-service defaults and known detail aliases.
- `frontend/src/lib/service-catalog.json` (new) -> matching frontend default content.
- `frontend/src/lib/data.js` -> six service defaults only; unrelated project data untouched.
- `frontend/src/lib/service-content.js` -> enrich incomplete service records.
- `frontend/src/Services.jsx` -> six-service presentation and larger scoped icons.
- `frontend/src/ServiceDetail.jsx` -> complete existing layout with deliverables/timing/content/Contact CTA.
- `frontend/app/(public)/services/[slug]/page.jsx` -> service-default routing/metadata while retaining real unpublished 404s.
- `frontend/src/lib/stock-media.mjs` -> map six services to six new local clips; existing About mapping retained.
- `frontend/src/components/LoopVideo.jsx` -> no download controls/click-through; native autoplay/resume retained.
- `frontend/public/assets/videos/requested/{website,app,social,uiux,editing,seo}.{mp4,jpg}` (new) -> local clips and posters.

### Navbar / hero
- `frontend/src/Navbar.jsx` -> Portal removed from both menus, other entries/styles retained.
- `frontend/src/Home.jsx` -> first hero section only.
- `frontend/src/styles/requested-changes.module.css` (new) -> scoped hero and service-icon styles.

### Tests / evidence
- New `backend/tests/four-changes.test.cjs` and `frontend/tests/four-changes.test.mjs` -> regression, route, media and SMTP capture tests.
- Existing backend `v312-support`, `v313-ai-training-contact`, `v314-support-regressions`, `v315-conversation`, `v316-understanding` tests -> replace obsolete truncated-history/repeated-notification expectations and retain relevant regression coverage.
- Existing frontend `v36`, `v37`, `v38`, `v39`, `v314-reliability`, `v316-autoplay` tests -> update intentional hero/six-service/legacy-chat contract changes; original global UI checks retained.
- `docs/FOUR-CHANGES.md` and `docs/FOUR-CHANGES-FILES.json` -> this report and exact file-change manifest.

## Reference documentation

- https://docs.ollama.com/api/chat
- https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay
- https://nodemailer.com/guides/using-gmail
- https://nodemailer.com/smtp
- https://developers.google.com/workspace/gmail/imap/imap-smtp

These references describe provider/platform behavior; they do not certify this deployment.
