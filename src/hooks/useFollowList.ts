import { useState, useEffect } from 'react'
import { RelayPool } from 'applesauce-relay'
import { nip19 } from 'nostr-tools'

const pool = new RelayPool()

export function useFollowList(npub: string, relays: string[]): string[] {
  const [follows, setFollows] = useState<string[]>([])

  useEffect(() => {
    if (!npub || !relays.length) return

    let pubkey: string
    try {
      pubkey = npub.startsWith('npub1') ? (nip19.decode(npub).data as string) : npub
    } catch { return }

    const sub = pool
      .subscription(relays, { kinds: [3], authors: [pubkey], limit: 1 } as never)
      .subscribe({
        next(response) {
          if (response === 'EOSE') return
          // kind 3 tags: [["p", "<pubkey>"], ...]
          const pubkeys = response.tags
            .filter((t: string[]) => t[0] === 'p' && t[1])
            .map((t: string[]) => t[1])
          if (pubkeys.length) {
            setFollows(pubkeys)
            sub.unsubscribe()
          }
        },
      })

    return () => sub.unsubscribe()
  }, [npub, relays.join(',')])

  return follows
}
