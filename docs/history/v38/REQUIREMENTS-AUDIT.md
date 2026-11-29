# V3.8 requirements audit

Latest user upload: CoffeeCODEHub-V3.6-Updated(4).zip. Retained V3.7 corrections were merged to avoid regressing the approved artwork and direct-to-WhatsApp architecture. “Implemented” means code/asset work exists; it does not mean your live credentials or full deployment have been verified.

| Requirement | Status and implementation | Remaining boundary |
|---|---|---|
| Approved image logo unchanged | Implemented; existing V3.7 raster assets/hash retained in frontend/backend | Old issued-document snapshots intentionally stay unchanged |
| No major UI redesign | Existing routes/navigation/card structure/theme retained; targeted hero/media/chat/team styling changed | Full Next.js render needs staging |
| Responsive continuously playing home video, no Pause | Implemented in HeroBackground; autoPlay/loop/muted/playsInline, readiness/interaction/return retries; original dual formats | Browser/OS restrictions can block/suspend playback |
| Hero showcase text overlap | Image and copy separated in normal flow; badges reserved space | Isolated six-width checks passed, not whole-site E2E |
| About and Services videos | Three actual local 8-second illustrative clips, posters, editable placement and default controls | These are animated bundled images, not imported Instagram/LinkedIn/client footage |
| About and Services animation | Existing reveals plus subtle service-themed effects and gallery playback | Decorative reduced-motion preference respected |
| Conversational agent | Configured Responses API Q&A + validated multi-field extraction; bounded history/public knowledge | Real provider key/model required; fallback is limited FAQ/guided mode |
| Requested support icon | Generated headset avatar integrated launcher/header; original retained | No new logo/image concept substituted |
| Full inquiry straight to WhatsApp | Explicitly confirmed eleven fields mapped to seven template parameters, no assistant Lead/inbox/queue | Sender/token/API version/approved template required; live phone delivery unverified |
| Truthful sending state | Accepted/sent/delivered/read/failed/unknown distinguished, signed webhook handling retained | App secret/webhook setup required for verified delivery receipts |
| Full team photos, compact cards | contain in responsive frames; no forced portrait cropping | Original re-upload needed for previously cropped stored files; margins may remain |
| Immediate joining quiz | Retained; saved quiz opens after successful form submission | Actual DB/browser journey not E2E tested |
| Editable default quizzes | Existing separate admin manager retained | No new question content requested in this release |
| Returning applicant/certificate request | Portal, recovery, Apply for Certificate/status/access retained | Email provider and correct URLs required |
| Separate certificates and employee cards | Managers/upload/crop/export controls retained | Actual live PDF/QR/email workflows still need staging |
| Image/video upload controls | Existing upload/original/crop/validation paths retained; gallery previews editable | Production Cloudinary or persistent storage required |
| Back buttons / Start a project | Existing navigation and labels retained | No unrelated redesign |
| Reviews all published / blue-white contact/review actions | Retained from previous implementation | Public reviews intentionally exclude unpublished reviews |
| Expanded About / fourth Home statistic / professional icons | Retained | Existing DB content may override defaults |
| Unwanted social profile cards removed | Retained; no generic Instagram/LinkedIn cards restored | Real custom video media remains supported |
| Next.js/SEO/loading | Existing Next.js App Router metadata/sitemap/caching implementation retained | No new framework conversion was needed; no SEO rank/speed-score promise |
| Admin login/security | Auth intact; doctor and explicit admin-reset retained | Cannot infer exact 401 cause without your live env/database |
| Complete source ZIP | Frontend/backend/admin/assets/tests/docs included | Dependencies, build output and real secrets deliberately excluded |

Validation:145 backend +54 frontend tests pass;174 syntax files pass;6 isolated viewport fixtures and5 native video checks pass. The attempted full production build was blocked by missing dependencies and registry DNS failure. See VALIDATION.md for evidence and staging checklist. File comparison manifests state actual changed/unchanged files, not a blanket identical-UI assertion.
