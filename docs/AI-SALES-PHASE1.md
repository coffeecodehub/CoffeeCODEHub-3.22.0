# CoffeeCODEHub AI Sales — Phase 1: private review connector

**Build date:** 11 November 2026  
**Baseline:** CoffeeCODEHub-UPDATED-REGENERATED-2026-11-06 (3).zip / CoffeeCODEHub-V3.16  
**Status:** Development build; connector and display tests passed. Live Sellbird, full application build, browser rendering and MongoDB integration have NOT been verified in this environment.

## Read this first

This is a real code change to the existing admin, but it is NOT the completed autonomous sales system. It connects the admin to a **separately installed Sellbird process** for private data review and emergency pause. It does not include Sellbird itself, a newly trained model, fabricated leads, or mailbox credentials.

The new section appears under **Sales & Delivery → AI Sales**. With no configuration, it deliberately shows “Setup needed”, not made-up data or zero-valued success metrics. It can display companies, prospects, outbox drafts, conversations, company profiles/contacts, setup checks and sender state after the separate runtime is connected. It does not create those records itself.

Only three original source files were edited: `backend/server.js`, `frontend/src/features/admin/Admin.jsx`, and `frontend/src/features/admin/AdminWorkspace.jsx`. No existing public page, CSS, video, service, support chatbot or database model was changed. The remaining 473 original files retain identical SHA-256 hashes. Existing unrelated audit findings are not silently fixed in this change.

## Source basis and scope decision

The supplied **Sellbird_Setup_Kit_snnubbo.pdf**, page 8, describes approval by default and autopilot off until explicitly enabled. This phase is deliberately more limited: it adds **no approval, sending or resume capability at all** to CoffeeCODEHub.

I inspected the public upstream README, package manifest, extension documentation, `sellbird/agent_policy.py`, and the available dashboard-authentication source excerpt. The manifest declares version 0.4.0, Python >=3.11 and AGPL-3.0-only. The agent policy explicitly lists the read routes used here and `POST /api/sending/pause`; it denies approvals/settings/resume to the agent. The authentication source describes separate user and agent bearer tokens. This is a **focused interface/security review, not a complete Sellbird source audit**.

Reference commit observed during the session: `77e0d68d7686f79ce0ce4ea7af15e0f5c8af372b`. The upstream retrievals used `main`; a complete pinned checkout was not obtained. A later upstream version may change schemas. When a response shape is not recognized, this UI displays its real JSON instead of inventing rows or metrics.

No upstream AGPL code was copied into this package. Sellbird remains a separate dependency. This is not a legal conclusion about your eventual combined deployment: review the actual license and intended distribution before creating/distributing a fork or modifying the core.

## What is implemented

| Part | Implementation |
|---|---|
| Admin entry | Lazy-loaded AI Sales manager in the existing sidebar and section search; `?section=AI%20Sales` supported. |
| Authentication | Existing CoffeeCODEHub JWT middleware plus an active-admin database recheck for the new routes. |
| Upstream access | Fixed allowlisted endpoints, server-held restricted agent token, literal loopback origin only. |
| Data review | Overview, companies, prospects, outbox drafts, conversations, setup and sending mode. |
| Company detail | Read-only profile/evidence and contacts for an explicit upstream company ID. |
| Sender safety | No send/approve/resume/discover/train endpoint. The sole upstream mutation is emergency pause after explicit confirmation. |
| Transport | Bounded timeout, 1 MiB streaming response limit, redirects refused, no-store, JSON-only responses. |
| Secrets | Token never sent to the browser; common secret-key fields and exact configured token strings redacted. This is not a guarantee that arbitrary upstream free text contains no sensitive data. |
| Failure handling | Disconnected / disabled / invalid-config states; upstream 401/403 becomes 502 so it does not wrongly expire the CoffeeCODEHub login. |
| UI behavior | Manual refresh, no background polling, plain-text rendering, bounded table display, filters, race-safe selection, keyboard tabs. |
| Existing data | No migration, no new collection, no automatic copying into existing Leads or Support. |

