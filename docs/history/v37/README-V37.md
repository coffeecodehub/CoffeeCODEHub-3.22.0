# CoffeeCODEHub V3.7 — approved logo and direct WhatsApp inquiries

Updated from the supplied **CoffeeCODEHub-V3.6-Updated(2).zip**. The approved logo is integrated; the existing website layout is preserved. This is a source-code release, not a live deployment.

## What changed

- The exact approved coffeeCODEhub lettering is used in the website, admin login, certificate/card renderer and stamp. Only transparent padding and output size were adapted. The original PNG is retained byte-for-byte in `frontend/public/brand/approved-logo-original.png`. The new PNG is not claimed to be an editable vector logo.
- The agent collects eleven contact/project fields, presents an editable confirmation, then submits them **directly to WhatsApp 923114909975**. No new assistant Lead/CRM entry, admin inquiry inbox, admin retry page or WhatsApp outbox is created.
- The erroneous **AI & WhatsApp** admin destination is removed. Existing normal contact/service leads, recruitment, certificates, cards and other admin screens are retained. Old assistant Leads are hidden from list/export/dashboard routes, not destructively deleted from your database.
- Private chat drafts last at most 24 hours at the application-access level. Contents are cleared when WhatsApp acceptance/delivery is recorded; MongoDB TTL deletion is asynchronous. Temporary transport receipts are not an admin inbox.
- Sending, acceptance, delivered/read, definite failure and uncertain outcomes are separate states. Signed Meta webhooks can confirm delivery. Retries cannot blindly repeat an uncertain send; each explicit retry gets its own correlation ID.

The main public-page components, global CSS, navigation layout, hero video component, team layout and gallery are **byte-for-byte unchanged** from the supplied ZIP. See `docs/UI-PRESERVATION.json`. Assistant status/privacy text and the explicitly unwanted admin destination changed; the site was not redesigned.

## Verification and limits

**168 automated tests pass: 123 backend + 45 frontend.** Source checks pass (17 critical files, 89 source modules, 214 local imports). 167 JavaScript/JSX-related files pass syntax parsing. Real sharp image processing and certificate/front-card PNG rendering were exercised. Isolated Chromium checks passed at 375, 768, 1024, 1280 and 1440 pixels; both bundled MP4/WebM videos advanced and looped.

Database/router/AI/WhatsApp tests use explicit mocks. The browser fixture is NOT a running Next.js website. Full build stopped at `next: not found`; attempting the npm registry returned `EAI_AGAIN registry.npmjs.org`. Real MongoDB, login, Cloudinary, AI, WhatsApp, recovery email, certificate email, PDF serialization and QR scanning remain staging checks. No guaranteed speed/SEO score or provider delivery is claimed.

Read `docs/REQUIREMENTS-AUDIT.md` for every requested item and `docs/VALIDATION.md` for exact evidence and remaining checks.

## Keep existing data

Back up the original source, database, `backend/.env`, `frontend/.env.local` and local uploads before replacing source. Keep your existing environment files; merge new example keys instead of overwriting real values. Keep `SEED_DEFAULTS=false` for an existing live database. No database reset/deletion script is included.

The source ZIP excludes credentials, dependencies and build output. It does not contain your production keys or a complete deployment environment.

## Fresh local setup

Requires Node.js matching `engines` (`>=22.16.0`), npm and a reachable MongoDB database. Run from the extracted directory containing this README and the root package.json.

```powershell
# FRESH setup only — do not overwrite existing environment files.
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env.local
```

Fill MongoDB, strong JWT/admin credentials, URLs and desired providers, then:

```bash
npm run setup
npm run check
npm test
npm run doctor
```

In two terminals:

```bash
npm run dev:backend
```

```bash
npm run dev:frontend
```

Frontend is `http://localhost:3000`, backend is `http://localhost:5000`, admin login is `/login/admin`, and returning applicants use `/application`.

Before deployment, run `npm run build`. Start frontend with `npm run start:frontend` and backend separately with `npm run start:backend`. Do not copy `.next`/node_modules between operating systems. After a verified successful install, keep the generated lockfiles in your repository for reproducible deployment.

## AI and automatic WhatsApp — required configuration

Set these **only in backend/.env**, then restart the backend:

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

Choose a model actually available to your account with Responses API structured-output support. Missing AI configuration is truthfully shown as guided mode; it is not called a trained AI. Changing an old `ASSISTANT_AI_ENABLED=false` to true is required when migrating your environment.

The destination number alone cannot authorize automatic sending. Configure an eligible Meta business sender, access token, supported API version and approved **seven-parameter text-body template**. `WHATSAPP_PHONE_NUMBER_ID` is the sender's numeric Meta resource ID, not the destination mobile number. No API credentials, template approval or provider credits are supplied.

For delivered/read tracking, subscribe the **messages** webhook to the backend's public HTTPS `/api/whatsapp/webhook` endpoint. Supply an app secret and a random verification token. Without webhook configuration, a successful send remains `accepted`, not falsely `delivered`.

Complete template, privacy, error handling and staging instructions: `docs/AI-WHATSAPP.md`. No admin panel configuration is required for this inquiry channel; use server environment settings.

Without WhatsApp API setup, the only available fallback opens a prefilled WhatsApp message; the visitor must press **Send**. This is not automatic delivery and is not presented as completed integration.

## Existing workflows retained

- About content and media: **Admin → About & Media**.
- Editable default quizzes: **Admin → Quizzes**. Successful joining submission immediately opens its saved quiz; email is not a prerequisite.
- Returning applicant: **Portal / Apply for certificate** → saved private access or email recovery → certificate request/status. Requesting is not automatic approval or issuance.
- Certificates and employee cards remain separate admin sections. Image upload/cropping controls remain, including upload-original and no forced crop for team portraits.
- Production uploads need valid Cloudinary configuration or an explicitly configured persistent upload directory. Local uploads do not turn an ephemeral production filesystem into permanent storage.
- Recovery and certificate emails need working SMTP or Resend, a valid sender and correct frontend URL. Keep your outbox encryption key stable.
- Already-cropped stored photographs cannot be reconstructed: re-upload originals. The team display uses contain, not cover.
- Background video respects explicit Pause, reduced motion and browser autoplay restrictions; Play/Retry controls remain.
- The unwanted social-profile cards remain removed. The uploaded-video gallery remains; no original Instagram/LinkedIn clips were supplied or downloaded in this release.

## Existing admin 401

A 401 alone does not identify the cause. `npm run doctor` checks your database and whether the stored password matches your environment. To intentionally reset the named admin to `backend/.env`, verify `MONGO_URI`, `ADMIN_EMAIL` and `ADMIN_PASSWORD`, then run `npm run admin:reset`. Do not reset the database, remove authentication or assume changing an env value updates an existing password hash.
