import { Group, PointLight, Mesh, BoxGeometry, MeshStandardMaterial } from 'three'
import { clamp } from './rules.js'
import { route, stationName } from './islands.js'
import { pose } from './view.js'

export function spaces({ view, db, p, train, notice, getPlayer, menu, saveGame }) {
  const interior = new Group(),
    cabin = new Group(),
    light = new PointLight(0xffeed3, 34, 15)
  const scene = view.scene,
    cam = view.camera
  scene.add(interior, cabin)
  cabin.add(view.mesh('carriage'))
  cabin.visible = false
  const st = db.rail.flatMap((line, i) => line.map(([x, z], j) => ({ x: x - db.stairsOffset, z: z + 23.8, i, j })))
  let door = null,
    journey = null,
    yaw = 0,
    vertical = 0,
    ox = 0,
    oz = 0,
    height = 0,
    station = null,
    sleep = 0,
    walk = 0
  const me = () => getPlayer()
  function part(key, x, z, a = 0, s = 1) {
    const o = view.mesh(key)
    o.position.set(x, 0, z)
    o.rotation.y = a
    o.scale.setScalar(s)
    interior.add(o)
    return o
  }
  const glass=new Mesh(new BoxGeometry(2.02,2.94,.035), new MeshStandardMaterial({color:0x8fddff,roughness:.16,transparent:true,opacity:.28,depthWrite:false}))
  glass.position.set(0,1.52,4.96)
  const exitBoard=view.sign('EXIT  •  ทางออก')
  exitBoard.position.set(0,3.52,4.8)
  exitBoard.rotation.y=Math.PI
  exitBoard.scale.setScalar(.6)
  const attendants=['#137aaa','#eb6d37'].map((color,i)=>{
    const person=view.human(color,'#362633',{face:i,style:i,gender:i})
    person.root.position.set(i?2.35:-1.7,0,i?.32:-2.7)
    person.root.removeFromParent()
    return person
  })
  function furnish() {
    interior.clear()
    const id = door.name.length + Math.abs(Math.round(door.x)) + Math.abs(Math.round(door.z))
    part('room' + (id % 4), 0, 0)
    interior.add(glass,exitBoard)
    if(!door.private && door.type!=='holding') for(const npc of attendants) interior.add(npc.root)
    const sign = view.sign(door.name)
    sign.position.set(0, 3, -4.51)
    interior.add(sign)
    light.position.set(0, 3.55, 0)
    interior.add(light)
    if (door.type === 'holding' || door.name === 'เรือนจำ') {
      part('cell_gate', 0, 1.9)
      part('teak_seat', -2, -2)
      part('bed', 3, -2)
      const guard = attendants[0]
      guard.cap.visible = true
      guard.root.position.set(-1.7, 0, 0.7)
      pose(guard, 0, 0)
      interior.add(guard.root)

    } else if (door.name === 'โรงพยาบาล') {
      part('bed', -3, -2)
      part('bed', 3, -2)
      part('till', 0, 0.1)
      part('rack', -4, -3.7)
    } else if (door.private && door.floor === 2) {
      part('dining', 0, -1.91)
      part('cooler', -4.39, -3.65)
      part('till', 3, -2.14)
    } else if (door.private && door.floor === 3) {
      part('boutique', -3, -3)
      part('sofa', 2.63, -3.82)
      part('rack', 3, 1.92)
    } else if (door.private && door.floor === 4) {
      part('racer', -1, -1)
      part('rack', 3, -3)
      part('sofa', -3, -3)
    } else if (door.private) {
      for (const i of p.furniture?.[[Math.round(door.x * 10), Math.round(door.z * 10)].join(',')] || [])
        part(['sofa', 'rack', 'cooler'][i], [-2.7, 0, 2.7][i], -2.16, 0, 0.63)
      const side = p.decor % 2 ? 1 : -1
      part('bed', side * 3.4, -2.62)
      part('sofa', -side * 3.68, -0.5, (side * Math.PI) / 2)
      part('rack', -side * 2.32, -4.19)
      if (p.decor > 0) part('tree', -side * 4.8, 3.48, 0, 0.48)
      if (p.decor > 1) part('till', side * 4, 1.5, (-side * Math.PI) / 2, 0.81)
      if (p.decor > 2) part('sofa', -side * 2.92, 3.41, Math.PI)
    } else {
      const gym = door.type === 'dojo' && door.name.includes('ยิม')
      if (gym) {
        for (let k = -1; k <= 1; k++) part('punchbag', k * 3.5, -1.81)
        part('sofa', -4.72, 1.25, Math.PI / 2)
      } else {
        part('till', 0, -1.83)
        for (const s of [-1, 1]) {
          const cafe = door.name === 'ครัวบ้านเรา',
            fashion = door.name === 'แฟชั่น' || door.name === 'ห้าง'
          part(
            cafe ? 'sofa' : fashion ? 'boutique' : door.name === '7-ELEVEN' ? 'cooler' : 'rack',
            s * 4.81,
            0.95,
            (-s * Math.PI) / 2,
          )
          part(
            ['garage', 'depot'].includes(door.type)
              ? 'racer'
              : fashion
                ? 'boutique'
                : cafe
                  ? 'dining'
                  : 'rack',
            s * 3.63,
            -3.64,
            0,
            1.14,
          )
        }
        if (door.name === 'ครัวบ้านเรา') {
          part('dining', 2.9, 0.57)
          part('dining', -2.9, 0.57)
        }
        if (door.type === 'college') {
          for (let j = -1; j <= 1; j++) part('sofa', j * 2.97, 1.85, Math.PI, 0.76)
        }
      }
    }
  }
  function enter(o) {
    door = { ...o,x:Number.isFinite(o.x)?o.x:p.x,z:Number.isFinite(o.z)?o.z:p.z }
    scene.userData.shop=door
    const angle=door.rotation||0
    interior.rotation.y=angle
    interior.scale.x=clamp((door.width||12)/12,.69,1.25)
    interior.scale.z=clamp((door.depth||10)/10,.7,1.25)
    attendants[0].cap.visible=false
    attendants[0].root.position.set(-1.7,0,-2.7)
    door.floor = 1
    ox = 0
    oz = 3.4
    vertical = 0
    yaw = 0
    walk = 0
    interior.position.set(door.cx??p.x,.14,door.cz??p.z)
    interior.updateMatrixWorld(true)
    furnish()
    notice('เดินในอาคาร • E ใช้บริการ • กลับประตูเพื่อออก')
  }
  function exit() {
    door = null
    delete scene.userData.shop
    interior.clear()
    journey = null
    cabin.visible = false
    sleep = 0
    station = null
    me().root.visible = true
  }
  function stairs() {
    const station = st.find((q) => Math.abs(p.x - q.x) < 1.35 && Math.abs(p.z - q.z) < 3.3)
    if (!station) return null
    return station
  }
  function climb(q) {
    station = q
    height = 0
    walk = 0
    ox = 0
    oz = 24
    vertical = 0
    yaw = 0
    p.x = q.x
    p.z = q.z
    notice('เดินหน้าขึ้นบันได • ซื้อตั๋วบนชานชาลา')
  }
  function board(express, target, open) {
    const { i, j } = station
    const plan = route(db, i, j, target, express, open)
    if (!plan) return 'เริ่มข้ามเกาะที่สถานีกลางเมือง'
    journey = { plan, express, target, from:j, segment: 1, wait: 0, along: 0 }
    cabin.visible = true
    train.visible = false
    ox = oz = 0
    vertical = 0
    yaw = 0
    if (plan.locked) notice('เกาะยังล็อก • ขบวนจะกลับสถานีเดิม')
  }
  function next() {
    if (!journey) return
    const { express, target, plan } = journey
    if (express) {
      const dest = plan.town + (plan.town > station.prev ? 1 : -1)
      if (dest < 0 || dest > 7 || plan.locked) board(false, 1, p.open)
      else board(true, dest, p.open)
    } else board(false, journey.from, p.open)
  }
  function leaveTrain() {
    if (!journey?.wait) return
    journey = null
    cabin.visible = false
    ox = 0
    oz = 0
    walk = 1
    height = 7.87
    p.x = station.x
    p.z = station.z - 23.8
    notice('ลงสถานีแล้ว • เดินกลับบันไดหรือกด E')
  }
  function insideCommand() {
    if (door) {
      if (sleep) return { label: 'กำลังพัก', run() {} }
      if (oz >= 3.93 && Math.abs(ox) < 1.5) return { label: 'ออกจากอาคาร', run: exit }
      return { label: door.private ? 'พักผ่อน / ตกแต่ง' : door.name, run: () => menu(10) }
    }
    if (!station) return null
    if (journey)
      return journey.wait
        ? { label: 'ลงรถไฟ • ' + stationName(db, station.i, station.j), run: leaveTrain }
        : { label: 'กำลังเดินทาง', run() {} }
    if (oz > 8 && height > 6.9)
      return {
        label: 'ลงบันได',
        run() {
          p.x = station.x
          p.z = station.z + 1
          exit()
        },
      }
    if (height < 7.85)
      return {
        label: 'ขึ้นชานชาลา',
        run() {
          walk = 1
          height = 7.87
          oz = 2
        },
      }

    return { label: 'ตารางรถไฟ', run: () => menu(11) }
  }
  function railPanel(row, info, panel) {
    if (!station) return
    info(stationName(db, station.i, station.j) + ' • สายเมือง ฿8 • ข้ามเกาะ ฿25 • รวมค่าโดยสารจนกว่าจะลง')
    function ticket(express, dest) {
      const price = express ? 25 : 8
      if (p.money < price) return 'เงินไม่พอ'
      if (!express || dest <= p.open) p.money -= price
      panel.close()
      board(express, dest, p.open)
    }
    for (let j = 0; j < db.rail[station.i].length; j++)
      if (station.j !== j)
        row(stationName(db, station.i, j), j>=4?'สายท่าเรือ':'สายตลาด', () => {
          return ticket(false, j)
        })
    if (station.j === 0)
      for (const dest of [station.i - 1, station.i + 1]) {
        if (dest >= 0 && dest < 8)
          row(db.towns[dest] + (dest > p.open ? ' • ยังล็อก' : ''), 'สายข้ามเกาะ', () => {
            return ticket(true, dest)
          })
      }
    row('กลับสู่ถนน', 'ลงบันได', () => {
      panel.close()
      p.x = station.x
      p.z = station.z + 1
      exit()
    })
  }
  function tick(dt, t, input) {
    const [dx, dz] = input
    const player = me()
    if (door) {
      attendants.forEach((npc,i)=>{pose(npc,t,i?.2:0); if(i)npc.root.position.z=.32+.8*Math.sin(t*.64)})
      const nx = clamp(ox + (dx * Math.cos(yaw) + dz * Math.sin(yaw)) * dt * 3.23, -5.1, 5.1)
      const nz = clamp(oz + (dz * Math.cos(yaw) - dx * Math.sin(yaw)) * dt * 3.23, -4.1, 4.42)
      if (
        !interior.children.some(
          (a) =>
            a.isMesh &&
            a.position.y === 0 &&
            a.position.z !== 0 &&
            Math.abs(nx - a.position.x) < 1.22 &&
            Math.abs(nz - a.position.z) < 0.8,
        )
      ) {
        ox = nx
        oz = nz
      }
      player.root.visible = true
      pose(player, t, Math.min(1, Math.hypot(dx, dz)))
      player.root.position.set(ox,0,oz)
      if (dx || dz) player.root.rotation.y = Math.atan2(dx, dz) + yaw
      if (sleep) {
        sleep = Math.max(0, sleep - dt)
        player.root.rotation.set(Math.PI / 2, 0, 0)
        player.root.position.set(p.decor%2?3.4:-3.4,1,-3.49)
        cam.position.set(2,3.75,2)
        cam.lookAt(player.root.position)
        if (!sleep) {
          player.root.rotation.x = 0
          notice('ตื่นแล้ว • บันทึกสำเร็จ')
        }
      } else {
        const d = Math.min(4.2, Math.max(1.28, 4.75 - oz))
        cam.position.set(
          clamp(ox + Math.sin(yaw) * d, -5.65, 5.65),
          2.5 + vertical,
          clamp(oz + Math.cos(yaw) * d, -4.72, 4.78),
        )

      }
      // Both the player and the camera share the same room transform.
      const toStreet=(v)=>interior.localToWorld(v)
      toStreet(player.root.position)
      toStreet(cam.position)
      player.root.rotation.y=(dx||dz ? Math.atan2(dx,dz)+yaw : Math.PI+yaw)+interior.rotation.y
      cam.lookAt(player.root.position.x,player.root.position.y+1.11,player.root.position.z)
      return
    }
    player.root.visible = false
    let orientation = 0
    if (journey) {
      const trip = journey
      if (trip.wait) {
        trip.wait = Math.max(0, trip.wait - dt)
        if (!trip.wait) {
          next()
          return
        }
      } else {
        const a = trip.plan.points[trip.segment - 1],
          b = trip.plan.points[trip.segment],
          d = Math.hypot(b[0] - a[0], b[1] - a[1])
        trip.along = Math.min(d, trip.along + dt * (trip.plan.locked ? 12 : trip.express ? 146 : 51))
        const ratio = d ? trip.along / d : 1
        p.x = a[0] + ratio * (b[0] - a[0])
        p.z = a[1] + ratio * (b[1] - a[1])
        orientation = Math.atan2(b[0] - a[0], b[1] - a[1])
        trip.angle = orientation
        if (trip.along >= d) {
          trip.segment++
          trip.along = 0
          if (trip.segment === trip.plan.points.length) {
            trip.wait = trip.target === trip.plan.station || trip.express ? 12 : 5
            const { town: i, station: j } = trip.plan
            station = { i, j, prev: station.i, x: p.x - db.stairsOffset, z: p.z + 23.8 }
            p.lastTown = i
            notice(stationName(db, i, j) + ' • E ลงรถหรือรอไปต่อ')
          }
        }
      }
      ox = clamp(ox + dt * dx * 2, -0.53, 0.53)
      oz = clamp(oz + dt * dz * 2, -6.8, 6.8)
      cabin.position.set(p.x, 7.86, p.z)
      cabin.rotation.y = trip.angle || 0
      cam.position.set(ox, 1.61, oz)
      cabin.localToWorld(cam.position)
      cam.rotation.set(vertical, yaw + cabin.rotation.y, 0, 'YXZ')
    } else {
      oz = clamp(oz + dz * dt * 4.8, -10.5, 25.6)
      ox = clamp(ox + dx * dt * 2, -0.9, 0.9)
      height = clamp((23.85 - oz) / 12, 0, 1) * 7.87
      p.z = station.z - 23.8 + oz
      p.x = station.x + ox
      if (oz > 25.3) {
        exit()
        return
      }
      cam.position.set(p.x, 1.65 + height, p.z)
      cam.rotation.set(vertical, yaw, 0, 'YXZ')
      train.visible = true
      train.position.set(station.x + db.stairsOffset, 7.83, station.z - 23.8)
    }
  }
  return {
    enter,
    exit,
    stairs,
    climb,
    tick,
    furnish,
    railPanel,
    insideCommand,
    get inside() {
      return door
    },
    get active() {
      return !!(door || station)
    },
    get riding() {
      return !!journey
    },
    get sleeping() {
      return sleep > 0
    },
    get returnPoint() {
      return station ? [station.x, station.z + 1] : null
    },
    get caption() {
      return (
        (door ? door.name + (door.private ? ' • ชั้น ' + door.floor : '') : '') ||
        (journey
          ? stationName(db, journey.plan.town, journey.plan.station) +
            (journey.wait ? ' • ' + Math.ceil(journey.wait) + ' วิ' : '')
          : station
            ? 'สถานี • มุมมองบุคคลที่หนึ่ง'
            : '')
      )
    },
    sleep(hours) {
      sleep = 2.7
      p.minutes += hours * 60
      p.rain = Math.random() < 0.45
      p.hp = p.maxHp
      p.rest = p.sp = 100
      saveGame()
    },
    turn(a, b) {
      yaw += a
      vertical = clamp(vertical - b, -1, 1)
    },
  }
}
