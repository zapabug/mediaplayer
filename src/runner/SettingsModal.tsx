import { useState, useEffect, useRef, KeyboardEvent } from 'react'

const PIN_KEY = 'tv-pin'
const SETTINGS_KEY = 'tv-settings'

export interface TVSettings {
  tvNpub: string
  hashtags: string[]
  hashtagsEnabled: boolean
  followsEnabled: boolean
  relays: string[]
}

export function loadSettings(): Partial<TVSettings> {
  try { return JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') }
  catch { return {} }
}

function saveSettings(s: TVSettings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(s))
}

function getPin(): string | null {
  return localStorage.getItem(PIN_KEY)
}

function setPin(pin: string) {
  localStorage.setItem(PIN_KEY, pin)
}

// ── sub-components ─────────────────────────────────────

function PinPad({
  title,
  onComplete,
}: {
  title: string
  onComplete: (pin: string) => void
}) {
  const [digits, setDigits] = useState<string[]>([])
  const [shake, setShake] = useState(false)

  function press(d: string) {
    if (digits.length >= 4) return
    const next = [...digits, d]
    setDigits(next)
    if (next.length === 4) onComplete(next.join(''))
  }

  function del() {
    setDigits(prev => prev.slice(0, -1))
  }

  // expose shake trigger for wrong PIN
  useEffect(() => { if (shake) setTimeout(() => setShake(false), 600) }, [shake])

  return (
    <div className="flex flex-col items-center gap-8">
      <p className="font-venue text-white/60 uppercase tracking-widest text-sm">{title}</p>
      {/* dot display */}
      <div className={`flex gap-4 ${shake ? 'animate-[shake_0.4s_ease]' : ''}`}>
        {[0, 1, 2, 3].map(i => (
          <div
            key={i}
            className={`w-4 h-4 rounded-full border-2 transition-all duration-150 ${
              i < digits.length ? 'bg-white border-white' : 'bg-transparent border-white/30'
            }`}
          />
        ))}
      </div>
      {/* numpad */}
      <div className="grid grid-cols-3 gap-3">
        {['1','2','3','4','5','6','7','8','9','','0','⌫'].map((k, i) => (
          <button
            key={i}
            onClick={() => k === '⌫' ? del() : k !== '' ? press(k) : undefined}
            disabled={k === ''}
            className={`w-16 h-16 rounded-xl text-2xl font-mono transition-all duration-100
              ${k === '' ? 'invisible' : 'bg-white/10 hover:bg-white/20 active:scale-95 text-white'}`}
          >
            {k}
          </button>
        ))}
      </div>
    </div>
  )
}

function TagList({
  items,
  onRemove,
  color = 'purple',
}: {
  items: string[]
  onRemove: (i: number) => void
  color?: string
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item, i) => (
        <span
          key={i}
          className={`flex items-center gap-1 px-3 py-1 rounded-full text-sm font-mono
            ${color === 'purple' ? 'bg-purple-900/60 text-purple-200' : 'bg-blue-900/60 text-blue-200'}`}
        >
          {item}
          <button
            onClick={() => onRemove(i)}
            className="ml-1 opacity-50 hover:opacity-100 transition-opacity"
            aria-label={`remove ${item}`}
          >
            ×
          </button>
        </span>
      ))}
    </div>
  )
}