**Important:** Read-only here does not prove that an independently running Sellbird sender is paused. Check its actual sender state. A pause request cannot recall messages already sent, and in-flight behavior must be verified against the running Sellbird version.

## What is not implemented or activated

Automatic discovery from this admin; business configuration/training commands; model selection/login; AI fine-tuning; mailbox connection; automated email verification; draft creation/edit/approval in this admin; automatic sending; email reply automation; follow-up scheduling; campaign CRUD; analytics inference; production hosting; cross-machine public proxying; end-to-end live validation.

The Outbox screen is **draft review**, not an approval button. Data appears only when the separate Sellbird runtime has real records. An email-status field is displayed as provided by upstream; this build does not independently prove deliverability, recipient permission or buying intent.

## Safe local setup for the CoffeeCODEHub copy

Use a separate development/staging directory. Do not overwrite your existing project or deploy this build directly to production.

1. Extract the complete updated ZIP. Its internal project folder is `CoffeeCODEHub-V3.16`.
2. Set up the existing backend/frontend environment from their `.env.example` files or your development configuration. Use a **test MongoDB database**, not the client's/live database. The existing backend startup seeds and starts its own existing workers; those behaviors were not changed. Use development/test notification settings and no live mailbox credentials for initial review.
3. In PowerShell at the extracted project root:

```powershell
npm run setup
npm run dev:backend
```

Open another terminal in the same root:

```powershell
npm run dev:frontend
```

4. Log into the development admin and open **AI Sales**. It should initially be disabled. Public pages should remain visually unchanged, but you still need to run browser regression checks.

Node.js must satisfy the existing project requirement (>=22.16.0). Dependencies are not bundled in this ZIP. Existing manifests and lockfiles were not altered.

## Separate Sellbird setup — do not start an outreach loop

The third-party runtime is **not bundled or installed** here. Review its source/license and provider terms before installing. These are local setup instructions, not actions already performed.

In a separate folder, use the upstream installation workflow. A reproducible starting point for investigation is the observed commit:

```powershell
git clone https://github.com/ethanplusai/sellbird.git
cd sellbird
git checkout --detach 77e0d68d7686f79ce0ce4ea7af15e0f5c8af372b
py -3 --version
# Continue only if the reported Python version is 3.11 or newer.
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -e .
.\.venv\Scripts\sellbird.exe sending pause
# Stop if the pause command fails; inspect the upstream setup requirements.
.\.venv\Scripts\sellbird.exe dashboard
```

Do **not** run `sellbird run`, enable native autopilot, attach a real sending mailbox, or use any “start campaign” action during this first review. No AI subscription choice or login is made by CoffeeCODEHub. The real model/provider setup remains a separate step.

Find the restricted `data/agent-token` in that runtime's actual home folder. The auth source distinguishes it from `data/dashboard-token`; **do not use the full-access dashboard token**. If the agent token does not exist, stop and complete the upstream agent/dashboard setup; do not create a random replacement or relax the guard.

## Connect the backend without exposing credentials

The template is `integrations/sellbird/connector.env.example`. Append the settings to `backend/.env`; **do not replace the existing file**:

```dotenv
CCH_SALES_ENABLED=true
CCH_SELLBIRD_URL=http://127.0.0.1:5555
CCH_SELLBIRD_AGENT_TOKEN=YOUR_EXISTING_RESTRICTED_AGENT_TOKEN
```

The placeholder is not a usable token. Paste the real value locally into the backend's private environment only. Do not share it in chat or screenshots; do not prefix it with `NEXT_PUBLIC_`; do not add it to source control. Restart the backend after changing its environment.

For first setup, keep Sellbird **on the same machine/network namespace as the Node backend**. `127.0.0.1` means the backend's machine, not the administrator's browser. A laptop Sellbird process will not automatically be reachable from a hosted backend. This phase intentionally refuses arbitrary remote hosts, public URLs and paths to avoid turning the backend into a credential-bearing proxy. A later deployment needs a separate reviewed topology; do not open the Sellbird dashboard to the internet as a workaround.

