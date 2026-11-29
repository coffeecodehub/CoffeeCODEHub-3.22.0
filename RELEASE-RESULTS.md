# CoffeeCODEHub 3.21.0 - verified release results

**Readiness startup hotfix:** 20/20 targeted tests pass, including 8 new fresh-install regressions; root argument forwarding and the updated API ZIP startup are verified. The tables below record the original full release checks. Current API receipt and hotfix scope are in `READINESS-HOTFIX.md` and `docs/validation-v321/readiness-hotfix/`.

Date: 25 November 2026. Runtime: Node 24.22.3 / npm 11.19.1. Frontend: Next.js 15.5.29. Actual isolated database: MongoDB 7.0.24. Full-production browser: Chromium 158.0.8127.0.

## Result

**Code verification and both deployment-package verification gates passed.** No production deployment or real external message/invitation occurred. See `START-HERE.md` for setup and `docs/AI-SALES-READINESS-3.21.md` for findings, limitations and exact feature scope.

| Check | Result | Evidence under docs/validation-v321 |
| --- | --- | --- |
| Backend suite | 662/662 pass, 0 fail/skip | tests.log |
| Frontend suite | 188/188 pass, 0 fail/skip | tests.log |
| Combined standard suite | 850/850 pass | tests.log |
| Actual Mongo sales concurrency/workflow | 11/11 pass | sales-real-mongo-results.json |
| Actual HTTP/Mongo website/admin workflow | 29/29 pass | website-http-results.json |
| Production browser, real Next/Express/Mongo | 24/24 pass, no API mocks | production-browser-results.json |
| Browser race/retry fixtures | 10/10 pass | frontend-browser-regressions.json |
| Production frontend build | Pass; 17 static pages | production-build.log |
| Dependency audit | 0 reported in backend; 0 in frontend | backend-audit.json, frontend-audit.json |
| Service video integrity | 17/17 pass | media-check.log |
| All bundled MP4 files fully decoded | 34/34 pass | video-decode.json |
| Full sales simulation | 6 steps pass, zero real deliveries | sales-simulation.log |
| Hiring simulation | Pass with fictional delivery | hiring-simulation.log |
| Independent Hostinger ZIP install/build/runtime | Both pass; API-only HTTP suite 29/29 | packages-results.json, package-api-http.json |
| Public CSS/route/assets preservation | 166 protected original files unchanged | source-changes.json |

The HTTP report contains a separate successful orchestration row for launching the production browser runner. The 29 HTTP checks and 24 browser checks are reported independently above. Packaged-API verification repeats the HTTP suite on the actual upload ZIP; it is not new independent test coverage.

## Repeatable commands

```powershell
npm run setup
npm run verify:release
npm run media:verify
```

For actual local Mongo testing with a separate loopback Mongo server:

```powershell
$env:CCH_TEST_MONGO_URI = "mongodb://127.0.0.1:27019/"
npm run test:integration
Remove-Item Env:CCH_TEST_MONGO_URI
```

Each integration runner creates and deletes only its own randomly named QA database. API port 5000 must be free for the website test. Gmail/Calendar are fictional fixtures; external notifications stay locked.

Production environment inspection:

```powershell
npm run deploy:check
npm run sales:check
```

These commands never send or contact provider accounts. They report configuration and raw database state, including missing indexes. Live OAuth, provider delivery, actual cron runs, persistent uploads, DNS and Hostinger runtime still require the deployment account. Config-only checks leave full-ready false.

## Package receipts

The exact tested frontend/API ZIP sizes, file counts and SHA-256 values are in `packages-results.json`. Full source includes both upload archives, new behavioral tests, actual-Mongo runners, templates, current guide and audit evidence. Secrets, node_modules, test databases and internal browser screenshots are excluded.
