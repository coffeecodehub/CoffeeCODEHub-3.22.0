> **Phase 2 update:** Pehle `START-HERE-PHASE2.md` parhein. Neeche Phase 1 ki historical restricted-connector instructions hain.

# START HERE — CoffeeCODEHub AI Sales Phase 1

This is the full original website plus a **new private AI Sales review connector** in the admin. It is NOT the completed autonomous lead-generation system.

Open `docs/AI-SALES-PHASE1.md` for setup, exact scope, security boundaries, validation results and remaining work.

- The connector is disabled by default.
- Sellbird runs separately and is not bundled.
- This admin can review upstream data and explicitly request emergency pause. It cannot train, discover, approve, send, resume or enable autopilot.
- No original public UI, CSS or video was changed. Only three original integration files were edited.
- Full production build and real Sellbird/browser/database testing remain unverified. Use a separate development copy and a test database.
- Never share the Sellbird agent token or put it in frontend environment variables.

Test the new connector from the project root:

```powershell
node --test backend/tests/sales-bridge.test.cjs frontend/tests/ai-sales.test.mjs
```

54 targeted checks passed in the authoring environment. No email was sent and no model was trained.
