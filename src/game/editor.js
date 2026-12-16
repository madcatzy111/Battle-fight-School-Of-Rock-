import {
  Box3,
  PerspectiveCamera,
  Scene,
  Color,
  DirectionalLight,
  HemisphereLight,
  Raycaster,
  Vector2,
  Vector3,
  Plane,
  Group,
} from 'three'
import { clamp } from './rules.js'

const labels = {
  phone: 'ตู้โทรศัพท์',
  post: 'ไปรษณีย์',
  skywalk: 'สะพานลอย',
  signal: 'สัญญาณไฟ',
  aircraft: 'เครื่องบิน',
  toll: 'ด่าน',
  mascot: 'มาสคอต',
  thai_bus: 'รถเมล์',
  bus_stop: 'ป้ายรถ',
  park_gate: 'สวนสนุก',
  carousel: 'ม้าหมุน',
  riverside_market: 'ตลาด',
  chinatown_temple: 'ศาลเจ้า',
  police_hq: 'โรงพัก',
  bank: 'ธนาคาร',
  industrial_warehouse: 'โกดัง',
  fishing_harbor_hall: 'ท่าเรือ',
  western_campus: 'วิทยาลัย',
  sport_park: 'สนาม',
  road: 'ถนน',
  express: 'ถนนใหญ่',
  highway_deck: 'ทางด่วนยกระดับ',
  highway_ramp: 'ทางขึ้นทางด่วน',
  garage: 'อู่ช่างกล',
  inn: 'ร้านอาหาร',
  hall: 'ร้านทอง / ธนาคาร',
  mini: 'ร้านเสื้อผ้า',
  rural_wood_house: 'บ้านไม้',
  riverside_stilt_house: 'บ้านริมน้ำ',
  suburban_villa: 'บ้านเดี่ยว',
  seven_store: 'ร้านสะดวกซื้อ',
  thai_restaurant: 'ร้านอาหารไทย',
  clothing_store: 'ร้านเสื้อผ้า',
  auto_garage: 'อู่ซ่อมรถ',
  weapon_store: 'ร้านอาวุธ',
  junction: 'แยก',
  sala: 'ศาลาริมน้ำ',
  clock: 'หอนาฬิกา',
  gate: 'ซุ้มจีน',
  observatory: 'หอดูดาว',
  windmill: 'กังหันลม',
  beacon: 'ประภาคาร',
  stage: 'เวทีดนตรี',
  tanks: 'โรงงาน',
  mart: 'ร้านสะดวกซื้อ',
  dojo: 'ยิม',
  arcade: 'ศูนย์การค้า',
  depot: 'โชว์รูม',
  loft: 'อาคารพัก',
  ad: 'ป้ายประชาสัมพันธ์',
  cart: 'รถเข็น',
  tree: 'ต้นไม้',
  atm: 'ตู้ ATM',
  viaduct: 'สะพาน',
  track: 'ทางรถไฟ',
  hub: 'ลานเกิด',
  stair: 'บันได',
  college: 'วิทยาลัย',
}
const name = 'sor-citykit-04'
export function cityEditor(view, p, notice, admin) {
  const group = new Group()
  view.scene.add(group)
  let data = [],
    draft,
    kit,
    ui,
    cursor,
    x,
    z,
    high = 39,
    rotation = 0,
    scale = 1,
    height = 0,
    snap = 1,
    chosen = 'tree',
    caption,
    status
  const camera = view.camera,
    ray = new Raycaster(),
    ground = new Plane(new Vector3(0, 1, 0), 0)
  const cache = new Map(),
    thumbnails = new Map(),
    pending = [],
    history = []
  let moving = -1
  function snapshot() {
    history.push(draft.slice())
    if (history.length > 64) history.shift()
  }
  function drawNext() {
    if (!pending.length) return
    const [k, canvas] = pending.shift()
    if (!cache.has(k)) return
    const subject = cache.get(k).clone(),
      scene = new Scene(),
      lens = new PerspectiveCamera(31, 1.7, 0.02, 1000)
    const box = new Box3().setFromObject(subject),
      target = box.getCenter(new Vector3()),
      radius = box.getSize(new Vector3()).length() * 0.5
    lens.position.copy(target).addScaledVector(new Vector3(0.76, 0.59, 1).normalize(), 3.82 * radius)
    lens.lookAt(target)
    const sun = new DirectionalLight(0xffeed7, 2.1)
    sun.position.set(2, 5, 3)
    scene.background = new Color(0x162b40)
    scene.add(subject, sun, new HemisphereLight(0xe9f8ff, 0xf5cdb6, 2))
    const r = view.renderer
    const [w, h] = [canvas.width, canvas.height]
    r.setViewport(0, 0, w / r.getPixelRatio(), h / r.getPixelRatio())
    r.render(scene, lens)
    canvas.getContext('2d').drawImage(r.domElement, 0, r.domElement.height - h, w, h, 0, 0, w, h)
    r.setViewport(0, 0, innerWidth, innerHeight)
    thumbnails.set(k, canvas)
  }
  async function load() {
    if (!kit) {
      const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js')
      kit = await new GLTFLoader().loadAsync('./models/CityKit.glb?v=2000')
      for (const ob of kit.scene.children) cache.set(ob.name, ob)
    }
  }
  function object(record) {
    const { k, x, z, r, s, h, msg } = record
    const ob = cache.get(k).clone()
    ob.position.set(x, h, z)
    ob.rotation.y = r
    ob.scale.setScalar(s)
    if (k === 'ad' && msg) {
      const sign = view.sign(msg)
      sign.position.set(0, 4.13, 0.14)
      ob.add(sign)
    }
    return ob
  }
  function redraw(records) {
    group.clear()
    for (const o of records) if (cache.has(o.k)) group.add(object(o))
  }
  try {
    data = JSON.parse(localStorage.getItem(name) || '[]')
  } catch {}
  if (data.length)
    load()
      .then(() => redraw(data))
      .catch(() => notice('เปิดชุดโมเดลไม่ได้'))
  function button(node, text, on) {
    const b = document.createElement('button')
    b.textContent = text
    b.onclick = on
    node.append(b)
    return b
  }
  function refresh() {
    if (!ui) return
    status.textContent =
      (moving >= 0 ? 'แตะจุดใหม่ • ' : '') +
      '×' +
      scale.toFixed(2) +
      '  /  ' +
      Math.round((rotation * 180) / Math.PI) +
      '°  /  ' +
      height.toFixed(1) +
      ' ม. • ' +
      draft.length +
      ' ชิ้น'
    for (const b of ui.querySelectorAll('[data-prefab]'))
      b.classList.toggle('chosen', chosen === b.dataset.prefab)
    caption.hidden = chosen !== 'ad'
  }
  function stop(save) {
    if (save) {
      try {
        localStorage.setItem(name, JSON.stringify(draft))
        data = draft
      } catch {
        notice('พื้นที่จัดเก็บไม่เพียงพอ')
        return
      }
    }
    pending.length = history.length = 0
    moving = -1
    redraw(data)
    ui.remove()
    ui = null
    document.body.classList.remove('editing')
    view.stream(p.x, p.z, true)
    notice(save ? 'บันทึกเมืองในเครื่องแล้ว' : 'ออกจากสตูดิโอ')
  }
  function aim(e) {
    ray.setFromCamera(
      new Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2),
      camera,
    )
    const q = ray.ray.intersectPlane(ground, new Vector3())
    if (!q) return null
    return {
      k: chosen,
      x: Math.round(q.x / snap) * snap,
      z: Math.round(q.z / snap) * snap,
      h: height,
      r: rotation,
      s: scale,
      msg: chosen === 'ad' ? caption.value.trim() : '',
    }
  }
  async function start() {
    if (!admin || ui) return
    try {
      await load()
    } catch {
      notice('โหลด CityKit.glb ไม่สำเร็จ')
      return
    }
    document.body.classList.add('editing')
    draft = data.slice()
    x = p.x
    z = p.z
    ui = document.createElement('section')
    ui.id = 'studio'
    ui.innerHTML =
      '<div class="studioBar"><strong>STUDIO　/　แผนที่ 3D</strong></div><div class="stage"></div><aside><b>คลังโมเดล GLB</b><div class="library"></div><input maxlength="56" placeholder="ข้อความบนป้าย"/><p></p><div class="adjust"></div><small>แตะเพื่อวาง • ลากเลื่อนกล้อง • สิ่งตกแต่งในเครื่องเท่านั้น</small></aside>'
    document.body.append(ui)
    const top = ui.firstChild,
      palette = ui.querySelector('.library'),
      adjust = ui.querySelector('.adjust'),
      stage = ui.querySelector('.stage')
    status = ui.querySelector('p')
    caption = ui.querySelector('input')
    caption.value = 'School Of Rock • ข่าวประจำวัน'
    button(top, '−', () => (high = Math.min(89, high + 6)))
    button(top, '+', () => (high = Math.max(12, high - 6)))
    button(top, 'ย้อนกลับ', () => {
      moving = -1
      if (history.length) draft = history.pop()
      redraw(draft)
      refresh()
    })
    button(top, 'ยกเลิก', () => stop(false))
    button(top, 'บันทึกแผนที่', () => stop(true)).className = 'save'
    button(palette, 'ย้ายชิ้นงาน', () => {
      chosen = 'move'
      moving = -1
      refresh()
    }).dataset.prefab = 'move'
    for (const [k, label] of Object.entries(labels)) {
      if (!cache.has(k)) continue
      const b = button(palette, label, () => {
        moving = -1
        chosen = k
        refresh()
      })
      b.dataset.prefab = k
      const cn = thumbnails.get(k) || document.createElement('canvas')
      if (!thumbnails.has(k)) {
        cn.width = 136
        cn.height = 80
        pending.push([k, cn])
      }
      b.prepend(cn)
      b.draggable = true
      b.ondragstart = (e) => {
        chosen = k
        moving = -1
        refresh()
        e.dataTransfer.setData('text/plain', k)
      }
    }
    button(palette, 'ลบใกล้จุด', () => {
      chosen = 'erase'
      moving = -1
      refresh()
    }).dataset.prefab = 'erase'
    for (const [label, act] of [
      ['↶ 15°', () => (rotation -= Math.PI / 12)],
      ['↷ 15°', () => (rotation += Math.PI / 12)],
      ['สูงขึ้น', () => (height += 0.5)],
      ['ต่ำลง', () => (height -= 0.5)],
      ['ย่อ', () => (scale = Math.max(0.25, scale - 0.25))],
      ['ขยาย', () => (scale = Math.min(4, scale + 0.25))],
    ]) {
      button(adjust, label, () => {
        act()
        refresh()
      })
    }
    const grid = button(adjust, 'กริด 1 ม.', () => {
      snap = snap === 1 ? 0.25 : 1
      grid.textContent = 'กริด ' + snap + ' ม.'
    })
    button(adjust, 'จุดเริ่ม', () => {
      x = p.x
      z = p.z
    })
    stage.ondragover = (e) => e.preventDefault()
    stage.ondrop = (e) => {
      e.preventDefault()
      const o = aim(e)
      if (!o || o.k !== e.dataTransfer.getData('text/plain') || !cache.has(o.k) || draft.length >= 200)
        return
      snapshot()
      draft.push(o)
      redraw(draft)
      refresh()
    }
    stage.onpointerdown = (e) => {
      cursor = [e.clientX, e.clientY, x, z]
      stage.setPointerCapture(e.pointerId)
    }
    stage.onpointermove = (e) => {
      if (!cursor) return
      x = clamp(cursor[2] - ((e.clientX - cursor[0]) * high) / innerHeight, -10220, 10220)
      z = clamp(cursor[3] - ((e.clientY - cursor[1]) * high * 1.35) / innerHeight, -10220, 10220)
    }
    stage.onpointerup = (e) => {
      const start = cursor
      cursor = null
      if (!start || Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 6) return
      const o = aim(e)
      if (!o) return
      if (chosen === 'erase' || chosen === 'move') {
        let best = 5,
          id = -1
        draft.forEach(({ x, z }, i) => {
          const d = Math.hypot(x - o.x, z - o.z)
          if (d < best) {
            best = d
            id = i
          }
        })
        if (id !== -1) {
          if (chosen === 'erase') {
            snapshot()
            draft.splice(id, 1)
          } else {
            const a = draft[id]
            moving = id
            chosen = a.k
            rotation = a.r
            scale = a.s
            height = a.h
            caption.value = a.msg || ''
          }
        }
      } else if (moving >= 0) {
        snapshot()
        draft[moving] = o
        moving = -1
      } else if (draft.length < 200) {
        snapshot()
        draft.push(o)
      }
      redraw(draft)
      refresh()
    }
    stage.onpointercancel = () => (cursor = null)
    stage.onwheel = (e) => {
      high = clamp(high + e.deltaY * 0.04, 12, 89)
    }
    refresh()
  }
  function tick(t) {
    drawNext()
    camera.position.set(x, high, z + high * 0.53)
    camera.lookAt(x, 0, z)
    view.stream(x, z)
    view.render(x, z, 10, t)
  }
  return {
    start,
    tick,
    get active() {
      return !!ui
    },
  }
}