Open **AI Sales → Refresh connection & view**. Only a successful upstream read changes the connection indicator to “Read succeeded”. Review **Sender state** separately. Native model or mailbox readiness is not inferred from a working API connection.

To disable the connector again, set `CCH_SALES_ENABLED=false` and restart the backend. This disables CoffeeCODEHub access, not any independent Sellbird process; pause/stop that separately when necessary.

## New backend routes

All are under `/api/sales`, require an authenticated active admin, and use private no-store responses.

| CoffeeCODEHub route | Effect |
|---|---|
| `GET /status` | Sanitized local configuration status; no upstream request. |
| `GET /read/:resource` | Fixed mapping: today, stats, setup, sending, companies, prospects, outbox, conversations. |
| `GET /companies/:id/profile` | Read company evidence/profile. |
| `GET /companies/:id/contacts` | Read company contacts. |
| `POST /pause` with `{"confirm":true}` | Ask upstream to pause sending. The only upstream mutation. |

Unknown operations are rejected. Browser-provided target URLs, tokens, command strings, arbitrary paths and arbitrary request bodies are not proxied. No upstream host credentials, cookies or browser origin headers are forwarded.

## Validation results from this session

- New targeted tests: **54 passed, 0 failed** (40 backend, 14 frontend).
- Full frontend suite: **113 passed, 0 failed** (includes the 14 new tests).
- Full backend runner: **285 passed, 3 failed** (includes the 40 new tests). The same baseline dependency blockers remain: Express missing in two cases/test-file loads, Resend missing in the SMTP test import. These are not counted as passed.
- Combined full-suite passing results: **398**; do not add the 54 again, as those tests are included.
- Frontend project/import/casing checker passed: 104 source files, 249 local imports.
- JavaScript-family syntax parse across backend/frontend: **239 files, 0 parser diagnostics**.
- Real loopback HTTP roundtrip to a **fictional test server** passed. This is not a live Sellbird test.
- Route wiring / active-admin guards were tested using mocked Express and model dependencies. No real JWT/MongoDB/Express integration was exercised.
- New UI helpers and source wiring were tested; the React UI was **not rendered in a browser**.
- A production build attempt failed with `sh: 1: next: not found`. Dependency retrieval was blocked by `EAI_AGAIN` for `registry.npmjs.org`.
- A full upstream clone was blocked by `Could not resolve host: github.com`. Selected upstream text was retrieved through the connected GitHub tool; no Sellbird executable was run.
- No website deployment, live database operation, real mailbox access, actual email send, AI inference or model training was performed.

Run the new tests independently (no downloaded dependencies are needed for these specific tests):

```powershell
node --test backend/tests/sales-bridge.test.cjs frontend/tests/ai-sales.test.mjs
```

After installing the actual dependencies in your dev environment:

```powershell
npm run check
npm test
npm run build
```

Full build, browser/keyboard/mobile checks, active/disabled admin authorization, real paused Sellbird reads and the emergency-pause race behavior must pass in staging before production deployment. Do not equate source parsing or mocked tests with end-to-end verification.

## Next implementation gate

A real paused Sellbird runtime must first connect in staging. Then choose and validate the model/provider access for this project, configure CoffeeCODEHub's approved services/portfolio, test discovery quality and evidence, verify contacts and recipient eligibility, and review sending-provider rules. Only after that should native approval and tightly controlled sending/reply handling be integrated. Price promises, contracts, uncertain facts and opt-outs need explicit human/control rules before autonomy.

This build intentionally does not pretend those later steps are complete.

## Primary source references checked

- Supplied `Sellbird_Setup_Kit_snnubbo.pdf`, pages 2, 6, 7 and 8.
- https://github.com/ethanplusai/sellbird
- https://github.com/ethanplusai/sellbird/blob/main/pyproject.toml
- https://github.com/ethanplusai/sellbird/blob/main/docs/extensions.md
- https://github.com/ethanplusai/sellbird/blob/main/sellbird/agent_policy.py
- https://github.com/ethanplusai/sellbird/blob/main/sellbird/dashboard_auth.py

These links document the observed interface/source basis, not a claim that all upstream files were audited or that every provider's current terms were verified.
