# planning.md — mediaplayer

Nostr-native TV display board for Bitcoin-accepting businesses (bars, coffee shops, restaurants). Venue points a screen at their npub — cinematic image slideshow, live ticker, venue branding, QR per image for zapping. Platform takes a cut of zaps.

**Target:** merchants. Images + music only.

---

## Done

- [x] Fullscreen Ken Burns slideshow (4 variants, 25s per image), two-slot crossfade, blurred background fill
- [x] Two content pools — venue own posts (33%) + community (hashtags + follows)
- [x] Kinds 1 + 20 + 1063, expanded Blossom whitelist, hashtag-optimised relays
- [x] Seen-tag dedup across restarts (localStorage, 500 cap), batch fetch + since pagination
- [x] News ticker footer — queue-based, never clears mid-scroll
- [x] Live clock, venue profile (name + picture), per-image poster avatar + QR code
- [x] Settings modal (S key, PIN-gated) — npub, hashtags, relays, seen cache clear, hashtag/follows toggles
- [x] GitHub Pages deploy via Actions
- [x] Kind 20 (NIP-68 picture-first) added to all fetch filters
- [x] Nostr login — NIP-07, nsec paste, generate identity, NIP-46 QR (Amber/nsecBunker), bunker:// paste
- [x] Image error handling — skip broken URLs immediately, never show black slot problem still displays ticker image does not display but its also not skipped
- [x] GIF filter — excluded from all extraction paths

---

## 1 — Fix now (client-only, blocking quality)

- [ ] **Cold-start black screen** — show venue logo + "loading…" until first EOSE
- [ ] **Verify kind 3 follow list** — confirm community items load from follows in browser
- [ ] **Min image dimensions** — skip icons/thumbnails (check `imeta` `dim` tag or filter on load)
- [ ] **NSFW filter** — skip events tagged `content-warning`

---

## 2 — Test login flows on real hardware (already built)

- [ ] **NIP-46 QR flow** — `nostrconnect://` QR → Amber / nsecBunker scan → confirmed working ✓ (needs re-test on TV Chromium)
- [ ] **bunker:// URI paste** — `NostrConnectSigner.fromBunkerURI()` end-to-end with real signer
- [ ] **NIP-07 extension** — verify `window.nostr.getPublicKey()` works in Chromium on TV
- [ ] **nsec login** — derives npub correctly, key not persisted
- [ ] **Generate identity** — nsec QR renders and scans correctly on phone

---

## 3 — Display / UX (client-only, high impact)

- [ ] **"No content" state** — venue logo + QR to follow on Nostr (shown when both pools empty)
- [ ] **Fullscreen API** — auto-request on first interaction + button in settings modal
- [ ] **IndexedDB for seen-note cache** — replace 500-cap localStorage with larger IndexedDB store

---

## 4 — Settings polish (client-only)

- [ ] **Relay status** — show connected count, highlight disconnected only
- [ ] **Timezone picker**
- [ ] **TV remote / d-pad navigation** for settings modal

---

## 5 — Music module (client-only, no server)

Background audio for the venue. No video.
- [ ] `src/modules/music/index.tsx` — `<audio>` element, no visual
- [ ] Config: ordered stream URL list (SHOUTcast, Icecast, Wavlake)
- [ ] Auto-fallback to next stream on failure
- [ ] Now-playing ICY metadata shown in ticker
- [ ] `M` key mute, volume in settings

---

## 6 — Monetisation (client-only)

- [ ] **Zap split** — route % of incoming zaps to platform npub
- [ ] **On-screen zap counter**

---

## 7 — Localisation (client-only first pass)

- [ ] Detect event language from NIP-32 `l` tag (`ISO-639-1` namespace)
- [ ] Bilingual ticker: show caption in detected language; if not `pt`, call translation API → show PT + EN
- NIP-90 DVM approach is more Nostr-native but needs a live translation DVM — skip for now

---

## 8 — Remote control via Nostr (client-only)

- [ ] Subscribe to DMs to TV npub
- [ ] Support basic commands: next image, mute, reload

---

## 9 — Requires server

### Instagram bridge (MVP pipeline)
- [ ] Playwright scraper — server-side, runs 2-3x daily
- [ ] Fetch posts tagged to the business
- [ ] Republish to Nostr, inject into communityItems pool
- [ ] Residential proxy to avoid bot detection

### NWC integration
- [ ] NWC integration for venue earnings dashboard

---

## Module roadmap (post-music)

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
- [ ] Moderation via mute list (venue manages follows/mutes in their own Nostr client)
- [ ] Show name + message + zap amount

---

## Future

- **Multi-zone layout** — canvas left, sidebar right (queue + messages)
- **Event mode** — lock to hashtag/timeframe for venue events
- **Venue dashboard** — web app for npub management, zap stats, split config
- **SaaS** — hosted, venue signs up, gets managed npub + screen URL
- **NFC tap** — tap phone to TV tag → venue Nostr profile / tip page
- **Wavlake** — pull music from Nostr-native platform (kind 31337)
- **Module architecture refactor** — real plugin system once 3+ modules exist
