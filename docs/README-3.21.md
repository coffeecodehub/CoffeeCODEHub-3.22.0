# CoffeeCODEHub 3.21.0 - AI Sales verification release

Start with **START-HERE.md**. Updated source, two independently validated Hostinger upload archives, current audit in **docs/AI-SALES-READINESS-3.21.md**, and verification evidence in **RELEASE-RESULTS.md**. Public layout, CSS, route files, branding and media assets are preserved. No live account was deployed or real message sent during these checks.

---

# Earlier release 3.18

Start with **START-HERE-3.18.md** for the new autoplay, instant quiz, admin-review/certificate-email workflow and build diagnostics. Older sections below describe historical releases; the current validation counts and limits are in the 3.18 guide.

# CoffeeCODEHub 3.17 — completion build

Start with **START-HERE-COMPLETION.md**. This is the complete updated source package, not a claim of live deployment.

Run `npm run setup:local` for a guarded local configuration; the helper never enables real sending. Existing sessions require a fresh admin login.

Visual-only preview: `SERVICE-ANIMATIONS-PREVIEW.html`.

Detailed scope and remaining real-provider checks: `docs/COMPLETION-CHANGELOG.md`.

---
## Earlier project documentation

> **Phase 3 package — start with [START-HERE-PHASE3.md](START-HERE-PHASE3.md).** The native sales worker now supports controlled Gmail outreach, grounded replies and Google Calendar booking after setup/approval. Live transport is locked by default. Build/provider validation limits and setup are in [the Phase 3 guide](docs/AI-SALES-PHASE3.md).

# CoffeeCODEHub V3.16 — Simple-English support and decorative autoplay

Start here: [Fixes, validation and setup](docs/V3.16-FIXES-AND-SETUP.md).

This release is limited to support-message understanding, simple-English answers,
and service/About media playback. There is **no page, stylesheet, logo, certificate,
admin-layout or chat-widget redesign**. The 11 service-specific local videos and
posters are retained. No new model weights are trained or bundled.

- Random/unclear text gets a clarification, not a made-up project requirement.
- Off-topic questions get a polite boundary. Rudeness with a genuine website
  problem is still helped; insults alone get a respectful redirect.
- Simple English is the default even for Urdu/Roman Urdu input. Set the optional
  `SUPPORT_REPLY_LANGUAGE=auto` only when replies should match the visitor language.
- Videos play muted and loop when visible, including on a device with its motion
  preference set to reduce. No Play/Retry/source overlay. A blocked browser keeps
  the poster and retries on interaction. Offscreen/hidden media pauses and resumes.
- Existing human controls, notifications, lead collection, and security rules stay.

Preserve `backend/.env`, `frontend/.env.local`, and your uploads. Do not reset the
MongoDB database or replace secrets with example values. No new key or Qwen download
is needed. With Ollama running, use:

```powershell
npm run setup
npm run check
npm test
npm run ai:conversation-test
npm run ai:check
npm run ai:diagnose
```

Start separately with `npm run dev:backend` and `npm run dev:frontend`.
Before deployment run `npm run build` on a connected machine. The full build here
failed while fetching the absent Linux SWC binary (`EAI_AGAIN registry.npmjs.org`).
This is not a claim of a successful production build or live Qwen testing.

---

## Historical release documentation

# CoffeeCODEHub V3.15 — conversational support release

Start here: [AI report and Windows setup](docs/V3.15-AI-REPORT.md).

This release preserves all 206 frontend files exactly. It fixes support context, language handling, retrieval and model timeouts. The trained topic classifier and optional training sources are bundled; **Qwen generative weights have not been fine-tuned in this release**.

Keep your existing `.env` files and uploads. No database reset is required. Run `npm run setup`, `npm run ai:conversation-test`, `npm test`, and `npm run build`. Real model output: `npm run ai:check` then `npm run ai:diagnose`, with Ollama running. See the report for build and live-service verification limits.

---

## Previous project documentation (retained)

# CoffeeCODEHub V3.14 — AI reliability and service videos

This is the complete source project, based on the uploaded **CoffeeCODEHub-V3.13-Free-AI-Model-and-Leads (2).zip**. Read this file instead of the old versioned release notes for the current setup.

