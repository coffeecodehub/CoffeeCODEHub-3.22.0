# CoffeeCODEHub — Requested Changes (2026-11-03)

This release is based on the uploaded `ab tk ki final - 31OCT.zip` project. Changes are intentionally limited to the requested application/certificate controls, team cards, employee-card reliability, blog read time, and AI-agent setup documentation.

## Admin feature controls

Open **Admin → Settings → Application & Certificate Availability**.

- **Certificate portal / request option** controls whether the public Team certificate/application button and certificate-request controls are shown.
- **Application assessment / quiz** controls whether a candidate can start/submit the role quiz in the private application portal.
- Both controls default to OFF unless explicitly enabled by an administrator.

## Candidate flow

1. Visitor opens **Join our team** and submits profile information.
2. The join modal saves the profile only. It does not display or submit a quiz.
3. The applicant opens the private application portal using the private access link.
4. If the administrator has enabled **Application assessment / quiz**, the portal creates/opens the appropriate role quiz.
5. After an assessment is submitted/reviewed, certificate request controls are visible only while **Certificate portal / request option** is enabled.

## Team page

- Team photos use `object-fit: contain` so the entire uploaded portrait remains visible rather than being cropped at the sides.
- Team member bio text is always visible; the old clickable “About …” disclosure is removed.

## Employee cards

When an employee-card photo is saved, the backend creates a normalized image snapshot and stores it with the card. PNG/PDF downloads use that snapshot first. Existing legacy cards generate a snapshot the first time they are downloaded. If the source photo cannot be prepared, the API returns an explicit error instead of silently producing a card with a missing photo.

## Blog read time

The Admin blog editor includes a **Read time** field (for example `5 min read`). It is stored on each blog record and limited to 40 characters.

## AI agent

The conversational agent remains a server-side integration. It answers relevant CoffeeCODEHub/service/project questions and can collect the structured inquiry fields for direct WhatsApp follow-up. API keys are never placed in the frontend.

See `docs/AI-AGENT-API-SETUP-ROMAN-URDU.md` for complete configuration.

## Validation

- Backend automated tests: 148/148 pass.
- Frontend project check: pass (critical files, source files, local imports, Windows casing).
- Frontend automated tests: 69/69 pass.
- Full Next.js production build was not completed in the execution environment because the Next.js dependency was unavailable there. Run `npm run setup` followed by `npm run build` on the deployment machine before production release.
