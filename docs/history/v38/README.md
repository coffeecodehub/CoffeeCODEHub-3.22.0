# CoffeeCODEHub V3.8 — complete source release

Frontend, backend, admin features and public assets are included. This release starts with the latest supplied V3.6 ZIP, carries forward the approved-logo/direct-WhatsApp corrections from V3.7, then applies the latest requested fixes. No public-site redesign or database reset was performed. Focused hero alignment, media, chat, and team-image styling changes are intentional.

## Included changes

- The approved blue/navy raster wordmark is retained unchanged. The existing generated headset avatar is integrated into the chat launcher/header.
- Home background video is responsive, muted, autoplaying and looping. No Pause/Play UI is rendered. Playback is retried on media readiness, returning to the tab and user interaction. A poster remains if sources fail. Browsers/operating systems can still block autoplay; continuous background playback in hidden tabs is not guaranteed.
- The hero showcase's illustration and copy occupy separate layout regions. Static badges have reserved space; the heading no longer sits on the illustration's small text.
- Three local eight-second illustrative motion previews are bundled for About/Services. They are animations of existing project graphics/images, not downloaded social videos or client recordings. Empty galleries show the defaults; existing custom media takes precedence. Admin → About & Media controls them.
- Services retain their cards with subtle themed decorative motion. Gallery motion respects reduced-motion preferences; the homepage hero follows the explicit continuous-play request.
- Chat answers website/project questions with configured AI, with a limited FAQ/guided fallback. Review edits and additional requirements are preserved. Confirmed details go directly to the configured WhatsApp recipient, NOT an admin lead inbox.
- Team photos use contain rather than cover inside compact responsive frames. Aspect-ratio differences can leave margins; missing pixels in previously cropped uploads cannot be restored. Re-upload originals where necessary.
- Instant joining quizzes, admin-editable question templates, applicant return/recovery, Apply for Certificate, certificate/card tools, upload controls, back navigation, Start a project CTA, reviews and SEO implementation are retained.

## Verification — what was actually run

199 automated tests passed: **145 backend + 54 frontend**, zero failures/skips. The real sharp codec/filesystem tests used an available installed sharp module; DB/router/AI/Meta tests use explicit mocks. Source checks passed: 21 critical assets, 92 frontend source files, 218 local imports. Syntax parsing passed for 174 JS/JSX/MJS/CJS files (not a type check/build).

Isolated Chromium CSS fixtures passed at 360, 390, 768, 1024, 1280 and 1440 pixels. Both original hero formats and all three new video clips advanced and looped in actual browser playback checks. These are static fixture/native-media checks, NOT a hydrated Next.js website or complete end-to-end validation.

**The production build was attempted but not completed:** `sh: 1: next: not found`. The npm registry was unreachable with `EAI_AGAIN registry.npmjs.org`, so project dependencies could not be installed in the editing environment. Actual MongoDB/login, hosted image uploads, AI replies, WhatsApp delivery, emails and full browser journeys require staging verification. See docs/VALIDATION.md and raw reports under docs/validation-v38.

## Preserve existing data/configuration

Back up the original source, database, backend/.env, frontend/.env.local and local uploads. Keep existing environment values and merge new keys from the examples; do not overwrite real credentials with placeholders. Keep SEED_DEFAULTS=false for an existing database. No destructive migration runs automatically. The ZIP contains source and assets, not node_modules, production secrets or build output.

## Fresh local setup

Use Node.js matching package.json engines (>=22.16.0), npm, and a reachable MongoDB database. From the directory containing this README and the root package.json:

```powershell
# Only for a fresh setup; do not overwrite existing .env files.
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env.local
```

Fill the database, strong JWT/admin credentials, URLs, upload/email providers and AI/WhatsApp keys as needed. Then:

```bash
npm run setup
npm run check
npm test
npm run doctor
```

In separate terminals:

```bash
npm run dev:backend
```

```bash
npm run dev:frontend
```

Local frontend: http://localhost:3000. Backend: http://localhost:5000. Admin login: /login/admin. Applicant portal: /application.

Before deployment run `npm run build`. Then start frontend with `npm run start:frontend` and backend with `npm run start:backend`. Keep the generated lockfiles after a verified successful installation. Do not copy node_modules/.next between operating systems.

## Real AI and automatic WhatsApp

Configure these only in backend/.env, then restart the backend:

```dotenv
ASSISTANT_AI_ENABLED=true
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4o-mini
WHATSAPP_NOTIFY_TO=923114909975
WHATSAPP_ACCESS_TOKEN=
WHATSAPP_PHONE_NUMBER_ID=
WHATSAPP_API_VERSION=
WHATSAPP_TEMPLATE_NAME=coffeecodehub_project_inquiry
WHATSAPP_TEMPLATE_LANGUAGE=en
WHATSAPP_APP_SECRET=
WHATSAPP_VERIFY_TOKEN=
```

WHATSAPP_PHONE_NUMBER_ID is Meta's sender resource ID, not the destination phone. Configure an eligible sender/token/API version and approve the exact seven-parameter text template in docs/AI-WHATSAPP.md. A number alone does not authorize sending. No admin action is needed after valid setup. Accepted is not falsely labelled delivered; signed webhooks provide delivery/read confirmation.

Without WhatsApp setup, the optional manual fallback opens a prefilled message and the visitor must press Send in WhatsApp. It is not automatic. Real AI also requires a working server-side provider key/model; otherwise the FAQ/guided fallback remains available. Neither live provider has been verified against your account.

## Admin, media and existing workflows

Admin → About & Media allows video uploads, covers and placement. The bundled preview checkbox is enabled by default for empty galleries. Load the bundled previews into the editor to customize them, or replace them with real recordings. Existing custom gallery items take precedence.

Admin → Quizzes edits the immediate joining assessment. Returning applicants use Portal / Apply for certificate; email recovery needs working SMTP/Resend and the correct frontend URL. Certificate approval remains manual, not automatic after a quiz.

Certificates and Employee Cards remain separate admin sections. Uploads require valid Cloudinary credentials or a persistent server upload directory in production. Keep local upload files on a persistent disk, not an ephemeral instance filesystem. Original team photos should be uploaded without cropping.

For login 401, run npm run doctor after confirming the environment/database. To intentionally reset the named admin to ADMIN_PASSWORD, verify MONGO_URI/ADMIN_EMAIL first and run npm run admin:reset. Changing an env value alone does not automatically replace a saved password hash.

## Documentation

- docs/SETUP-ROMAN-URDU.md — setup and what still needs your provider configuration.
- docs/REQUIREMENTS-AUDIT.md — implemented/retained requirements and verification boundaries.
- docs/VALIDATION.md — evidence and staging checklist.
- docs/AI-WHATSAPP.md — chat privacy, direct sending, exact template and webhook setup.
- docs/APPLICANT-PORTAL.md — return/recovery and certificate flow.
- docs/MEDIA-ASSETS.md — asset provenance and preview controls.
- docs/CHANGED-FILES.json and UI-PRESERVATION.json — actual file comparisons, not claims of unchanged files that were edited.
- docs/history/v37 — clearly marked historical evidence only.
