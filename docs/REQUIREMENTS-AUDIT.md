> Historical versioned notes. **For V3.14 use `V3.14-AUDIT-AND-VALIDATION.md` and the root README.** Current defaults are locally bundled original UI motion studies, not external stock footage. Earlier test/build statements do not certify this release.

# Current request audit — V3.9

Input: CoffeeCODEHub-V3.8-Complete(3).zip.

| Requirement | Status / evidence |
|---|---|
| Hero fully on display, not clipped under navbar | Implemented: measured header offset, viewport-aware type/spacing, badges in grid flow. Eleven ordinary viewport sizes fit. Small/zoomed cases grow safely. |
| Original approved logo | Preserved byte-for-byte; no new concept or asset substitution. |
| Background video stays responsive and loops | Existing footage/player retained; its container now equals hero area. Native/browser autoplay restrictions still apply. |
| Agent icon only | Implemented with accessible aria-label and no visible launcher text. |
| Cursor stays active like a normal chat | Implemented, 12 real component browser interaction checks passed with mocked API. |
| Back controls have spacing on pages | Shared hero/banner toolbar gaps, wrapped when needed. Standalone margins preserved. |
| Too many repeated CTA panels | Home's final contact CTA replaced by informational scope, handover and support notes without extra buttons. |
| New internet videos, not old picture animations | Eight different service footage URLs plus a ninth team clip researched from primary Pexels pages. Old three previews removed. Real MP4 CDN URLs integrated; remote binary playback not tested here. |
| Videos inside the existing service cards | Implemented, no separate default Services gallery. Cards retain their original title, icon, palette, actions and rounded style. |
| Media fills its frame | object-fit:cover, 16:9 frame, no visible native video controls. |
| Videos continuously move | Muted autoplay/loop while visible; ready/return retries, reduced motion/browser policy respected. Hidden/offscreen clips pause for performance. |
| About has appropriate footage | Design, coding and collaboration stock defaults; custom/uploaded choices are respected. |
| All videos inside ZIP as new binary files | Not completed: download DNS unavailable. Shipped cache empty. CDN streaming is configured and media:download caches verified files on user's machine. |
| Keep existing site and backend functions | Backend application source unchanged; existing admin, quiz, portal/certificate, upload and direct-WhatsApp flows retained. |

No live provider or full Next.js production-build claim. Source and selected behavior checks are documented in VALIDATION.md.
