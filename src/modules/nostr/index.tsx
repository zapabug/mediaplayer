import { useState, useEffect, useRef, useCallback } from 'react'
import QRCode from 'react-qr-code'
import { RelayPool } from 'applesauce-relay'
import { nip19 } from 'nostr-tools'
import type { ModuleConfig, MediaItem } from '../../types/module'

interface NostrConfig extends ModuleConfig {
  relays: string[]
  hashtags?: string[]
  follows?: string[]
}

// ── Seen-tag persistence ─────────────────────────────
const SEEN_KEY = 'tv-seen-ids'
const MAX_SEEN = 500

function loadSeen(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]')) }
  catch { return new Set() }
}

function markSeen(id: string, seen: Set<string>) {
  seen.add(id)
  if (seen.size > MAX_SEEN) seen.delete(seen.values().next().value as string)
  try { localStorage.setItem(SEEN_KEY, JSON.stringify([...seen])) } catch { /* ignore */ }
}

// ── Warm-start item cache ─────────────────────────────
const CACHE_KEY = 'tv-item-cache'
const MAX_CACHE = 40

function loadItemCache(): MediaItem[] {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY) ?? '[]') }
  catch { return [] }
}

function saveItemCache(own: MediaItem[], community: MediaItem[]) {
  try {
    const combined = [...own.slice(-20), ...community.slice(-20)]
    localStorage.setItem(CACHE_KEY, JSON.stringify(combined.slice(-MAX_CACHE)))
  } catch { /* ignore */ }
}

export const name = 'nostr'

const KB_CLASSES = ['kb-0', 'kb-1', 'kb-2', 'kb-3']
const BATCH_SIZE = 50

// Relays specifically good for hashtag queries
const HASHTAG_RELAYS = [
  'wss://relay.primal.net',
  'wss://nos.lol',
  'wss://nostr.wine',
  'wss://relay.olas.app',
]

const IMAGE_HOSTS = [
  // Classic Nostr CDNs
  'nostr.build', 'image.nostr.build', 'cdn.nostr.build',
  'void.cat', 'imgprxy.de',
  'i.imgur.com', 'pbs.twimg.com', 'media.tenor.com',
  'cdn.satellite.earth',
  // Blossom servers
  'blossom.primal.net', 'blossom.nostrich.io', 'blossom.nevent.ninja',
  'blossom.ditto.pub', 'blossom.fiatjaf.com', 'blossom.obsidian.vip',
  'blossom.band', 'blossom.nostr.build', 'blossom.azzamo.media',
  'blossom.yakihonne.com', 'blossom.sector01.com', 'blossom.poster.place',
  'blossom.uid.ovh', 'blossom.nostr.hu', 'blossom.nogood.studio',
  'blossom.f7z.io',
  // Nostr CDN/check
  'cdn.nostrcheck.me', 'nostrcheck.me',
  'cdn.sovbit.host', 'cdn.hzrd149.com',
  'loratu.bitcointxoko.com',
  'files.v0l.io', 'nosto.re', 'nostr.download',
  '24242.io',
]

const GIF_RE = /\.gif(\?.*)?$/i
const VIDEO_RE = /\.(mp4|webm|mov|avi|mkv|ogv|m4v)(\?.*)?$/i

function isMediaUrl(url: string): boolean {
  return !GIF_RE.test(url) && !VIDEO_RE.test(url)
}

