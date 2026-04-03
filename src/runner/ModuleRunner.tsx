import { useState, useEffect } from 'react'
import type { AppConfig, MediaItem } from '../types/module'
import { NostrFeedModule } from '../modules/nostr'
import { useNostrProfile } from '../hooks/useNostrProfile'
import { useFollowList } from '../hooks/useFollowList'
import { Footer } from './Footer'

export function ModuleRunner() {
  const [config, setConfig] = useState<AppConfig | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [currentItem, setCurrentItem] = useState<MediaItem | null>(null)

  useEffect(() => {
    fetch('./config.json')
      .then(r => r.json())
      .then(setConfig)
      .catch(() => setError('Failed to load config.json'))
  }, [])

  const relays = (config?.modules.find(m => m.id === 'nostr')?.config?.relays as string[]) ?? []
  const tvNpub = config?.venue.tvNpub ?? ''

  const profile = useNostrProfile(tvNpub, relays)
  // Resolve kind 3 follow list from tvNpub
  const followList = useFollowList(tvNpub, relays)

  if (error) {
    return (
      <div className="flex items-center justify-center w-screen h-screen bg-black text-white text-2xl font-venue">
        {error}
      </div>
    )
  }

  if (!config) return null

  const nostrConfig = config.modules.find(m => m.id === 'nostr' && m.enabled)?.config
  const clockConfig = config.modules.find(m => m.id === 'clock' && m.enabled)?.config

  return (
    <div className="relative w-screen h-screen bg-black overflow-hidden">

      {nostrConfig && (
        <NostrFeedModule
          config={nostrConfig as { relays: string[]; hashtags?: string[] }}
          tvNpub={tvNpub}
          followList={followList}
          onCurrentItem={setCurrentItem}
        />
      )}

      {/* Top-right brand */}
      <div className="absolute top-0 right-0 z-30 flex items-center gap-4 p-6">
        <div className="text-right">
          {(profile?.name || config.venue.name) && (
            <p className="font-venue text-white/90" style={{ fontSize: '2.2vw', letterSpacing: '0.15em' }}>
              {profile?.name || config.venue.name}
            </p>
          )}
        </div>
        {profile?.picture ? (
          <img
            src={profile.picture}
            alt={profile.name ?? config.venue.name}
            className="rounded-full object-cover ring-2 ring-white/30"
            style={{ width: '7vw', height: '7vw' }}
          />
        ) : (
          <div className="rounded-full ring-2 ring-white/15 bg-white/5" style={{ width: '7vw', height: '7vw' }} />
        )}
      </div>

      <Footer
        currentItem={currentItem}
        timezone={(clockConfig?.timezone as string) ?? 'UTC'}
      />

    </div>
  )
}
