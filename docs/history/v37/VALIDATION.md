# V3.7 validation — what actually ran

## Executed successfully

| Check | Result | Scope |
|---|---|---|
| ZIP inspection/extraction | 249 files opened/extracted safely | Original uploaded ZIP untouched; traversal/symlink checks performed |
| Backend tests | 123 pass, 0 fail, 0 skipped | Domain, security policy, routes with database/provider mocks; real sharp media filesystem tests |
| Frontend tests | 45 pass, 0 fail, 0 skipped | Storage/URL utilities, contracts/source assertions, approved asset identity, structured API errors; NOT hydrated UI E2E |
| Source/import checker | Pass | 17 critical files, 89 source modules, 214 local imports; Windows casing collision check |
| Syntax parser | 167 / 167 pass | TypeScript transpile parser; node --check on non-JSX JS. NOT dependency/type/Next build validation |
| UI preservation | 12 / 12 selected files identical | SHA256 against actual uploaded V3.6 source; includes global CSS and all principal public-page layout components |
| Real image/export smoke test | Pass | sharp certificate PNG 1814×1356 and employee-card front PNG 638×1011 using approved logo; sample data only |
| Isolated Chromium media/CSS fixture | Pass | 375, 768, 1024, 1280, 1440px; equal card widths, contain images, logo loads, no fixture overflow; MP4/WebM currentTime advances and loop wraps |

The environment used Node 22.16.0 and preinstalled sharp/TypeScript. Tests were invoked with `NODE_PATH` pointing to the installed tool packages because project dependencies could not be fetched. After normal `npm run setup`, use ordinary `npm test`; do not copy the authoring environment's absolute paths into deployment.

The Chromium fixture used inline asset data and the production native CSS rules. A localhost browser navigation was blocked by environment policy, so the fixture did not use a local web server. It did not mount React, Tailwind hydration, Next routing or real APIs. It must not be described as a full site/browser acceptance test.

The PNG rendering checks used the actual documentService with real sharp. PDF-lib and QRCode serialization/scanning were NOT executed. No real applicant was used and no email/certificate was sent or issued.

## Attempts that did not complete

`npm run build` stopped with:

```text
sh: 1: next: not found
```

A direct registry availability attempt returned:

```text
npm error code EAI_AGAIN
npm error request to https://registry.npmjs.org/next failed, reason: getaddrinfo EAI_AGAIN registry.npmjs.org
```

The Next dependency was not installed in this execution environment. These failures do not establish that the project build itself is broken; they also do not establish that it succeeds. No fabricated lockfile, production build or dependency audit is included.

## Deployment acceptance checklist — still to run with your credentials

- [ ] Backup DB/env/uploads; install dependencies and keep generated lockfiles; run check/tests/build.
- [ ] Start real Express and Next production processes; test deep-link refresh, server-rendered metadata, hydration and console errors at mobile/desktop widths.
- [ ] Confirm admin correct/wrong credentials, stored-password behavior, token expiry and role protection.
- [ ] Upload/save/reload real image and video assets with configured persistent storage; crop a card portrait; upload a team original without forced cropping.
- [ ] Confirm approved logo on public header/footer, login, admin preview, actual certificate/card PNG/PDF; verify current cached/stored settings migration.
- [ ] Test natural-language AI intake with real model access and consent; verify failure shows guided mode.
- [ ] Send a labelled test inquiry via the approved Meta template; confirm all eleven fields arrive at 923114909975 and no assistant Lead is created.
- [ ] Verify webhook subscription, signature checks, real delivered/read status, failed/unknown states and repeated-click behavior.
- [ ] Submit joining form; see instant role quiz; edit future templates without mutating an assigned attempt; score server-side.
- [ ] Leave/return via Portal; recover by email on another device; request certificate; admin review/approval/issue; download PNG/PDF and email attachment; revoke and test public status.
- [ ] Render employee-card front/back and two-page PDF; scan QR against configured website.
- [ ] Verify full reviews list, About edits, CTA colors, role pills, original portraits, video behavior and Back navigation on real pages.
- [ ] Verify public domain/canonicals/robots/sitemap, image hosts and optional cache invalidation. Measure real performance rather than assuming a score.

No live database/provider account was accessed and no production deployment occurred. See the requirement matrix for remaining media-content prerequisites.
