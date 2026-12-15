export function sound() {
  const AC = window.AudioContext || window.webkitAudioContext
  if (!AC) return { tone() {}, update() {} }
  const ctx = new AC(),
    master = ctx.createGain()
  master.gain.value = 0.32
  master.connect(ctx.destination)
  const engine = ctx.createOscillator(),
    volume = ctx.createGain(),
    sea = ctx.createGain()
  const filter = ctx.createBiquadFilter(),
    source = ctx.createBufferSource(),
    buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
  const samples = buffer.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() - 0.5) * Math.sin(i * 0.00009) * 0.85
  source.buffer = buffer
  source.loop = true
  filter.frequency.value = 1200
  source.connect(filter).connect(sea).connect(master)
  engine.type = 'triangle'
  engine.connect(volume).connect(master)
  volume.gain.value = sea.gain.value = 0
  engine.start()
  source.start()
  return {
    tone(f = 440, d = 0.12, end = 240, strength = 0.21) {
      const o = ctx.createOscillator(),
        g = ctx.createGain(),
        t = ctx.currentTime
      o.type = 'triangle'
      o.frequency.setValueAtTime(f, t)
      o.frequency.exponentialRampToValueAtTime(end, t + d)
      g.gain.setValueAtTime(strength, t)
      g.gain.exponentialRampToValueAtTime(0.001, t + d)
      o.connect(g).connect(master)
      o.start()
      o.stop(t + d)
    },
    update(mute, speed, ride, river) {
      const t = ctx.currentTime
      master.gain.setTargetAtTime(mute ? 0 : 0.32, t, 0.04)
      engine.frequency.setTargetAtTime(45 + Math.abs(speed) * 4, t, 0.05)
      volume.gain.setTargetAtTime(ride ? 0.2 : 0.004, t, 0.12)
      sea.gain.setTargetAtTime(river ? 0.16 : 0.022, t, 0.23)
    },
  }
}
