export function bind($, g) {
  const keys = new Set(),
    move = { x: 0, y: 0 },
    panel = $('panel'),
    screen = $('scene')
  let pointer, prev, joy
  const cancel = () => {
    keys.clear()
    pointer = joy = null
    move.x = move.y = 0
    $('stick').style.transform = ''
  }
  window.addEventListener('blur', cancel)
  panel.onclose = cancel
  const actions = {
    KeyE: g.use,
    Space: g.jump,
    KeyJ: () => g.strike(false),
    KeyK: () => g.strike(true),
    KeyM: () => g.menu(1),
    KeyV: g.camera,
    Tab: () => g.menu(0),
    KeyF: g.chat,
    KeyL: g.shoot,
    KeyG: g.crime,
    Escape: () => g.menu(0),
    KeyQ: g.wheel,
    KeyC: g.cover,
    KeyR: g.rage,
    KeyB: g.ultimate,
  }
  window.addEventListener('keydown', (e) => {
    if (panel.open || $('chat').open || $('wheel').open || $('npcDialog').open || document.body.classList.contains('editing'))
      return
    if (actions[e.code]) {
      e.preventDefault()
      if (!e.repeat) actions[e.code]()
    }
    keys.add(e.code)
  })
  window.addEventListener('keyup', (e) => keys.delete(e.code))
  $('chatBtn').onclick = g.chat
  $('chatClose').onclick = () => $('chat').close()
  $('chat').onclose = cancel
  $('shoot').onclick = g.shoot
  const wheel = $('wheel')
  let choosing = false,
    index = 0
  screen.addEventListener('mousedown', (e) => {
    if (e.button !== 1 || document.body.classList.contains('editing')) return
    e.preventDefault()
    choosing = true
    g.wheel()
    index = Math.max(
      0,
      [...$('radial').children].findIndex((b) => b.classList.contains('chosen')),
    )
  })
  wheel.addEventListener(
    'wheel',
    (e) => {
      const options = [...$('radial').children]
      if (!choosing || !options.length) return
      e.preventDefault()
      index = (index + Math.sign(e.deltaY) + options.length) % options.length
      options.forEach((b, i) => b.classList.toggle('chosen', index === i))
    },
    { passive: false },
  )
  window.addEventListener('mouseup', (e) => {
    if (e.button === 1 && choosing) {
      choosing = false
      if (wheel.open) $('radial').children[index]?.click()
    }
  })
  $('wheelBtn').onclick = g.wheel
  $('hideBtn').onclick = g.cover
  $('burstBtn').onclick = g.rage
  $('specialBtn').onclick = g.ultimate
  $('exitWheel').onclick = () => $('wheel').close()
  $('wheel').onclose = cancel
  $('menuBtn').onclick = () => g.menu(0)
  $('mapbtn').onclick = () => g.menu(1)
  $('profile').onclick = () => g.menu(0)
  $('close').onclick = () => panel.close()
  $('cameraBtn').onclick = g.camera
  $('use').onclick = g.use
  for (const id of ['punch', 'kick', 'run', 'jump']) {
    const btn = $(id)
    btn.onpointerdown = (e) => {
      e.preventDefault()
      btn.setPointerCapture(e.pointerId)
      if (id === 'run') keys.add('ShiftLeft')
      else if (id === 'jump') g.jump()
      else g.strike(id === 'kick')
    }
    btn.onlostpointercapture = () => {
      if (id === 'run') keys.delete('ShiftLeft')
    }
  }
  const pad = $('joy')
  pad.onpointerdown = (e) => {
    joy = e.pointerId
    pad.setPointerCapture(joy)
    pad.onpointermove(e)
  }
  pad.onpointermove = (e) => {
    if (joy !== e.pointerId) return
    const box = pad.getBoundingClientRect(),
      r = box.width * 0.34
    const dx = e.clientX - box.left - box.width / 2,
      dy = e.clientY - box.top - box.height / 2
    const k = Math.max(r, Math.hypot(dx, dy))
    move.x = dx / k
    move.y = dy / k
    $('stick').style.transform = `translate(${move.x * r}px,${move.y * r}px)`
  }
  pad.onlostpointercapture = () => {
    joy = null
    move.x = move.y = 0
    $('stick').style.transform = ''
  }
  screen.onpointerdown = (e) => {
    if (document.body.classList.contains('editing')) return
    pointer = e.pointerId
    prev = e
    screen.setPointerCapture(pointer)
  }
  screen.onpointermove = (e) => {
    if (e.pointerId !== pointer) return
    g.turn((prev.clientX - e.clientX) * 0.007, (e.clientY - prev.clientY) * 0.006)
    prev = e
  }
  screen.onlostpointercapture = () => (pointer = null)
  screen.onwheel = (e) => g.zoom(e.deltaY * 0.006)
  screen.oncontextmenu = (e) => e.preventDefault()
  return () => {
    if (panel.open || $('chat').open || $('wheel').open || $('npcDialog').open || document.body.classList.contains('editing'))
      return [0, 0, false]
    const has = (a, b) => +(keys.has(a) || keys.has(b))
    return [
      move.x + has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft'),
      move.y + has('KeyS', 'ArrowDown') - has('KeyW', 'ArrowUp'),
      !!has('ShiftLeft', 'ShiftRight'),
    ]
  }
}
