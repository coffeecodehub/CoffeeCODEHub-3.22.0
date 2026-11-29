# CoffeeCODEHub V3.7 — requirement-by-requirement audit

**Input:** CoffeeCODEHub-V3.6-Updated(2).zip (249 files). **Date:** 30 October 2026.

**Scope:** Inspect the actual uploaded source, integrate the approved logo, correct the agent destination, and verify the requested features without redesigning the site. The uploaded ZIP was safely extracted; the original archive was not modified. Findings are source/test findings, not claims about your live deployment.

## Latest decisions take precedence

The later instructions override the older ones: use the approved name-only logo; no AI inquiry inbox in admin; quiz opens immediately after application submission rather than waiting for manual email; preserve complete team photos rather than crop them; remove the large Instagram/LinkedIn profile cards. Existing admin recruitment, certificate/card and normal contact/service-lead features remain.

**Status vocabulary:** “Implemented / checked” means the code is present and was reviewed or covered by the stated test. “Configuration required” means real credentials/data/provider setup are still needed. “Not verified” means the execution was not completed here. None of these labels means the live website was deployed by this task.

## Requirements matrix

| # | Requirement | Current implementation and evidence | Status / limitation |
|---|---|---|---|
| 1 | Do not change the existing UI/layout | Main public pages, global CSS, Navbar/Footer, hero background and gallery files match input SHA256 values; `UI-PRESERVATION.json`. | Preserved. Intentional exceptions: logo asset; assistant status/privacy copy; removal of unwanted admin tab. No full-site screenshot-diff/hydration claim. |
| 2 | Use the approved logo, not another concept | Exact original PNG retained with recorded hash; approved lettering resized/padded into the existing logo aspect. `src/lib/brand.js`, public/backend assets. | Implemented; original bytes verified. PNG, not editable vector. |
| 3 | Same branding across site/admin/documents | Shared versioned PNG, legacy-path resolution, settings brand-version migration, favicon/social image, certificate/card/stamp defaults. | Implemented; sample certificate and card-front PNGs rendered. Original gold/navy certificate art retained. Explicit future custom uploads remain possible. |
| 4 | Agent collects all relevant details | Eleven validated fields, English/Roman Urdu questions, multi-field AI extraction, editable final confirmation. `intakeService.js`, ProjectAssistant. | Implemented; guided and mocked-AI tests pass. Actual AI key/model required for real AI mode. |
| 5 | Details automatically reach 0311 4909975 | Confirmed submit directly calls Meta template sender with server-selected 923114909975; all fields mapped into seven body parameters. | Code implemented; automatic real sending requires eligible sender/token/version/approved template and actual phone test. |
| 6 | NOT the admin panel | No assistant Lead creation/admin inbox/admin retry route/WhatsApp outbox. Existing historical assistant rows excluded from lead queries and dashboard. | Corrected. Historical DB records are not destructively deleted. Temporary private draft/receipt storage is disclosed. |
| 7 | Truthful delivery and failure handling | Acceptance is separate from delivered/read; signed webhooks, same-session duplicate protection, attempt-specific retry correlation, no blind timeout/5xx retry. | Route/service and signature tests pass with fake database/provider. Live webhook subscription unverified. |
| 8 | Replace irrelevant homepage clothing image | Existing digital-studio illustration and heroImage fallback. | Retained/source checked; no new hero redesign. |
| 9 | Stop Product design/Clean engineering vibration | Existing stationary badge CSS/component retained. | Source checked; no continuous badge animation added. |
| 10 | Convert to Next.js | Uploaded project already uses Next.js App Router, React frontend and separate Express API. | No unnecessary conversion. Full production build not completed here. |
| 11 | Loading/performance improvements | Initial server data, bounded requests, caching/revalidation, optimized fallback media, lazy assistant; no new whole-page loading blocker. | Existing code retained. No Lighthouse/live latency measurement or millisecond guarantee. |
| 12 | SEO | Server metadata, canonicals, Open Graph, JSON-LD, sitemap and robots rules. | Source checked. Real domain/indexing/production rendering still need staging verification; no rank guarantee. |
| 13 | Fourth homepage metric | End-to-End / Project Support default is added when fewer than four stats exist. | Retained/source checked. No invented client/project totals. |
| 14 | All reviews on review page | Public API returns all approved reviews unless a limit is explicitly supplied; review page uses full public list. | Retained/source checked. Does not expose unpublished/private moderation records. Actual live database not queried. |
| 15 | Blue review form/action with white button text | Existing blue form styles and explicit white text retained. | Source/architecture checks pass. |
| 16 | Contact page blue/white action | Existing main contact action uses blue background and white text. | Retained/tested source contract. |
| 17 | Professional, shared service icons | Shared ServiceIcon mapping/selector used by services and admin. | Retained/source checked; subjective visual approval is not inferred. |
| 18 | More professional About content | Story, mission, scope, four process steps, handover and FAQs; defaults merge missing/empty fields; About & Media editor. | Retained/tests pass. Existing custom text remains editable. |
| 19 | Separate Certificate admin area | Dedicated manager, settings, uploads, preview, issue, download, email/re-send and revoke controls. | Code/eligibility tests checked. Real issuance/database/email/PDF end-to-end remains unverified. |
| 20 | Separate editable Employee Cards area | Details, portrait upload/crop/original, front/back preview, PNG and two-page PDF paths. | Code checked; real front PNG rendered. Back QR/PDF serialization/scanning not run without dependencies. |
| 21 | Image uploads everywhere relevant, not URL only | Shared uploader in team, documents, services/projects/blog/site/media editors; binary validation, normalization, upload progress/error handling and save guard. | Real image processing tests pass. Live Cloudinary/persistent storage/admin save still needs configuration/testing. |
| 22 | Flexible image cropping, not mandatory team crop | Cropper and upload-original remain; team upload explicitly disables forced crop. | Retained/tests pass. Previously saved cropped photos need original re-upload. |
| 23 | Required joining information | Existing validated application form and server validation; applicant privacy/access token protection. | Source/domain tests checked. Actual database submission not run. |
| 24 | Quiz opens immediately after submit | Backend selects/snapshots template and returns quiz with successful application; joining modal renders CandidateQuiz immediately. | Retained/tests pass; not blocked on sending email. |
| 25 | Default and admin-editable relevant quizzes | Six category defaults, editable questions/options/answers/instructions; assigned attempt keeps its own snapshot. | Retained/domain tests pass. Admin saves require live database. |
| 26 | Server scoring and admin review | Submission scored against saved questions; repeated submission/state conflicts guarded; review precedes certificate eligibility. | Retained/route-policy tests pass. |
| 27 | Admin-generated emailed certificate | Reviewed/approved eligible applications can receive issued certificate; provider acceptance/error states and explicit resend. | Source and policy checked; SMTP/Resend + real PDF generation/inbox test required. No certificate was actually issued here. |
| 28 | Return later to application/certificate | Portal navigation and Team/Footer Apply for certificate links; session access, optional remember 30 days, private link, single-use email recovery. | Retained/browser-storage/domain tests pass. Recovery depends on real email configuration. |
| 29 | Apply for certificate/request status | Explicit request after submitted/reviewed quiz; pending/approved/issued/rejected/revoked states and issued download link. | Retained/source/domain tests pass. Not automatic approval. |
| 30 | Standard compact CEO and team cards | Same grid/card classes for all groups; responsive widths max about 290–300px in checked fixture. | Native CSS fixture passed five widths. Full Next page not hydrated here. |
| 31 | Photos must not be cropped by display | Final .team-member-photo img rule uses contain. | Computed browser style verified. Missing pixels in already-cropped stored files cannot be restored. |
| 32 | Role-filter pills | Existing Team role buttons/pills retained. | Source checked; no dropdown redesign introduced. |
| 33 | Homepage background video keeps playing | Existing muted autoplay/loop/playsInline, MP4/WebM fallback, Play/Pause/Retry and visibility handling retained. | Actual two media files advanced and looped in isolated Chromium. OS/browser restrictions and reduced-motion still apply. |
| 34 | Remove large Instagram/LinkedIn cards | Profile-link cards absent; empty MediaShowcase returns null. | Retained/tests pass. Normal configurable footer social links were not globally deleted. |
| 35 | Put actual social videos on About/Services | Original-file video upload, cover/description/placement and supported post embeds remain. | Feature exists; actual requested social clips were not supplied/imported. No unrelated footage substituted. |
| 36 | Back buttons across pages | Shared history-aware Back control on public banners, standalone pages, portal, certificate, admin login and sections. | Source coverage tests pass. |
| 37 | Start a project instead of Get a quote | Navbar label retained. | Source test passes. |
| 38 | Creative but restrained animation | Existing reveal/hover transitions and reduced-motion rules retained; no vibrating badges. | Source checked; no new page-animation redesign. |
| 39 | Admin 401/login issue | Auth retained; environment loader, doctor and explicit reset-admin tools exist. | Actual error cause cannot be established without the user's database/env; live login not verified. |

