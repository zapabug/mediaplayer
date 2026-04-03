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

export const name = 'nostr'

const KB_CLASSES = ['kb-0', 'kb-1', 'kb-2', 'kb-3']
const BATCH_SIZE = 50
const REFETCH_AT = 35

// Relays specifically good for hashtag queries
const HASHTAG_RELAYS = [
  'wss://relay.primal.net',
  'wss://nos.lol',
  'wss://nostr.wine',
  'wss://relay.snort.social',
  'wss://relay.olas.app',
  'wss://relay.bitcoiner.social',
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

function extractImageUrl(content: string, tags?: string[][]): string | null {
  // NIP-94 / kind 1063: explicit url tag
  const urlTag = tags?.find(t => t[0] === 'url')
  if (urlTag?.[1]) return urlTag[1]
  // NIP-92 imeta tag
  const imetaTag = tags?.find(t => t[0] === 'imeta')
  const imetaUrl = imetaTag?.find(v => v.startsWith('url '))?.replace('url ', '')
  if (imetaUrl) return imetaUrl
  // Extension match in content
  const extMatch = content.match(/(https?:\/\/[^\s]+\.(?:jpg|jpeg|png|gif|webp)(?:\?[^\s]*)?)/i)
  if (extMatch) return extMatch[1]
  // Known image hosts
  for (const url of (content.match(/https?:\/\/[^\s]+/gi) ?? [])) {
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
  const [communityItems, setCommunityItems] = useState<MediaItem[]>([])
  const [slots, setSlots] = useState<[Slot | null, Slot | null]>([null, null])
  const [active, setActive] = useState<0 | 1>(0)
  // Per-slot poster profiles
  const [slotProfiles, setSlotProfiles] = useState<[ProfileEntry | null, ProfileEntry | null]>([null, null])
  const ownIndex = useRef(0)
  const communityIndex = useRef(0)
  const displayCount = useRef(0)
  const keyCounter = useRef(0)
  const newestTimestamp = useRef(0)
  const fetching = useRef(false)
  const shownCount = useRef(0)
  const seen = useRef<Set<string>>(loadSeen())

  const relays = (config.relays ?? []) as string[]
  const hashtags = (config.hashtags as string[]) ?? []
  const follows = followList

  const tvPubkey = useRef<string | null>(null)
  useEffect(() => {
    if (!tvNpub) return
    try {
      tvPubkey.current = tvNpub.startsWith('npub1')
        ? (nip19.decode(tvNpub).data as string)
        : tvNpub
    } catch { /* ignore */ }
  }, [tvNpub])

  const pickNext = useCallback((): MediaItem | null => {
    displayCount.current++
    const useOwn = displayCount.current % 3 === 0 && ownItems.length > 0
    if (useOwn) {
      ownIndex.current = (ownIndex.current + 1) % ownItems.length
      return ownItems[ownIndex.current]
    }
    if (communityItems.length > 0) {
      communityIndex.current = (communityIndex.current + 1) % communityItems.length
      return communityItems[communityIndex.current]
    }
    if (ownItems.length > 0) {
      ownIndex.current = (ownIndex.current + 1) % ownItems.length
      return ownItems[ownIndex.current]
    }
    return null
  }, [ownItems, communityItems])

  const totalItems = ownItems.length + communityItems.length

  const fetchBatch = useCallback((since?: number) => {
    if (fetching.current || !relays.length) return
    fetching.current = true

    const timeFilter = since ? { since } : {}
    const subs: { unsubscribe(): void }[] = []
    const ownPubkey = tvPubkey.current
    const expectedEose = (hashtags.length > 0 ? 1 : 0) + (follows.length > 0 ? 1 : 0) + (ownPubkey ? 1 : 0)
    let eoseCount = 0

    function makeItem(event: { id: string; content: string; tags?: string[][]; pubkey: string; created_at: number }): MediaItem | null {
      if (seen.current.has(event.id)) return null
      const imageUrl = extractImageUrl(event.content, event.tags)
      if (!imageUrl) return null
      if (event.created_at > newestTimestamp.current) newestTimestamp.current = event.created_at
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

    function onEose() {
      eoseCount++
      if (eoseCount >= expectedEose) {
        subs.forEach(s => s.unsubscribe())
        fetching.current = false
      }
    }

    // Merchant's own posts — kinds 1 + 20 + 1063
    if (ownPubkey) {
      subs.push(
        pool.subscription(relays, { kinds: [1, 20, 1063], authors: [ownPubkey], limit: BATCH_SIZE, ...timeFilter } as never)
          .subscribe({ next: (r) => {
            if (r === 'EOSE') { onEose(); return }
            const item = makeItem(r as never)
            if (item) setOwnItems(prev => prev.find(i => i.id === item.id) ? prev : [...prev, item].slice(-100))
          }})
      )
    }

    // Hashtag query — use hashtag-optimised relays
    if (hashtags.length) {
      const hashRelays = [...new Set([...HASHTAG_RELAYS, ...relays])].slice(0, 8)
      subs.push(
        pool.subscription(hashRelays, { kinds: [1, 20, 1063], '#t': hashtags, limit: BATCH_SIZE, ...timeFilter } as never)
          .subscribe({ next: (r) => {
            if (r === 'EOSE') { onEose(); return }
            const item = makeItem(r as never)
            if (item) setCommunityItems(prev => prev.find(i => i.id === item.id) ? prev : [...prev, item].slice(-150))
          }})
      )
    }

    if (follows.length) {
      const chunk = follows.slice(0, 100)
      subs.push(
        pool.subscription(relays, { kinds: [1, 20, 1063], authors: chunk, limit: BATCH_SIZE, ...timeFilter } as never)
          .subscribe({ next: (r) => {
            if (r === 'EOSE') { onEose(); return }
            const item = makeItem(r as never)
            if (item) setCommunityItems(prev => prev.find(i => i.id === item.id) ? prev : [...prev, item].slice(-150))
          }})
      )
    }
  }, [relays.join(','), hashtags.join(','), follows.join(',')])

  useEffect(() => {
    if (relays.length) fetchBatch()
  }, [followList.join(',')])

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

  // Cycle
  useEffect(() => {
    if (totalItems < 2) return

    const interval = setInterval(() => {
      shownCount.current++
      if (shownCount.current >= REFETCH_AT && !fetching.current) {
        shownCount.current = 0
        fetchBatch(newestTimestamp.current > 0 ? newestTimestamp.current + 1 : undefined)
      }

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
    }, 25000)

    return () => clearInterval(interval)
  }, [totalItems, active, fetchBatch, pickNext, loadSlotProfile])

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
