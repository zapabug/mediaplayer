# What mediaplayer gets right — improvements for Madstr_tv

A reference doc comparing the two builds. Things the new mediaplayer does better
that are worth backporting to Madstr_tv.

---

## 1. applesauce-relay instead of NDK

Madstr_tv uses `@nostr-dev-kit/ndk` which brings a lot of weight: caching layer,
signer plumbing, user abstractions, WebSocket polyfill issues in dev. The new app
uses `applesauce-relay` — a thin, RxJS-based relay pool. Benefits:

- Dramatically smaller bundle
- Auto-reconnect and resubscribe built in (`reconnect: Infinity`)
- No Node.js WebSocket headaches in test/dev
- Subscriptions are just `.subscribe({ next })` — same pattern as any RxJS observable
- No global NDK singleton to thread through every component

Worth trying in Madstr_tv for the image/hashtag fetching paths at minimum.

---

## 2. Two-slot double-buffer crossfade

Madstr_tv uses framer-motion `AnimatePresence mode="wait"` — the outgoing image
fully exits before the next one enters. This creates a black flash between images,
which looks bad on a TV display.

The new app keeps two `<div>` slots alive simultaneously. The incoming image is
loaded and positioned behind the current one, then a CSS class swap makes it
jump to the front. The outgoing slot fades/scales out while the incoming is
already visible. Result: zero black frames, cinematic crossfade.

Implementation: `slot-enter` / `slot-exit` CSS classes + `zIndex` toggling.
No framer-motion needed — pure CSS animation.

---

## 3. Ken Burns CSS animations (4 variants)

Madstr_tv animates with a subtle `scale: 0.95 → 1` on enter/exit via framer-motion.
The new app has 4 named Ken Burns variants (`kb-0` through `kb-3`), each a
different slow drift + zoom direction (top-left pan, right pan, zoom-in centre,
zoom-out from top-right). Randomly assigned per image.

Result: feels like a real broadcast TV screensaver rather than a React component.
Pure CSS `@keyframes` — no JS overhead during animation.

---

## 4. Two-pool content strategy (merchant vs community)

Madstr_tv mixes all authors and hashtag content into a single flat array. There's
no way to give the venue operator more screen time.

The new app keeps two separate pools:
- `ownItems` — posts from the TV's own npub
- `communityItems` — hashtag + follow list content

`pickNext()` gives the merchant every 3rd slot (~33%). The ratio is trivially
configurable. This is the monetisation hook: sell screen time, tunable by plan tier.
**this is intended for home_tv usecase**
---

## 5. Batch fetch + EOSE close + `since` pagination

Madstr_tv keeps subscriptions open indefinitely and accumulates events as they
arrive. This works but burns relay connections and is hard to reason about for
"load N then pause" behaviour.

The new approach:
1. Open subscription, collect events
2. On EOSE, unsubscribe immediately
3. Track `newestTimestamp`
4. After showing 35 images, open a new subscription with `since: newestTimestamp + 1`

This gives a predictable content refresh cycle without a persistent relay connection.
Each relay only handles a short burst, not a long-lived pipe.

---

## 6. Kind 3 follow list resolution (useFollowList hook)

Madstr_tv requires hardcoded `authors` arrays in config. The new app has a
`useFollowList` hook that fetches the TV npub's kind 3 contact list and uses those
pubkeys as the `authors` filter automatically.

Setup is just: give the TV an npub, it follows itself. The community content
comes from whoever the TV operator follows on Nostr — no config editing needed.

---

## 7. Queue-based caption ticker

Madstr_tv has no news ticker. The new app's Footer component runs a continuous
CSS marquee (`ticker-scroll` animation). The key detail: captions don't swap
instantly when the image changes. Instead the new text is queued and only
swapped in on `onAnimationIteration` (end of current scroll cycle). This makes
the text feel like a real broadcast ticker — a continuous stream, not a flash
of new text every 25 seconds.

theres no ticker in madstr just a little caption on messageboard  only displayed with interaction dont know if i want a ticker or just a little static comment.
---

## 8. Config-driven module architecture

Madstr_tv is a monolithic app — all features are wired together in `App.tsx`.
Adding a new content source means touching the core.

The new app has a `config.json` with a `modules` array. Each module has `id`,
`enabled`, and `config`. `ModuleRunner` checks which modules are enabled and
renders only those. Adding an Instagram RSS module or audio player module is
purely additive — no existing code changes.

madstr_tv is nostr only getting content from kind 1 only, relay querys are for content with actual nostr tags, mp3 and audio only files where added no "nostr" filter due to verry little  audio files only

---

## 9. Seen-tag deduplication across restarts

Madstr_tv's seen-note tracking is in-memory only (reset on page reload). The new
app persists the seen set to `localStorage` (capped at 500 IDs). On restart,
already-shown images are skipped immediately without waiting for a full new fetch.

Madstr_tv uses IndexedDB for this in `idb.ts` which has higher capacity and is
better for large libraries — worth keeping that approach, but the key idea is
persisting seen state across restarts, which Madstr_tv only partially does.

---

## 10. No profile bio in the venue header

Madstr_tv's InfoPanel shows name, about/bio, and follower counts. On a TV display
at 3m viewing distance, long bio text is unreadable noise. The new app shows only:
- Profile picture (large circle, top-right)
- Name (one line, large font, `font-venue` Cinzel style)

Cleaner, more legible at distance, still identifies the venue.

it shouldnt name is already displayed on screen no need to ocupy infopanel (messageboard) info panel shoudkl only be a couple sentences scan qr to open post on native app so no need to over complicate, the idea is screen has little info kept clean.
---

## Things Madstr_tv does that should come back

- **Video support** (kinds 34235, 34236, `m3u8` streams) — the new app is images only **not needed for venue usecase**
- **Settings modal** (S key → PIN → hashtag management, key gen) — needs building done needs to be acessible via tv remote
- **IndexedDB for seen notes** — higher capacity than localStorage, better for large libraries
- **Muted pubkeys** — filter out spammy accounts from the feed already discussed done via users prefered client
- **Kind 31338** — long-form media kind worth including in fetches 
