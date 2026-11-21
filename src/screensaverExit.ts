// With ?screensaver=1 the page is a screensaver: real input after a short grace period asks the
// local server to stop it. The window opening itself looks like input to the compositor, so the
// grace period and a minimum pointer travel keep that from dismissing it at once.
const GRACE_MS = 2500
const MIN_TRAVEL = 12

export function installScreensaverExit() {
  if (!new URLSearchParams(location.search).has('screensaver')) return

  const start = Date.now()
  let origin: { x: number; y: number } | null = null
  let sent = false

  const exit = () => {
    if (sent || Date.now() - start < GRACE_MS) return
    sent = true
    fetch('/__exit', { method: 'POST' }).catch(() => { sent = false })
  }

  window.addEventListener('keydown', exit, true)
  window.addEventListener('mousedown', exit, true)
  window.addEventListener('wheel', exit, true)
  window.addEventListener('touchstart', exit, true)
  window.addEventListener('mousemove', e => {
    if (Date.now() - start < GRACE_MS) { origin = null; return }
    if (!origin) { origin = { x: e.clientX, y: e.clientY }; return }
    if (Math.hypot(e.clientX - origin.x, e.clientY - origin.y) > MIN_TRAVEL) exit()
  }, true)
}
