# planning.md — mediaplayer

Nostr-native TV display board for Bitcoin-accepting businesses (bars, coffee shops, restaurants). Venue points a screen at their npub — cinematic image slideshow, live ticker, venue branding, QR per image for zapping. Platform takes a cut of zaps.

**Target:** merchants. Images + music only. **MVP: Instagram RSS bridge scraping 2-3x daily and republishing to Nostr.**

---

## Done

- [x] Fullscreen Ken Burns slideshow (4 variants, 25s per image), two-slot crossfade, blurred background fill
- [x] Two content pools — venue own posts (33%) + community (hashtags + follows)
- [x] Kinds 1 + 1063, expanded Blossom whitelist, hashtag-optimised relays
- [x] Seen-tag dedup across restarts (localStorage, 500 cap), batch fetch + since pagination
- [x] News ticker footer — queue-based, never clears mid-scroll
- [x] Live clock, venue profile (name + picture), per-image poster avatar + QR code
- [x] Settings modal (S key, PIN-gated) — npub, hashtags, relays, seen cache clear
- [x] GitHub Pages deploy via Actions

---

## In progress

- [ ] Verify hashtag + kind 3 content loading in browser
- [ ] Cold-start loading screen (currently black until first EOSE)

---

## Module architecture

`ModuleRunner` hardcodes `NostrFeedModule` — not a real plugin system yet. The nostr module handles ~8 concerns in one file. Before adding new modules, the runner needs to:

- Load/mount modules by id from config
- Share context (relays, tvNpub, followList) without prop-drilling
- Let modules declare their screen region

**Planned slots:**

| Slot | Used by |
|------|---------|
| `canvas` | Image feed |
| `sidebar` | Queue, message board |
| `footer` | Clock + ticker |
| `overlay` | QR, profile badge |
| `audio` | Music player (no UI) |

---

## Module roadmap

### Music
Background audio for the venue. No video.
- [ ] `src/modules/music/index.tsx` — `<audio>` element, no visual
- [ ] Config: ordered stream URL list (SHOUTcast, Icecast, Wavlake)
- [ ] Auto-fallback to next stream on failure
- [ ] Now-playing ICY metadata shown in ticker
- [ ] `M` key mute, volume in settings

### Queue display
For venues with order/table systems.
- [ ] `src/modules/queue/index.tsx` — sidebar panel
- [ ] Driven by Nostr events from venue npub (or REST endpoint for non-Nostr POS)
- [ ] Large text, numbered list, readable at distance

### Customer message board
Customers interact via Nostr, see their name on screen.
- [ ] `src/modules/messages/index.tsx` — sidebar or lower-third
- [ ] Subscribes to replies/reactions to TV npub or venue hashtag
- [ ] Auto-expires messages after N minutes
- [ ] Moderation via mute list (venue manages follows/mutes in their own Nostr client — no in-app mute UI needed)
- [ ] Show name + message + zap amount

---

## Next up

### Settings
- [ ] Relay status — show connected count, highlight disconnected only
- [ ] Timezone picker
- [ ] Hashtag suggestions (madeira, funchal, freemadeira — local adoption focus)

### Content quality
- [ ] NSFW filter — use moderated relays + skip events tagged `content-warning`
- [ ] Min image dimensions filter (skip icons/thumbnails)
- [ ] IndexedDB for seen-note cache (larger capacity)

### Instagram bridge (MVP)
- [ ] Playwright scraper — server-side, runs 2-3x daily
- [ ] Fetch posts tagged to the business
- [ ] Republish to Nostr, inject into communityItems pool
- [ ] Residential proxy to avoid bot detection

### Monetisation
- [ ] Zap split — route % of incoming zaps to platform npub
- [ ] On-screen zap counter
- [ ] NWC integration for venue earnings

### Display / UX
- [ ] "No content" state — venue logo + QR to follow on Nostr
- [ ] Fullscreen API — auto-request on first interaction + button in settings modal
- [ ] Remote control via Nostr DM to TV npub

---

## Future

- **Multi-zone layout** — canvas left, sidebar right (queue + messages)
- **Event mode** — lock to hashtag/timeframe for venue events
- **Venue dashboard** — web app for npub management, zap stats, split config
- **SaaS** — hosted, venue signs up, gets managed npub + screen URL
- **NFC tap** — tap phone to TV tag → venue Nostr profile / tip page
- **Wavlake** — pull music from Nostr-native platform (kind 31337)
