# V3.8 validation — 2026-10-30

## Executed and passed

| Check | Actual result | Scope |
|---|---|---|
| Backend automated tests | 145 passed; 0 failed/skipped | Includes 10 real image processing/filesystem checks; database/routes/providers mocked |
| Frontend automated tests | 54 passed; 0 failed/skipped | Node assertions on architecture/helpers/source, not React E2E |
| Source check | 21 critical assets,92 modules,218 local imports passed | Includes Windows case matching |
| Syntax parsing | 174 files;0 parse errors | TypeScript parser; not type checking or a production build |
| Isolated CSS layouts | 360,390,768,1024,1280,1440 widths passed | No horizontal overflow; hero copy/badges separate; contain team photos; logo loaded; chat fits |
| Native Chromium media | 5 videos advanced and looped | Hero MP4/WebM plus 3 new MP4 previews, no errors |
| Approved logo | Existing V3.7 raster assets unchanged | Original artwork hash is asserted in the carried-forward tests |

Raw reports are in validation-v38/. Tests were run using an installed sharp binary with `CCH_SHARP_MODULE=/usr/local/slides_js/node_modules/sharp npm test`; on your installation the project resolves its normal sharp dependency. No provider keys or live messages were used.

The browser checks use offline static fixtures with actual project CSS and native media; they do NOT mount React/Next.js, exercise data fetching, or prove the full website works end-to-end. Test fixture screenshots used generic local images only to evaluate fitting; they are not real team-page records and are not included as site screenshots.

Earlier tests asserting a manual hero Pause control were updated because the user explicitly requested no Pause control. Media tests were updated for the new lazy-video component. No failed test was simply skipped to increase the pass count.

## Attempted but blocked

`npm run build` returned `sh: 1: next: not found`. The npm registry returned `EAI_AGAIN registry.npmjs.org`, so missing project dependencies could not be installed. See the exact build log. There is no successful production-build, lint/type-check, Lighthouse, vulnerability audit or full Next.js E2E claim.

## Required staging checks

1. Run installation/check/tests/build against your own dependency registry. Keep the successful installation's lockfiles. Start both services using actual environment configuration.
2. Confirm admin authentication and database connectivity. Upload/save a full team portrait, a normal image, and a video; reload pages. Test Cloudinary or your persistent production upload disk, not only local temp storage.
3. Load Home on desktop/iPhone/Android. Check initial and returning-tab video behavior, width fitting and all card text. Browser/OS autoplay restrictions may still require user interaction; no site can promise decoding while a browser suspends the tab.
4. Verify the approved logo on navbar/footer/admin/new certificate and employee-card outputs. Existing issued certificate snapshots are intentionally not retroactively changed.
5. Check About/Services previews, reduced-motion mode and admin replacement with real videos. Existing custom gallery items take precedence over defaults.
6. Ask agent questions before/after entering details. Try English/Roman Urdu, an unknown company fact, a mixed question/detail reply, corrections, a long brief and review edits. With a working AI key verify actual responses; without one verify the labelled limited fallback.
7. On confirmation inspect the real WhatsApp phone for all eleven fields. Verify configured seven-parameter template, accepted vs delivered, signed webhook receipt, definite failure and uncertain-timeout behavior. Test sender/recipient eligibility. Do not claim delivery from a mocked or accepted-only response.
8. Join → complete required form → immediate quiz → submit → leave/return → email recovery → Apply for Certificate → admin issue → portal view/download and email. Test expired links, duplicate submissions and unauthorized access.
9. Confirm separate certificate/card management, actual PDF downloads, QR scanning, production email sending, back buttons, review publishing/listing, contact action colors and SEO metadata with your real data.
10. Check normal admin contact leads still work, but assistant inquiries do not appear/create records there. Old V3.6 records are not destructively deleted by this release. Test retention behavior for new private drafts/transport receipts.

Live MongoDB, cloud storage, AI, Meta/WhatsApp, email and real PDF/QR workflows were not exercised against your accounts in this release. Earlier V3.7 document-render PNG samples are historical evidence only, not a replacement for current staging verification.
