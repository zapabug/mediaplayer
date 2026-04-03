# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repo companions

- **`planning.md`** — ideas backlog and todo list. Update it when adding features or noting new ideas.
- **`madstr-improving.md`** — reference doc comparing this app to the original Madstr_tv build.

## Commands

```bash
npm run dev       # dev server at http://localhost:5173
npm run build     # tsc + vite build → dist/
npm run preview   # serve dist/ locally
```

No test suite. Verify changes by running `npm run build` (TypeScript errors surface here) and checking the browser.

## Architecture

**Entry point:** `src/main.tsx` → `<ModuleRunner />` is the single root component.

**Config flow:** `public/config.json` is fetched at runtime (not bundled). It defines the venue npub, enabled modules, relays, and hashtags. `localStorage` key `tv-settings` overrides config.json values — write via the Settings modal (S key). `ModuleRunner` merges these two sources before passing values to hooks and modules.

**Module system:** `config.modules` is an array of `{ id, enabled, config }`. `ModuleRunner` looks up modules by id. Currently only `nostr` and `clock` modules exist. Adding a new module means: create `src/modules/<name>/index.tsx`, export a component, enable it in config.json, and mount it in `ModuleRunner`.

**Nostr data flow:**
1. `useFollowList(tvNpub, relays)` → fetches kind 3, returns pubkey array
2. `useNostrProfile(tvNpub, relays)` → fetches kind 0, returns `{ name, picture }`
3. `NostrFeedModule` receives both and manages two content pools:
   - `ownItems` — kinds 1+1063 from the TV npub itself
   - `communityItems` — kinds 1+1063 from hashtag queries + follow list
4. `pickNext()` gives the TV npub every 3rd slot (33% screen time)

**Relay library:** `applesauce-relay` (`RelayPool`), not NDK or nostr-tools SimplePool. Subscriptions return an RxJS observable; unsubscribe in cleanup. Filters need `as never` cast for non-standard keys like `'#t'`. Profile lookups always include `wss://purplepag.es`.

**Image display:** Two `<div>` slots rendered simultaneously. Active slot has `slot-enter` class (fades in), inactive has `slot-exit` (fades out), toggled by a `zIndex` swap. Each image gets a random Ken Burns class (`kb-0`–`kb-3`, pure CSS, 12s). Behind the main image is a blurred copy of the same URL as a background fill. Per-image overlays: poster avatar (top-left, fetched into `profileCache` Map), QR code (bottom-right, encodes `nostr:nevent1...`).

**Footer ticker:** Caption text is never cleared mid-scroll. New captions are queued in `queued.current` and swapped in on `onAnimationIteration` (end of current scroll cycle). Duration is proportional to text length.

**Settings modal (`src/runner/SettingsModal.tsx`):** PIN stored in `localStorage` key `tv-pin`. First open → set PIN flow; subsequent opens → verify PIN. Saves to `tv-settings` then triggers `window.location.reload()`.

**Seen-tag dedup:** `localStorage` key `tv-seen-ids`, capped at 500. Checked before adding any item to either pool.

## Key constraints

- All hooks must be called unconditionally before any early returns — `ModuleRunner` previously had this bug (hooks after `if (!config) return null`).
- `RelayPool` instances are module-level singletons (one per file that needs one). Do not create them inside components or hooks.
- Hashtag queries use a hardcoded extended relay list (`HASHTAG_RELAYS` in the nostr module) in addition to the configured relays — standard relays are poor at hashtag indexing.
- `vite.config.ts` uses `base: '/mediaplayer/'` for GitHub Pages sub-path hosting (produces absolute asset paths).
- Deploy: push to `main` → GitHub Actions builds and deploys to `https://zapabug.github.io/mediaplayer/`.

## Npub reference

| Branch | tvNpub | Purpose |
|--------|--------|---------|
| `main` (GitHub Pages) | `npub1etgqcj9gc6yaxttuwu9eqgs3ynt2dzaudvwnrssrn2zdt2useaasfj8n6e` | **Free Madeira** — community npub, 150+ merchants onboarded and accepting bitcoin |
| `mediaplayer` (local dev) | `npub10nxjs7e4vh7a05a0qz8u7x4kdtlq6nk5lugeczddk5l40x5kdysqt2e96x` | Testing/dev npub — do not deploy to Pages |
