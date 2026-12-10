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
  const oscillator = ctx.createOscillator()
  const gain = ctx.createGain()

  oscillator.type = 'triangle'
  oscillator.frequency.setValueAtTime(1380, now)
  oscillator.frequency.exponentialRampToValueAtTime(820, now + 0.045)

  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(0.045, now + 0.004)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055)

  oscillator.connect(gain)
  gain.connect(ctx.destination)
  oscillator.start(now)
  oscillator.stop(now + 0.06)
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