## What is still required before calling the deployment complete

1. Install dependencies and complete `npm run build` on a networked local/staging system. This environment had no installed Next executable and npm DNS resolution failed.
2. Configure and actually test MongoDB/admin login, persistent image storage and uploads, AI provider access, approved WhatsApp template/sender/webhooks, and SMTP/Resend.
3. Test the complete application → instant quiz → leave/return → recover → request → review/issue → PDF/email/download journey. Code/unit tests do not replace this integration check.
4. Re-upload originals for previously cropped portraits. Populate the media gallery with original social clips only if still required; the unwanted profile-link cards stay removed.
5. Verify real site URLs, cache invalidation, headers, responsive hydrated pages and browser autoplay behavior on actual target devices. No deployment or search-engine ranking verification occurred in this task.

## Evidence

- `test-results-v37.txt`: 123 backend + 45 frontend, all pass, none skipped. Mocks are labelled in test source.
- `source-check-v37.txt`: 17 critical files, 89 source files, 214 local imports, Windows casing checks.
- `syntax-checks-v37.json`: 167 syntax-parsed files, no syntax errors; not a full type/build check.
- `browser-checks-v37.json`: isolated native CSS/asset checks at five widths plus actual MP4/WebM playback/loop.
- `UI-PRESERVATION.json`: exact input/current hashes for 12 public layout/style/component files.
- `production-build-v37.txt`, `registry-check-v37.txt`: exact failed build/registry output, not hidden.
- `CHANGED-FILES.json`: added/modified/deleted file inventory against the uploaded archive.

The original approved-logo SHA256 is `a72f926950a89bc6e0fba7d0b151b1d7e2734042acbb47cf2ad595a4bdb36226`. Asset and renderer tests confirm shared logo bytes; output PNGs were visually inspected. A sample render is not an issued certificate.
