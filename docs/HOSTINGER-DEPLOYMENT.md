# CoffeeCODEHub 3.22 — deployment and worker setup

This guide describes the source release and the steps for deploying it. It does not claim that an account, domain, database or provider is already verified. Preserve the current database, Google connection and private configuration when upgrading.

## 1. Select a supported runtime

CoffeeCODEHub has two applications: the Next.js frontend and Express backend. They need separate Node application deployments or a VPS running both. Select Node 22.16 or newer within 22.x, or Node 24.x, matching the project's readiness checks.

Hostinger's managed web/cloud Node hosting does not support always-running background workers; scheduled jobs are the appropriate execution path. Use a VPS when a persistent worker and immediate queue processing are required. [Hostinger Node.js limits](https://www.hostinger.com/support/hostinger-node-js-limits-for-web-and-cloud-plans/), checked 29 November 2026.

| Application | Project directory | Install | Build | Start |
| --- | --- | --- | --- | --- |
| Backend API | `backend` | `npm ci` | No compilation required | `npm start` |
| Frontend | `frontend` | `npm ci --include=dev` | `npm run build` | `npm start` |

For the separately built Hostinger upload archives, choose the **archive root** for each application instead. The API archive keeps `backend/` and `knowledge/` together, with its root start script pointing to `backend/server.js`; its worker path therefore includes `backend/scripts/`. The frontend archive has `package.json` at its root. Do not move only `backend/` out of the API archive, because the public knowledge files must retain their relative paths.

Use the existing package lockfiles. The host supplies the public port; do not replace it with a hard-coded port. MongoDB remains external or separately managed. The source release does not migrate the project to MySQL.

## 2. Preserve the current installation

Keep these outside the release archive and outside Git:

- Existing `backend/.env` and `frontend/.env.local`, or their equivalents in the hosting environment.
- MongoDB contents and a recoverable database backup.
- Existing persistent uploads, or the working Cloudinary configuration.
- The stable `CCH_AUTOPILOT_ENCRYPTION_KEY` and `OUTBOX_ENCRYPTION_KEY`; changing these can prevent existing encrypted records from decrypting.

Install the release in a separate directory first. Merge configuration keys; do not overwrite working credentials with `.env.example`. Restart the application after changing backend variables. Frontend `NEXT_PUBLIC_*` variables are part of its build and require rebuilding when changed.

Keep `SEED_DEFAULTS=false` and `ADMIN_SYNC_PASSWORD=false` for an existing installation so the upgrade does not re-seed defaults or synchronize the admin password from setup values.

Do not upload `node_modules`, `.next`, private environment files, local backup directories or verification reports containing customer data.

## 3. Configure the website and AI

Use the actual frontend and API HTTPS origins. The following are shapes, not instructions to create an unverified domain:

```dotenv
NODE_ENV=production
FRONTEND_URL=https://www.coffeecodehub.com
SITE_URL=https://www.coffeecodehub.com
CLIENT_URL=https://www.coffeecodehub.com,https://coffeecodehub.com
API_PUBLIC_URL=https://api.coffeecodehub.com
SUPPORT_WEBSITE_ONLY=true
SUPPORT_AI_PROVIDER=groq
SUPPORT_MULTILINGUAL=true
SUPPORT_REPLY_LANGUAGE=auto
GROQ_MODEL=qwen/qwen3.8-27b
```

Set `GROQ_API_KEY` privately in the backend environment. Use the model already confirmed for the account; the diagnostic checks configuration separately from model access. Keep `MONGO_URI`, `JWT_SECRET`, admin credentials, storage credentials and revalidation secret from the existing deployment. `deploy/Hostinger-API.env.example` uses this Groq profile with a blank key. The source `backend/.env.example` keeps `SUPPORT_AI_PROVIDER=knowledge` so a fresh installation works without an inference key; change that value to `groq` only when its private key is configured. Merge these settings into the existing environment rather than replacing its credentials.

Frontend build configuration:

```dotenv
NEXT_PUBLIC_API_URL=https://api.coffeecodehub.com/api
NEXT_PUBLIC_SITE_URL=https://www.coffeecodehub.com
API_INTERNAL_URL=https://api.coffeecodehub.com/api
```

If live CMS revalidation is used, backend and frontend need the same private `REVALIDATE_SECRET`. Provider keys, Google client secrets and token-vault keys must never have a `NEXT_PUBLIC_` prefix.

Keep sales in simulation while bringing the website online:

```dotenv
CCH_AUTOPILOT_MODE=simulation
CCH_AUTOPILOT_ALLOW_SEND=false
CCH_DISABLE_OUTBOUND_NOTIFICATIONS=true
CCH_AUTOPILOT_WORKER=off
```

This disables outgoing notifications and live sales transport. It does not disable the website chatbot or erase saved conversations. An existing conversation handed to a human remains under human control until handed back from the admin inbox.

## 4. Managed Hostinger: schedule bounded work

Set:

```dotenv
CCH_BACKGROUND_WORKER=cron
OWNER_NOTIFY_WORKER=cron
EMAIL_OUTBOX_WORKER=cron
```

Schedule the backend's **single `scripts/managed-jobs.js` entry point** using the host Cron Jobs tool. Do not also schedule its individual notification/support jobs. One pass selects only the jobs enabled by the environment, and their own database leases and delivery policies still apply.

```text
/opt/alt/alt-nodejs22/root/bin/node --env-file=/home/USER/domains/API_DOMAIN/hbuilds/config/.env /home/USER/domains/API_DOMAIN/hbuilds/current/nodejs/scripts/managed-jobs.js
```

