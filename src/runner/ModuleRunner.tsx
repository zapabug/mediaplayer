import { useState, useEffect } from 'react'
import type { AppConfig, MediaItem } from '../types/module'
import { NostrFeedModule } from '../modules/nostr'
import { useNostrProfile } from '../hooks/useNostrProfile'
import { useFollowList } from '../hooks/useFollowList'
import { Footer } from './Footer'
import { SettingsModal, loadSettings, type TVSettings } from './SettingsModal'

export function ModuleRunner() {
  const [config, setConfig] = useState<AppConfig | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [currentItem, setCurrentItem] = useState<MediaItem | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  // merged = config.json values overridden by localStorage
  const [overrides, setOverrides] = useState<Partial<TVSettings>>(loadSettings())

  useEffect(() => {
    fetch('./config.json')
      .then(r => r.json())
      .then(setConfig)
      .catch(() => setError('Failed to load config.json'))
  }, [])

  // S key toggles settings
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 's' || e.key === 'S') {
        if (document.activeElement?.tagName === 'INPUT') return
        setSettingsOpen(prev => !prev)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  // Derive values from config (may be null while loading — hooks still called unconditionally)
  const nostrModule = config?.modules.find(m => m.id === 'nostr' && m.enabled)
  const clockConfig = config?.modules.find(m => m.id === 'clock' && m.enabled)?.config
  const baseRelays = (nostrModule?.config?.relays as string[]) ?? []
  const baseHashtags = (nostrModule?.config?.hashtags as string[]) ?? []
  const baseTvNpub = config?.venue.tvNpub ?? ''
  const tvNpub = overrides.tvNpub ?? baseTvNpub
  const relays = overrides.relays ?? baseRelays
  const hashtags = overrides.hashtags ?? baseHashtags

  // Hooks must be called unconditionally — before any early returns
  const profile = useNostrProfile(tvNpub, relays)
  const followList = useFollowList(tvNpub, relays)

  if (error) {
    return (
      <div className="flex items-center justify-center w-screen h-screen bg-black text-white text-2xl font-venue">
        {error}
      </div>
    )
  }

  if (!config) return null

  const settingsDefaults: TVSettings = { tvNpub, hashtags, relays }

  function handleSettingsSave(s: TVSettings) {
    setOverrides(s)
    // brief delay so the user sees the "Saved" state, then full reload
    setTimeout(() => window.location.reload(), 900)
  }

  const nostrConfig = nostrModule
    ? { ...(nostrModule.config as object), relays, hashtags }
    : null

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

      {/* S-key hint — fades after 8s */}
      <SHint />

      <Footer
        currentItem={currentItem}
        timezone={(clockConfig?.timezone as string) ?? 'UTC'}
      />

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        defaults={settingsDefaults}
        onSave={handleSettingsSave}
      />

    </div>
  )
}

// ── subtle on-screen hint ────────────────────────────────
function SHint() {
  const [visible, setVisible] = useState(true)
  useEffect(() => {
    const t = setTimeout(() => setVisible(false), 8000)
    return () => clearTimeout(t)
  }, [])
  return (
    <div
      className="absolute bottom-24 left-6 z-30 font-mono text-white/20 text-xs tracking-widest transition-opacity duration-1000"
      style={{ opacity: visible ? 1 : 0, pointerEvents: 'none' }}
    >
      S — settings
    </div>
  )
}
