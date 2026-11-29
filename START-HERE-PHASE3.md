# CoffeeCODEHub Phase 3 — start here

New folder, same website design. Do not overwrite the last working copy or connect the live database for testing.

## 1. See the complete workflow immediately

Open the inner `CoffeeCODEHub-V3.16` directory in PowerShell:

```powershell
npm run sales:simulate
```

No credentials, no real emails, no database. Expected: `passed: true`. Six simulated steps show outreach → website answer → real-logic slot choices → simulated booking → duplicate check → opt-out. This is a real execution of the workflow against fictional providers, not live Google delivery.

## 2. Open the actual admin

Use the test `.env` settings in `docs/AI-SALES-PHASE3.md`, with `CCH_AUTOPILOT_MODE=simulation`, `CCH_AUTOPILOT_ALLOW_SEND=false`, `CCH_AUTOPILOT_WORKER=off`, and `CCH_DISABLE_OUTBOUND_NOTIFICATIONS=true`.

```powershell
npm run setup
npm run test:phase3
npm run check
npm run dev:backend
```

In another terminal:

```powershell
npm run dev:frontend
```

Admin → AI Sales → **Auto sales → Try the full flow → Run complete simulation**.

## 3. Train the website assistant

Admin → AI Sales → **Website AI → Sync website knowledge → Train website retrieval model → Test answer**.

This fits a source retrieval model on your current approved CMS content, not a new generative LLM. A model fitted to the bundled public catalog is included. No private client records are training sources. Test the public site's existing support chat too.

## 4. Enable real operation only after staging validation

Connect your own dedicated Google mailbox/calendar, provide permission/verification evidence for an owned test recipient, configure genuine business details, and follow the full guide's live setup gates. Real controlled sending is implemented; it is not switched on automatically by this ZIP.

The full build and live Google integration were not verified in the build container because npm registry DNS failed. Before deployment run full tests, build, audit and an owned-account conversation/booking/opt-out test. See `PHASE3-VALIDATION.json` for exact results.

Full setup: **docs/AI-SALES-PHASE3.md**.