That example assumes the deployed application root is the source `backend` directory. For the **API upload archive**, use `nodejs/backend/scripts/managed-jobs.js` as the final part of the script path instead.

Replace `USER` and `API_DOMAIN` using the paths shown in the actual deployment. Hostinger cron does not inherit application variables, so the `--env-file` argument matters. The schedule uses UTC; commands have a 255-character limit and jobs stop after 30 minutes. Use a supported schedule and inspect its output. [Hostinger Node.js cron instructions](https://www.hostinger.com/support/how-to-run-cron-jobs-for-node-js-websites-at-hostinger/), checked 29 November 2026.

A once-per-minute schedule is a project starting point if the hosting plan permits it. Queue delay follows the real schedule; setting a variable to `cron` does not create a schedule. Measure backlog and provider limits before increasing throughput. `npm run jobs:once` is the equivalent bounded command from the complete project root.

The command-center mission worker uses the same `CCH_BACKGROUND_WORKER` setting. With `CCH_RESEARCH_ENABLED` enabled, `jobs:once` processes mission orchestration before the research queue. The optional `npm run sales:missions` command is for a bounded manual mission pass; do not add a duplicate schedule for it. It uses the configured database and can create research jobs or enroll already eligible contacts under their approved policy, so it is an operational command, not an offline test. Research can operate while email remains in simulation/off. Unavailable public discovery cannot produce verified live leads, and research never grants send rights.

## 5. VPS: persistent processes

Use a process supervisor such as the existing PM2 example only on a host that supports it. Configure:

```dotenv
CCH_BACKGROUND_WORKER=in-process
OWNER_NOTIFY_WORKER=in-process
EMAIL_OUTBOX_WORKER=in-process
```

Use one supervisor-managed backend instance initially, with restart logs and database monitoring. Do not run both in-process processing and a duplicate cron schedule. Preserve upload volumes across deployments and take backups. Place TLS/reverse proxy routing in front of the frontend and API; keep database and local model ports private.

## 6. Google connection and live sales activation

The saved Google account belongs to the current MongoDB database and its stable encryption key. Uploading new source alone should not require reconnecting it. A changed public API origin does require a matching Google redirect configuration:

```dotenv
CCH_PUBLIC_API_URL=https://api.coffeecodehub.com
CCH_GOOGLE_REDIRECT_URI=https://api.coffeecodehub.com/api/sales-agent/oauth/callback
```

Preserve `CCH_GOOGLE_CLIENT_ID`, `CCH_GOOGLE_CLIENT_SECRET` and `CCH_AUTOPILOT_ENCRYPTION_KEY` as backend secrets. Review the connected account, granted permissions, real sender identity, mailbox, postal address, meeting timezone and campaign policy before enabling live operations.

After an explicitly authorized owned-account staging test, live processing requires these deliberate changes:

```dotenv
CCH_AUTOPILOT_MODE=live
CCH_AUTOPILOT_ALLOW_SEND=true
CCH_DISABLE_OUTBOUND_NOTIFICATIONS=false
CCH_AUTOPILOT_WORKER=cron
```

Use `in-process` for the last value on a persistent VPS. These flags alone do not approve contacts or campaigns; stored policy approvals, recipient eligibility, limits, opt-outs and account checks still apply. An address found on a public website does not automatically establish permission to contact it.

Because `CCH_DISABLE_OUTBOUND_NOTIFICATIONS=false` also enables configured owner/hiring notifications, inspect pending queues before changing it. Do not run live setup against the production inbox as an unreviewed test.

## 7. Verification order

From the complete project root, after dependencies are installed:

```powershell
npm run check
npm test
npm run build
npm run ai:check
npm run sales:simulate
npm run deploy:check -- --config-only
```

For the focused mission integration check, start a dedicated local MongoDB test server, then run from the complete project root:

```powershell
$env:CCH_TEST_MONGO_URI = "mongodb://127.0.0.1:27017/"
npm run test:integration:missions
```

Use the port of that test server. The runner accepts only a loopback origin without credentials, a database name or query parameters. It creates and removes a separate randomly named test database, using fixture providers with no real mail, calendar or public-business requests. It does not install or start MongoDB for you. If the local test server is unavailable, record the check as blocked instead of assuming it passed. `npm run sales:missions` is the real bounded worker command and should not be substituted for this fixture test.

`ai:check` reads configuration and current bundled public knowledge, with no provider request. `ai:diagnose` explicitly performs a synthetic provider-backed reply and may use the account's inference quota:

```powershell
npm run ai:diagnose
```

A fallback is useful, but does not count as verified model inference. A standalone diagnostic without a database connection uses bundled public knowledge; the running API loads published CMS content through the normal source loader.

For deployment checks against the intended database:

```powershell
npm run deploy:check
npm run sales:check
```

The readiness commands perform configuration/database inspection; they do not send email, book meetings, verify DNS, prove a host cron schedule exists, or certify Google tokens remotely. Website launch can proceed with sales simulation/off when website checks and staging behavior pass.

On staging, confirm HTTPS/API health, login, forms, public content, customer-language replies, human takeover/hand-back and the worker log. For authorized live sales acceptance, use an owned mailbox, owned recipient and test calendar to verify: first email, reply ingestion, truthful response, explicit meeting request, available-slot selection, one confirmed event and invitation, and opt-out suppression. Also inspect uncertain-send handling and failure/backoff behavior.

The source can be ready for deployment while these account-specific tests remain pending. Record which checks actually ran in the release report.
