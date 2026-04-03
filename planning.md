# planning.md — mediaplayer

Live ideas + todo list for the mediaplayer project.

---

## What it is

Nostr-native TV display board for Bitcoin-accepting businesses. A venue sets up a screen, points it at their npub, and it runs a cinematic image slideshow pulled from Nostr — with live captions, venue branding, and a QR code on every image so customers can zap the poster. Platform takes a cut of zaps to the TV npub.

**Target:** merchants — bars, coffee shops, restaurants. Images + music only. Not a video player.

---

## Done

- [x] Fullscreen Ken Burns slideshow (4 CSS variants, 25s per image)
- [x] Two-slot crossfade (no black frames between images)
- [x] Blurred background fill behind portrait images
- [x] Two content pools — venue own posts (33% screen time) + community
- [x] Hashtag query feed (kinds 1 + 1063) via hashtag-optimised relays
- [x] Kind 3 follow list resolution (auto-populates community pool)
- [x] Seen-tag deduplication across restarts (localStorage, 500 cap)
- [x] Batch fetch → EOSE close → refetch at 35 shown with `since` pagination
- [x] News ticker footer — queue-based, never clears mid-scroll
- [x] Live clock (Bebas Neue, configurable timezone)
- [x] Venue profile pulled from npub (name + picture, top-right)
- [x] Per-image poster avatar (top-left overlay, profile cache)
- [x] Per-image QR code (bottom-right, encodes nostr:nevent1… for zapping)
- [x] Settings modal (S key, PIN-gated, persists to localStorage)
  - npub, hashtag, relay management from the UI
  - Clear seen cache, reset PIN
- [x] GitHub Pages deploy via Actions (push to main → live)
- [x] Expanded Blossom host whitelist (30+ servers)

---

## In progress

- [ ] Fix / verify hashtag feed and kind 3 content actually loading in browser (was broken with dead relays before)
- [ ] Cold-start loading screen — currently black until first EOSE returns (bad first impression for venue demos)

---

## Architecture: the module problem

**Current state:** `ModuleRunner` hardcodes `NostrFeedModule` directly — it's not actually running a plugin system, it's a wrapper with a config object. The nostr module itself is doing ~8 concerns in one file (relay management, dedup, URL extraction, content mixing, rendering, QR, profiles, crossfade).

**Why this matters now:** Each new merchant use case below is a separate module. Bolting them onto the existing monolith will break it. Before building the next module, the runner needs to be able to:
- Load and mount modules by id from config
- Pass a shared context (relays, tvNpub, followList) without prop-drilling through every module
- Let modules declare what screen region they occupy (full canvas, sidebar, footer strip, overlay)

**Planned module slots:**

| Slot | Description |
|------|-------------|
| `canvas` | Full-screen background — image feed lives here |
| `sidebar` | Right or left strip — queue display, message board |
| `footer` | Bottom bar — clock + ticker (already exists) |
| `overlay` | Floating layer — QR, profile badge, alerts |
| `audio` | No visual — music/stream player, runs in background |

---

## Module roadmap

### Music module (next priority after image feed is stable)

Merchant-focused: background music for the venue, no video.

- [ ] `src/modules/music/index.tsx` — background `<audio>` element, no UI
- [ ] Config: ordered list of stream URLs (radio stations, SHOUTcast, Nostr-hosted audio)
- [ ] Fallback: if stream fails, try next in list
- [ ] Now-playing metadata shown in footer ticker when available (ICY metadata / stream title)
- [ ] Volume control in settings modal
- [ ] Mute toggle: `M` key
- [ ] Candidate streams to support: Bitcoin-themed stations, Wavlake (Nostr music platform), generic SHOUTcast/Icecast

### Queue display module

For venues with a physical queue or order system (coffee shops, bars with table service).

- [ ] `src/modules/queue/index.tsx` — sidebar or overlay panel
- [ ] Venue posts a Nostr event with a queue state (custom kind or structured kind 1)
- [ ] TV npub subscribes to these events and renders the current queue list
- [ ] Could also be driven by a simple REST endpoint if the venue uses a non-Nostr POS
- [ ] Design: numbered list, large text, readable at distance

### Customer message board module

Customers interact with what's on screen via Nostr.

- [ ] `src/modules/messages/index.tsx` — sidebar or lower-third panel
- [ ] Subscribes to replies/reactions to the TV npub, or posts with a venue hashtag
- [ ] Moderation: venue PIN required to approve messages, or auto-show with mute list
- [ ] Shows name + message + zap amount if zapped
- [ ] Rotates through recent messages, auto-expires after N minutes
- [ ] This is the engagement hook — customers see their name on the screen

---

## Next up

### Settings improvements
- [ ] Show current relay connection status in settings (green/red dot per relay)
- [ ] Timezone picker in settings
- [ ] Hashtag suggestions (popular bitcoin/nostr tags)

### Content quality
- [ ] Muted pubkeys list — configurable in settings
- [ ] Min image dimensions filter (skip tiny images / icons)
- [ ] IndexedDB for seen-note cache (higher capacity than localStorage)

### Instagram bridge
- [ ] Playwright scraper (server-side)
- [ ] Fetch posts tagged to the business from Instagram
- [ ] Inject into communityItems pool as MediaItem
- [ ] Anti-bot: rate limiting, residential proxy

### Monetisation / zap plumbing
- [ ] Zap split config — percentage of incoming zaps routed to platform npub
- [ ] On-screen zap counter / live total
- [ ] NWC (Nostr Wallet Connect) integration for venue earnings view

### Display / UX
- [ ] "No content" state — show venue logo + QR to follow on Nostr
- [ ] Fullscreen API — auto-request on first interaction
- [ ] Remote control via Nostr DM to TV npub (change hashtags, restart)

---

## Bigger ideas / future

- **Multi-zone layout** — main canvas left, sidebar right (messages + queue together)
- **Event mode** — lock to a specific hashtag or timeframe for a venue event
- **Venue dashboard** — separate web app: manage npub, view zap stats, configure splits
- **White-label / SaaS** — hosted version, venue signs up, gets a managed npub and screen URL
- **NFC tap** — tap phone to TV NFC tag → opens venue Nostr profile / tip page
- **Wavlake integration** — pull music directly from Nostr-native music platform (kind 31337)
- **Weather overlay** — small widget, city + current conditions
