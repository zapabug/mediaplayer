import { useState, useEffect, useRef } from 'react'
import { nip19 } from 'nostr-tools'
import { generateSecretKey, getPublicKey } from 'nostr-tools/pure'
import QRCode from 'react-qr-code'
import { RelayPool } from 'applesauce-relay'
import { NostrConnectSigner } from 'applesauce-signers'
import type { AppConfig, MediaItem } from '../types/module'
import { NostrFeedModule } from '../modules/nostr'
import { useNostrProfile } from '../hooks/useNostrProfile'
import { useFollowList } from '../hooks/useFollowList'
import { Footer } from './Footer'
import { SettingsModal, loadSettings, type TVSettings } from './SettingsModal'

// Shared pool for NIP-46 — module-level singleton
const signerPool = new RelayPool()
NostrConnectSigner.pool = signerPool

export function ModuleRunner() {
  const [config, setConfig] = useState<AppConfig | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [currentItem, setCurrentItem] = useState<MediaItem | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [loginOpen, setLoginOpen] = useState(false)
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
        if (loginOpen) return
        setSettingsOpen(prev => !prev)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [loginOpen])

  // Derive values from config (may be null while loading — hooks still called unconditionally)
  const nostrModule = config?.modules.find(m => m.id === 'nostr' && m.enabled)
  const clockConfig = config?.modules.find(m => m.id === 'clock' && m.enabled)?.config
  const baseRelays = (nostrModule?.config?.relays as string[]) ?? []
  const baseHashtags = (nostrModule?.config?.hashtags as string[]) ?? []
  const baseTvNpub = config?.venue.tvNpub ?? ''
  const tvNpub = overrides.tvNpub ?? baseTvNpub
  const relays = overrides.relays ?? baseRelays
  const hashtags = overrides.hashtags ?? baseHashtags
  const hashtagsEnabled = overrides.hashtagsEnabled ?? true
  const followsEnabled = overrides.followsEnabled ?? true

  // Hooks must be called unconditionally — before any early returns
  const profile = useNostrProfile(tvNpub, relays)
  const rawFollowList = useFollowList(tvNpub, relays)
  const baseFollows = (nostrModule?.config?.follows as string[]) ?? []
  const mergedFollows = [...new Set([...rawFollowList, ...baseFollows])]
  const followList = followsEnabled ? mergedFollows : []

  if (error) {
    return (
      <div className="flex items-center justify-center w-screen h-screen bg-black text-white text-2xl font-venue">
        {error}
      </div>
    )
  }

  if (!config) return null

  const settingsDefaults: TVSettings = { tvNpub, hashtags, hashtagsEnabled, followsEnabled, relays }

  function handleSettingsSave(s: TVSettings) {
    setOverrides(s)
    setTimeout(() => window.location.reload(), 900)
  }

  function handleLoginSave(npub: string) {
    const next = npub
      ? { ...overrides, tvNpub: npub }
      : (({ tvNpub: _, ...rest }) => rest)(overrides as TVSettings & { tvNpub: string })
    setOverrides(next)
    const existing = loadSettings()
    if (npub) {
      localStorage.setItem('tv-settings', JSON.stringify({ ...existing, tvNpub: npub }))
    } else {
      const { tvNpub: _removed, ...rest } = { ...existing }
      localStorage.setItem('tv-settings', JSON.stringify(rest))
    }
  }

  const nostrConfig = nostrModule
    ? { ...(nostrModule.config as object), relays, hashtags: hashtagsEnabled ? hashtags : [] }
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
        <div className="relative">
          <button
            onClick={() => setSettingsOpen(true)}
            className="rounded-full overflow-hidden ring-2 ring-white/30 hover:ring-white/60 focus:outline-none focus:ring-white/70 transition-all duration-200 flex items-center justify-center bg-white/5"
            style={{ width: '7vw', height: '7vw' }}
            aria-label="Open settings"
          >
            {profile?.picture ? (
              <img src={profile.picture} alt={profile.name ?? config.venue.name} className="w-full h-full object-cover" />
            ) : (
              <span className="text-white/30 font-mono" style={{ fontSize: '2vw' }}>+</span>
            )}
          </button>
          <LoginPopover
            isOpen={loginOpen}
            currentNpub={overrides.tvNpub ?? ''}
            onClose={() => setLoginOpen(false)}
            onSave={handleLoginSave}
          />
        </div>
      </div>

      {/* Hidden settings trigger — bottom-left, focusable by TV remote */}
      <button
        className="absolute bottom-0 left-0 z-40 w-16 h-16 opacity-0 focus:opacity-100 focus:ring-2 focus:ring-white/40 rounded-tr-xl transition-opacity duration-200"
        onClick={() => setSettingsOpen(true)}
        aria-label="Open settings"
        tabIndex={0}
      />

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
        onChangeIdentity={() => { setSettingsOpen(false); setLoginOpen(true) }}
      />


    </div>
  )
}

