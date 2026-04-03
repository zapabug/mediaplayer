# mediaplayer

A Nostr-native TV display board for Bitcoin-accepting businesses. Drop it on a screen, point it at an npub, and it runs a cinematic image slideshow from the Nostr network — with a live caption ticker, venue branding, and a QR code on every image so customers can zap the poster.

**Live demo:** https://zapabug.github.io/mediaplayer/

---

## What it does

- Fullscreen Ken Burns slideshow fed by Nostr (kinds 1 + 1063)
- Content from two pools: venue's own posts (every 3rd slot) + community hashtags/follows
- News-ticker footer with live clock — continuous caption stream, never clears mid-scroll
- Venue profile (name + picture) pulled live from the TV's npub
- Per-image poster avatar and QR code (scan to zap or interact on Nostr)
- Settings modal (`S` key, PIN-protected) — change npub, hashtags, relays without touching code
- Seen-tag deduplication — no repeat images across restarts

---

## Quick start

```bash
npm install
npm run dev
```

Edit `public/config.json` to set your venue's npub and relays:

```json
{
  "venue": {
    "name": "",
    "tvNpub": "npub1..."
  },
  "modules": [
    {
      "id": "nostr",
      "enabled": true,
      "config": {
        "relays": ["wss://relay.primal.net", "wss://nos.lol", "wss://nostr.wine"],
        "hashtags": ["bitcoin", "nostr", "photography"]
      }
    },
    {
      "id": "clock",
      "enabled": true,
      "config": { "timezone": "UTC" }
    }
  ]
}
```

Or just press `S` on the running display to open settings and configure everything through the UI.

---

## Content strategy

The feed gives the venue **33% screen time** (every 3rd image is from the TV npub's own posts). The rest comes from:

- Hashtag queries (fetched from hashtag-optimised relays including `relay.olas.app`, `relay.bitcoiner.social`)
- Kind 3 follow list resolved from the TV npub — whoever the venue follows on Nostr contributes content

Batch of 50 images loaded at a time. At 35 shown, a fresh batch is fetched using a `since` timestamp so content stays new without a persistent relay connection.

---

## Settings (S key)

First open sets a 4-digit PIN stored in `localStorage`. All settings persist locally and override `config.json`:

- **TV npub** — the Nostr identity for this screen
- **Hashtags** — add/remove content tags
- **Relays** — add/remove relay URLs
- **Clear seen cache** — forces fresh content on next cycle
- **Reset PIN**

---

## Stack

- Vite + React + TypeScript + Tailwind CSS v4
- [applesauce-relay](https://github.com/hzrd149/applesauce) for relay pool management (RxJS-based, auto-reconnect)
- nostr-tools for nip19 encoding only
- react-qr-code for per-image QR codes
- Pure CSS Ken Burns animations — no animation library

---

## Business model

Set up a screen at a Bitcoin-accepting venue. The TV npub gets zapped by customers who scan the QR codes. The platform takes a cut via a configured split. Venue gets free Nostr-native marketing content; customers get to interact with what's on screen.

---

## Roadmap

- [ ] Settings modal — done
- [ ] Audio module (ambient radio / Nostr music)
- [ ] Video support (kinds 34235, 34236)
- [ ] Instagram RSS bridge via Playwright
- [ ] Muted pubkeys list
- [ ] IndexedDB for larger seen-note cache
