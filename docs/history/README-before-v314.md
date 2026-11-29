**V3.11 updates:** See `docs/V3.11-RELEASE.md`, `docs/SELF-HOSTED-AI.md` and `docs/SEO-ACTION-PLAN.md`.

# CoffeeCODEHub V3.9 — viewport, real footage and chat correction

Complete frontend, backend, admin source and existing public assets. Based on the latest supplied `CoffeeCODEHub-V3.8-Complete(3).zip`, not on an assumed previous patch. Preserve your environment files, database and uploads before replacing source.

## What changed

The home hero starts below the measured fixed navbar. Its heading, copy, two main actions, promises, showcase and stationary badges fit the normal desktop viewport. The content is not forced into a clipped fixed-height box. Very short landscape screens, extreme zoom and unusually long custom copy may grow vertically instead of hiding content. The approved logo, background footage, palette and overall page structure remain.

Back buttons and adjacent eyebrow labels now have a shared wrapping toolbar with explicit spacing. The last repetitive Home CTA became an informational scope/handover panel without an additional contact button.

The agent launcher contains only the approved portrait. The composer stays editable during a request, clears only the sent draft, preserves new text while awaiting a reply, restores failed messages when appropriate, and retains keyboard focus without stealing it from review fields. Sharing consent and the direct-WhatsApp backend were not changed.

Eight standard service cards use eight different, researched Pexels MP4 sources: website work, software coding, smartphone app interaction, tablet design, website browsing, online shopping, analytics and colour selection. About uses design, coding and team collaboration stock footage. The separate Services gallery is removed. The three rejected V3.8 image-animation MP4s and their posters are removed. Existing saved references to those defaults are upgraded at render time; genuine custom/unpublished media is preserved.

## Important: how the new footage is delivered

The exact publisher video URLs, source pages, authors and license references are included. The new footage is **not bundled as downloaded binary files in this archive**. The editing environment could browse source pages but binary downloads failed with `EAI_AGAIN videos.pexels.com`. There are zero new cached stock files in the shipped manifest; nothing is falsely marked downloaded.

By default the website attempts playback directly from the publisher CDN. This requires internet/CDN access. For local hosting and deployment reliability, run from the project root:

```bash
npm run media:download
npm run media:check
```

The downloader needs Node >=22 and internet, but no npm dependencies or Pexels API key. It saves MP4s to `frontend/public/media/stock`, verifies their container signature/size, hashes them, and updates a cache manifest only after a successful write. The player automatically prefers that cache. A failed local asset falls back to the configured publisher URL. This is not a complete video-decoder validation.

For smaller silent, max-14-second, max-720p clips, with FFmpeg installed:

```bash
npm run media:download -- --compact
```

Without FFmpeg the originals remain usable. To download only selected clips: `npm run media:download -- --only=web,mobile`. Run before deployment and include the cached files and manifest. Local cached clips do not depend on hotlink availability. Posters may still load from Pexels; a loaded local video does not depend on the poster.

Sources were selected from their primary publisher pages, and direct MP4 URLs were observed in publisher download redirects. **Live playback of the nine remote MP4 binaries has not been verified in this editing environment.** A failed clip is labelled with Retry instead of being secretly replaced with a rejected preview. Stock footage is illustrative, not proof of CoffeeCODEHub staff or client work. See `docs/STOCK-VIDEO-SOURCES.md`.

## Setup and run

Keep `backend/.env`, `frontend/.env.local`, the database and uploaded files from your existing installation. Do not overwrite secrets with `.env.example`. No database migration/reset is needed for these UI changes.

```bash
npm run setup
npm run media:download
npm run check
npm test
npm run build
```

Start in two terminals:

```bash
npm run dev:backend
```

```bash
npm run dev:frontend
```

Local frontend: http://localhost:3000. Backend: http://localhost:5000. Existing admin, applicant portal, certificates, cards, quiz, storage, email and WhatsApp settings are retained. Keep your approved Meta template/provider credentials unchanged. Real AI/automatic WhatsApp still require valid server-side configuration; this release does not generate credentials or bypass provider authorization.

## Verification and limits

212 Node tests passed: 145 backend and 67 frontend. The source/import/case check passed (22 critical files, 94 frontend modules, 222 local imports). Syntax-only transpilation passed for 178 JavaScript/JSX/MJS/CJS files.

34 isolated browser layout scenarios covered Home, About, Services, Projects, Team, Reviews, Contact, Blog and three detail pages at desktop/mobile widths; no horizontal overflow or page script errors were recorded. The regular desktop and phone viewports fit the hero completely. At 320x568 and landscape 844x390, content intentionally grows rather than being clipped. Long custom text was also checked for safe growth.

