# CoffeeCODEHub AI Sales readiness audit - 3.21.0

Audit date: 25 November 2026. Source: the supplied CoffeeCODEHub 3.20.0 full-project archive and Sellbird setup-kit PDF. Updated release: 3.21.0.

## Decision

The native CoffeeCODEHub sales agent was already substantially implemented in the uploaded source. It was beyond the old read-only Sellbird bridge, but several conversation, queue, retry and scheduling bugs prevented an honest claim of reliable completion. Those identified defects have now been corrected and regression-tested.

**The source and both Hostinger upload packages passed the local verification described below. Actual production deployment, provider consent and live delivery are pending the owner's account configuration.** No real customer email, WhatsApp message or Calendar invitation was sent. No production database or hosting account was changed.

## What the native agent does

| Capability | Current implementation and verified scope |
| --- | --- |
| Website customer assistant | Published services, FAQs, About, portfolio, blog and team projections; source-grounded answers and unknown-fact handling. Private leads, applicant records and secrets are excluded. |
| Website training | Fitted TF-IDF source retrieval and existing intent classifiers. Optional Ollama source selection. No new general-purpose LLM weights were trained. |
| Contact capture | Email, phone and consent before chat; linked Lead in MongoDB. |
| Conversation storage | Hashed conversation token, durable messages/jobs, idempotent visitor IDs, SSE plus polling, restored browser session/history. |
| Human assistance | Visitor requests, admin takeover, durable human replies and return to AI. Queued work is rechecked when control changes. |
| Meeting requests in website chat | Saved for team review, or a configured supported appointment-page link. It does not invent an automatic Calendar confirmation. |
| Prospect research | Bounded OpenStreetMap discovery plus imported public website URLs; robots-aware public HTML research and recorded evidence. |
| Drafts and campaigns | Evidence-based drafts, edit revisions, approved first-message snapshots and one conversation per company. |
| Gmail sales workflow | Dedicated Google OAuth account, encrypted refresh token, policy/campaign gates, caps, send spacing, grounded inbound replies, follow-ups and opt-out suppression. |
| Google Calendar | Working-hour/free-busy slot offers; explicit BOOK A/B/C acceptance; recheck before insertion; deterministic event identity and reconciliation. |
| Admin controls | All 11 native workspace tabs navigable without Sellbird; real backend contracts for sync, training, tests, drafts, campaign/contact workflow and human replies. |
| Notifications | Current product behavior is one email after the first visitor message of a chat. Other contact/service/owner events retain separate email/WhatsApp queues. |
| Deployment | Separate Next.js frontend and Express API packages; managed cron runner; mode-aware read-only deployment checks. |

## Concrete defects corrected