function extractImageUrl(content: string, tags?: string[][]): string | null {
  // NIP-94 / kind 1063: explicit url tag
  const urlTag = tags?.find(t => t[0] === 'url')
  if (urlTag?.[1] && isMediaUrl(urlTag[1])) return urlTag[1]
  // NIP-92 imeta tag
  const imetaTag = tags?.find(t => t[0] === 'imeta')
  const imetaUrl = imetaTag?.find(v => v.startsWith('url '))?.replace('url ', '')
  if (imetaUrl && isMediaUrl(imetaUrl)) return imetaUrl
  // Extension match in content
  const extMatch = content.match(/(https?:\/\/[^\s]+\.(?:jpg|jpeg|png|webp)(?:\?[^\s]*)?)/i)
  if (extMatch) return extMatch[1]
  // Known image hosts — skip any video/gif URLs
  for (const url of (content.match(/https?:\/\/[^\s]+/gi) ?? [])) {
    if (!isMediaUrl(url)) continue
    try {
      const host = new URL(url).hostname
      if (IMAGE_HOSTS.some(h => host === h || host.endsWith('.' + h))) return url
    } catch { /* skip */ }
  }
  return null
}

// ── Profile cache ────────────────────────────────────
interface ProfileEntry { picture?: string; name?: string }
const profileCache = new Map<string, ProfileEntry>()
const profilePool = new RelayPool()

function fetchProfile(pubkey: string, relays: string[], cb: (p: ProfileEntry) => void) {
  if (profileCache.has(pubkey)) { cb(profileCache.get(pubkey)!); return }
  const sub = profilePool
    .subscription(['wss://purplepag.es', ...relays.slice(0, 2)], { kinds: [0], authors: [pubkey], limit: 1 } as never)
    .subscribe({
      next(r) {
        if (r === 'EOSE') { sub.unsubscribe(); return }
        try {
          const p = JSON.parse((r as { content: string }).content) as ProfileEntry
          profileCache.set(pubkey, p)
          cb(p)
        } catch { /* ignore */ }
        sub.unsubscribe()
      }
    })
}

// ── QR helpers ───────────────────────────────────────
function toNeventUri(id: string): string | null {
  try { return `nostr:${nip19.neventEncode({ id })}` } catch { return null }
}

interface Slot { item: MediaItem; kb: string; key: number }

const pool = new RelayPool()
const failedUrls = new Set<string>()

const PROBE_TIMEOUT = 8000
const MIN_DIM = 100

function probeImage(url: string): Promise<boolean> {
  return new Promise(resolve => {
    const img = new Image()
    const timer = setTimeout(() => { img.src = ''; resolve(false) }, PROBE_TIMEOUT)
    img.onload = () => {
      clearTimeout(timer)
      const ok = img.naturalWidth >= MIN_DIM && img.naturalHeight >= MIN_DIM
      if (!ok) failedUrls.add(url)
      resolve(ok)
    }
    img.onerror = () => { clearTimeout(timer); failedUrls.add(url); resolve(false) }
    img.src = url
  })
}