function Toggle({ enabled, onChange }: { enabled: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      onClick={() => onChange(!enabled)}
      className={`relative w-11 h-6 rounded-full transition-colors duration-200 focus:outline-none ${enabled ? 'bg-purple-600' : 'bg-white/15'}`}
      aria-checked={enabled}
      role="switch"
    >
      <span
        className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white shadow transition-transform duration-200 ${enabled ? 'translate-x-5' : 'translate-x-0'}`}
      />
    </button>
  )
}

// ── main modal ─────────────────────────────────────────

export function SettingsModal({
  isOpen,
  onClose,
  defaults,
  onSave,
}: {
  isOpen: boolean
  onClose: () => void
  defaults: TVSettings
  onSave: (s: TVSettings) => void
}) {
  type Phase = 'pin-check' | 'pin-set' | 'pin-confirm' | 'settings'
  const [phase, setPhase] = useState<Phase>('pin-check')
  const [pinError, setPinError] = useState(false)
  const [pendingPin, setPendingPin] = useState('')

  const [tvNpub, setTvNpub] = useState(defaults.tvNpub)
  const [hashtags, setHashtags] = useState<string[]>(defaults.hashtags)
  const [hashtagsEnabled, setHashtagsEnabled] = useState(defaults.hashtagsEnabled)
  const [followsEnabled, setFollowsEnabled] = useState(defaults.followsEnabled)
  const [relays, setRelays] = useState<string[]>(defaults.relays)
  const [hashInput, setHashInput] = useState('')
  const [relayInput, setRelayInput] = useState('')
  const [saved, setSaved] = useState(false)

  const hashRef = useRef<HTMLInputElement>(null)
  const relayRef = useRef<HTMLInputElement>(null)

  // Reset phase when opened
  useEffect(() => {
    if (!isOpen) return
    setSaved(false)
    setTvNpub(defaults.tvNpub)
    setHashtags(defaults.hashtags)
    setHashtagsEnabled(defaults.hashtagsEnabled)
    setFollowsEnabled(defaults.followsEnabled)
    setRelays(defaults.relays)
    const storedPin = getPin()
    setPhase(storedPin ? 'pin-check' : 'pin-set')
  }, [isOpen])

  // Escape to close
  useEffect(() => {
    if (!isOpen) return
    const handler = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [isOpen, onClose])

  if (!isOpen) return null

  // ── pin flow ──────────────────────────────────────
  function handlePinCheck(entered: string) {
    if (entered === getPin()) {
      setPhase('settings')
    } else {
      setPinError(true)
      setTimeout(() => setPinError(false), 600)
    }
  }

  function handlePinSet(pin: string) {
    setPendingPin(pin)
    setPhase('pin-confirm')
  }

  function handlePinConfirm(pin: string) {
    if (pin === pendingPin) {
      setPin(pin)
      setPhase('settings')
    } else {
      setPinError(true)
      setTimeout(() => { setPinError(false); setPhase('pin-set') }, 600)
    }
  }

  // ── settings actions ──────────────────────────────
  function addHashtag() {
    const tag = hashInput.trim().toLowerCase().replace(/^#/, '')
    if (tag && !hashtags.includes(tag)) setHashtags(prev => [...prev, tag])
    setHashInput('')
    hashRef.current?.focus()
  }

  function addRelay() {
    const url = relayInput.trim()
    if (url && !relays.includes(url)) setRelays(prev => [...prev, url])
    setRelayInput('')
    relayRef.current?.focus()
  }

  function onKeyDown(fn: () => void) {
    return (e: KeyboardEvent<HTMLInputElement>) => { if (e.key === 'Enter') fn() }
  }

  function handleSave() {
    const s: TVSettings = { tvNpub, hashtags, hashtagsEnabled, followsEnabled, relays }
    saveSettings(s)
    onSave(s)
    setSaved(true)
    setTimeout(onClose, 800)
  }

  function handleClearSeen() {
    localStorage.removeItem('tv-seen-ids')
  }

  function handleResetPin() {
    localStorage.removeItem(PIN_KEY)
    setPhase('pin-set')
  }

  // ── render ────────────────────────────────────────
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* backdrop */}
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
      />

      <div
        className="relative w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl border border-white/10 shadow-2xl"
        style={{ background: 'rgba(10,10,15,0.97)' }}
      >
        {/* header */}
        <div className="flex items-center justify-between px-8 pt-8 pb-4 border-b border-white/10">
          <h2 className="font-venue text-white tracking-widest uppercase text-lg">Settings</h2>
          <button
            onClick={onClose}
            className="text-white/40 hover:text-white/80 text-2xl transition-colors"
          >
            ×
          </button>
        </div>

        <div className="px-8 py-8">
          {/* PIN CHECK */}
          {phase === 'pin-check' && (
            <div className={`transition-all ${pinError ? 'opacity-50' : ''}`}>
              <PinPad title="Enter PIN" onComplete={handlePinCheck} />
            </div>
          )}

          {/* PIN SET */}
          {phase === 'pin-set' && (
            <PinPad title="Set a 4-digit PIN" onComplete={handlePinSet} />
          )}

          {/* PIN CONFIRM */}
          {phase === 'pin-confirm' && (
            <div className={`transition-all ${pinError ? 'opacity-50' : ''}`}>
              <PinPad title="Confirm PIN" onComplete={handlePinConfirm} />
            </div>
          )}

          {/* SETTINGS */}
          {phase === 'settings' && (
            <div className="flex flex-col gap-8">

              {/* TV npub */}
              <section>
                <label className="block text-white/40 text-xs font-mono uppercase tracking-widest mb-2">
                  TV npub
                </label>
                <input
                  value={tvNpub}
                  onChange={e => setTvNpub(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white font-mono text-sm focus:outline-none focus:border-purple-500/60 transition-colors"
                  placeholder="npub1..."
                />
                <p className="mt-1 text-white/25 text-xs font-mono">
                  The Nostr public key for this TV. Feed shows this account's posts + its follows.
                </p>
              </section>

              {/* Hashtags */}
              <section>
                <div className="flex items-center justify-between mb-3">
                  <label className="text-white/40 text-xs font-mono uppercase tracking-widest">
                    Hashtags
                  </label>
                  <Toggle enabled={hashtagsEnabled} onChange={setHashtagsEnabled} />
                </div>
                <div className={hashtagsEnabled ? '' : 'opacity-30 pointer-events-none'}>
                <TagList
                  items={hashtags}
                  onRemove={i => setHashtags(prev => prev.filter((_, j) => j !== i))}
                  color="purple"
                />
                <div className="flex gap-2 mt-3">
                  <input
                    ref={hashRef}
                    value={hashInput}
                    onChange={e => setHashInput(e.target.value)}
                    onKeyDown={onKeyDown(addHashtag)}
                    className="flex-1 bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-white font-mono text-sm focus:outline-none focus:border-purple-500/60 transition-colors"
                    placeholder="bitcoin"
                  />
                  <button
                    onClick={addHashtag}
                    className="px-4 py-2 rounded-lg bg-purple-700/60 hover:bg-purple-700/90 text-white text-sm transition-colors"
                  >
                    Add
                  </button>
                </div>
                </div>
              </section>

              {/* Follows */}
              <section>
                <div className="flex items-center justify-between">
                  <label className="text-white/40 text-xs font-mono uppercase tracking-widest">
                    Follows feed
                  </label>
                  <Toggle enabled={followsEnabled} onChange={setFollowsEnabled} />
                </div>
                <p className={`mt-1 text-xs font-mono transition-opacity ${followsEnabled ? 'text-white/25' : 'text-white/15'}`}>
                  Show posts from accounts this TV follows (kind 3 list)
                </p>
              </section>

              {/* Relays */}
              <section>
                <label className="block text-white/40 text-xs font-mono uppercase tracking-widest mb-3">
                  Relays
                </label>
                <TagList
                  items={relays}
                  onRemove={i => setRelays(prev => prev.filter((_, j) => j !== i))}
                  color="blue"
                />
                <div className="flex gap-2 mt-3">
                  <input
                    ref={relayRef}
                    value={relayInput}
                    onChange={e => setRelayInput(e.target.value)}
                    onKeyDown={onKeyDown(addRelay)}
                    className="flex-1 bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-white font-mono text-sm focus:outline-none focus:border-blue-500/60 transition-colors"
                    placeholder="wss://relay.primal.net"
                  />
                  <button
                    onClick={addRelay}
                    className="px-4 py-2 rounded-lg bg-blue-700/60 hover:bg-blue-700/90 text-white text-sm transition-colors"
                  >
                    Add
                  </button>
                </div>
              </section>

              {/* Utility buttons */}
              <section className="flex gap-3 flex-wrap">
                <button
                  onClick={handleClearSeen}
                  className="px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-white/50 hover:text-white/80 text-sm font-mono transition-all"
                >
                  Clear seen cache
                </button>
                <button
                  onClick={handleResetPin}
                  className="px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-white/50 hover:text-white/80 text-sm font-mono transition-all"
                >
                  Reset PIN
                </button>
              </section>

              {/* Save */}
              <button
                onClick={handleSave}
                className={`w-full py-4 rounded-xl font-venue tracking-widest uppercase text-base transition-all duration-300
                  ${saved
                    ? 'bg-green-600/80 text-white scale-95'
                    : 'bg-purple-600/80 hover:bg-purple-600 text-white'}`}
              >
                {saved ? 'Saved — reloading…' : 'Save & Reload'}
              </button>

            </div>
          )}
        </div>
      </div>
    </div>
  )
}
