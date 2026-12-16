import './game.css'
import './islands.css'
import { login, gameControl } from './account.js'

const $ = (id) => document.getElementById(id)
const hair = ['#382332', '#134c79', '#9a452a', '#342144', '#142326']
let account = null,
  key = 'sor-save-03'
let stored
try {
  stored = JSON.parse(localStorage.getItem(key))
} catch {}
function setLoading(status, hint = '') {
  const label = $('loadingStatus')
  const detail = $('loadingHint')
  if (label) label.textContent = status
  if (detail) detail.textContent = hint
}
async function init() {
  // Bind account controls immediately; authentication must not wait for the 80×80 world pack.
  $('go').disabled = true
  $('go').textContent = 'กำลังตรวจสอบบัญชี…'
  let applyAccount = null
  let pendingAccount
  login($, (nextAccount) => {
    if (applyAccount) applyAccount(nextAccount)
    else pendingAccount = nextAccount
  })
  // The full-screen splash sits above the entry UI (z-index: 40). Hide it now
  // so Login/Register remain tappable while the large world pack loads.
  $('loading').hidden = true
  $('go').textContent = 'เข้าสู่ระบบก่อน'
  setLoading('RIVERSIDE CITY / กำลังโหลดข้อมูลเมือง', 'กำลังอ่านแผนที่ 80×80…')
  // Character controls are bound before loading Three.js or the world pack.
  // They retain the player's choices while the large 3D scene is still loading.
  const state = {
    shoe: stored?.shoe || 0,
    skin: stored?.skin || 0,
    face: stored?.face || 0,
    style: stored?.style || 0,
    school: stored?.school || 0,
    hair: stored?.hair || 0,
  }
  $('nickname').value = stored?.name || 'Rocker'
  let player, dress = () => {}
  const choices = { shoe: ['รองเท้า', 4], skin: ['สีผิว', 5], face: ['ใบหน้า', 3], style: ['ทรงผม', 3] }
  function update() {
    for (const [k, [name, max]] of Object.entries(choices)) {
      $(k).textContent = name + ' ' + (state[k] + 1)
      $(k).onclick = () => {
        state[k] = (state[k] + 1) % max
        update()
        if (player) dress()
      }
    }
  }
  $('hair').onclick = () => {
    state.hair = (state.hair + 1) % hair.length
    if (player) dress()
    else $('hair').querySelector('i').style.background = hair[state.hair]
  }
  update()
  // Load the heavy Three.js/world module only after account and character controls are active.
  const { loadPack, createView, pose, uniforms } = await import('./view.js')
  const db = await loadPack()
  setLoading('RIVERSIDE CITY / กำลังสร้างโลก 3D', 'กำลังเตรียมโมเดล แสง และกล้อง…')
  const view = createView($('scene'), db)
  let game,
    started = false,
    prev = performance.now()
  const taxi = view.mesh('taxi'),
    scooter = view.mesh('scooter'),
    train = view.mesh('train')
  view.scene.add(taxi, scooter, train)
  dress = function dress() {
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
    $('credit').textContent = '◆  ' + db.towns[0]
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
  // Create the initial character as soon as the world pack is ready.
  dress()
  function selectAccount(a) {
    account = a
    if (!a) {
      $('adminLink').hidden = true
      key = 'sor-save-03'
      stored = null
      $('nickname').value = 'Rocker'
      $('go').disabled = true
      $('go').textContent = 'เข้าสู่ระบบก่อน'
      return
    }
    $('adminLink').hidden = !['Owner', 'Admin', 'Moderator'].includes(a.role)
    const sandbox = a.role !== 'Player' && !$('online').checked
    key = (sandbox ? 'sor-studio-' : 'sor-user-') + a.id
    try {
      stored = a.cloudSave || JSON.parse(localStorage.getItem(key) || 'null')
      if (a.cloudSave) localStorage.setItem(key, JSON.stringify(a.cloudSave))
    } catch {
      stored = null
    }
    for (const k of ['school', 'hair', 'skin', 'style', 'face', 'shoe']) state[k] = stored?.[k] || 0
    $('nickname').value = stored?.name || a.user.slice(0, 18)
    $('go').textContent = stored ? 'เข้าเมืองต่อ' : 'เริ่มเล่น'
    $('go').disabled = false
    update()
    dress()
  }
  $('go').disabled = true
  applyAccount = selectAccount
  if (pendingAccount !== undefined) selectAccount(pendingAccount)
  $('go').textContent = account ? (stored ? 'เข้าเมืองต่อ' : 'เริ่มเล่น') : 'เข้าสู่ระบบก่อน'
  update()
  // Populate the spawn-area meshes before revealing the entry screen.
  // Without this first stream the camera renders an empty scene until Start is pressed.
  setLoading('RIVERSIDE CITY / กำลังเตรียมเมืองเริ่มต้น', 'กำลังโหลดอาคาร ถนน และสภาพแวดล้อมรอบจุดเกิด…')
  // Build the spawn area in small frame-sized batches so mobile browsers
  // can keep painting the login screen and accepting taps while the city streams.
  void view.stream(player.root.position.x, player.root.position.z, true).catch((error) => {
    console.error('[BATTLE FIGHT] spawn area stream failed:', error)
    $('accountStatus').textContent = 'ฉากเมืองยังโหลดไม่ครบ สามารถเข้าสู่ระบบได้ และลองโหลดเมืองอีกครั้ง'
    $('accountError').textContent = String(error?.message || error).slice(0, 180)
  })
  function frame(ms) {
    const dt = Math.min(0.08, (ms - prev) / 1000),
      t = ms / 1000
    prev = ms
    if (!started) {
      const { x, z } = player.root.position
      const viewportWidth = Math.max(1, document.documentElement.clientWidth || innerWidth)
      const viewportHeight = Math.max(1, document.documentElement.clientHeight || innerHeight)
      const portrait = viewportWidth < viewportHeight
      const d = portrait ? 7.8 : 3.95,
        theta = 1.21 + 0.09 * Math.sin(t * 0.21)
      view.camera.position.set(x + d * Math.sin(theta), portrait ? 2.3 : 1.79, z + d * Math.cos(theta))
      view.camera.lookAt(x, portrait ? 0.36 : 1.09, z)
      view.camera.setViewOffset(
        viewportWidth,
        viewportHeight,
        portrait ? 0 : -viewportWidth * 0.155,
        portrait ? viewportHeight * 0.093 : 0,
        viewportWidth,
        viewportHeight,
      )
      pose(player, t, 0)
      view.render(x, z, 8.5, t)
    } else if (game) game.tick(dt, t)
    requestAnimationFrame(frame)
  }
  // Let the loading screen paint before the first expensive WebGL frame.
  requestAnimationFrame(() => {
    $('loading').hidden = true
    requestAnimationFrame(frame)
  })
  $('online').onchange = () => {
    $('privacy').hidden = !$('online').checked
    if (account && account.role !== 'Player') selectAccount(account)
  }
  let entering = false
  $('enroll').onsubmit = async (e) => {
    e.preventDefault()
    if (!account) {
      $('account').showModal()
      $('accountStatus').textContent = 'กรุณาเข้าสู่ระบบก่อนเริ่มเล่น'
      return
    }
    const name = $('nickname').value.trim()
    if (!name) return $('nickname').focus()
    let save = name === stored?.name && state.school === stored.school ? stored : null
    if (stored && !save && !confirm('เริ่มตัวละครใหม่แทนเซฟเดิมบนเครื่องนี้?')) return
    if (entering) return
    entering = true
    try {
      let presence
      try {
        presence = await gameControl({
          action: 'player_presence',
          character_id: account.characterId,
          device_label: /Android/i.test(navigator.userAgent) ? 'Android Web' : /iPhone|iPad/i.test(navigator.userAgent) ? 'iOS Web' : 'Desktop Web',
          platform: 'web',
          app_version: '0.5.0',
        })
      } catch (error) {
        $('go').textContent = error.message || 'ไม่สามารถเข้าสู่เซิร์ฟเวอร์ได้'
        entering = false
        return
      }
      $('go').textContent = 'กำลังเตรียมเมือง…'
      $('go').disabled = true
      await view.stream(player.root.position.x, player.root.position.z, true)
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
        sessionId: presence.session_id,
      })
      const heartbeat = setInterval(() => {
        gameControl({ action: 'heartbeat', session_id: presence.session_id }).catch(() => {})
      }, 20000)
      const leaveSession = () => {
        clearInterval(heartbeat)
        gameControl({ action: 'player_leave', session_id: presence.session_id }).catch(() => {})
      }
      window.addEventListener('pagehide', leaveSession, { once: true })
      started = true
      $('start').hidden = true
      $('hud').hidden = false
    } catch (error) {
      console.error(error)
      entering = false
      $('go').disabled = false
      $('go').textContent = 'เข้าเมืองไม่สำเร็จ · ลองอีกครั้ง'
    }
  }
}
init().catch((e) => {
  console.error('[BATTLE FIGHT] game boot failed:', e)
  // Keep the entry/login layer interactive even if the 3D world bundle fails.
  $('loading').hidden = true
  $('start').hidden = false
  $('accountStatus').textContent = 'ระบบฉาก 3D ยังโหลดไม่สำเร็จ สามารถเข้าสู่ระบบได้'
  $('accountError').textContent = String(e?.message || e).slice(0, 180)
  $('go').disabled = true
  $('go').textContent = 'รอระบบเมืองพร้อมใช้งาน'
})
