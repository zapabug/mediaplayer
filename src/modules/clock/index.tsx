import { useState, useEffect } from 'react'
import type { ModuleConfig } from '../../types/module'

interface ClockConfig extends ModuleConfig {
  timezone?: string
  showDate?: boolean
}

export const name = 'clock'

export function ClockModule({ config }: { config: ClockConfig }) {
  const [now, setNow] = useState(new Date())

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(interval)
  }, [])

  const tz = (config.timezone as string) ?? 'UTC'
  const showDate = config.showDate !== false

  const time = now.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZone: tz,
  })

  const date = now.toLocaleDateString('en-GB', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: tz,
  })

  return (
    <div className="flex flex-col items-center justify-center w-full h-full text-white select-none">
      <div className="text-[12vw] font-thin tracking-widest tabular-nums">{time}</div>
      {showDate && (
        <div className="text-[3vw] font-light tracking-widest opacity-70 mt-4">{date}</div>
      )}
    </div>
  )
}