// ── npub login popover ───────────────────────────────────
declare global {
  interface Window { nostr?: { getPublicKey(): Promise<string> } }
}

const NIP46_RELAYS = ['wss://relay.nsec.app', 'wss://relay.primal.net', 'wss://relay.snort.social']

function LoginPopover({
  isOpen,
  currentNpub,
  onClose,
  onSave,
}: {
  isOpen: boolean
  currentNpub: string
  onClose: () => void
  onSave: (npub: string) => void
}) {
  const [nsecInput, setNsecInput] = useState('')
  const [bunkerInput, setBunkerInput] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [connectUri, setConnectUri] = useState<string | null>(null)
  const [generatedNsec, setGeneratedNsec] = useState<string | null>(null)
  const [generatedNpub, setGeneratedNpub] = useState<string | null>(null)
  const [showNsecQR, setShowNsecQR] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const hasExtension = typeof window !== 'undefined' && !!window.nostr

  useEffect(() => {
    if (!isOpen) {
      abortRef.current?.abort()
      setNsecInput(''); setBunkerInput(''); setError(''); setLoading(false)
      setConnectUri(null); setGeneratedNsec(null); setGeneratedNpub(null); setShowNsecQR(false)
    }
  }, [isOpen])

  if (!isOpen) return null

  async function handleExtension() {
    setError(''); setLoading(true)
    try {
      const pubkey = await window.nostr!.getPublicKey()
      onSave(nip19.npubEncode(pubkey)); onClose()
    } catch { setError('Extension error or denied') }
    finally { setLoading(false) }
  }

  function handleNsec() {
    setError('')
    try {
      const decoded = nip19.decode(nsecInput.trim())
      if (decoded.type !== 'nsec') { setError('Not a valid nsec'); return }
      onSave(nip19.npubEncode(getPublicKey(decoded.data)))
      setNsecInput(''); onClose()
    } catch { setError('Invalid nsec') }
  }

  async function handleBunker() {
    const uri = bunkerInput.trim()
    if (!uri.startsWith('bunker://')) { setError('Must start with bunker://'); return }
    setError(''); setLoading(true)
    try {
      const signer = await NostrConnectSigner.fromBunkerURI(uri)
      const pubkey = await signer.getPublicKey()
      onSave(nip19.npubEncode(pubkey)); onClose()
    } catch (e) { setError(e instanceof Error ? e.message : 'Bunker connection failed') }
    finally { setLoading(false) }
  }

  async function handleQrConnect() {
    setError(''); setLoading(true)
    abortRef.current = new AbortController()
    try {
      const signer = new NostrConnectSigner({ relays: NIP46_RELAYS })
      const uri = signer.getNostrConnectURI({ name: 'mediaplayer' })
      setConnectUri(uri)
      await signer.waitForSigner(abortRef.current.signal)
      const pubkey = await signer.getPublicKey()
      onSave(nip19.npubEncode(pubkey)); onClose()
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') setError('Connection failed or timed out')
    } finally { setLoading(false) }
  }

  function handleGenerate() {
    setError('')
    const sk = generateSecretKey()
    setGeneratedNpub(nip19.npubEncode(getPublicKey(sk)))
    setGeneratedNsec(nip19.nsecEncode(sk))
    setShowNsecQR(false)
  }

  return (
    <div
      className="absolute top-full right-0 mt-2 z-50 w-96 rounded-xl border border-white/10 shadow-2xl p-5 flex flex-col gap-4 max-h-[85vh] overflow-y-auto"
      style={{ background: 'rgba(10,10,15,0.97)', backdropFilter: 'blur(12px)' }}
    >
      <div className="flex items-center justify-between">
        <p className="text-white/50 text-xs font-mono uppercase tracking-widest">Set TV Identity</p>
        <button onClick={onClose} className="text-white/30 hover:text-white/70 text-lg leading-none">✕</button>
      </div>

      {/* NIP-07 browser extension */}
      {hasExtension && (
        <button onClick={handleExtension} disabled={loading}
          className="w-full py-2.5 rounded-lg bg-purple-700/60 hover:bg-purple-700/90 disabled:opacity-40 text-white text-sm font-mono transition-colors">
          Connect Nostr Extension (NIP-07)
        </button>
      )}

      {/* NIP-46 QR — nostrconnect:// — Amber / nsecBunker */}
      {!connectUri ? (
        <button onClick={handleQrConnect} disabled={loading}
          className="w-full py-2.5 rounded-lg bg-blue-700/50 hover:bg-blue-700/80 disabled:opacity-40 text-white text-sm font-mono transition-colors">
          {loading ? 'Waiting for signer…' : 'Connect via QR (Amber / nsecBunker)'}
        </button>
      ) : (
        <div className="flex flex-col gap-2 border border-blue-500/30 rounded-lg p-3">
          <p className="text-blue-200/70 text-xs font-mono">Scan with Amber or nsecBunker</p>
          <div className="flex justify-center p-4 bg-black/60 rounded-lg border border-white/10">
            <QRCode value={connectUri} size={180} level="M" bgColor="transparent" fgColor="#ffffff" />
          </div>
          <button onClick={() => { abortRef.current?.abort(); setConnectUri(null); setLoading(false) }}
            className="text-white/30 hover:text-white/60 text-xs font-mono text-center transition-colors">
            Cancel
          </button>
        </div>
      )}

      {/* Paste bunker:// URI */}
      <div className="flex flex-col gap-2">
        <input value={bunkerInput} onChange={e => { setBunkerInput(e.target.value); setError('') }}
          onKeyDown={e => { if (e.key === 'Enter') handleBunker() }}
          className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white font-mono text-xs focus:outline-none focus:border-blue-500/60 transition-colors"
          placeholder="bunker://… (paste from Amber / nsecBunker)" spellCheck={false} />
        <button onClick={handleBunker} disabled={loading || !bunkerInput}
          className="w-full py-2 rounded-lg bg-white/10 hover:bg-white/15 disabled:opacity-40 text-white/70 text-sm font-mono transition-colors">
          Connect with bunker URI
        </button>
      </div>

      {/* nsec paste */}
      <div className="flex flex-col gap-2">
        <input value={nsecInput} onChange={e => { setNsecInput(e.target.value); setError('') }}
          onKeyDown={e => { if (e.key === 'Enter') handleNsec() }}
          className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white font-mono text-xs focus:outline-none focus:border-purple-500/60 transition-colors"
          placeholder="nsec1… (derives npub, key not stored)" spellCheck={false} />
        <button onClick={handleNsec} disabled={loading || !nsecInput}
          className="w-full py-2 rounded-lg bg-white/10 hover:bg-white/15 disabled:opacity-40 text-white/70 text-sm font-mono transition-colors">
          Login with nsec
        </button>
      </div>

      {/* generate new identity */}
      {!generatedNsec ? (
        <button onClick={handleGenerate} disabled={loading}
          className="w-full py-2 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-40 text-white/40 hover:text-white/70 text-sm font-mono transition-colors">
          Generate new TV identity
        </button>
      ) : (
        <div className="flex flex-col gap-3 border border-white/10 rounded-lg p-3">
          <p className="text-white/50 text-xs font-mono">Back up the nsec before using.</p>
          <p className="text-white/70 text-xs font-mono break-all">{generatedNpub}</p>
          <div className="flex gap-2">
            <button onClick={() => setShowNsecQR(p => !p)}
              className="flex-1 py-2 rounded-lg bg-amber-800/40 hover:bg-amber-700/50 text-amber-200 text-xs font-mono transition-colors">
              {showNsecQR ? 'Hide nsec QR' : 'Backup QR'}
            </button>
            <button onClick={() => { onSave(generatedNpub!); onClose() }}
              className="flex-1 py-2 rounded-lg bg-purple-700/60 hover:bg-purple-700/90 text-white text-xs font-mono transition-colors">
              Use this identity
            </button>
          </div>
          {showNsecQR && generatedNsec && (
            <div className="flex justify-center p-4 bg-black/60 rounded-lg border border-white/10">
              <QRCode value={generatedNsec} size={160} level="M" bgColor="transparent" fgColor="#ffffff" />
            </div>
          )}
        </div>
      )}

      {error && <p className="text-red-400 text-xs font-mono">{error}</p>}

      {currentNpub && (
        <button onClick={() => { onSave(''); onClose() }}
          className="text-white/20 hover:text-white/50 text-xs font-mono text-center transition-colors">
          Clear override → revert to default
        </button>
      )}

      <p className="text-white/15 text-xs font-mono">33% screen time for this account's posts. Full settings: S key.</p>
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
