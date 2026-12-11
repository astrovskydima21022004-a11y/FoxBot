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

function playTab() {
  const ctx = getContext()
  const now = ctx.currentTime

  const swoosh = ctx.createBufferSource()
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.18), ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) {
    const t = i / data.length
    data[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * t) * 0.6
  }
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.linearRampToValueAtTime(0.05, now + 0.03)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18)
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.setValueAtTime(600, now)
  filter.frequency.exponentialRampToValueAtTime(2400, now + 0.16)
  filter.Q.value = 1.2

  swoosh.connect(filter)
  filter.connect(gain)
  gain.connect(ctx.destination)
  swoosh.start(now)
  swoosh.stop(now + 0.18)

  const tone = ctx.createOscillator()
  const toneGain = ctx.createGain()
  tone.type = 'sine'
  tone.frequency.setValueAtTime(520, now)
  tone.frequency.exponentialRampToValueAtTime(880, now + 0.12)
  toneGain.gain.setValueAtTime(0.0001, now)
  toneGain.gain.exponentialRampToValueAtTime(0.022, now + 0.015)
  toneGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14)
  tone.connect(toneGain)
  toneGain.connect(ctx.destination)
  tone.start(now)
  tone.stop(now + 0.14)
}

export function playTabSound() {
  try {
    playTab()
  } catch {}
}

export function installClickSound() {  if (installed) return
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
