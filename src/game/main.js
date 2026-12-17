import './game.css'
import './islands.css'
import { login, gameControl } from './account.js'

const $ = (id) => document.getElementById(id)
const hair = ['#382332', '#134c79', '#9a452a', '#342144', '#142326']
let account = null
let key = 'sor-save-03'
let stored = null

try {
  stored = JSON.parse(localStorage.getItem(key) || 'null')
} catch {}

function setWorldStatus(message, detail = '') {
  const status = $('worldStatus')
  if (status) status.textContent = message
  if (detail) console.warn('[BATTLE FIGHT] ' + detail)
}

function init() {
  const state = {
    shoe: stored?.shoe || 0,
    skin: stored?.skin || 0,
    face: stored?.face || 0,
    style: stored?.style || 0,
    school: stored?.school || 0,
    hair: stored?.hair || 0,
  }

  let db = null
  let view = null
  let player = null
  let taxi = null
  let scooter = null
  let train = null
  let game = null
  let dress = () => {}
  let worldReady = false
  let booting = false
  let started = false
  let entering = false
  let prev = performance.now()

  const choices = {
    shoe: ['รองเท้า', 4],
    skin: ['สีผิว', 5],
    face: ['ใบหน้า', 3],
    style: ['ทรงผม', 3],
  }

  function updateChoices() {
    for (const [id, [label, max]] of Object.entries(choices)) {
      const button = $(id)
      button.textContent = label + ' ' + (state[id] + 1)
      button.onclick = () => {
        state[id] = (state[id] + 1) % max
        updateChoices()
        if (player) dress()
      }
    }
  }

  function updateStartButton() {
    const button = $('go')
    if (!account) {
      button.disabled = false
      button.textContent = 'เข้าสู่ระบบก่อน'
    } else if (!worldReady) {
      button.disabled = true
      button.textContent = 'กำลังเตรียมเมือง…'
    } else {
      button.disabled = false
      button.textContent = stored ? 'เข้าเมืองต่อ' : 'เริ่มเล่น'
    }
  }

  function selectAccount(nextAccount) {
    account = nextAccount
    if (!nextAccount) {
      $('adminLink').hidden = true
      key = 'sor-save-03'
      stored = null
      $('nickname').value = 'Rocker'
      updateStartButton()
      return
    }

    $('adminLink').hidden = !['Owner', 'Admin', 'Moderator'].includes(nextAccount.role)
    const sandbox = nextAccount.role !== 'Player' && !$('online').checked
    key = (sandbox ? 'sor-studio-' : 'sor-user-') + nextAccount.id
    try {
      stored = nextAccount.cloudSave || JSON.parse(localStorage.getItem(key) || 'null')
      if (nextAccount.cloudSave) localStorage.setItem(key, JSON.stringify(nextAccount.cloudSave))
    } catch {
      stored = null
    }

    for (const id of ['school', 'hair', 'skin', 'style', 'face', 'shoe']) {
      state[id] = stored?.[id] || 0
    }
    $('nickname').value = stored?.name || nextAccount.user.slice(0, 18)
    updateChoices()
    if (player) dress()
    updateStartButton()
  }

  // Authentication and all entry controls are ready before the world bundle is requested.
  login($, selectAccount)
  $('nickname').value = stored?.name || 'Rocker'
  updateChoices()

  $('hair').onclick = () => {
    state.hair = (state.hair + 1) % hair.length
    $('hair').querySelector('i').style.background = hair[state.hair]
    if (player) dress()
  }

  $('online').onchange = () => {
    $('privacy').hidden = !$('online').checked
    if (account && account.role !== 'Player') selectAccount(account)
  }

  $('retryWorld').onclick = () => {
    if (!booting && !worldReady) void bootWorld()
  }

  $('enroll').onsubmit = async (event) => {
    event.preventDefault()
    if (!account) {
      $('account').showModal()
      $('accountStatus').textContent = 'กรุณาเข้าสู่ระบบก่อนเริ่มเล่น'
      return
    }
    if (!worldReady || !view || !player || !db) {
      setWorldStatus('กำลังเตรียมแผนที่อยู่ — เข้าสู่ระบบได้แล้ว แต่ยังเข้าเมืองไม่ได้')
      return
    }

    const name = $('nickname').value.trim()
    if (!name) return $('nickname').focus()
    const save = name === stored?.name && state.school === (stored?.school ?? 0) ? stored : null
    if (stored && !save && !confirm('เริ่มตัวละครใหม่แทนเซฟเดิมบนเครื่องนี้?')) return
    if (entering) return

    entering = true
    $('go').disabled = true
    $('go').textContent = 'กำลังเชื่อมต่อเซิร์ฟเวอร์…'
    try {
      let presence = null
      try {
        presence = await gameControl({
          action: 'player_presence',
          character_id: account.characterId,
          device_label: /Android/i.test(navigator.userAgent)
            ? 'Android Web'
            : /iPhone|iPad/i.test(navigator.userAgent)
              ? 'iOS Web'
              : 'Desktop Web',
          platform: 'web',
          app_version: '1.1.1',
        })
      } catch (error) {
        // Keep the 1.0-style local city entry available when the presence
        // endpoint is unavailable. Multiplayer and cloud sync can reconnect later.
        console.warn('[BATTLE FIGHT] presence unavailable; entering local city:', error)
        $('accountStatus').textContent = 'เซิร์ฟเวอร์ออนไลน์ไม่พร้อม — กำลังเข้าเมืองโหมดออฟไลน์'
        $('accountError').textContent = ''
      }

      $('go').textContent = 'กำลังเข้าสู่เมือง…'
      // The spawn-area stream is already running from bootWorld(). Do not block
      // player entry by rebuilding the same 80x80 world neighborhood a second time.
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
        online: $('online').checked && Boolean(presence?.session_id),
        sessionId: presence?.session_id || null,
      })
      if (presence?.session_id) {
        const heartbeat = setInterval(() => {
          gameControl({ action: 'heartbeat', session_id: presence.session_id }).catch(() => {})
        }, 20000)
        const leaveSession = () => {
          clearInterval(heartbeat)
          gameControl({ action: 'player_leave', session_id: presence.session_id }).catch(() => {})
        }
        window.addEventListener('pagehide', leaveSession, { once: true })
      }
      started = true
      $('start').hidden = true
      $('hud').hidden = false
    } catch (error) {
      console.error('[BATTLE FIGHT] enter game failed:', error)
      $('accountStatus').textContent = 'เข้าเมืองไม่สำเร็จ กรุณาลองอีกครั้ง'
      $('accountError').textContent = String(error?.message || error).slice(0, 180)
      entering = false
      updateStartButton()
    }
  }

  async function bootWorld() {
    if (booting || worldReady) return
    booting = true
    $('retryWorld').hidden = true
    setWorldStatus('กำลังโหลดแผนที่ 80×80 ในพื้นหลัง…')
    try {
      const { loadPack, createView, pose, uniforms } = await import('./view.js')
      db = await loadPack()
      setWorldStatus('ดาวน์โหลดแผนที่เรียบร้อย กำลังเตรียมฉาก 3D…')
      view = createView($('scene'), db)

      taxi = view.mesh('taxi')
      scooter = view.mesh('scooter')
      train = view.mesh('train')
      view.scene.add(taxi, scooter, train)

      dress = function dressPlayer() {
        if (player) {
          view.scene.remove(player.root)
          player.glow.dispose()
        }
        player = view.human(uniforms[state.school], hair[state.hair], state)
        $('hair').querySelector('i').style.background = hair[state.hair]
        Array.from($('colleges').children).forEach((button, index) => {
          button.classList.toggle('selected', index === state.school)
        })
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

      db.schools.forEach((school, index) => {
        const button = document.createElement('button')
        const patch = document.createElement('i')
        button.type = 'button'
        patch.style.setProperty('--patch', uniforms[index])
        patch.textContent = '0' + (index + 1)
        button.append(patch, document.createTextNode(school))
        button.onclick = () => {
          state.school = index
          dress()
        }
        $('colleges').append(button)
      })

      dress()
      updateStartButton()

      const activeView = view
      function frame(ms) {
        if (view !== activeView) return
        const dt = Math.min(0.08, (ms - prev) / 1000)
        const time = ms / 1000
        prev = ms
        if (!started) {
          const x = player.root.position.x
          const z = player.root.position.z
          const width = Math.max(1, document.documentElement.clientWidth || innerWidth)
          const height = Math.max(1, document.documentElement.clientHeight || innerHeight)
          const portrait = width < height
          const distance = portrait ? 7.8 : 3.95
          const theta = 1.21 + 0.09 * Math.sin(time * 0.21)
          view.camera.position.set(
            x + distance * Math.sin(theta),
            portrait ? 2.3 : 1.79,
            z + distance * Math.cos(theta),
          )
          view.camera.lookAt(x, portrait ? 0.36 : 1.09, z)
          view.camera.setViewOffset(
            width,
            height,
            portrait ? 0 : -width * 0.155,
            portrait ? height * 0.093 : 0,
            width,
            height,
          )
          pose(player, time, 0)
          view.render(x, z, 8.5, time)
        } else if (game) {
          game.tick(dt, time)
        }
        requestAnimationFrame(frame)
      }

      // Start rendering immediately and stream the spawn district in the background.
      // Entry is enabled as soon as the world data, renderer and spawn character exist;
      // the player must not wait for every nearby rail, sign and tile to finish streaming.
      requestAnimationFrame(frame)
      setWorldStatus('กำลังเติมเมืองรอบจุดเกิดในพื้นหลัง…')
      worldReady = true
      updateStartButton()
      void view.stream(player.root.position.x, player.root.position.z, true)
        .then(() => {
          if (!started) setWorldStatus('เมืองเริ่มต้นพร้อมแล้ว — เข้าเล่นได้ทันที')
        })
        .catch((error) => {
          console.warn('[BATTLE FIGHT] background spawn stream failed:', error)
          setWorldStatus('กำลังโหลดพื้นที่เมืองต่อในพื้นหลัง', error?.message || error)
        })
    } catch (error) {
      console.error('[BATTLE FIGHT] world boot failed:', error)
      worldReady = false
      setWorldStatus('โหลดแผนที่ไม่สำเร็จ แต่หน้าเข้าสู่ระบบยังใช้งานได้', error?.message || error)
      $('retryWorld').hidden = false
      $('retryWorld').textContent = 'ลองโหลดแผนที่อีกครั้ง'
      if (view?.renderer) {
        view.renderer.dispose()
        view = null
        player = null
      }
      updateStartButton()
    } finally {
      booting = false
    }
  }

  // Do not keep a full-screen map loader above the entry screen.
  $('loading').hidden = true
  $('start').hidden = false
  updateStartButton()
  setWorldStatus('หน้าเข้าสู่ระบบพร้อมใช้งาน — กำลังโหลดเมืองเบื้องหลัง…')

  // Give the browser a paint before requesting the large Three.js bundle and world pack.
  requestAnimationFrame(() => {
    requestAnimationFrame(() => void bootWorld())
  })
}

try {
  init()
} catch (error) {
  console.error('[BATTLE FIGHT] entry initialization failed:', error)
  $('loading').hidden = true
  $('start').hidden = false
  $('accountStatus').textContent = 'หน้าเข้าสู่ระบบยังพร้อมใช้งาน แต่ระบบเกมเริ่มต้นไม่สำเร็จ'
  $('accountError').textContent = String(error?.message || error).slice(0, 180)
  $('retryWorld').hidden = false
}
