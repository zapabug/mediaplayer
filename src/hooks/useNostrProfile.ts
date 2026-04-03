import { useState, useEffect } from 'react'
import { RelayPool } from 'applesauce-relay'
import { nip19 } from 'nostr-tools'

interface NostrProfile {
  name?: string
  picture?: string
  about?: string
}

const pool = new RelayPool()

export function useNostrProfile(npub: string, relays: string[]) {
  const [profile, setProfile] = useState<NostrProfile | null>(null)

  useEffect(() => {
    if (!npub || !relays.length) return

    let pubkey: string
    try {
      pubkey = npub.startsWith('npub1')
        ? (nip19.decode(npub).data as string)
        : npub
    } catch {
      return
    }

    const profileRelays = [...new Set([...relays, 'wss://purplepag.es'])]

    const sub = pool
      .subscription(profileRelays, { kinds: [0], authors: [pubkey], limit: 1 })
      .subscribe({
        next(response) {
          if (response === 'EOSE') return
          try {
            setProfile(JSON.parse(response.content))
            sub.unsubscribe()
          } catch { /* ignore */ }
        },
      })

    return () => sub.unsubscribe()
  }, [npub, relays.join(',')])

  return profile
}