## What changed

Chat messages are saved and acknowledged before local-model generation. A Mongo-backed reply job, short authenticated polling and reconnecting SSE deliver the answer afterwards. A slow CPU is no longer tied to a 22-second browser POST. Idempotent client message IDs prevent duplicate submissions after a lost response. Model output can stream into the existing chat bubble. Human takeover is rechecked before publication and cancels in-flight work. Basic greetings and precise website FAQs use verified website information without requiring an expensive model round trip; those answers are labelled **Website information**, not falsely claimed to be model-generated.

The website's existing visual theme, CSS, navbar, hero, approved brand assets, certificate artwork and certificate renderer are retained. Services/About use 11 local H.264 motion studies with no source link or native player controls. They illustrate responsive layouts, code, app navigation, UI prototypes, content publishing, checkout, social campaigns, branding, collaboration, SEO/GEO and video editing. These are original UI animations, not stock/client recordings. They visibly animate; they are not merely identical web/software still images. Existing custom uploads remain supported.

## Upgrade safely on Windows

1. Keep a backup of your current source, database and local uploads. Extract this release into a separate folder.
2. Copy your **existing** `backend/.env`, `frontend/.env.local` and any needed `backend/uploads` directory into their matching locations. Do not overwrite existing credentials with examples. Private `.env` files, `node_modules`, `.next`, and system fonts are deliberately not distributed.
3. Use Node.js **22.16 or newer**, open the extracted folder containing this `package.json`, and run `npm run setup`. The Windows dependency bundle from the upload is not copied into the ZIP; install dependencies for your own machine.
4. Merge the following keys into `backend/.env` (replace the existing lines rather than creating duplicates):

```dotenv
SUPPORT_AI_PROVIDER=ollama
SUPPORT_OLLAMA_URL=http://127.0.0.1:11434
SUPPORT_OLLAMA_MODEL=qwen2.5:3b
SUPPORT_OLLAMA_TIMEOUT_MS=90000
SUPPORT_OLLAMA_NUM_CTX=2048
SUPPORT_OLLAMA_NUM_PREDICT=160
SUPPORT_OLLAMA_KEEP_ALIVE=10m
```

Keep MongoDB, admin, storage, email, WhatsApp and revalidation values that already work. `SUPPORT_*` controls the current support widget; the legacy `ASSISTANT_*` variables are separate. Paid Claude/OpenAI credentials are not required in Ollama mode. No model needs to be re-downloaded when `qwen2.5:3b` is already installed.

Frontend local API settings remain:

```dotenv
NEXT_PUBLIC_API_URL=http://localhost:5000/api
NEXT_PUBLIC_SITE_URL=http://localhost:3000
API_INTERNAL_URL=http://localhost:5000/api
```

Retain matching `REVALIDATE_SECRET` on frontend/backend. Never put private keys into `NEXT_PUBLIC_*` variables.

## Start and test

Keep your existing Ollama server running on `127.0.0.1:11434`. When it is not already running, start it in a separate PowerShell terminal:

```powershell
& "$env:LOCALAPPDATA\Programs\Ollama\ollama.exe" serve
```

From the project root:

```powershell
npm run ai:check
npm run ai:warm
npm run ai:diagnose
```

`ai:check` checks configuration/model installation, **not** answer quality. `ai:warm` asks Ollama to load the model. `ai:diagnose` forces a real model answer and reports generation mode and timings. A `knowledge-fallback` result is explicitly **not** a successful model inference check, even if the website fallback is useful.

Then use separate terminals:

```powershell
npm run dev:backend
```

```powershell
npm run dev:frontend
```

Open `http://localhost:3000`. MongoDB must be reachable for saved chat, admin login and leads. Test a greeting, a Roman Urdu website question, a pricing question, a longer question requiring the model, human takeover, and reopening a saved chat. A queued message is saved, not lost. Streaming may be buffered by a hosting proxy; polling recovers the final reply.

## Human support, storage and queues

