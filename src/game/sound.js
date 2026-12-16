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
  // Shared wind, tyre and rain spectra, mixed from the listener's context.
  const air = ctx.createBufferSource(),
    white = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
  const data = white.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  air.buffer = white
  air.loop = true
  function band(freq, q) {
    const f = ctx.createBiquadFilter(),
      g = ctx.createGain()
    f.type = 'bandpass'
    f.frequency.value = freq
    f.Q.value = q
    g.gain.value = 0
    air.connect(f).connect(g).connect(master)
    return g
  }
  const drizzle = band(5430, 0.64),
    low = band(164, 0.95),
    tyres = band(1160, 1.7),
    platform = band(410, 3.7)
  const foot = band(390, 1.75)
  let next = 0
  air.start()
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
    update(mute, speed, ride, river, rain = false, walk = 0, station = false) {
      const t = ctx.currentTime
      if (ctx.state === 'suspended' && !mute) ctx.resume().catch(() => {})
      if (walk && t > next) {
        foot.gain.cancelScheduledValues(t)
        foot.gain.setValueAtTime(0.58, t)
        foot.gain.exponentialRampToValueAtTime(0.0001, t + 0.125)
        next = t + (walk > 0.8 ? 0.244 : 0.372)
      }
      drizzle.gain.setTargetAtTime(rain ? 0.125 : 0, t, 0.38)
      low.gain.setTargetAtTime(ride ? 0.44 : 0.083, t, 0.2)
      tyres.gain.setTargetAtTime(Math.min(Math.abs(speed) / 90, 0.3), t, 0.17)
      platform.gain.setTargetAtTime(station ? 0.18 : 0, t, 0.45)
      master.gain.setTargetAtTime(mute ? 0 : 0.32, t, 0.04)
      engine.frequency.setTargetAtTime(45 + Math.abs(speed) * 4, t, 0.05)
      volume.gain.setTargetAtTime(ride ? 0.2 : 0.004, t, 0.12)
      sea.gain.setTargetAtTime(river ? 0.16 : 0.022, t, 0.23)
    },
  }
}
