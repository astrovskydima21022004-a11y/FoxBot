let context: AudioContext | null = null
let installed = false

function getContext() {
  if (!context) {
    context = new AudioContext()
  }
  if (context.state === 'suspended') {
    context.resume().catch(() => {})
  }
  return context
}

function playClick() {
  const ctx = getContext()
  const now = ctx.currentTime

  const tick = ctx.createBufferSource()
  const tickBuffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.045), ctx.sampleRate)
  const tickData = tickBuffer.getChannelData(0)
  for (let i = 0; i < tickData.length; i++) {
    tickData[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / tickData.length, 2.6)
  }
  const tickGain = ctx.createGain()
  tickGain.gain.setValueAtTime(0.0001, now)
  tickGain.gain.exponentialRampToValueAtTime(0.12, now + 0.003)
  tickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04)
  const tickFilter = ctx.createBiquadFilter()
  tickFilter.type = 'bandpass'
  tickFilter.frequency.setValueAtTime(5200, now)
  tickFilter.frequency.exponentialRampToValueAtTime(2800, now + 0.035)
  tickFilter.Q.value = 1.6

  tick.connect(tickFilter)
  tickFilter.connect(tickGain)
  tickGain.connect(ctx.destination)
  tick.start(now)
  tick.stop(now + 0.045)

  const ping = ctx.createOscillator()
  const pingGain = ctx.createGain()
  ping.type = 'sine'
  ping.frequency.setValueAtTime(1900, now)
  ping.frequency.exponentialRampToValueAtTime(1150, now + 0.035)
  pingGain.gain.setValueAtTime(0.0001, now)
  pingGain.gain.exponentialRampToValueAtTime(0.055, now + 0.002)
  pingGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045)

  ping.connect(pingGain)
  pingGain.connect(ctx.destination)
  ping.start(now)
  ping.stop(now + 0.045)
}

export function installClickSound() {
  if (installed) return
  installed = true

  document.addEventListener(
    'click',
    event => {
      if (event instanceof MouseEvent && event.button !== 0) return
      const target = event.target
      if (!(target instanceof Element)) return

      const control = target.closest('button, a, [role="button"], [role="tab"]')
      if (!control) return
      if (control.matches('[disabled], [aria-disabled="true"]')) return

      playClick()
    },
    true
  )
}
