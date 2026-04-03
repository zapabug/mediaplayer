# planning.md — mediaplayer

Live ideas + todo list for the mediaplayer project.

---

## What it is

Nostr-native TV display board for Bitcoin-accepting businesses. A venue sets up a screen, points it at their npub, and it runs a cinematic image slideshow pulled from Nostr — with live captions, venue branding, and a QR code on every image so customers can zap the poster. Platform takes a cut of zaps to the TV npub.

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

---

## Next up

### Settings improvements
- [ ] Show current relay connection status in settings (green/red dot per relay)
- [ ] Timezone picker in settings (currently only editable in config.json)
- [ ] Hashtag suggestions (popular bitcoin/nostr tags)

### Audio module
- [ ] Ambient background music / radio stream
- [ ] Config: list of stream URLs (e.g. Bitcoin-themed stations, Nostr music)
- [ ] Toggle mute with keyboard shortcut
- [ ] Volume control in settings modal

### Video support
- [ ] Add kinds 34235, 34236 to fetches
- [ ] Detect video URLs (mp4, m3u8) and render `<video>` instead of `<img>`
- [ ] Min duration filter (skip clips under 2 min?)
- [ ] Video and image can share the same two-slot system

### Content quality
- [ ] Muted pubkeys list (filter spammers) — configurable in settings
- [ ] Min image dimensions filter (skip tiny images / icons)
- [ ] IndexedDB for seen-note cache (higher capacity than localStorage)
- [ ] Kind 31338 support (long-form media)

### Instagram RSS bridge
- [ ] Playwright scraper running server-side
- [ ] Fetch posts tagged to the business from Instagram
- [ ] Convert to MediaItem and inject into communityItems pool
- [ ] Anti-bot considerations (rate limiting, residential proxy?)

### Monetisation / zap plumbing
- [ ] Zap split config — percentage of incoming zaps routed to platform npub
- [ ] On-screen zap counter / live total display
- [ ] NWC (Nostr Wallet Connect) integration for venue to see earnings

### Display / UX
- [ ] Loading screen while first batch fetches (currently blank black)
- [ ] "No content" state — show venue logo / QR to follow them on Nostr
- [ ] Fullscreen API — auto-request on first click/tap
- [ ] Remote control via Nostr DM to TV npub (change hashtags, restart, etc.)

---

## Bigger ideas / future

- **Multi-zone layout** — split screen: main image left, vertical reel right
- **Event mode** — show a specific hashtag or event feed for a fixed window
- **Venue dashboard** — separate web app to manage the TV npub, view stats, configure zap splits
- **White-label / SaaS** — hosted version, venue signs up, gets a managed npub
- **NFC tap** — tap phone to TV NFC tag → opens venue's Nostr profile / tip page
- **Playlist modules** — operator queues specific posts or images to show at set times
- **Weather / local data widget** — small overlay, city + current conditions
