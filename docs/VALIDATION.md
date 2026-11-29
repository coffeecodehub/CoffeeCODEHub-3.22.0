> Historical versioned notes. **For V3.14 use `V3.14-AUDIT-AND-VALIDATION.md` and the root README.** Current defaults are locally bundled original UI motion studies, not external stock footage. Earlier test/build statements do not certify this release.

# V3.9 validation — 30 October 2026

## Executed results

| Check | Actual result | Scope |
|---|---|---|
| Backend Node tests | 145 passed, zero failed/skipped | Existing domain/router/provider tests; external providers/DB mocked. Includes actual sharp image/filesystem tests. |
| Frontend Node tests | 67 passed, zero failed/skipped | Helpers, mapping, migrations, source contracts, cache URL/header guards; not full React E2E. |
| Critical assets/imports/casing | Pass: 22 critical files, 94 modules, 222 local imports | Static source check. |
| JS/JSX syntax | 178 files, zero parser errors | TypeScript transpile syntax-only; not semantic type checking or Next build. |
| Browser layout scenarios | 34, zero horizontal overflow/script errors | Actual source mounted in isolated React 18 with compiled Tailwind 4.1 CSS. Next navigation/icons/API/records are substituted. |
| Chat interactions | 12 passed | Real component hooks against controlled mocked responses. Start/reopen focus, type while pending, preserve next draft, errors, review focus, mouse send, accessible icon. |
| Player mechanics | 5 passed | Existing supplied local MP4 fixture: actual playback/loop, reduced-motion pause/resume; error overlay tested with an injected error event. |
| Remote MP4 binaries | Not verified/downloaded | Primary source pages/download redirect URLs were researched; container DNS blocked downloads. |

For layout checks the source components were transpiled to an offline harness using an available React 18.2 runtime, not the app's configured React 19. The generic test icons are not a visual redesign of the shipped icon assets. Backend tests used the already installed sharp module via NODE_PATH. No new production dependency or mock API is included in the website runtime.

## Viewports

Home: 1762x832 (user screenshot size), 1366x768, 1280x720, 1536x864, 1920x1080, 1024x768, 820x1180, 390x844, 375x812, 360x640 and 1366x600 fit all hero content within one screen including navbar. At 320x568 and landscape 844x390 the hero grows safely; nothing is cropped. A deliberately long custom heading also grows safely.

About, Services, Projects, Team, Reviews, Contact, Blog, service detail, project detail and blog detail were mounted at 1366x768 and 390x844. Their containers had no horizontal overflow. These are layout checks, not live route/data/provider tests. Portal/admin workflows were not exercised in a live environment; their backend source is unchanged.

## Exact limitations

- `npm run build`: `sh: 1: next: not found`. No production dependency installation/build/hydration was completed.
- `node scripts/cache-stock-videos.mjs --only=web`: `fetch failed — getaddrinfo EAI_AGAIN videos.pexels.com`. The downloaded cache remains empty.
- No live stock decoding, mobile Safari autoplay, Lighthouse score, production auth/database/storage/AI/WhatsApp/email/PDF flows were verified.
- All stock footage requires a reachable CDN until successfully cached. A published URL being available in a page is not proof of playback in every environment.

## Required staging checks

Run installation, media download, tests and production build. Keep your real environment files/uploads and test against a non-production database first. Check the full hero at your actual browser zoom. Scroll through all eight service clips and the About gallery; confirm real motion, no browser console media errors, full cover fit and loop behavior. Verify `npm run media:check` reports cached files before an offline/self-hosted deployment. Test mobile Safari and reduced motion.

Chat with a configured provider, type ahead during replies, review/edit the final brief and verify actual WhatsApp reception. Join → quiz → leave/return → recovery → certificate request remains a separate live staging check. Do not infer provider delivery from mocked tests.

Older tests that specifically required the rejected three image-animation previews were changed to assert the user's new real-stock-footage requirement. Their protective custom/unpublished-media checks were retained. See raw logs under `validation-v39/`.
