# CoffeeCODEHub 3.18.1 — corrected full source package

**13 November 2026 · Input: CoffeeCODEHub-3.18-Full-Project.zip**

## What this fixes

Your build log showed a JavaScript parse failure in Next 15.5.29's generated
metadata route code when the absolute project directory contained an apostrophe.
The original `robots.js` and `sitemap.js` already had default exports. The error
message about a missing default export was part of invalid generated code, not
proof that those exports were missing.

This update replaces the two special metadata entrypoints with ordinary routes:

- `frontend/app/robots.txt/route.js`
- `frontend/app/sitemap.xml/route.js`

The external URLs stay **/robots.txt** and **/sitemap.xml**. The sitemap still uses
the same public services/projects/blogs API endpoints, eight public base pages
and hourly revalidation. Private path exclusions remain. XML serialization now
escapes special characters and ignores invalid dates/duplicate URLs.

The defective metadata-loader branch is no longer used for these two endpoints.
No framework upgrade, node_modules patch, disabled error check or directory/Windows
username change is required.

## Run this copy — Windows PowerShell

1. Stop the old frontend/backend terminals with **Ctrl+C**.
2. Extract this ZIP to a **new folder** in your normal Downloads location.
   Open the inner **CoffeeCODEHub-3.18.1** folder in VS Code. Do not overlay the
   old folder: obsolete metadata files must not remain alongside the new routes.
3. Copy your working **local-test** `backend/.env` and `frontend/.env.local` into
   the same paths in this copy. Preserve your database, admin login, JWT and
   Google encryption key. Do not send credentials in chat or regenerate them.
   Keep the old copy/private uploads safe.
4. If your previous v3.18 folder contains the installed/audited
   `backend/package-lock.json` and `frontend/package-lock.json`, copy those into
   the same folders too. Dependency declarations have NOT changed. Package
   metadata version is now 3.18.1; npm install can update lock metadata normally.
   Do not copy `node_modules`, `.next` or `release-checks`.
5. From the project root run each command separately:

```powershell
npm run setup
npm run test:buildfix
npm run build:diagnose
```

`test:buildfix` should report 24 passing tests. `build:diagnose` runs the real
Next production build, not a simulated pass. The build has not been disabled.

6. Run the complete existing release checks:

```powershell
npm run verify:release
```

7. To open the local website, run separate terminals:

```powershell
npm run dev:backend
```

```powershell
npm run dev:frontend
```

Browser: `http://localhost:3000`; admin: `/login/admin`.
Also inspect `http://localhost:3000/robots.txt` and
`http://localhost:3000/sitemap.xml` (text/XML is expected, not a website page).

**No Git commands, project relocation to C:\\ or Windows username change.**

## Existing functionality preserved

The six autoplay videos, posters, service inquiry forms, public design, website AI,
sales workflow, immediate applicant quiz, review, certificate artwork/generation
and email safeguards are unchanged. Backend runtime code is unchanged; only its
package version is bumped. This is a focused build correction, not another
website redesign or replacement of your private database.

No additional API keys are needed. Retain:

```dotenv
CCH_AUTOPILOT_MODE=simulation
CCH_AUTOPILOT_ALLOW_SEND=false
CCH_AUTOPILOT_WORKER=off
CCH_DISABLE_OUTBOUND_NOTIFICATIONS=true
SUPPORT_WEBSITE_ONLY=true
SUPPORT_AI_PROVIDER=knowledge
```

No real email, applicant record, Google authorization, meeting or deployment was
created in this correction. The unchanged v3.18 guide explains the browser
application → quiz → review → certificate test.

## Actual validation in the editing environment

- 24 new build-fix tests passed.
- 182 full frontend tests passed (the 24 are included).
- Backend suite: 529 passed; 3 dependency-blocked failures (Express/Resend absent).
  Backend runtime source was not modified.
- 51 v3.18 repair tests and 43 previous completion tests passed; these are already
  contained in the full-suite counts and must not be added again.
- Import/casing check passed: 112 source files / 267 relative imports.
- JavaScript-family syntax check: 304 files; zero parser errors.
- Actual new route handlers imported and executed from an apostrophe-and-spaces
  directory on Linux, and served text/XML through a loopback HTTP server.
  This is NOT a Windows Next/Webpack build.
- The old generated diagnostic's parse failure was reproduced with a Windows-style
  apostrophe path. A quote-free counterpart parsed.
- Sitemap fixture XML was independently parsed successfully.
- Hiring and sales simulations passed with no real external actions.

### Validation limitation — not a production-build certification

The npm registry hostname could not resolve in this environment (`EAI_AGAIN`).
The frontend install attempt failed, then the actual build attempt ended with
`next: not found`. **A complete Next production build and real Windows browser run
were not executed successfully here.** This is not the same error as your supplied
build log. The source-level path fix and isolated route regressions are verified;
the normal build/release check remains required on your installed computer.

No fresh dependency-security audit is claimed here; your preceding v3.18 output
reported zero advisories. Dependency requirements are unchanged and no fabricated
lockfiles are included.

## References for the targeted correction

- Next 15.5.29 metadata loader, `errorOnBadHandler`:
  https://raw.githubusercontent.com/vercel/next.js/v15.5.29/packages/next/src/build/webpack/loaders/next-metadata-route-loader.ts
- Next 15 ordinary HTTP route handlers:
  https://nextjs.org/docs/15/app/api-reference/file-conventions/route