12 browser chat interaction checks and 5 player checks passed. These mounted actual source components in an offline React 18 harness with compiled Tailwind CSS, mocked Next navigation/icons/data/API, and supplied local media. They are **not full Next.js/React 19 end-to-end tests**. The player tests use an existing local video fixture, not the remote stock clips.

The production build attempt returned `sh: 1: next: not found`; the project dependencies could not be installed here. No successful production build, live MongoDB, authentication, hosted-upload, AI, WhatsApp or email delivery is claimed. Run the build and full workflows in your environment before deployment. Exact logs and scope are in `docs/VALIDATION.md`.

## Files to review

- `frontend/app/refinements.css`: scoped layout corrections; original global theme preserved.
- `frontend/src/lib/stock-media.mjs`: service mapping and publisher sources.
- `frontend/src/components/LoopVideo.jsx`: lazy muted looping and honest failure handling.
- `scripts/cache-stock-videos.mjs`: source download/cache utility.
- `docs/STOCK-VIDEO-SOURCES.md`: authors, sources, licensing and verification limits.
- `docs/REQUIREMENTS-AUDIT.md`: current request checklist.
- `docs/CHANGED-FILES.json`: comparison against the latest uploaded ZIP.
- `docs/UI-PRESERVATION.json`: unchanged brand/backend asset evidence.
- `docs/history/v38`: previous release documentation, historical only.

---
## V3.12 — Claude RAG support + Human Agent + local videos + Hostinger

This is the **full** CoffeeCODEHub project, not a replacement frontend. It preserves existing approved pages and admin CMS workflows. For installation, Hostinger Business/Cloud or VPS architecture, cron and worker setup, video MIME/Range validation, WhatsApp template approval and deployment checklist, read **`docs/HOSTINGER-DEPLOYMENT.md`**. For API endpoints and admin behavior read **`docs/SUPPORT-API.md`**, and for audit details read **`docs/V3.12-AUDIT-AND-REPORT.md`**.

Visitor support is launched from the original bottom-right floating avatar and is administered from **Admin → Support**. It uses Claude Messages only on the backend, retrieving matching editable facts in `knowledge/website.json` and optional `knowledge/generated/site.json`; regenerate public CMS knowledge via `npm run knowledge:build`. This is **RAG**, not a claim that a new model has been trained. `ANTHROPIC_API_KEY` is required for conversational Claude replies; grounded limited fallback works without a key.

Owner notifications use existing SMTP/Resend plus Meta WhatsApp templates or optional Twilio. Jobs are persisted in MongoDB and processed with `npm run notifications:once` from cron (or an in-process worker on VPS). Admin can issue a test notification and inspect results. For verified live delivery you must supply the external credentials and approve WhatsApp templates.

Default Services/About videos ship as locally hosted H.264 MP4 files with JPEG posters; no third-party stock-video URL is loaded by default. `npm run media:verify` checks all bundled default clips. No external login or network connection was used to validate media playback on Hostinger.

## V3.13 — CoffeeCODEHub-owned intent training + free support AI + chat leads

- **Start chat now requires email and WhatsApp**, with consent, and saves the contact to **Admin → Support** and **Admin → Leads**. Contact forms and chat events enqueue email and WhatsApp owner notifications.
- **Actual trained model:** `backend/models-ai/coffeecodehub-intent-v1.json` is a CPU-trained classifier (12 intent categories, 251 synthetic examples). It is **not** a proprietary or fine-tuned generative LLM. See `training/intent-evaluation.json` for realistic hold-out metrics.
- **Free conversational generation:** use `SUPPORT_AI_PROVIDER=ollama`, `SUPPORT_OLLAMA_URL=http://127.0.0.1:11434`, `SUPPORT_OLLAMA_MODEL=qwen2.5:3b`, and run a locally installed Ollama model. The support backend retrieves verified CoffeeCODEHub content and passes it as context. No Claude/OpenAI key needed for local support. `SUPPORT_AI_PROVIDER=knowledge` works without a model (limited retrieval snippets only).
- Existing Human Agent Available ON/OFF and per-chat takeover controls remain. Administrators can follow up on collected email/WhatsApp contact details when a live agent was unavailable.
- Train the intent model again with `python -m pip install -r training/requirements.txt`, `python training/make_dataset.py`, `python training/train_intent.py`. No visitor personal information is used in training.
- For exact setup, verified limitations and deployment notes, read `docs/V3.13-FREE-AI-TRAINING-AND-LEADS.md`.
