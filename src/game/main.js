import './game.css'
import { loadPack, createView, pose, uniforms } from './view.js'

const $ = (id) => document.getElementById(id)
const hair = ['#382332', '#134c79', '#9a452a', '#342144', '#142326']
const key = 'sor-save-03'
let stored
try {
  stored = JSON.parse(localStorage.getItem(key))
} catch {}
async function init() {
  const [db] = await Promise.all([loadPack(), document.fonts.ready])
  const view = createView($('scene'), db)
  const state = { school: stored?.school || 0, hair: stored?.hair || 0 }
  $('nickname').value = stored?.name || 'Rocker'
  let player,
    game,
    started = false,
    prev = performance.now()
  const taxi = view.mesh('sedan'),
    scooter = view.mesh('scooter'),
    train = view.mesh('train'),
    waterScooter = view.mesh('water_scooter'),
    boat = view.mesh('speedboat')
  waterScooter.visible = boat.visible = false
  view.scene.add(taxi, scooter, train, waterScooter, boat)
  function dress() {
    if (player) view.scene.remove(player.root)
    player = view.human(uniforms[state.school], hair[state.hair])
    $('hair').querySelector('i').style.background = hair[state.hair]
    ;[...$('colleges').children].forEach((b, i) => b.classList.toggle('selected', i === state.school))
    const [x, z] = db.sites[state.school]
    player.root.position.set(x, 0, z)
    player.root.rotation.y = 0.31
    scooter.position.set(x - 1.62, 0, z - 0.68)
    scooter.rotation.y = 0.88
    taxi.position.set(x - 9.4, 0, z - 2)
    train.position.set(x - 12, 7.83, z - 10)
    train.visible = state.school !== 3
    view.stream(x, z, true)
    $('credit').textContent = '◆  ' + db.towns[state.school]
  }
  db.schools.forEach((school, i) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.innerHTML = `<i style="--patch:${uniforms[i]}">0${i + 1}</i>${school}`
    b.onclick = () => {
      state.school = i
      dress()
    }
    $('colleges').append(b)
  })
  $('hair').onclick = () => {
    state.hair = (state.hair + 1) % hair.length
    dress()
  }
  dress()
  function frame(ms) {
    const dt = Math.min(0.08, (ms - prev) / 1000),
      t = ms / 1000
    prev = ms
    if (!started) {
      const { x, z } = player.root.position
      const portrait = innerWidth < innerHeight
      const d = portrait ? 6.75 : 4.25,
        theta = 0.48 + 0.09 * Math.sin(t * 0.21)
      view.camera.position.set(x + d * Math.sin(theta), portrait ? 2.3 : 1.79, z + d * Math.cos(theta))
      view.camera.lookAt(x, portrait ? 0.36 : 1.09, z)
      view.camera.setViewOffset(
        innerWidth,
        innerHeight,
        portrait ? 0 : -innerWidth * 0.155,
        portrait ? innerHeight * 0.047 : 0,
        innerWidth,
        innerHeight,
      )
      pose(player, t, 0)
      view.render(x, z, 8.5, t)
    } else if (game) game.tick(dt, t)
    requestAnimationFrame(frame)
  }
  frame(prev)
  $('go').textContent = stored ? 'เข้าเมืองต่อ' : 'เริ่มเล่น'
  $('go').disabled = false
  $('online').onchange = () => {
    $('privacy').hidden = !$('online').checked
  }
  let entering = false
  $('enroll').onsubmit = async (e) => {
    e.preventDefault()
    const name = $('nickname').value.trim()
    if (!name) return $('nickname').focus()
    const save = name === stored?.name && state.school === stored.school ? stored : null
    if (stored && !save && !confirm('เริ่มตัวละครใหม่แทนเซฟเดิมบนเครื่องนี้?')) return
    if (entering) return
    entering = true
    try {
      const { play } = await import('./play.js')
      view.camera.clearViewOffset()
      game = play({
        db,
        view,
        player,
        scooter,
        taxi,
        train,
        waterScooter,
        boat,
        $,
        key,
        save,
        profile: { ...state, name },
        online: $('online').checked,
      })
      started = true
      $('start').hidden = true
      $('hud').hidden = false
    } catch (error) {
      console.error(error)
      entering = false
      $('go').textContent = 'เข้าเมืองไม่สำเร็จ · ลองอีกครั้ง'
    }
  }
}
init().catch((e) => {
  console.error(e)
  $('go').textContent = 'โหลดไม่สำเร็จ · ลองใหม่'
  $('go').disabled = false
  $('go').type = 'button'
  $('go').onclick = () => location.reload()
})