export function NostrFeedModule({
  config,
  tvNpub,
  followList = [],
  onCurrentItem,
}: {
  config: NostrConfig
  tvNpub?: string
  followList?: string[]
  onCurrentItem?: (item: MediaItem | null) => void
}) {
  const [ownItems, setOwnItems] = useState<MediaItem[]>([])
  const [communityItems, setCommunityItems] = useState<MediaItem[]>(loadItemCache())
  const [slots, setSlots] = useState<[Slot | null, Slot | null]>([null, null])
  const [active, setActive] = useState<0 | 1>(0)
  const [slotProfiles, setSlotProfiles] = useState<[ProfileEntry | null, ProfileEntry | null]>([null, null])
  const displayCount = useRef(0)
  const keyCounter = useRef(0)
  const seen = useRef<Set<string>>(loadSeen())
  const subsRef = useRef<{ unsubscribe(): void }[]>([])

  const relays = (config.relays ?? []) as string[]
  const hashtags = (config.hashtags as string[]) ?? []

  function makeItem(event: { id: string; content: string; tags?: string[][]; pubkey: string; created_at: number }): MediaItem | null {
    if (seen.current.has(event.id)) return null
    const imageUrl = extractImageUrl(event.content, event.tags)
    if (!imageUrl) return null
    const contentText = event.content.replace(/https?:\/\/\S+/g, '').trim()
    const titleTag = event.tags?.find(t => t[0] === 'title')?.[1] ?? ''
    return {
      id: event.id,
      imageUrl,
      caption: contentText || titleTag,
      author: event.pubkey.slice(0, 8),
      pubkey: event.pubkey,
      timestamp: event.created_at,
      source: 'nostr',
    }
  }

  const pickNext = useCallback((): MediaItem | null => {
    displayCount.current++
    const validOwn = ownItems.filter(i => !failedUrls.has(i.imageUrl))
    const validCom = communityItems.filter(i => !failedUrls.has(i.imageUrl))
    const useOwn = displayCount.current % 3 === 0 && validOwn.length > 0
    if (useOwn) return validOwn[Math.floor(Math.random() * validOwn.length)]
    if (validCom.length > 0) return validCom[Math.floor(Math.random() * validCom.length)]
    if (validOwn.length > 0) return validOwn[Math.floor(Math.random() * validOwn.length)]
    return null
  }, [ownItems, communityItems])

  const totalItems = ownItems.length + communityItems.length

  const followsSubRef = useRef<{ unsubscribe(): void } | null>(null)
  const backfillSubsRef = useRef<{ unsubscribe(): void }[]>([])

  const MAX_BACKFILL_PAGES = 4

  // Own posts + hashtag subs — restart only when identity or relay/hashtag config changes
  useEffect(() => {
    if (!relays.length) return

    let ownPubkey: string | null = null
    if (tvNpub) {
      try {
        ownPubkey = tvNpub.startsWith('npub1') ? (nip19.decode(tvNpub).data as string) : tvNpub
      } catch { /* ignore */ }
    }

    subsRef.current.forEach(s => s.unsubscribe())
    backfillSubsRef.current.forEach(s => s.unsubscribe())
    subsRef.current = []
    backfillSubsRef.current = []
    setOwnItems([])

    if (ownPubkey) {
      subsRef.current.push(
        pool.subscription(relays, { kinds: [1, 20, 1063], authors: [ownPubkey], limit: BATCH_SIZE } as never)
          .subscribe({ next: async (r) => {
            if (r === 'EOSE') return
            const item = makeItem(r as never)
            if (!item) return
            if (!await probeImage(item.imageUrl)) return
            setOwnItems(prev => prev.find(i => i.id === item.id) ? prev : [...prev, item].slice(-100))
          }})
      )
    }

    if (hashtags.length) {
      const hashRelays = [...new Set([...HASHTAG_RELAYS, ...relays])].slice(0, 8)
      let oldestTs = Math.floor(Date.now() / 1000)
      let pagesLeft = MAX_BACKFILL_PAGES

      const doBackfill = (until: number) => {
        if (pagesLeft <= 0) return
        pagesLeft--
        let pageOldest = until
        const bsub = pool.subscription(hashRelays, { kinds: [1, 20, 1063], '#t': hashtags, limit: BATCH_SIZE, until } as never)
          .subscribe({ next: async (r) => {
            if (r === 'EOSE') {
              bsub.unsubscribe()
              backfillSubsRef.current = backfillSubsRef.current.filter(s => s !== bsub)
              if (pageOldest < until) doBackfill(pageOldest - 1)
              return
            }
            const ev = r as { created_at: number }
            if (ev.created_at < pageOldest) pageOldest = ev.created_at
            const item = makeItem(r as never)
            if (!item) return
            if (!await probeImage(item.imageUrl)) return
            setCommunityItems(prev => prev.find(i => i.id === item.id) ? prev : [...prev, item].slice(-300))
          }})
        backfillSubsRef.current.push(bsub)
      }

      subsRef.current.push(
        pool.subscription(hashRelays, { kinds: [1, 20, 1063], '#t': hashtags, limit: BATCH_SIZE } as never)
          .subscribe({ next: async (r) => {
            if (r === 'EOSE') { doBackfill(oldestTs - 1); return }
            const ev = r as { created_at: number }
            if (ev.created_at < oldestTs) oldestTs = ev.created_at
            const item = makeItem(r as never)
            if (!item) return
            if (!await probeImage(item.imageUrl)) return
            setCommunityItems(prev => prev.find(i => i.id === item.id) ? prev : [...prev, item].slice(-300))
          }})
      )
    }

    return () => {
      subsRef.current.forEach(s => s.unsubscribe())
      backfillSubsRef.current.forEach(s => s.unsubscribe())
      subsRef.current = []
      backfillSubsRef.current = []
    }
  }, [tvNpub ?? '', relays.join(','), hashtags.join(',')])

  // Follows sub — separate effect so it doesn't restart hashtag/own subs when kind 3 arrives
  useEffect(() => {
    followsSubRef.current?.unsubscribe()
    followsSubRef.current = null
    if (!followList.length || !relays.length) return

    const chunk = followList.slice(0, 100)
    let oldestTs = Math.floor(Date.now() / 1000)
    let pagesLeft = MAX_BACKFILL_PAGES

    const doBackfill = (until: number) => {
      if (pagesLeft <= 0) return
      pagesLeft--
      let pageOldest = until
      const bsub = pool.subscription(relays, { kinds: [1, 20, 1063], authors: chunk, limit: BATCH_SIZE, until } as never)
        .subscribe({ next: async (r) => {
          if (r === 'EOSE') {
            bsub.unsubscribe()
            backfillSubsRef.current = backfillSubsRef.current.filter(s => s !== bsub)
            if (pageOldest < until) doBackfill(pageOldest - 1)
            return
          }
          const ev = r as { created_at: number }
          if (ev.created_at < pageOldest) pageOldest = ev.created_at
          const item = makeItem(r as never)
          if (!item) return
          if (!await probeImage(item.imageUrl)) return
          setCommunityItems(prev => prev.find(i => i.id === item.id) ? prev : [...prev, item].slice(-300))
        }})
      backfillSubsRef.current.push(bsub)
    }

    const sub = pool.subscription(relays, { kinds: [1, 20, 1063], authors: chunk, limit: BATCH_SIZE } as never)
      .subscribe({ next: async (r) => {
        if (r === 'EOSE') {
          setOwnItems(own => {
            setCommunityItems(com => { saveItemCache(own, com); return com })
            return own
          })
          doBackfill(oldestTs - 1)
          return
        }
        const ev = r as { created_at: number }
        if (ev.created_at < oldestTs) oldestTs = ev.created_at
        const item = makeItem(r as never)
        if (!item) return
        if (!await probeImage(item.imageUrl)) return
        setCommunityItems(prev => prev.find(i => i.id === item.id) ? prev : [...prev, item].slice(-300))
      }})
    followsSubRef.current = sub

    return () => {
      sub.unsubscribe()
      followsSubRef.current = null
      backfillSubsRef.current.forEach(s => s.unsubscribe())
      backfillSubsRef.current = []
    }
  }, [followList.join(','), relays.join(',')])

  // Load poster profile for a given slot index
  const loadSlotProfile = useCallback((slotIndex: 0 | 1, pubkey: string) => {
    setSlotProfiles(prev => {
      const updated: [ProfileEntry | null, ProfileEntry | null] = [...prev] as [ProfileEntry | null, ProfileEntry | null]
      updated[slotIndex] = null
      return updated
    })
    fetchProfile(pubkey, relays, (profile) => {
      setSlotProfiles(prev => {
        const updated: [ProfileEntry | null, ProfileEntry | null] = [...prev] as [ProfileEntry | null, ProfileEntry | null]
        updated[slotIndex] = profile
        return updated
      })
    })
  }, [relays.join(',')])

  // Seed first slot
  useEffect(() => {
    if (totalItems === 0 || slots[0] !== null) return
    const first = ownItems[0] ?? communityItems[0]
    if (!first) return
    setSlots([{ item: first, kb: KB_CLASSES[0], key: keyCounter.current++ }, null])
    markSeen(first.id, seen.current)
    onCurrentItem?.(first)
    if (first.pubkey) loadSlotProfile(0, first.pubkey)
  }, [totalItems])

  const lastErrorAdvance = useRef(0)

  const doAdvance = useCallback(() => {
    const next = pickNext()
    if (!next) return
    markSeen(next.id, seen.current)
    const nextActive = active === 0 ? 1 : 0
    setSlots(prev => {
      const updated: [Slot | null, Slot | null] = [...prev] as [Slot | null, Slot | null]
      updated[nextActive] = { item: next, kb: KB_CLASSES[Math.floor(Math.random() * KB_CLASSES.length)], key: keyCounter.current++ }
      return updated
    })
    setActive(nextActive as 0 | 1)
    onCurrentItem?.(next)
    if (next.pubkey) loadSlotProfile(nextActive as 0 | 1, next.pubkey)
  }, [active, pickNext, loadSlotProfile])

  // Cycle
  useEffect(() => {
    if (totalItems < 2) return
    const interval = setInterval(doAdvance, 25000)
    return () => clearInterval(interval)
  }, [totalItems, doAdvance])

  return (
    <div className="absolute inset-0 overflow-hidden">
      {([0, 1] as const).map(i => {
        const slot = slots[i]
        if (!slot) return null
        const isActive = i === active
        const profile = slotProfiles[i]
        const neventUri = toNeventUri(slot.item.id)
        return (
          <div
            key={slot.key}
            className={`absolute inset-0 ${isActive ? 'slot-enter' : 'slot-exit'}`}
            style={{ zIndex: isActive ? 2 : 1 }}
          >
            {/* Blurred background fill */}
            <img
              src={slot.item.imageUrl}
              alt=""
              className="absolute inset-0 w-full h-full object-cover scale-110"
              style={{ filter: 'blur(28px)', opacity: 0.6 }}
            />
            {/* Main image */}
            <img
              src={slot.item.imageUrl}
              alt=""
              className={`relative w-full h-full object-contain ${slot.kb}`}
              style={{ transformOrigin: 'center center' }}
              onError={() => {
                failedUrls.add(slot.item.imageUrl)
                const now = Date.now()
                if (now - lastErrorAdvance.current > 1500) {
                  lastErrorAdvance.current = now
                  doAdvance()
                }
              }}
            />
            {/* Poster avatar — top left */}
            {(profile?.picture || slot.item.author) && (
              <div className="absolute top-5 left-5 z-10 flex items-center gap-2">
                <div
                  className="rounded-full overflow-hidden ring-2 ring-white/30 bg-white/10"
                  style={{ width: '4vw', height: '4vw' }}
                >
                  {profile?.picture ? (
                    <img
                      src={profile.picture}
                      alt=""
                      className="w-full h-full object-cover"
                      onError={e => { (e.target as HTMLImageElement).style.display = 'none' }}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-white/50 text-xs font-mono">
                      {slot.item.author?.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                </div>
                {profile?.name && (
                  <span
                    className="text-white/70 font-venue uppercase"
                    style={{ fontSize: '1vw', letterSpacing: '0.15em', textShadow: '0 1px 6px rgba(0,0,0,0.9)' }}
                  >
                    {profile.name}
                  </span>
                )}
              </div>
            )}
            {/* QR code — bottom right, zap/interact with post */}
            {neventUri && (
              <div
                className="absolute bottom-24 right-6 z-10 p-2 rounded-lg"
                style={{ background: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(8px)' }}
              >
                <QRCode
                  value={neventUri}
                  size={Math.round(window.innerWidth * 0.055)}
                  bgColor="transparent"
                  fgColor="#ffffff"
                  level="M"
                />
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