1. Returning a sales thread to AI previously changed only its mode, leaving cancelled automatic messages stuck. Resume now restores eligible unsent work, checks the mailbox, honors opt-outs/human answers and refreshes expired slot offers.
2. Intro preparation spread a hydrated Mongoose document and could lose its `_id`. Explicit queue identifiers fix the real-database failure that the old in-memory fixtures missed.
3. Minimum send spacing reset at team-local midnight. Existing current/prior daily usage records now maintain the configured gap across midnight.
4. Queued follow-ups could still dispatch after the owner reduced the follow-up allowance. Dispatch now checks the current limit and cancels disallowed output.
5. Discovery scheduled a new day before enqueue succeeded and could replace unconsumed jobs. In-flight work stays attached, completed results are consumed, and throttled/failed enqueue gets bounded retry scheduling.
6. Shared admin reply state could carry one recipient's draft into another conversation. Both inboxes now keep drafts per recipient and clear old details while loading.
7. A slow earlier sales-thread fetch could overwrite a newer selection. Sequence and recipient guards reject stale results.
8. A response-loss retry could create a second human reply. Both clients retain stable request IDs; website support persists a conversation-scoped unique key and returns the original message for identical retries. Different text with the same key returns 409.
9. Unsaved displayed sales rules could activate the previously saved policy. Edited rules now require saving; previous activation confirmation is cleared.
10. Emergency Pause was unavailable while another action was pending. It stays usable during an in-flight sales cycle. Already transmitted provider requests cannot be recalled.
11. Draft-editor responses could update a different newly selected draft. Saving locks selection/editing and updates only the matching draft.
12. Deleted/expired chat sessions left the visitor stuck. 401/404/410 now return to the existing start form, while temporary server errors keep valid session access for retry.
13. Common greetings, thanks and project-start questions fell through or selected unrelated SEO content. Bounded social responses and published discovery content now address those cases.
14. Team/sales human requests were missed, and specific hours/certification/refund questions could use irrelevant excerpts. Handoff recognition and evidence matching now cover those cases; missing facts stay unconfirmed. Payment-integration questions retrieve the published payment/checkout evidence.
15. Exhausted answer jobs gave no durable visitor explanation or team flag. They now save one visible notice and handoff flag without leaking error internals or repeating the notice.
16. Stale owner-notification delivery leases could be resent after an accepted-but-unsaved transmission. They now become ambiguous and require receipt review. Meta/Twilio timeouts and accepted responses without IDs are also uncertain.
17. SMTP/Resend unknown outcomes were ordinary retry errors. Transport now distinguishes definitive rejection from uncertain acceptance, preserves provider receipts, bounds the request and avoids printing raw provider secrets.
18. Assessment/recovery outbox retries had the same ambiguity problem. Abandoned sends, unknown outcomes and post-acceptance receipt persistence failures are held as ambiguous; definite rejections retain bounded retries. Existing applicant status remains compatible with a clear uncertainty message.
19. The old setup checker could print failed booleans and still exit 0; it expected both safe locks and Google in the wrong modes. The replacement has pass/warn/fail, required checks, nonzero failure exits, mode-aware requirements and explicit unverified live-provider/scheduler status. Database checks use raw reads with auto-create/indexing disabled.

## Verification evidence

| Gate | Observed result | Scope |
| --- | --- | --- |
| Backend tests | 662/662 pass | Behavioral, source/security regression, real loopback transport/HTTP and fixture tests; not all are live end-to-end tests. |
| Frontend tests | 188/188 pass | Existing and new behavior/source regressions. |
| Total standard suite | 850/850 pass; 0 failed, 0 skipped | Original baseline was 776 tests. Passing baseline tests alone did not reveal the defects above. |
| Real Mongo sales integration | 11/11 pass | MongoDB 7.0.24, actual Mongoose models/indexes, independent-worker concurrency, retry/booking/opt-out; fictional Google providers. |
| Real website/API integration | 29/29 pass | Express, actual MongoDB, contact/chat persistence, handoff, native drafts/campaigns, training, cron, API restart and readiness checks. |
| Full production browser | 24/24 pass | Real Chromium + built Next.js + actual Express/Mongo; no API mocks. Desktop/mobile pages, admin login, 11 tabs, training, simulation and visitor/admin conversations. |
| Focused React browser regressions | 10/10 pass | Real Chromium with isolated mocked APIs for deliberate race/network-loss conditions. |
| Production frontend build | Pass | Next.js 15.5.29, 17 static pages, source/import/casing check. |
| Dependency audits | 0 reported vulnerabilities in both lockfiles | npm registry audit response at audit time; not a proof of zero unknown vulnerabilities. |
| Bundled service media check | 17/17 pass | MP4 signature/size and poster availability. Six active clips additionally returned actual 200/206 responses and correct player attributes in browser. |
| Full video decoding | 34/34 bundled MP4 files decoded without errors | Local FFmpeg decode of each complete file, including retained alternate media. |
| Upload packages | Both pass independent extraction/install/runtime gates | API-only package passed the same 29 HTTP/Mongo checks without a frontend directory; frontend package installed/built independently. |
| Preserved public assets | 166 protected files unchanged | Public assets, route files, CSS, approved imagery/certificate assets compared byte-for-byte against supplied ZIP. |

