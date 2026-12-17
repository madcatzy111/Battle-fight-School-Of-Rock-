import './game.css'
import './islands.css'
import { login } from './account.js'
import { loadPack, createView, pose, uniforms } from './view.js'

const $ = (id) => document.getElementById(id)
const hair = ['#382332', '#134c79', '#9a452a', '#342144', '#142326']
let account = null,
  key = 'sor-save-03'
let stored
try {
  stored = JSON.parse(localStorage.getItem(key))
} catch {}
let earlyAccount,pending=a=>{earlyAccount=a}
login($,a=>pending(a))
async function init() {
  const db = await loadPack()
  const view = createView($('scene'), db)
  const state = {
    gender:stored?.gender||0,
    trade:stored?.trade||'ช่างกล',
    shoe: stored?.shoe || 0,
    skin: stored?.skin || 0,
    face: stored?.face || 0,
    style: stored?.style || 0,
    school: stored?.school || 0,
    hair: stored?.hair || 0,
  }
  $('nickname').value = stored?.name || 'Rocker'
  let player,
    game,
    started = false,
    prev = performance.now()
  const taxi = view.mesh('taxi'),
    scooter = view.mesh('scooter'),
    train = view.mesh('train')
  view.scene.add(taxi, scooter, train)
  function dress() {
    if (player) {
      view.scene.remove(player.root)
      player.glow.dispose()
    }
    player = view.human(uniforms[state.school], hair[state.hair], state)
    $('hair').querySelector('i').style.background = hair[state.hair]
    ;[...$('colleges').children].forEach((b, i) => b.classList.toggle('selected', i === state.school))
    const [x, z] = db.sites[0]
    player.root.position.set(x, 0, z)
    player.root.rotation.y = 0.84
    scooter.position.set(x - 1.31, 0, z + 1.7)
    scooter.rotation.y = 0.88
    taxi.position.set(x - 9.4, 0, z + 4.7)
    train.position.set(x - 12, 7.83, z - 10)
    train.visible = true
    view.stream(x, z, true)
    $('credit').textContent = '◆  ' + db.towns[0]
  }
  db.schools.forEach((school, i) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.innerHTML = `<i style="--patch:${uniforms[i]}">0${i + 1}</i>${school}`
    b.onclick = () => {
      if (stored) return
      state.school = i
      dress()
    }
    $('colleges').append(b)
  })
  $('hair').onclick = () => {
    state.hair = (state.hair + 1) % hair.length
    dress()
  }
  const choices = { shoe: ['รองเท้า', 4], skin: ['สีผิว', 5], face: ['ใบหน้า', 3], style: ['ทรงผม', 3] }
  $('gender').onchange=()=>{state.gender=$('gender').selectedIndex;dress()}
  $('trade').onchange=()=>{state.trade=$('trade').value}
  function update() {
    $('gender').selectedIndex=state.gender
    $('trade').value=state.trade
    $('gender').disabled=$('trade').disabled=!!stored
    for(const button of $('colleges').children)button.disabled=!!stored
    $('schoolTip').textContent=stored?'สถาบันประจำตัว • เลือกแล้ว':'เลือกสถาบัน • ยืนยันถาวรเมื่อเริ่มเล่น'
    for (const [k, [name, max]] of Object.entries(choices)) {
      $(k).textContent = name + ' ' + (state[k] + 1)
      $(k).onclick = () => {
        state[k] = (state[k] + 1) % max
        update()
      }
    }
    dress()
  }
  function selectAccount(a) {
    const sandbox = a.role !== 'Player' && !$('online').checked
    key = (sandbox ? 'sor-studio-' : 'sor-user-') + a.id
    account = a
    try{stored = JSON.parse(localStorage.getItem(key) || 'null')}catch{stored=null}
    state.gender=stored?.gender||0;state.trade=stored?.trade||'ช่างกล'
    for (const k of ['school', 'hair', 'skin', 'style', 'face', 'shoe']) state[k] = stored?.[k] || 0
    $('nickname').value = stored?.name || (a.user.includes('@')?'Rocker':a.user.slice(0,18))
    $('go').textContent = stored ? 'เข้าเมืองต่อ' : 'เริ่มเล่น'
    update()
  }
  pending=selectAccount
  if(earlyAccount)selectAccount(earlyAccount)
  update()
  function frame(ms) {
    const dt = Math.min(0.08, (ms - prev) / 1000),
      t = ms / 1000
    prev = ms
    if (!started) {
      const { x, z } = player.root.position
      const portrait = innerWidth < innerHeight
      const d = portrait ? 7.8 : 3.95,
        theta = 1.21 + 0.09 * Math.sin(t * 0.21)
      view.camera.position.set(x + d * Math.sin(theta), portrait ? 2.3 : 1.79, z + d * Math.cos(theta))
      view.camera.lookAt(x, portrait ? 0.36 : 1.09, z)
      view.camera.setViewOffset(
        innerWidth,
        innerHeight,
        portrait ? 0 : -innerWidth * 0.155,
        portrait ? innerHeight * 0.093 : 0,
        innerWidth,
        innerHeight,
      )
      pose(player, t, 0)
      view.render(x, z, 8.5, t)
    } else if (game) game.tick(dt, t)
    requestAnimationFrame(frame)
  }
  frame(prev)
  $('loading').hidden = true
  $('go').textContent = stored ? 'เข้าเมืองต่อ' : 'เริ่มเล่น'
  $('go').disabled = false
  $('online').onchange = () => {
    $('privacy').hidden = !$('online').checked
    if (account && account.role !== 'Player') selectAccount(account)
  }
  let entering = false
  $('enroll').onsubmit = async (e) => {
    e.preventDefault()
    const name = $('nickname').value.trim()
    if (!name) return $('nickname').focus()
    let save = stored || null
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
        $,
        key,
        account,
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
  $('loading').hidden = true
  console.error(e)
  $('go').textContent = 'โหลดไม่สำเร็จ · ลองใหม่'
  $('go').disabled = false
  $('go').type = 'button'
  $('go').onclick = () => location.reload()
})
