// The sounds and the voice. All of them run on the device.
let ctx: AudioContext | undefined

function tone(hz: number, start: number, ms: number, gain: number) {
  ctx ??= new AudioContext()
  const t = ctx.currentTime + start
  const osc = ctx.createOscillator()
  const g = ctx.createGain()
  osc.frequency.value = hz
  g.gain.setValueAtTime(gain, t)
  g.gain.exponentialRampToValueAtTime(0.001, t + ms / 1000)
  osc.connect(g).connect(ctx.destination)
  osc.start(t)
  osc.stop(t + ms / 1000)
}

/** A soft 30 ms click, for a key press. */
export function click() {
  tone(880, 0, 30, 0.15)
}

/** Two rising notes that mean "the select is done, you can open your eyes". */
export function chime() {
  tone(660, 0, 140, 0.18)
  tone(990, 0.12, 220, 0.18)
}

/** Speaks the text with the browser voice. A new text stops the one before it. */
export function speak(text: string) {
  if (!('speechSynthesis' in window)) return
  speechSynthesis.cancel()
  speechSynthesis.speak(new SpeechSynthesisUtterance(text))
}
