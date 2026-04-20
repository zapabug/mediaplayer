import { useState, useEffect, useRef } from 'react'
import QRCode from 'react-qr-code'
import { nip19 } from 'nostr-tools'
import type { MediaItem } from '../types/module'

interface FooterProps {
  currentItem: MediaItem | null
  timezone: string
}

function excerpt(text: string): string {
  const words = text.trim().split(/\s+/)
  return words.slice(0, 8).join(' ') + (words.length > 8 ? '...' : '')
}

function toNeventUri(id: string): string | null {
  try { return `nostr:${nip19.neventEncode({ id })}` } catch { return null }
}

export function Footer({ currentItem, timezone }: FooterProps) {
  const [now, setNow] = useState(new Date())
  const [displayText, setDisplayText] = useState('')
  const [tickerKey, setTickerKey] = useState(0)
  const [tickerDuration, setTickerDuration] = useState(20)
  const queued = useRef<{ text: string; dur: number } | null>(null)

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    const caption = currentItem?.caption?.trim()
    if (!caption) return
    const text = excerpt(caption)
    const dur = Math.max(14, Math.min(40, text.length * 0.22))

    if (!displayText) {
      setDisplayText(text)
      setTickerDuration(dur)
      setTickerKey(k => k + 1)
    } else {
      queued.current = { text, dur }
    }
  }, [currentItem?.id])

  function onCycleEnd() {
    if (!queued.current) return
    const { text, dur } = queued.current
    queued.current = null
    setDisplayText(text)
    setTickerDuration(dur)
    setTickerKey(k => k + 1)
  }

  const time = now.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: timezone,
  })

  const date = now.toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: timezone,
  })

  const neventUri = currentItem?.id ? toNeventUri(currentItem.id) : null

  return (
    <div className="absolute bottom-0 left-0 right-0 z-20 pointer-events-none">
      <div className="absolute bottom-0 left-0 right-0 h-[28vh]"
        style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.45) 55%, transparent 100%)' }}
      />

      <div className="relative flex items-end pb-5 px-8 gap-0">

        {/* Clock — left */}
        <div className="flex-shrink-0 flex flex-col items-center leading-none mr-6">
          <div className="flex items-end gap-[0.4vw]">
            <span className="font-clock text-white leading-none" style={{ fontSize: '7.5vw' }}>
              {time}
            </span>
          </div>
          <span className="font-venue text-white/90 uppercase mt-[-0.3vw]"
            style={{ fontSize: '1.1vw', letterSpacing: '0.2em' }}>
            {date}
          </span>
        </div>

        <div className="flex-shrink-0 self-stretch mb-[0.3vw] w-px bg-white/20 mx-4" />

        {/* Ticker — flex-1, clipped between clock and QR */}
        <div className="flex-1 overflow-hidden pb-[0.4vw]">
          {displayText && (
            <span
              key={tickerKey}
              className="ticker-text block text-white font-clock uppercase"
              style={{
                fontSize: '3.75vw',
                letterSpacing: '0.08em',
                textShadow: '0 2px 12px rgba(0,0,0,0.8)',
                animationDuration: `${tickerDuration}s`,
              }}
              onAnimationIteration={onCycleEnd}
            >
              {displayText}
              <span className="mx-[5vw] text-white/30">✦</span>
              {displayText}
            </span>
          )}
        </div>

        <div className="flex-shrink-0 self-stretch mb-[0.3vw] w-px bg-white/20 mx-4" />

        {/* QR — right, mirrors clock position */}
        <div className="flex-shrink-0 flex items-end" style={{ padding: '1.5px' }}>
          {neventUri && (
            <QRCode
              value={neventUri}
              size={256}
              style={{ width: '8.5vw', height: '8.5vw' }}
              bgColor="#0a0a0f"
              fgColor="#ffffff"
              level="M"
            />
          )}
        </div>

      </div>
    </div>
  )
}
