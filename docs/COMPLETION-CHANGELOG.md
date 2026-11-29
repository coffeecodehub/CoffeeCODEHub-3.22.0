# Completion build — implemented changes and boundaries

Version 3.17.0, based on the full Phase 3 project. This document supersedes earlier phase summaries for changed behavior, not for untouched legacy features.

## Public website and inquiry
- Six original service-specific SVG/CSS scenes and six locally rendered H.264 MP4 loops (no audio) with posters. Added to Home service tiles, Services cards and service-detail hero. Current typography/layout retained outside scoped motion styling.
- Visibility-controlled playback, per-cover pause, OS reduced-motion handling, fallback when video fails, no third-party video network calls. Covers are illustrative interface studies, not fabricated client case studies or analytics results.
- Services “Discuss your project” invokes the existing real inquiry modal. Escape, focus trapping/restoration and clearer form constraints added. Phone optional in this modal; backend contract preserved.
- R01: authoritative service lists and valid empty lists no longer receive hidden catalog entries. Missing-data fallback remains separate.
- R02: disabled navigation state persists rather than being deleted and recreated. Presentation filters disabled entries.
- R03: approved API-origin /uploads videos accepted; protocol/credentials and lookalike cloudinary hosts rejected.
- R04: Contact selection uses stable slug/key where database _id does not exist; only genuine ObjectIds sent in ID fields.
- Hidden service-detail 404 no longer falls back to a visible canonical service.
- Public homepage projection filters unpublished nested content. Private admin homepage route retains editor access; hidden custom videos do not resurrect stock fallback clips.

## Website assistant
- Targeted FAQ matching for e-commerce and price, excludes irrelevant portfolio results in pricing, duplicate/template-sentence cleanup and compact service list answers. English remains default.
- Same exact public About defaults included when CMS copy is missing. Fallback/CMS provenance is labelled per field. Existing values are not presented as newly verified business claims.
- Meeting requests provide an actionable preference question, explicitly no booking. Saved public chats switch to human attention and show a Support inbox banner; admin question tests do not mutate support conversations.
- Deferral/negation does not trigger a meeting handoff.
- Current model remains TF-IDF + optional Ollama source-ID selection. No new generative fine-tuning, no independently measured quality percentage. Multilingual evaluation remains a live-content acceptance item.

## Sales correctness
- N01: meeting deferral handling before broad meeting keywords; opt-out always wins.
- N02: sent human mailbox messages are persisted with dedupe IDs, so manual hand-back survives subsequent synchronisation.
- N03: Google token cache is tied to current credential/account identity and rechecked before use; disconnect clears effectiveness of cached access. Account change during refresh aborts. Workspace mailbox identity survives local disconnect.
- N04: reviewed draft can supply a revision-pinned first-message snapshot. Enrollment requires exact preview fingerprint. UI displays actual copy; mismatch is a conflict, not silent replacement.
- Meeting slot suggestions check recipient weekday/business hours in addition to team availability.
- Research surfaces bounded evidence-based investigation questions and selected-service outreach questions. It does not claim to know buyer budget, actual need or deliverability.

## Admin, setup and safety
- Active-admin/password/role session revalidation for every route using auth middleware. Old tokens must login again; no password or private key appears in claims.
- Backend refuses known sample JWT/admin-password placeholders.
- Local setup helper preserves valid credentials and Mongo test URI, creates missing secrets locally, private backup, no secret output, no remote/production env alteration and no live activation.
- `verify:release` runs all local checks/build/audits, saves results and fails closed. Domain defaults aligned to the user's latest stated coffeecodehub.com; actual deployment origins must still be configured explicitly.
- All package versions aligned to 3.17.0. Original dependency pins retained pending actual successful npm resolution and audit.

## Test changes
Added 43 behavioral/source-contract/setup regression cases. Updated two old source-contract assertions to match the requested new video component and new completion-build heading; assertions still verify actual routes/components and actions rather than removing functionality checks. Existing suites otherwise retained. No failing dependency test was disabled or relabelled as passed.

## Explicit remaining scope/owner gates
- Real MongoDB concurrency/persistence/restart and admin/browser mobile testing.
- Actual approved CMS content, real client-question evaluation and corrections.
- Complete npm install/current locks, production build and vulnerability review.
- Owned Google OAuth send/read/calendar/opt-out tests, permissions verification and privacy/provider obligations; only then approved outreach.
- Hostinger plan capability, HTTPS, DNS, persistent storage, secure secrets, backups/restores, supervision/monitoring and retention must be configured on the actual host.
- Contact eligibility is not automatically legal/technical verification. Discovery is not exhaustive global crawling or a no-website-business campaign engine.
- Gmail single-account workflow; no Microsoft 365/WhatsApp sales inbox. Email writing remains evidence templates and grounded FAQ composition; free-form negotiation and natural-date rescheduling are not claimed.
- Website support meeting request is a human handoff; actual confirmed-slot booking is the email-sales workflow.
- Existing review auto-publication and fixed six-service public catalog remain existing product rules, not silently redesigned.
- Model keys, live email accounts, DNS or actual database content are not included in the ZIP.

## Primary implementation references
- MDN reduced motion: https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion
- Google OAuth web server: https://developers.google.com/identity/protocols/oauth2/web-server
- Next self-hosting: https://nextjs.org/docs/app/guides/self-hosting
These explain contracts/guidance; they do not certify the project or the user's account.