Repeated runs and packaged-API checks overlap; their counts must not be added together as independent coverage. The full browser runner's wrapper is an extra integration orchestration check, not a second count of the 24 browser scenarios. Exact evidence is in `docs/validation-v321/` and `RELEASE-RESULTS.md`.

In one isolated local browser sample a website answer became visible in 237 ms; the concurrent HTTP retry test acknowledged in 43 ms. These are local observed samples, not production latency promises or load benchmarks. No broad production load/capacity certification was attempted.

## Boundaries compared with the supplied Sellbird guide

The PDF describes a broader separate outreach product. This release uses CoffeeCODEHub's native Node/Mongo application, not a bundled Sellbird installation. The optional Sellbird panel remains a connector/review surface.

- Native discovery is currently a bounded 5 km central-area sample in six supported cities (London, Birmingham, New York, Austin, Riyadh, Jeddah) and five industries (salons, travel agencies, restaurants, hotels, dentists). Imported public website URLs provide a separate input path. It is not an unrestricted global prospecting service.
- Public contacts are recorded with source evidence as unverified. Automatic third-party email-deliverability verification, guessed contact enrichment and decision-maker identification are not implemented as verified native capabilities. The current workflow requires actual owner-reviewed verification/permission before enrollment.
- Native automatic sales transport supports one Gmail/Google Workspace account and Google Calendar. SMTP/Resend handle site notifications, not the autonomous Gmail inbox loop. Microsoft 365 sales automation is not implemented here.
- Drafts use deterministic evidence templates and approved facts. Published source retrieval is fitted; no new generative LLM was trained or silently downloaded.
- Default chat answers remain simple English. Auto-language mode localizes dialogue, but source excerpts can stay in their original language.
- No claim is made that the code automatically establishes buying intent, mailbox delivery, a valid business claim, or guaranteed lead conversion.

These are explicit product scope limits, not hidden successful test claims. No features from the PDF were claimed merely because they appear in the reference.

## Hostinger deployment decision

The code can now proceed to account-specific staging/deployment. Select a plan that supports two Node apps and use Node 24. Deploy API ZIP first, configure existing Mongo/auth/media settings, then deploy frontend with the correct build-time API URL. On managed web/cloud hosting use the supplied bounded cron job, not an assumed permanent background bot. Native website knowledge mode requires no paid model key and does not require Ollama on the managed host.

The tested upload ZIP bytes are recorded in `docs/validation-v321/packages-results.json`. `deploy/Hostinger-API.env.example`, `deploy/Hostinger-Frontend.env.example` and `START-HERE.md` contain deployment settings and PowerShell/Hostinger commands.

**Required live proof still outstanding:** actual production Mongo access; hosting/DNS/HTTPS; retained persistent uploads; correct public CORS/OAuth origins; connected Google consent/scopes and valid account tokens; actual owned inbox email/Calendar invitation; SMTP/Resend receipt; enabled WhatsApp template/receipt; scheduled Hostinger cron runs. Those cannot be verified from a ZIP without the owner's connected accounts/configuration.

Read-only `npm run deploy:check` and `npm run sales:check` report missing required setup honestly. A configuration-only pass does not mean the provider is reachable or a cron schedule exists. Sending remains locked until the deployment operator intentionally configures and activates it.

## Reference sources

- Supplied CoffeeCODEHub-3.20.0-Complete(1).zip: actual source/lockfiles/assets and previous requirements.
- Supplied Sellbird_Setup_Kit_snnubbo (1).pdf: pipeline comparison, especially pages 2 and 8.
- Official upstream reference, read 25 November 2026: https://github.com/ethanplusai/sellbird
- Official Hostinger app/ZIP support: https://www.hostinger.com/support/how-to-deploy-a-nodejs-website-in-hostinger/
- Official Hostinger process/request/background limits: https://www.hostinger.com/support/hostinger-node-js-limits-for-web-and-cloud-plans/
- Official Hostinger Node cron environment/schedule: https://www.hostinger.com/support/how-to-run-cron-jobs-for-node-js-websites-at-hostinger/
- Official Hostinger Node versions: https://www.hostinger.com/support/how-to-select-the-node-js-version-for-your-application/