Admin → Support retains the existing global **Human Agent Available** and per-conversation controls. The original precedence is retained: an explicit per-chat Human mode forces human handling, while an explicit per-chat AI override can override the global switch. Automatic-mode conversations follow the global switch. In-flight AI is aborted/rechecked when control changes. Old messages are not silently replayed on upgrade.

New visitor messages are durable reply jobs inside `SupportMessage`. The persistent Express process starts the reply worker after Mongo connects. A lease and unique `replyFor` index protect recovery/double generation. After an abrupt process crash, an abandoned job becomes eligible when its lease expires; it is not lost. This is a CPU-oriented single worker, not a claim of unlimited concurrency. Run the backend as a persistent Node process, not a short-lived serverless request handler. A cron recovery command exists as `npm run support:once`, but live chat should use the persistent process.

Email/WhatsApp notice-enqueue work no longer blocks visitor POSTs or inference. Provider delivery still uses the existing durable owner-notification queue. With valid notification credentials, local testing can use:

```dotenv
OWNER_NOTIFY_WORKER=in-process
```

For a managed deployment using `OWNER_NOTIFY_WORKER=cron`, schedule the documented `npm run notifications:once` job. Setting `cron` alone does not run a job. SMTP/Meta/Twilio credentials and approved templates remain account-specific, and this release does not invent them. Human and notification toggles remain admin-controlled. Contact data and messages remain protected by the existing session token/admin JWT model.

Authenticated diagnostics: `GET /api/support/admin/diagnostics` reports queue counts and configured model options; it is not a live model-health guarantee.

## Knowledge and model scope

Edit `knowledge/website.json` for approved facts, FAQs and translations. `npm run knowledge:build` can rebuild the public CMS snapshot with your configured database. Published CMS services, FAQs, process, contact and portfolio projections are included at runtime. Successful admin content writes clear the support knowledge cache. Applicant/admin secrets are not included in retrieval.

This release does **not** fine-tune Qwen's language-model weights. It retains the existing intent classifier and improves retrieval, prompts, fallbacks, streaming and conversation reliability. An 8GB CPU machine can still generate slowly or run out of available RAM. Larger timeout values do not create more compute. Close unnecessary heavy applications before diagnosing and use the genuine timing output rather than assuming that an installed model is fast enough.

## Video behavior

The 11 selected clips are bundled under `frontend/public/assets/videos`, each with a poster and manifest. `npm run media:verify` validates the files. They are silent, muted, looping, inline H.264/yuv420p MP4s, and the player retries on readiness/gesture/tab return. Offscreen playback pauses and resumes on return. V3.16 supersedes the old reduced-motion/Play-button behavior: owner-requested autoplay has no visible Play/Retry overlay. Browser-denied playback keeps the poster and retries on interaction. There are no visible publisher/source links, no iframe dependency and no normal native controls. Public media cannot be made impossible to download merely by hiding controls/right-click.

Static server validation checked `video/mp4` and HTTP `206 Partial Content` for a byte-range request. `docs/hostinger-video.htaccess` is relevant only when Apache/LiteSpeed itself serves these files; a header alone does not prove Range support. Verify actual 206 responses on deployment.

## Checks and deployment gate

```powershell
npm run check
npm test
npm run media:verify
npm run build
```

Verified in this environment: **187/187 backend tests, 85/85 frontend tests, 224 source syntax parses, 13 browser component checks and 11 decoded/animated videos**. Backend integration tests use real Express HTTP with in-memory Mongo-shaped test doubles. Browser checks use actual React19 components, a controlled model stream and an isolated document with test storage. They are not a deployed full Next.js/Mongo/Ollama end-to-end test.

The production build was attempted using Next 15.5.29 but failed while fetching the missing Linux SWC dependency (`EAI_AGAIN registry.npmjs.org`). Actual MongoDB persistence/indexes, local Ollama performance, external notifications and Hostinger deployment remain to be verified with your services. No claim of a vulnerability-free or fully production-certified application is made. Run the build and staging checklist before replacing a live site.

See `docs/V3.14-AUDIT-AND-VALIDATION.md`, `docs/CHANGED-FILES-V3.14.json` and `docs/validation-v314/` for findings and evidence. Old release notes are historical and may describe superseded assets or tests.
