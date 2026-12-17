import {returnForNext,resumeShift,work,office,newShift,remaining,advanceTimber,serviceCars,shiftColors,catches,finishShift} from './shifts.js'
import {stories,levels,createStory,payout,melody,transition} from './story.js'
import {daily,goals,take,concert} from './events.js'
import { laneHeight, roadY, contract, combatMove, reward, rank, stages } from './night.js'
import { cityEditor } from './editor.js'
import { readWorldGrid, zoneAt, insideWorld, roadCenterAt } from './worldGrid.js'
import { roles, promote, recovery } from './account.js'
import { spaces } from './visits.js'
import {
  isMarine,
  isSea,
  capacity,
  ocean,
  gateAt,
  cars,
  isBike,
  exclusive,
  tokens,
  catalog,
  isRanged,
  equipment,
  slots,
  prop,
  acquire,
  region,
  contacts,
  migrate,
  trainCost,
  practise,
  frenzy,
  hitPower,
  edge,
  refill,
} from './islands.js'
import { Vector3 } from 'three'
import { uniforms, pose } from './view.js'
import { bind } from './controls.js'
import { lobby } from './net.js'
import { sound } from './sound.js'
import {
  attend,
  canDuel,
  clamp,
  courses,
  foods,
  gain,
  initial,
  lesson,
  loot,
  shop,
  story,
} from './rules.js'

const { PI, sin, cos, hypot, atan2, floor, abs } = Math
const timeString = (m) => [floor(m / 60) % 24, floor(m) % 60].map((n) => String(n).padStart(2, '0')).join(':')
const modes = ['โลกอิสระ', 'Battle Royale', '4 vs 4', 'แข่งรถ']
const rivals = ['นักเลงข้างถนน', 'เด็กแว้น', 'แก๊งขาสั้น', 'แก๊งมาเฟีย', 'หัวหน้าแก๊ง']
const tabs = [
  'ตัวละคร',
  'แผนที่',
  'โรงเรียน',
  'งาน RP',
  'ร้านค้า',
  'อุปกรณ์',
  'แก๊ง',
  'แข่งขัน',
  'ตลาด',
  'พิเศษ',
  'บริการ',
  'รถไฟ',
  'ผู้ดูแล',
  'ผู้เล่น • TAB',
  'ชีวิตในเมือง','กิจกรรม','HEIST','เวที',
]
export function play({ db, view, player, scooter, taxi, train, $, key, save, profile, account, online }) {
  const p = migrate(Object.assign(initial(profile), save, profile)),
    panel = $('panel'),
    audio = sound()
  if(!save) {
    p.spawn=Math.floor(Math.random()*3)
    const skill=['ช่างกล','ช่างไฟฟ้า','ช่างซ่อมบำรุง','ช่างก่อสร้าง','ช่างไม้','ช่างเหล็ก','ช่างหนัง','ออกแบบแฟชั่น'].indexOf(p.trade)
    if(skill>=0){p.skills[skill%3]+=1+floor(skill/3);p.armor=5+(skill%4)*3;p.resources=1+skill%3}
  }
  let elevation=0
  const peers = new Map(),
    cam = view.camera,
    scene = view.scene
  const hairTones = ['#382332', '#134c79', '#9a452a', '#342144', '#142326']
  const places = db.sites,
    home = () => db.spawns[Math.min(p.lastTown, p.open)][p.spawn || 0],
    v = new Vector3()
  const distance = (o) => hypot(p.x - o.x, p.z - o.z)
  let theta = 1.248,
    tilt = 0.188,
    zoom = 5.85,
    targetAngle = PI,
    angle = PI,
    mode = 0,
    team = 0
  let jumpY = 0,
    vy = 0,
    swim = false,
    ride = 0,
    velocity = 0,
    speed = 0,
    steps = 0,
    action = 0,
    didKick = false
  let t = 0,
    lastHit = -10,
    lastSave = 0,
    lastUI = -1,
    lastNet = -1,
    noticeTimer,
    foes = [],
    civilians = [],
    drops = [],
    quest,
    job,
    match
  let wanted = 0,
    station,
    topic = 0,
    selected,
    flag = -1,
    sale = '',
    buy = '',
    sold = '',
    item = '',
    stamp = 0,
    target = ''
  const notice = (text) => {
    clearTimeout(noticeTimer)
    $('message').textContent = text
    $('message').hidden = false
    noticeTimer = setTimeout(() => ($('message').hidden = true), 2850)
    if (panel.open) $('title').textContent = text
  }
  let shownCity = -1,
    seat = null,
    dance = 0,
    manual = false,
    moveName = '',
    stairLock = false,
    beat = -1,
    crewRun = null
  p.rep ??= 0
  p.bonds ??= {}
  p.furniture ??= {}
  p.disc ??= 0
  p.forms ??= [0]
  p.form ??= 0
  function effect([op, arg]) {
    if (op === 'mission') {
      if(!arg&&topic===17)panel.close()
      if (!arg) {
        crewRun = null
        return
      }
      if (arg.step === 5 && crewRun?.step !== 5) {
        wanted = stories[arg.kind].stars-1
        alertPolice('ช่วงไล่ล่า')
      }
      crewRun = arg
      if (panel.open) panel.close()
      return notice('ทีม #' + arg.id + ' • ' + stages[arg.step])
    }
    if(op==='complete'&&!crewRun)return
    if (op === 'complete') {
      crewRun = null
      return finishRun(arg)
    }
    if(op==='gift'){
      if(arg==='money')p.money+=10000
      if(arg==='credits')p.credits+=30
      if(arg==='taxi'&&!p.owned.includes('taxi'))p.owned.push('taxi')
      if(arg==='item'){const error=acquire(p,catalog[0]);if(error)return notice(error)}
      saveGame()
      return notice('ได้รับของจากผู้ดูแล')
    }
    if(jailed()||rooms.active||p.injury||attraction)return
    if(op==='relocate'&&!crewRun&&Array.isArray(arg)&&arg.every(Number.isFinite)){
      cancel()
      travel(...arg)
      return notice('ย้ายตำแหน่งโดยผู้ดูแล')
    }
    if (!['Owner', 'Admin'].includes(net?.role)) return
    if (op === 'money') p.money += 10000
    if (op === 'vehicle' && Object.hasOwn(cars, arg)) {
      if (!p.owned.includes(arg)) p.owned.push(arg)
      callCar(arg)
    }
    if (op === 'item' && catalog[arg]) {
      acquire(p, catalog[arg])
      p.ammo += 30
    }
    if (op === 'warp' && places[arg]) {
      cancel()
      release()
      travel(...places[arg])
    }
    saveGame()
    notice('ใช้คำสั่งผู้ดูแลแล้ว')
  }
  let difficulty=1, recital=[]
  function storyBoard(row,info,el){
    if(crewRun){
      const r=crewRun
      info(stories[r.kind].title+' • '+levels[r.level].name+' • '+(r.size||1)+' คน')
      info('กระเป๋าภารกิจ  /  '+[r.kit?'ชุดดนตรี':'',r.slot?'ช่องเก็บของ 1 ช่อง':'',r.cargo?stories[r.kind].item:'',r.route==='pier'?'ท่าเรือ':r.route?'เวที':''].filter(Boolean).join(' · '))
      stages.forEach((s,i)=>info((i<r.step?'✓  ':i===r.step?'▶  ':'○  ')+s))
      row('กลับสู่เมือง','เล่นต่อ',()=>panel.close())
      row('ยกเลิกโดยไม่ได้รางวัล','ออก',stopRun)
      return
    }
    info('JOEY MACCARLANE  /  เลือกเรื่องและระดับความยาก')
    row('เวลาภารกิจ '+levels[difficulty].seconds+' วินาที',levels[difficulty].name,()=>{difficulty=(difficulty+1)%3})
    if(city()!==0||rooms.active||quest||job||match||wanted||ride||seat){info('เริ่มที่ Riverside ขณะยืนกลางแจ้งและไม่มีงานหรือดาวค้าง');return}
    for(const [kind,meta] of Object.entries(stories)){
      const card=el('article','')
      card.className='storyBox '+kind
      el('b',meta.title,card)
      el('p',meta.intro,card)
      const pay=payout({kind,level:difficulty})
      el('small',pay.red+' เงินแดง  /  '+pay.xp+' EXP  /  ชื่อเสียง +25',card)
      const solo=el('button','เล่นเดี่ยว',card)
      solo.onclick=()=>{crewRun=createStory(kind,difficulty);panel.close();notice('ไปที่หมุดสีทองแล้วกด E')}
      if(net?.id)el('button','สร้างทีม',card).onclick=()=>net.send({run:'create',kind,level:difficulty})
    }
    for(const u of net?.list||[])if(u.mission)row('ทีม #'+u.id+' · '+u.name,'เข้าร่วม',()=>net.send({run:'join',id:u.id}))
    for(const record of p.historyRuns||[])info(record)
  }
  function puzzle(el,info){
    const r=crewRun
    if(!r)return
    function submit(value){
      if(crewRun!==r||distance(runGoal())>=4)return panel.close()
      panel.close();advance(value)
    }
    if(r.step===3){
      info('เลือกจุดส่งของ • หมุดสุดท้ายจะเปลี่ยนตามที่เลือก')
      for(const [value,label] of [['pier','ท่าเรือริมแม่น้ำ'],['stage','เวทีฝั่งวิทยาลัย']])el('button',label).onclick=()=>submit(value)
      return
    }
    if(r.step!==4)return
    recital=[]
    const seq=melody(r)
    info('เล่นตามลำดับเพื่อรับ'+stories[r.kind].item)
    const box=el('section','')
    box.className='liveStage'
    el('b',seq.join('   '),box)
    const feedback=el('p','เลือกสัญลักษณ์ทีละตัว',box)
    for(const [i,n] of stories[r.kind].notes.entries()){
      const btn=el('button',n,box);btn.style.minWidth='54px';btn.style.margin='5px'
      btn.onclick=()=>{
        const f=[262,330,392,523][i]
        audio.tone(f,.23,f)
        if(n!==seq[recital.length]){recital=[];feedback.textContent='เริ่มลำดับใหม่';return}
        recital.push(n);feedback.textContent=recital.join('  ')
        if(recital.length===seq.length)submit(recital.join('|'))
      }
    }
  }

  function finishRun(r){
    const {red,xp}=payout(r)
    p.red+=red;p.rep+=25;p.resources+=2
    p.historyRuns=[stories[r.kind].title+' • '+levels[r.level].name+' • +'+red+' เงินแดง',...(p.historyRuns||[])].slice(0,5)
    collect(xp,0)
    flash('STAGE CLEAR',50,40,'#ffd251')
    notice('สำเร็จ • +'+red+' เงินแดง • +'+xp+' EXP • วัสดุ ×2')
  }
  const runGoal=()=>crewRun&&contract(db,crewRun.kind,crewRun.index,crewRun.route)[crewRun.step]
  function advance(choice){
    const r=crewRun
    if(!r)return
    if(r.step===6&&(wanted||Date.now()<r.until))return notice('รอให้ครบเวลาและดาวหมด')
    if(r.id){net.send({run:'next',step:r.step,choice});return}
    if(!transition(r,choice))return
    if(r.step===5){wanted=stories[r.kind].stars-1;alertPolice('ช่วงไล่ล่า')}
    if(r.step===7){crewRun=null;finishRun(r)}
    else notice(stages[r.step])
  }
  function stopRun() {
    if (crewRun?.id) net.send({ run: 'leave' })
    crewRun = null
  }
  function boards(index, row, info, el) {
    if(index===16)return storyBoard(row,info,el)
    if(index===17)return puzzle(el,info)
    if(index===15){
      row('HEIST  /  ธนาคาร • ร้านเพชร','เล่น',()=>menu(16))
      const d=daily(p)
      info('DAILY  /  '+d.claimed.length+' จาก 6  •  เริ่มรอบใหม่เที่ยงคืนเวลาไทย')
      concert(el,audio,hits=>{
        const day=daily(p)
        day.music=Math.max(day.music||0,hits)
        saveGame()
        if(hits>=6)menu(15)
      })
      goals.forEach(([k,name,target,money,xp],i)=>{
        const count=Math.min(target,floor(d[k]||0))
        const claimed=d.claimed.includes(i)
        row(name+'   '+count+'/'+target+'   •   ฿'+money+' +'+xp+' EXP',claimed?'รับแล้ว':count===target?'รับรางวัล':'กำลังทำ',()=>{
          const prize=take(p,i)
          if(prize)collect(prize.xp,prize.money)
        })
        const meter=el('progress','');meter.max=target;meter.value=count
      })
      if(d.claimed.length===6&&!d.bonus)row('กล่องรางวัลครบวัน','รับ 30 ◆ ทดลอง',()=>{d.bonus=true;p.credits+=30})
      return
    }
    if (index === 13) {
      info((net?.status || 'ออฟไลน์') + ' • ' + (net?.list.length || 1) + ' / 32')
      const owner = net?.role === 'Owner',
        elevated = owner || net?.role === 'Admin'
      for (const u of net?.list || []) {
        info('#' + u.id + ' · ' + u.name + ' · ' + u.role + ' · ' + (u.ping ?? '…') + ' ms')
        if (owner && u.id !== net.id && u.role !== 'Owner') {
          row(u.name, u.role === 'Admin' ? 'ถอดสิทธิ์' : 'ตั้ง Admin', () =>
            net.send({ admin: (u.role === 'Admin' ? 'revoke ' : 'grant ') + u.id }),
          )
          row(u.name,'Staff',()=>net.send({admin:'staff '+u.id}))
          row(u.name,'ผู้ดูแลเกม',()=>net.send({admin:'moderator '+u.id}))
        }
        if(elevated && u.id!==net.id && u.role!=='Owner' && (owner || u.role==='Player')){
          const act=(op,arg='')=>()=>net.send({admin:op+' '+u.id+' '+arg})
          row(u.name,'ตักเตือน',act('warn'))
          row(u.name,'นำออก',act('kick'))
          row(u.name,'ไปหา',act('goto'))
          row(u.name,'ดึงมา',act('bring'))
          for(const [arg,label] of [['money','฿10,000'],['taxi','รถแท็กซี่'],['credits','30 ◆ ทดสอบ'],['item','ไอเทมเริ่มต้น']])
            row(u.name,'ส่ง '+label,act('gift',arg))
          if(owner && net.accounts)row(u.name,'แบนบัญชี',()=>{if(confirm('ระงับบัญชีจนกว่าเซิร์ฟเวอร์จะรีสตาร์ต?'))act('ban')()})
          if(owner && net.ipBan)row(u.name,'แบน IP',()=>{if(confirm('ระงับทุกคนที่ใช้ IP เดียวกันจนกว่าเซิร์ฟเวอร์จะรีสตาร์ต?'))act('blockIP')()})
        }
      }
      if (net?.id && p.name === 'Rocker' && !owner) {
        const node = el('div', '')
        const b = el('button', 'ยืนยันบัญชีผู้สร้าง', node)
        b.onclick = () => net.login(node)
      }
      if (elevated && !jailed() && !attraction) {
        info('คำสั่งผู้ดูแล • ใช้ภายนอกอาคาร')
        const send = (admin) => () => net.send({ admin })
        if(owner){
          row('กิจกรรมกลุ่ม',net.event?'หยุด':'เริ่ม 10 นาที',send(net.event?'event 0 end':'event 0 start'))
          if(net.event)row('กิจกรรมกลุ่ม','ดึงทุกคน',()=>{if(confirm('รวมผู้เล่นที่ว่างมายังกิจกรรม?'))send('gather')()})
        }
        row('เงินทดสอบ', '+ ฿10,000', send('money'))
        for (const [k, [n]] of Object.entries(cars)) row(n, 'เรียกรถ', send('vehicle ' + k))
        catalog.forEach((n, i) => row(n, 'เพิ่มไอเทม', send('item ' + i)))
        places.forEach((_, i) => row(db.towns[i], 'วาร์ป', send('warp ' + i)))
      }
    }
    if (index !== 14) return
    info(rank(p.rep) + ' • ชื่อเสียง ' + p.rep + ' • เงินแดง ' + p.red)
    const meter = el('progress', '')
    meter.max = 700
    meter.value = p.rep
    row('ท่าทาง', 'เต้น 8 วินาที', () => {
      dance = t + 8
      panel.close()
    })
    row('วิทยุในรถ', ['ปิด', 'River Beat', 'Midnight'][p.disc], () => {
      p.disc = (p.disc + 1) % 3
    })
    row('เล็งด้วยจุดกลางจอ', manual ? 'กำหนดเอง' : 'อัตโนมัติ', () => {
      manual = !manual
    })
    info('กดถอยหลังพร้อมต่อยเพื่อจับทุ่ม • วิ่งแล้วเตะเพื่อสไลด์ • กระโดดแล้วเตะกลางอากาศ')
    for (const [i, label] of [
      'Basic',
      'Street Flow • โจมตี +2 ป้องกัน 5%',
      'Neon Rush • โจมตี +4 ป้องกัน 10%',
    ].entries()) {
      const wallet = i === 2 ? 'credits' : 'money',
        price = i === 2 ? 80 : 300
      row(
        label,
        p.forms.includes(i) ? (p.form === i ? 'ใช้อยู่' : 'เลือก') : i === 2 ? '80 ◆ จำลอง' : '฿300',
        () => {
          if (!p.forms.includes(i)) {
            if (p[wallet] < price) return 'ยอดไม่พอ'
            p[wallet] -= price
            p.forms.push(i)
          }
          p.form = i
        },
      )
    }
    info('โทรศัพท์ • ' + (p.phone || 'ซื้อที่ร้าน 7-ELEVEN'))
    if (p.phone) {
      for (const [key, price] of [
        ['taxi', 35],
        ['thai_motorbike', 20],
      ])
        row('เรียก ' + cars[key][0], '฿' + price, () => {
          if (p.money < price) return 'เงินไม่พอ'
          const result = callCar(key)
          if (result) return result
          p.money -= price
        })
      for (const [name, level] of Object.entries(p.bonds))
        row(name + ' • สนิท ' + level, 'โทรหา', () => {
          if (level < 3 || rooms.active || ride) return 'คุยกันอย่างน้อย 3 ครั้งแล้วโทรจากถนน'
          if (allies.length >= 2) return 'ทีมเต็ม'
          const buddy = actor(name, '#1287b5', p.x + 2, p.z, 'ally', 180)
          buddy.level = p.level
          allies.push(buddy)
          panel.close()
        })
    }
    row('ภารกิจ HEIST','เลือกเรื่อง',()=>menu(16))
  }
  const net = online ? lobby(receive, notice, effect, account?.session) : null
  const liveCanvas = $('art'),
    brush = liveCanvas.getContext('2d')
  function artwork(fraction) {
    liveCanvas.hidden = false
    const w = liveCanvas.width,
      h = liveCanvas.height
    brush.fillStyle = '#eeddc4'
    brush.fillRect(0, 0, w, h)
    brush.save()
    brush.beginPath()
    brush.rect(0, 0, w * fraction, h)
    brush.clip()
    const sunset = brush.createLinearGradient(0, 0, 0, h)
    sunset.addColorStop(0, '#8057af')
    sunset.addColorStop(0.55, '#ffa067')
    sunset.addColorStop(1, '#268697')
    brush.fillStyle = sunset
    brush.fillRect(0, 0, w, h)
    brush.beginPath()
    brush.arc(w * 0.63, h * 0.45, 21, 0, PI * 2)
    brush.fillStyle = '#ffdf93'
    brush.fill()
    for (let j = 0; j < 22; j++) {
      const y = 30 + sin(j * 4.8) * 27 + 22
      brush.fillStyle = '#24344f'
      brush.fillRect(j * 12, y, 12, 92 - y)
      brush.fillStyle = '#ffcc77'
      brush.fillRect(j * 12 + 4, y + 4, 4, 3)
      brush.fillStyle = '#ffde9188'
      brush.fillRect(w * 0.53 + sin(j) * 18, 95 + j * 2, 19, 1)
    }
    brush.restore()
  }
  const saveGame = () => {
    try {
      localStorage.setItem(
        key,
        JSON.stringify(rooms.returnPoint ? { ...p, x: rooms.returnPoint[0], z: rooms.returnPoint[1] } : p),
      )
    } catch {
      notice('บันทึกไม่ได้ โปรดตรวจพื้นที่จัดเก็บ')
    }
  }
  const world = readWorldGrid(db)
  const city = () => db.zones[zoneAt(world, p.x, p.z).index][3]
  const safe = (o = p) => !mode && db.spawns.some((row) => row.some(([x, z]) => hypot(x - o.x, z - o.z) < 8))
  const jailed = () => p.jail > Date.now() || p.injury > Date.now()
  let wheelieUntil = 0,
    toll = null,
    weatherChange = 90,
    attraction = null
  let chatId = 0,
    chatText = '',
    typedAt = -20
  function line(name, message, tag = '') {
    const log = $('log'),
      node = document.createElement('p')
    node.textContent = (tag ? '[' + tag + '] ' : '') + name + ' · ' + message
    log.append(node)
    if (log.children.length > 70) log.firstChild.remove()
    log.scrollTop = log.scrollHeight
  }
  function chat() {
    if (!$('chat').open) $('chat').showModal()
    $('say').focus()
  }
  line('Riverside', net ? 'ห้องสาธารณะ • ระวังข้อมูลส่วนตัว' : 'แชททดสอบในเครื่อง')
  $('talk').onsubmit = (e) => {
    e.preventDefault()
    const msg = $('say').value.trim().slice(0, 120)
    if (!msg) return
    chatText = msg.startsWith('/me ')?'• '+msg.slice(4):msg
    typedAt = t
    chatId = Date.now()
    line(p.name, chatText, admin ? account.role : (net?.role==='Player' ? p.vip || 'Player' : net?.role || p.vip))
    $('say').value = ''
  }
  function shoot() {
    if (ride) {
      p.disc = (p.disc + 1) % 3
      return
    }
    if (!p.gear) return wheel()
    strike(false)
  }

  const at = (site, r) => hypot(site[0] - p.x, site[1] - p.z) < r
  function flash(text,x,y,color){
    const tag=document.createElement('b')
    tag.className='hitFX';tag.textContent=text
    Object.assign(tag.style,{left:x+'%',top:y+'%',color})
    $('hud').append(tag)
    tag.animate([{opacity:0,transform:'translate(-50%,0) scale(.7)'},{opacity:1,offset:.2,transform:'translate(-50%,-12px) scale(1.1)'},{opacity:0,transform:'translate(-50%,-55px)'}],1050).onfinish=()=>tag.remove()
  }
  function collect(xp, cash) {
    const before = p.level
    gain(p, xp, cash)
    if(p.level>before)flash("LEVEL UP   "+before+" → "+p.level,50,38,"#ffdb76")
    audio.tone(360, 0.25, 880)
    notice(`${p.level > before ? 'เลเวลอัป!  ' : ''}+${xp} EXP  •  +฿${cash}`)
    saveGame()
  }
  const addModel = (k) => {
    const ob = view.mesh(k)
    scene.add(ob)
    return ob
  }
  const timber=addModel('timber_bundle'),logTree=addModel('tree')
  timber.visible=logTree.visible=false
  let ring = addModel('drop'),
    traffic = addModel('taxi')
  ring.visible = false
  function actor(name, color, x, z, kind, hp = 100, look) {
    const seed = Math.abs(Math.round(x * 31 + z * 73) + name.charCodeAt(0))
    const variant = kind === 'peer' ? look.hair : seed % 5
    const av = view.human(
        color,
        hairTones[variant],
        look || {
          gender:kind==='npc' && (name.includes('พลอย')||name.includes('มิน'))?1:0,
          skin: variant,
          face: floor(seed / 7) % 3,
          glasses: seed % 7 === 1,
          chain: seed % 4 === 0,
          studs: seed % 3 === 1,
          style: name.includes('มุก') ? 1 : variant % 3,
          shoe: variant % 4,
        },
      ),
      tag = document.createElement('span')
    av.root.scale.multiplyScalar(kind === 'guide' ? 1.07 : kind === 'npc' ? 0.91 + variant * 0.036 : 1)
    if (kind === 'enemy') av.root.scale.multiplyScalar(0.9 + (seed % 14) * 0.016)
    av.bag.visible = kind === 'npc' && variant % 2 === 0
    av.root.position.set(x, 0, z)
    av.root.rotation.y = PI
    av.cap.visible = kind === 'guide' || kind === 'police'
    $('targets').append(tag)
    tag.style.setProperty('--c', color)
    return { ...av, name, kind, x, z, tag, hp, max: hp, hit: -10, spawnX: x, spawnZ: z }
  }
  function erase(a) {
    if (!a) return
    scene.remove(a.root)
    a.tag.remove()
    a.glow.dispose()
    if (a.car) scene.remove(a.car)
  }
  function clear(a) {
    a.forEach(erase)
    a.length = 0
  }
  function drawPortrait() {
    const canvas = $('portrait')
    if (!canvas) return
    const c = canvas.getContext('2d')
    const w = canvas.width,
      h = canvas.height
    c.clearRect(0, 0, w, h)
    const bg = c.createLinearGradient(0, 0, w, h)
    bg.addColorStop(0, '#30465b')
    bg.addColorStop(1, '#0c1928')
    c.fillStyle = bg
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#263847'
    c.beginPath()
    c.ellipse(w * 0.5, h * 0.98, w * 0.48, h * 0.35, 0, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = '#d69b72'
    c.beginPath()
    c.ellipse(w * 0.5, h * 0.49, w * 0.25, h * 0.3, 0, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = hairTones[p.hair % hairTones.length]
    c.beginPath()
    c.ellipse(w * 0.5, h * 0.34, w * 0.27, h * 0.22, 0, Math.PI, Math.PI * 2)
    c.fill()
    c.beginPath()
    c.moveTo(w * 0.23, h * 0.36)
    c.quadraticCurveTo(w * 0.18, h * 0.12, w * 0.47, h * 0.16)
    c.quadraticCurveTo(w * 0.74, h * 0.12, w * 0.78, h * 0.37)
    c.quadraticCurveTo(w * 0.58, h * 0.27, w * 0.43, h * 0.32)
    c.quadraticCurveTo(w * 0.32, h * 0.45, w * 0.23, h * 0.36)
    c.fill()
    c.fillStyle = '#352b2b'
    for (const x of [0.41, 0.59]) {
      c.beginPath()
      c.ellipse(w * x, h * 0.49, 2.6, 3.5, 0, 0, Math.PI * 2)
      c.fill()
    }
    c.strokeStyle = '#6b3c37'
    c.lineWidth = 2
    c.beginPath()
    c.arc(w * 0.5, h * 0.59, 5, 0.1, Math.PI - 0.1)
    c.stroke()
    if (p.cap) {
      c.fillStyle = '#e8b43b'
      c.beginPath()
      c.ellipse(w * 0.5, h * 0.28, w * 0.32, 5, 0, 0, Math.PI * 2)
      c.fill()
    }
    c.strokeStyle = '#ffd777'
    c.lineWidth = 2
    c.strokeRect(1, 1, w - 2, h - 2)
  }
  function replaceAvatar() {
    drawPortrait()
    scene.remove(player.root)
    player.glow.dispose()
    player = view.human(
      job ? shiftColors[job.id] : p.uniform ? ['', '#17202a', '#ffe5b5', '#ae404a'][p.uniform] : uniforms[p.school],
      hairTones[p.hair],
      p,
    )
    player.cap.visible = p.cap
    player.bag.visible = p.bag
  }
  const rooms = spaces({ view, db, p, train, notice, getPlayer: () => player, menu, saveGame })
  const admin = account && ['Admin', 'Owner'].includes(account.role) && !online
  const editor = cityEditor(view, p, notice, admin)
  const guides = [],
    guards = [],
    barriers = [],
    memory = [0, 0, 0]
  let schoolPatrol,
    grip = 0,
    immune = 12,
    waypoint,
    service,
    hand,
    held,
    covering = false,
    fury = 0,
    until = 0,
    focusEnds=0, magazine=0,reloading=0,jammed=0,
    combo = 0,
    comboTime = -50,
    style = 0,
    pursuit = 0,
    lastReport = 0,
    arrest = 0,
    trafficKey = 'pickup',
    nextCar = 0,
    repair = 0,
    cooldown = 0,
    carKey = 'taxi',
    bikeKey = 'scooter',
    stolenKey = '',
    carReady = false
  const pulse = addModel('pulse'),
    mist = addModel('mist')
  pulse.visible = mist.visible = false

  const current = () => (ride === 1 ? bikeKey : ride === 2 ? carKey : p.vehicle)
  const state = (id = current()) => (p.garageState[id] ??= { hp: 100, fuel: 100, fault: false })
  const coord = (o) => [Math.round(o.x * 10), Math.round(o.z * 10)].join(',')
  const school = () => db.courses[p.school]
  function equip() {
    if (held === p.gear && (!hand || hand.parent === player.bones.wristR)) return
    hand?.removeFromParent()
    held = p.gear
    hand = null
    if (held) {
      hand = view.mesh(prop(held))
      player.bones.wristR.add(hand)
      hand.position.set(0, -0.27, 0.04)
    }
  }
  function displayVehicle(k, x, z) {
    const bike = isBike(k),
      o = addModel(k)
    scene.remove(bike ? scooter : taxi)
    if (bike) (scooter = o), (bikeKey = k)
    else (taxi = o), (carKey = k), (carReady = true)
    o.position.set(x, isMarine(k) ? -0.65 : 0, z)
    o.rotation.y = PI
    p.vehicle = k
    return o
  }
  function callCar(k) {
    if (job || ride || rooms.active || (swim && !isMarine(k)) || match || repair || wanted || jailed())
      return 'ออกมาที่ถนนแล้วลงรถก่อน'
    const spot = [
      [-2, 0],
      [2, 0],
      [0, 3],
      [0, -3],
    ].find(([x, z]) => !blocked(p.x + x, p.z + z) && water(p.x + x, p.z + z) === isMarine(k))
    if (!spot) return 'ต้องการพื้นที่เพิ่ม'
    stolenKey = ''
    displayVehicle(k, p.x + spot[0], p.z + spot[1])
    panel.close()
    notice(cars[k][0] + ' • E ขึ้นรถ')
  }
  function refreshGuides() {
    clear(guides)
    for (const q of contacts(p, db, city())) {
      const a = actor(q.id + ' • ' + q.name + (q.done ? ' ✓' : ''), '#f5b643', q.x, q.z, 'guide')
      a.q = q
      guides.push(a)
    }
  }
  function safePedPosition(o) {
    for (const shift of [0, 2, -2, 4, -4]) {
      if (!blocked(o.x + shift, o.z) && !water(o.x + shift, o.z)) {
        o.x += shift
        o.root.position.x = o.x
        return true
      }
    }
    return false
  }
  function populate() {
    station = [p.x, p.z]
    refreshGuides()
    clear(foes)
    clear(civilians)
    erase(schoolPatrol)
    schoolPatrol = null
    grip = 0
    for (const o of drops) scene.remove(o.mesh)
    drops = []
    if (isSea(region(db, p.x, p.z)[0])) return
    const x = roadCenterAt(world, p.x) + 12,
      z = p.z,
      i = city()
    for (let j = 0; j < 5; j++) {
      const n = actor(
        ['นักเรียน • พลอย','นักท่องเที่ยว','พนักงานเก็บขยะ','พยาบาล • มิน','ทหาร'][j],
        ['#38888a','#c75a40','#4c982f','#e9f9ff','#364734'][j],
        x + (j % 2 ? 2.6 : -2.9),
        z + [4, -8, -11, 19, -21][j],
        'npc',
        120,
      )
      if (!safePedPosition(n)) {
        erase(n)
        continue
      }
      n.phase = j
      n.flee = 0
      civilians.push(n)
    }
    for (let j = 0; j < 4; j++) {
      const group = (i + j + Math.abs(floor(z / 55))) % 6,
        lv = i + 1 + (group % 3) + floor(p.level/3)
      const a = actor(
        [rivals[0], rivals[1], rivals[2], rivals[3], 'ไบค์เกอร์', 'แก๊งท่าเรือ'][group],
        ['#83303b', '#3b466b', '#356846', '#272531', '#613427', '#724da0'][group],
        x + (j % 2) * 3 - 2,
        z + (j % 2 ? 1 : -1) * (14 + j * 5),
        'enemy',
        115 + lv * 18,
      )
      if (!safePedPosition(a)) {
        erase(a)
        continue
      }
      a.level = lv
      a.name += ' Lv.' + lv
      foes.push(a)
    }
    for (const [i, name] of loot.entries()) {
      const mesh = addModel(prop(name)),
        o = { x: x + 3, z: z - 7 - i * 3, name, mesh }
      mesh.position.set(o.x, 0.39, o.z)
      drops.push(o)
    }
  }
  const driver = view.human('#e89025', '#312832', { face: 1 })
  pose(driver, 0, 0, 0, false, 0, 0, false, true)
  const convoy = ['scooter', 'sedan', 'runner', 'taxi'].map((key, i) => {
    const car = addModel(key),
      av = view.human(['#ff6336', '#278994', '#ad3435', '#426daa'][i], '#241f27', { face: i % 3, skin: i })
    pose(av, 0, 0, 0, false, 0, 0, false, true)
    car.add(av.root)
    av.root.position.set(i % 2 ? 0.36 : 0, i % 2 ? -0.25 : -0.06, -0.17)
    av.root.scale.multiplyScalar(i % 2 ? 0.91 : 1)
    return car
  })
  let crashUntil = 0,
    roadblockAt = -100,
    checkpointPaid = false
  const barricade = addModel('barrier'),
    checkpoint = addModel('toll')
  barricade.visible = false
  const [rx, rz] = db.ringCenter
  checkpoint.position.set(rx + 320, 0.06, rz)
  const officer = view.human('#715044', '#191924', { skin: 2 })
  officer.root.position.set(rx + 324, 0.06, rz + 3)
  officer.cap.visible = true
  pose(officer, 0, 0)
  const policeCar = addModel('patrol')
  policeCar.visible = false
  const vendor = view.human('#e84939', '#231b25', { style: 1, face: 2 })
  scene.add(vendor.root)
  const wagons = [-1, 1].map((side) => {
    const car = view.mesh('train')
    car.position.z = side * 16.61
    train.add(car)
    return car
  })
  function streetLife(dt) {
    const cart = view.nearby.find((o) => o.type === 'cart')
    vendor.root.visible = !!cart
    if (cart) {
      vendor.root.position.set(cart.x + 1.15, 0, cart.z)
      vendor.root.rotation.y = -PI / 2
      pose(vendor, t, 0)
    }
    convoy.forEach((car, i) => {
      const dir = i < 2 ? 1 : -1
      if (!car.userData.init || abs(car.position.z - p.z) > 75 || abs(car.position.x - p.x) > 52) {
        car.userData.init = true
        car.position.set(
          roadCenterAt(world, p.x) - dir * (i % 2 ? 3.49 : 1.15),
          0,
          p.z - dir * (28 + i * 10),
        )
        car.rotation.y = dir === 1 ? 0 : PI
      }
      car.position.z += dir * dt * (i % 2 ? 7 : 5)
      const { x, z } = car.position
      car.position.y = 0
      car.visible = !water(x, z) && !blocked(x, z)
    })
    const inGate = elevation<.3 && distance(checkpoint.position) < 6
    if (!inGate) checkpointPaid = false
    if (inGate && ride && !checkpointPaid) {
      checkpointPaid = true
    if (p.dizzy > Date.now()) {
        p.dizzy = 0
        fail('ถูกจับที่ด่าน • เมาแล้วขับ')
        return
      }
      p.money = Math.max(0, p.money - 10)
      notice('ด่านริเวอร์ไซด์ • −฿10')
    }
    if (wanted >= 3 && ride && t - roadblockAt > 11) {
      roadblockAt = t
      const a = p.x + sin(angle) * 24,
        b = p.z + cos(angle) * 24
      barricade.position.set(a, 0, b)
      barricade.rotation.set(0, angle, 0)
      barricade.visible = true
    }
    if (!wanted || t - roadblockAt > 9) barricade.visible = false
    if (
      barricade.visible &&
      ride &&
      distance(barricade.position) < 2 &&
      abs(velocity) > 5 &&
      !barricade.rotation.x
    ) {
      crashUntil = t + 0.52
      velocity *= 0.68
      barricade.rotation.x = 0.02
      audio.tone(95, 0.27, 31)
    }
    if (t < crashUntil) {
      barricade.rotation.x += dt * 6
      barricade.position.y = 0.5 + 2 * sin(((crashUntil - t) * PI) / 0.52)
    } else if (barricade.rotation.x) barricade.visible = false
    const chase = wanted >= 2
    if (chase && !policeCar.visible) policeCar.position.set(roadCenterAt(world, p.x), 0, p.z - 35)
    policeCar.visible = chase
    if (chase) {
      const c = policeCar.position,
        d = distance(c)
      const a = atan2(p.x - c.x, p.z - c.z)
      policeCar.rotation.y = a
      if (d > 4) {
        c.x += sin(a) * dt * 10
        c.z += cos(a) * dt * 10
      }
      c.y = 0
    }
    if (ride && p.disc && floor(t * 4) !== beat) {
      beat = floor(t * 4)
      const note = (p.disc === 1 ? [0, 7, 12, 10, 3, 7, 5, 10] : [0, 12, 9, 5, 0, 7, 4, 2])[beat % 8]
      const f = (p.disc === 1 ? 110 : 146.83) * 2 ** (note / 12)
      audio.tone(f, 0.22, f, 0.14)
      if (beat % 2 === 0) audio.tone(95, 0.13, 40, 0.19)
    }
  }
  function patrolCars(dt) {
    streetLife(dt)
    if (t >= nextCar || abs(traffic.position.z - p.z) > 68) {
      scene.remove(traffic)
      trafficKey = ['sedan','pickup','sport','taxi','racer','waste120','cargo120','rescue120','tow120'][floor(Math.random()*9)]
      traffic = addModel(trafficKey)
      traffic.add(driver.root)
      driver.root.position.set(
        isBike(trafficKey) ? 0 : 0.36,
        trafficKey === 'pickup' ? -0.02 : isBike(trafficKey) ? -0.06 : -0.25,
        -0.12,
      )
      driver.root.scale.multiplyScalar(0.91 / driver.root.scale.y)
      traffic.position.set(roadCenterAt(world, p.x) - 1.18, 0, p.z - 31)
      nextCar = t + 24
    }
    traffic.visible =
      !water(traffic.position.x, traffic.position.z) && !blocked(traffic.position.x, traffic.position.z)
    traffic.position.z += dt * 3.5
    traffic.position.y = 0
  }
  function vehicles(dt) {
    patrolCars(dt)
    const stop = view.nearby.find((a) => a.type === 'station')
    train.visible = !!stop
    if (stop) train.position.set(stop.x + db.stairsOffset, 7.83, stop.z - 23.8 + Math.max(0, (t % 19) - 10) * 6)
    if (repair && t >= repair) {
      repair = 0
      fix()
      notice('ซ่อมรถเสร็จแล้ว')
    }
  }
  function fix() {
    Object.assign(state(), { hp: 100, fault: false })
    repair = 0
  }
  function steal(o, k, parked = false) {
    if (match || repair || job) return
    const { x, z } = o.position
    displayVehicle(k, x, z).rotation.y = parked ? PI : 0
    stolenKey = k
    if (!parked) nextCar = 0
    drive(isBike(k) ? 1 : 2)
    alertPolice('NPC แจ้งรถหาย')
  }
  function wheel() {
    const el = $('radial')
    el.replaceChildren()
    const list = ['', ...equipment(p)]
    for (const [j, name] of list.entries()) {
      const btn = document.createElement('button'),
        a = (2 * PI * j) / list.length
      btn.style.left = 50 + sin(a) * 39 + '%'
      btn.style.top = 50 - cos(a) * 39 + '%'
      btn.textContent = name || 'มือเปล่า'
      btn.classList.toggle('chosen', p.gear === name)
      btn.onclick = () => {
        p.gear = name
        equip()
        saveGame()
        $('wheel').close()
      }
      el.append(btn)
    }
    $('wheel').showModal()
  }
  function cover() {
    if (covering) {
      covering = false
      return
    }
    if (ride || rooms.active || swim) return
    covering =
      view.blockers.some(([a, b, w, h]) => abs(a - p.x) < w + 1.55 && abs(b - p.z) < h + 1.55) ||
      distance(scooter.position) < 2 ||
      distance(taxi.position) < 3
    notice(covering ? 'เข้าที่กำบัง • เคลื่อนที่เพื่อออก' : 'เข้าใกล้ขอบอาคารหรือรถ')
  }
  function rage() {
    if (fury < 100 || until > t) return notice('สะสมพลังจากคอมโบให้เต็มก่อน')
    fury = 0
    if(isRanged(p.gear) && !net){
      focusEnds=performance.now()+10000
      until=t+10
      return notice('โฟกัส • ชะลอศัตรู 10 วินาที')
    }
    until = t + frenzy(p)
    notice('ปลดพลัง • ฟื้นสตามินา ' + frenzy(p) + ' วิ')
  }
  replaceAvatar()

  function travel(x, z) {
    elevation=0
    seat = null
    p.x = x
    p.z = z
    immune = t + 12
    nextCar = 0
    swim = false
    view.stream(x, z, true)
    ride = 0
    velocity = jumpY = vy = 0
    scooter.position.set(x - 1.31, 0, z + 1.7)
    scooter.rotation.y = PI - 0.25
    taxi.position.set(x - 9.4, 0, z + 4.7)
    carReady = p.owned.includes('taxi')
    stolenKey = ''
    bikeKey = 'scooter'
    carKey = 'taxi'
    p.vehicle = 'scooter'
    scooter.visible = taxi.visible = true
    if (scooter.geometry !== view.mesh('scooter').geometry) {
      scene.remove(scooter)
      scooter = addModel('scooter')
      scooter.position.set(x - 1.31, 0, z + 1.7)
    }
    if (taxi.geometry !== view.mesh('taxi').geometry) {
      scene.remove(taxi)
      taxi = addModel('taxi')
      taxi.position.set(x - 9.4, 0, z + 4.7)
    }
    taxi.rotation.y = PI
    theta = 0.33
    angle = targetAngle = PI + theta
    populate()
    saveGame()
  }
  travel(...(Number.isFinite(p.x) && Number.isFinite(p.z) ? [p.x, p.z] : home()))
  if (p.cell && jailed()) rooms.enter({...view.nearby.find(o=>o.type==='police_hq'), name: 'ห้องควบคุม', type: 'holding' })
  const lookKeys = ['skin', 'face', 'style', 'shoe', 'glasses', 'studs', 'chain', 'watch']
  const netState = () => ({
    x: p.x,
    z: p.z,
    hp: p.hp,
    chatId,
    text: t - typedAt < 6 ? chatText : '',
    vip: p.vip,
    angle,
    gender:p.gender,school: p.school,
    name: p.name,
    crew: p.crew,
    mode,
    team,
    cap: p.cap,
    bag: p.bag,
    ride,
    model: current(),
    indoor: rooms.active,
    ranged: isRanged(p.gear) && !didKick,
    held: equipment(p).includes(p.gear) ? p.gear : '',
    outfit: p.uniform,
    hair: p.hair,
    headset: !!p.headset,
    look: lookKeys.map((k) => Number(p[k]) || 0),
    speed,
    attack: action,
    kick: didKick,
    stamp,
    target,
    flag,
    sale,
    buy,
    sold,
    item,
  })
  function receive(id, m) {
    let a = peers.get(id)
    if (a && a.signature !== [...m.look, m.outfit, m.hair, m.headset].join()) {
      erase(a)
      a = null
    }
    if (!a) {
      a = actor(
        m.name,
        m.outfit ? ['', '#17202a', '#ffe5b5', '#ae404a'][m.outfit] : uniforms[m.school],
        m.x,
        m.z,
        'peer',
        100,
        { ...Object.fromEntries(lookKeys.map((k, i) => [k, m.look[i]])), hair: m.hair, gender:m.gender, headset: m.headset },
      )
      a.signature = [...m.look, m.outfit, m.hair, m.headset].join()
      peers.set(id, a)
      notice(m.name + ' เข้าร่วมเมือง')
    }
    if (a.held !== m.held) {
      a.hand?.removeFromParent()
      a.held = m.held
      if ([...catalog, ...loot].includes(m.held)) {
        a.hand = view.mesh(prop(m.held))
        a.hand.position.set(0, -0.27, 0.04)
        a.bones.wristR.add(a.hand)
      }
    }
    if (m.chatId && m.text && a.chatId !== m.chatId && t - (a.chatTime ?? -2) > 0.6) {
      a.chatTime = t
      a.chatId = m.chatId
      line(m.name, m.text, m.role==='Player'?m.vip||'Player':m.role||m.vip)
    }
    a.last = t
    a.info = m
    a.x = m.x
    a.z = m.z
    a.hp = m.hp
    a.cap.visible = m.cap
    a.bag.visible = m.bag
    if (a.ride !== m.ride || a.model !== m.model) {
      a.model = m.model
      if (a.car) scene.remove(a.car)
      a.ride = m.ride
      a.car = m.ride ? addModel(Object.hasOwn(cars, m.model) ? m.model : 'scooter') : null
    }
    if (
      !jailed() &&
      !safe() &&
      !safe(a) &&
      m.target === net.id &&
      m.stamp !== a.stamp &&
      !rooms.active &&
      !m.indoor &&
      distance(a) < (m.ranged ? 11.8 : 3.7) &&
      canDuel(m, netState()) &&
      t - (a.damage ?? -1) > 0.3
    ) {
      a.stamp = m.stamp
      a.damage = t
      hurt(m.kick ? 6 : 5)
    }
    if (m.crew && m.flag >= 0 && m.flag < 24) p.land[m.flag] = m.crew
    if (sale && m.item === sale && m.buy === net.id && p.items.includes(sale)) {
      const old = sale
      sale = ''
      p.items.splice(p.items.indexOf(old), 1)
      if (p.gear === old) p.gear = ''
      sold = id
      item = old
      p.money += 100
      notice('ขาย ' + old + ' แล้ว')
      saveGame()
      setTimeout(() => {
        sold = ''
        item = ''
      }, 2400)
    }
    if (
      m.sold === net.id &&
      buy === id &&
      m.item === a.order &&
      [...loot, 'ภาพวาด', 'ไม้ฝึก', 'ตราสถาบัน'].includes(m.item) &&
      (m.item !== 'ไม้ฝึก' || slots(p) < capacity(p)) &&
      p.money >= 100
    ) {
      buy = ''
      p.money -= 100
      p.items.push(m.item)
      notice('รับ ' + m.item + ' แล้ว')
      saveGame()
    }
  }
  function water(x, z) {
    return (
      ocean(db, x, z) ||
      view.nearby.some((o) => o.type === 'water' && abs(x - o.x) < 13.97 && abs(z - o.z) < 27)
    )
  }
  function blocked(x, z) {
    const radius = ride === 2 ? 1.08 : ride ? 0.52 : 0.3
    const g = gateAt(db, x, z)
    if (g && g[3] > p.open && abs(g[2] === 1 ? x - g[0] : z - g[1]) < 1.4 + radius) {
      if (t - lastReport > 2) {
        notice('สะพานยังปิด • ทำบททดสอบท้ายเกาะ')
        lastReport = t
      }
      return true
    }
    return (
      !insideWorld(world, x, z, 2) ||
      (ride && water(x, z) !== isMarine(current())) ||
      view.blockers.some(([a, b, w, h]) => abs(a - x) < w + radius && abs(b - z) < h + radius)
    )
  }
  function move(dx, dz) {
    const g = gateAt(db, p.x + dx, p.z + dz)
    if (!g || abs(g[2] === 1 ? p.x - g[0] : p.z - g[1]) > 9) toll = null
    if (
      g &&
      ride &&
      g[3] <= p.open &&
      g !== toll &&
      abs(g[2] === 1 ? p.x + dx - g[0] : p.z + dz - g[1]) < 2
    ) {
      if (p.money < 10) {
        notice('ค่าผ่านทาง ฿10 • ลงรถเดินข้ามได้')
        velocity = 0
        return
      }
      toll = g
      p.money -= 10
      notice('สะพานข้ามเกาะ −฿10')
    }
    function slide(x,z) {
      const y=laneHeight(db,x,z,elevation)
      if(y===null || (y<.5 && blocked(x,z))) return
      p.x=x;p.z=z;elevation=y
    }
    slide(p.x+dx,p.z)
    slide(p.x,p.z+dz)
  }
  function drive(id) {
    scooter.rotation.x = 0
    ride = id
    covering = false
    velocity = 0
    if (!id) {
      for (const [dx, dz] of [
        [1.65, 0],
        [-1.65, 0],
        [0, 2.8],
        [0, -2.8],
      ]) {
        if (!blocked(p.x + dx, p.z + dz)) {
          p.x += dx
          p.z += dz
          break
        }
      }
    } else {
      const ob = ride === 1 ? scooter : taxi
      p.x = ob.position.x
      p.z = ob.position.z
      targetAngle = angle = ob.rotation.y
      theta = angle - PI
      notice('W / S เร่ง–ถอย • A / D เลี้ยว • E ลงรถ')
    }
  }
  function crime() {
    if (rooms.active || repair || jailed() || safe()) return notice('จุดนี้งดก่อเหตุ')
    if (ride || match || quest || job || elevation>.3) return
    const o = [
      ...civilians,
      ...view.nearby.filter((n) => ['mart', 'inn', 'hall', 'mini', 'garage', 'cart'].includes(n.type)),
    ].find((n) => distance(n) < 3.5)
    if (!o || wanted > 0) return notice('เข้าใกล้ร้านหรือ NPC เมื่อไม่มีดาว')
    if(['ธนาคาร','ร้านเพชร'].includes(o.name))return notice('เลือก HEIST ในเมนูกิจกรรม')
    if (o.kind === 'npc') o.flee = t + 7
    p.red += o.name === 'ธนาคาร' ? 480 : o.name === 'ร้านทอง' ? 310 : 125
    alertPolice()
  }
  function fail(reason) {
    if (jailed()) return
    for(const id of ['wheel','panel','chat']) if($(id).open) $(id).close()
    if(rooms.active)rooms.exit()
    clear(foes)
    clear(allies)
    endShift()
    quest = match = job = null
    mode = 0
    release()
    p.hp = p.maxHp
    p.sp = 100
    repair = 0
    combo = fury = until = focusEnds = 0
    covering = false
    comboTime = -50
    p.money = Math.max(0, p.money - 80)
    if (attraction?.kart) scene.remove(attraction.kart)
    stopRun()
    seat = null
    ride = 0
    velocity = 0
    const locked = reason.includes('จับ')
    waypoint = attraction = null
    if (locked) {
      p.cell=true
      p.jail = Date.now() + 60000
      p.red = 0
    }
    const [x, z] = places[p.lastTown]
    if (locked) {
      travel(x + 79, z - 16)
      p.cell = true
      p.rounds = 0
      rooms.enter({...view.nearby.find(o=>o.type==='police_hq'), name: 'ห้องควบคุม', type: 'holding' })
    } else {
      p.injury = Date.now() + 60000
      p.hp = 0
    }
    saveGame()
    notice(reason + (locked ? ' • พักที่สถานี 60 วิ' : ' • รอหน่วยแพทย์ 60 วิ') + ' −฿80')
  }
  function hurt(n) {
    if (jailed()) return
    n *= 1 - p.form * 0.05
    if (covering) n *= 0.4
    const shield = Math.min(n, p.armor)
    p.armor -= shield
    p.hp = clamp(p.hp - n + shield, 0, p.maxHp)
    $('profile').animate([{ filter: 'brightness(2) sepia(1)' }, { filter: 'none' }], 230)
    if (!p.hp) fail('หมดแรง')
  }
  function wave() {
    const j = quest.wave
    const n = j === 5 ? 1 : 1 + floor(j / 2)
    for (let k = 0; k < n; k++) {
      const f = actor(
        rivals[j - 1],
        j === 5 ? '#2d2232' : '#a4343b',
        p.x + (k - (n - 1) * 0.5) * 2.1,
        p.z - 5 - k,
        'enemy',
        j === 5 ? 305 : 90 + 8 * j,
      )
      f.level = 1 + quest.town + Math.floor(quest.q.index / 2)
      f.name += ' Lv.' + f.level
      if (j === 5) {
        f.root.scale.setScalar(1.24)
        f.cap.visible = true
      }
      foes.push(f)
    }
    notice(j === 5 ? 'LAST BOSS' : 'WAVE ' + j + ' / 4')
  }
  function accept(guide) {
    if (
      city() > p.open ||
      rooms.active ||
      quest ||
      job ||
      match ||
      wanted ||
      ride ||
      !guide ||
      distance(guide) > 3.6
    )
      return notice('คุยกับครูเมื่อว่าง')
    clear(foes)
    quest = { name: story[p.school] + ' • ' + guide.q.title, wave: 1, q: guide.q, town: city() }
    const [x, z] = places[city()]
    quest.walk = { x, z: z + 25, name: 'ลานทดสอบ' }
    panel.close()
    notice('ไปยังหมุดสีทอง • ลานทดสอบ')
  }
  function alertPolice(msg = 'มีผู้แจ้งเหตุ') {
    wanted = Math.min(6, wanted + 1)
    pursuit = 26 + wanted * 6
    lastReport = t
    memory[0] = 100
    memory[1] = p.cap ? 100 : 0
    memory[2] = ride ? 100 : 0
    notice(msg + ' • ' + '★'.repeat(wanted))
  }
  function release() {
    clear(guards)
    memory.fill(0)
    wanted = pursuit = arrest = 0
  }
  function chase(a, dt, rate, stop) {
    const d = distance(a)
    a.root.rotation.y = atan2(p.x - a.x, p.z - a.z)
    if (a.thrown > t) {
      const f = 1 - (a.thrown - t) / 0.8
      a.root.rotation.z = PI * 0.5 * Math.min(1, f * 1.7)
      a.root.position.y = 1.25 * sin(PI * f) + 0.24
      return 99
    }
    const walking = d > stop && !(a.stun > t)
    if (walking) {
      a.x += ((p.x - a.x) / d) * dt * rate
      a.z += ((p.z - a.z) / d) * dt * rate
    }
    if (!(a.stun > t)) a.root.rotation.z = 0
    a.root.position.set(a.x, 0, a.z)
    pose(a, t, walking ? 0.81 : 0, clamp((t - a.hit) * 2.7, 0, 1), !!a.kicking, a.attackStyle || 1)
    if (a.attackStyle === 3) a.root.position.y += 0.62 * sin(PI * clamp((t - a.hit) * 2.7, 0, 1))
    if (a.attackStyle === 2) a.bones.trunk.position.y -= 0.45 * sin(PI * clamp((t - a.hit) * 2.7, 0, 1))
    return d
  }
  function patrol(dt) {
    const area = region(db, p.x, p.z)
    if (!isSea(area[0])) {
      if (city() > p.open) {
        if (!wanted) {
          wanted = 3
          alertPolice('เขตยังไม่เปิด')
        }
        if (guards.some((g) => distance(g) < 14)) return fail('ถูกจับในเขตปิด')
      } else p.lastTown = city()
    }
    for (const [j, g] of db.gates.entries()) {
      const d = hypot(p.x - g[0], p.z - g[1])
      if (d > 90 || g[3] <= p.open) {
        if (barriers[j]) barriers[j].visible = false
        continue
      }
      const o = (barriers[j] ??= addModel('barrier'))
      o.visible = true
      o.position.set(g[0], 0, g[1])
      o.rotation.y = g[2] === 1 ? PI / 2 : 0
      o.scale.x = 1
    }
    if (wanted) {
      if (guards.length < 1 + wanted * 2) {
        const i = guards.length,
          phi = i * 2.4 + 0.7,
          high = wanted >= 4 && i % 2 === 1
        const g = actor(
          high ? 'ทหาร' : wanted >= 3 ? 'ตำรวจพิเศษ' : 'ตำรวจ',
          high ? '#364734' : wanted >= 3 ? '#273349' : '#604535',
          p.x + sin(phi) * (16 + i),
          p.z + cos(phi) * (16 + i),
          'police',
          120 + wanted * 42,
        )
        g.level = 1 + wanted * 2 + Number(high)
        guards.push(g)
      }
      let close = false,
        seen = false
      for (const g of guards) {
        const d = chase(g, dt, 2.75 + wanted * 0.42, 1.22)
        if (d < 18) seen = true
        if (d < 1.75) close = true
      }
      arrest = clamp(arrest + dt * (close ? 1 : -2), 0, 3)
      if (arrest >= 2.6) return fail('ถูกจับ')
      if (!seen && t - lastReport > 3) {
        pursuit -= dt * (2 - Math.max(...memory) / 100)
        memory.forEach((n, i) => (memory[i] = Math.max(0, n - dt * 2)))
        if (pursuit <= 0) {
          wanted--
          if (wanted === 3)
            for (const g of guards.slice())
              if (g.name === 'ทหาร') {
                guards.splice(guards.indexOf(g), 1)
                erase(g)
              }
          if (!wanted) {
            release()
            notice('สิ้นสุดการตามจับ')
          } else {
            pursuit = 8
            while (guards.length > 1 + wanted * 2) erase(guards.pop())
          }
        }
      }
    }
    const schoolTime = lesson(p.minutes) >= 0 && p.lastClass !== floor(p.minutes / 60)
    if (!schoolTime || t < immune || quest || job || wanted || match || ride || !at(school(), 56)) {
      if (schoolPatrol) {
        erase(schoolPatrol)
        schoolPatrol = null
        grip = 0
      }
    } else {
      if (!schoolPatrol)
        schoolPatrol = actor('สายตรวจโรงเรียน', '#387581', school()[0] + 3, school()[1] + 7, 'guide')
      const d = chase(schoolPatrol, dt, 2.18, 1.16)
      grip = clamp(grip + dt * (d < 1.76 ? 1 : -1.3), 0, 3.1)
      if (grip >= 3) {
        const q = school()
        travel(q[0] + 1.5, q[1])
        notice('กลับเข้าคาบ • ' + attend(p))
        saveGame()
      }
    }
  }
  function strike(kick) {
    if (jailed() || attraction || seat) return
    if (!rooms.active && safe()) return notice('เขตปลอดภัย • ออกจากลานก่อนต่อสู้')
    if (panel.open || p.sp < 5 || swim || t - lastHit < 0.42 || repair) return
    if (rooms.active) {
      if (!rooms.inside?.name.includes('ยิม')) return
      lastHit = t
      didKick = kick
      style = (style % 4) + 1
      audio.tone(kick ? 136 : 98, 0.095, 35)
      notice(practise(p, kick))
      return
    }
    const [rx, dz, run] = input()
    const ranged = isRanged(p.gear) && !kick
    moveName = ranged ? 'pulse' : combatMove(kick, rx, dz, run, jumpY > 0.08)
    if (!ranged && hypot(rx, dz) > 0.2) angle = targetAngle = theta + atan2(rx, dz)
    if (ride && !ranged) return
    if (p.gear && !kick) {
      if (cooldown > t) return notice('ไอเทมกำลังพัก')
      const durability = p.wears[p.gear] ?? 100
      if(durability<=0){
        p.gear=equipment(p).find(n=>isRanged(n)&&(p.wears[n]??100)>0)||''
        return notice('ไอเทมชำรุด • เปลี่ยนเป็น '+(p.gear||'มือเปล่า'))
      }
      if (ranged && !p.ammo) return notice('กระสุนเกมหมด')
      if(ranged && durability<30 && Math.random()<.22){
        jammed=t+.72
        cooldown=jammed
        return notice('ไอเทมขัดข้อง • นำไปฟื้นสภาพได้ที่ร้าน')
      }
      if(ranged){
        p.ammo--
        if(++magazine>=10){
          magazine=0
          reloading=t+1.2
          cooldown=reloading
        }
      }
      p.wears[p.gear]=Math.max(0,durability-1)
      if(durability===1){
        const broken=p.gear
        setTimeout(()=>{
          if(p.gear!==broken||p.wears[broken]>0)return
          p.gear=equipment(p).find(n=>isRanged(n)&&(p.wears[n]??100)>0)||''
          notice(broken+' ชำรุด • เปลี่ยนเป็น '+(p.gear||'มือเปล่า'))
          saveGame()
        },400)
      }
    }
    lastHit = t
    didKick = kick
    style = (style % 4) + 1
    if (moveName === 'spin') style = 4
    action = 0.01
    p.sp -= 5
    audio.tone(ranged ? 227 + catalog.indexOf(p.gear) * 23 : kick ? 145 : 109, ranged ? 0.22 : 0.11, 46)
    const hostiles = [
      ...foes,
      ...guards,
      ...[...peers.values()].filter((n) => !safe(n) && !n.info.indoor && canDuel(netState(), n.info)),
    ]
    const near = (list) =>
      list
        .filter((a) => {
          if (
            a.hp <= 0 ||
            distance(a) > (ranged ? 17 : moveName === 'slide' ? 4 : moveName === 'throw' ? 1.9 : 2.65)
          )
            return false
          if (ranged && manual) {
            const q = v.set(a.x, 1.17, a.z).project(cam)
            return q.z < 1 && q.z > 0 && hypot(q.x * cam.aspect, q.y) < 0.115
          }
          return ranged || hypot(rx, dz) < 0.2 || cos(atan2(a.x - p.x, a.z - p.z) - angle) > 0.2
        })
        .sort((a, b) => distance(a) - distance(b))[0]
    const a = near(hostiles) || (!quest && !match && near(civilians))
    if (ranged) {
      pulse.visible = mist.visible = true
      pulse.position.set(p.x, 1.3, p.z)
      mist.position.copy(pulse.position)
    }
    if (!a) return
    if (ranged && !manual && !ride) {
      theta = atan2(p.x - a.x, p.z - a.z)
      tilt = 0.12
      pulse.position.set(a.x, 1.15, a.z)
    }
    $('impact').hidden = false
    setTimeout(() => ($('impact').hidden = true), 125)
    if (!ride) angle = targetAngle = atan2(a.x - p.x, a.z - p.z)
    if (a.kind === 'npc') {
      a.flee = t + 9
      a.hp -= 10
      alertPolice('NPC แจ้งเหตุ')
      if (a.hp <= 0) {
        erase(a)
        civilians.splice(civilians.indexOf(a), 1)
      }
      return
    }
    if (t - comboTime > 3.6) combo = 0
    combo++
    daily(p).chain=Math.max(daily(p).chain||0,combo)
    comboTime = t
    if (until <= t) fury = clamp(fury + 4 + (combo >= 5 ? 2 : 0))
    if (a.kind === 'peer') {
      target = [...peers].find(([, n]) => a === n)[0]
      stamp++
      return
    }
    if (a.kind === 'police' && t - lastReport > 4) alertPolice()
    const baseDamage =
      hitPower(p, a.level || 1, kick) +
      p.form * (p.gear ? 3 : 2) +
      (['throw', 'air', 'slide'].includes(moveName) ? 4 : 0)
    const critical=combo%5===0
    const damage=Math.round(baseDamage*(critical?1.6:1))
    a.hp-=damage
    v.set(a.x,a.root.position.y+1.6,a.z).project(cam)
    flash((critical?'CRITICAL  ':'')+'−'+damage,clamp(50+v.x*50,15,80),clamp(50-v.y*50,30,78),critical?'#ffcd50':'#ff8897')
    if (moveName === 'throw') a.thrown = t + 0.8
    a.stun = t + 0.19
    a.root.rotation.z = 0.16
    if (a.hp > 0) return
    erase(a)
    if (a.kind === 'police') {
      guards.splice(guards.indexOf(a), 1)
      alertPolice()
      return
    }
    foes.splice(foes.indexOf(a), 1)
    p.rep += 4
    collect(16, 28)
    if (foes.length || !quest) return
    if (quest.wave < 5) {
      p.sp = 100
      p.hp = clamp(p.hp + 33, 0, p.maxHp)
      quest.wave++
      wave()
    } else {
      const { q, town } = quest
      if (!p.records.includes(q.code)) p.records.push(q.code)
      quest = null
      p.items.push('ตราสถาบัน')
      collect(160, 420)
      if (q.index === 2 && town === p.open && p.open < 7) {
        p.open++
        notice('เปิดเส้นทาง • ' + db.towns[p.open])
      }
      saveGame()
      refreshGuides()
    }
  }
  function updateAI(dt) {
    if (jailed() || attraction) return
    if (quest?.walk && distance(quest.walk) < 3 && !ride) {
      delete quest.walk
      wave()
    }
    patrol(dt)
    if(jailed())return
    for (const a of foes) {
      if (safe() || (!quest && !match && distance(a) > 6)) {
        pose(a, t, 0)
        continue
      }
      const d = chase(a, dt, 1.9 + (a.level || 1) * 0.036, 1.48)
      if (d < 1.92 && t - a.hit > 1.87 && !(a.stun > t)) {
        a.hit = t
        a.attackStyle = 1 + floor(Math.random() * 4)
        a.kicking = a.attackStyle !== 1
        hurt(2 + Math.min(6, (a.level || 1) * 0.52))
      }
    }
    for (const a of guides) {
      if (distance(a) < 9) a.root.rotation.y = atan2(p.x - a.x, p.z - a.z)
      pose(a, t, 0)
    }

    if (!match) for (const buddy of allies) chase(buddy, dt, 4.4, 2.1)
    for (const n of civilians) {
      const fleeing = t < n.flee
      n.z = n.spawnZ + sin(t * 0.52 + n.phase) * 2.46 + (fleeing ? 5 : 0)
      n.root.position.z = n.z
      n.root.rotation.y = cos(t * 0.52 + n.phase) > 0 ? 0 : PI
      pose(n, t, 0.48)
    }
    for (const d of drops) d.mesh.rotation.y = t * 2
    for (const [id, a] of peers) {
      if (t - a.last > 9) {
        erase(a)
        peers.delete(id)
        continue
      }
      const m = a.info
      a.root.visible = !m.indoor && m.ride !== 2 && distance(a) < 52
      a.root.position.lerp(v.set(m.x, 0, m.z), Math.min(1, dt * 16))
      a.root.rotation.y = m.angle
      if (a.car) {
        a.car.visible = !m.indoor && distance(a) < 52
        a.car.position.copy(a.root.position)
        a.car.rotation.y = m.angle
      }
      pose(a, t, m.speed, m.attack, m.kick, 0, 0, false, !!m.ride)
    }

    if (hypot(station[0] - p.x, station[1] - p.z) > 55 && !quest && !match) populate()
  }
  const usable = (o) =>
    db.anchors[o.type] ||
    [
      'station',
      'atm',
      'cart',
      'pump',
      'gacha_machine','slot_machine','staff_kiosk',
      'spawn_garage',
      'bus_stop',
      'park_gate',
      'kart',
      'ferris_wheel',
      'carousel',
      'roller_coaster',
    ].includes(o.type)
  function visit(o) {
    if (match || quest || wanted || job || crewRun) return notice('จบกิจกรรมก่อนเข้าร้าน')
    if (city() > p.open) return notice('เขตยังไม่เปิด')
    service = o
    if (['slot_machine','gacha_machine'].includes(o.type)) return menu(10)
    if (o.type === 'spawn_garage') return menu(4)
    if (o.type === 'bus_stop') return menu(10)
    if (['staff_kiosk', 'kart', 'park_gate', 'ferris_wheel', 'carousel', 'roller_coaster'].includes(o.type))
      return menu(10)
    if (['atm', 'cart', 'pump'].includes(o.type)) return menu(10)
    if (['ห้องพัก', 'บ้าน'].includes(o.name)) {
      if (p.legacyHome && !p.properties[coord(o)]) {
        p.properties[coord(o)] = o.name
        p.legacyHome = 0
      }
      if (!p.properties[coord(o)]) return menu(10)
      o = { ...o, private: true }
    }
    covering = false
    rooms.enter(o)
  }
  function interact() {
    if (p.injury > Date.now()) return
    if (jailed())
      return {
        label: 'ฝึกนับจังหวะ ' + (p.rounds || 0) + '/10',
        run: () => {
          if ((p.rounds || 0) < 10) {
            p.rounds = (p.rounds || 0) + 1
            audio.tone(150 + 20 * p.rounds, 0.15, 210)
            if (p.rounds === 10) collect(10, 0)
          }
        },
      }
    if (seat)
      return {
        label: 'ลุกขึ้น',
        run: () => {
          seat = null
        },
      }
    if (crewRun && !ride && runGoal() && distance(runGoal()) < 4)
      return {label:stages[crewRun.step],run:()=>[3,4].includes(crewRun.step)?menu(17):advance()}
    if (crewRun?.step === 6 && !wanted && Date.now()>=crewRun.until) return { label: 'รับรางวัล', run: advance }
    if (attraction)
      return {
        label: 'ลงเครื่องเล่น',
        run: () => {
          if (attraction?.kart) scene.remove(attraction.kart)
          attraction = null
        },
      }
    if(job?.stage==='return' && distance(job)<4 && !rooms.active) return {label:'รับรอบถัดไป • หรือจบในเมนูงาน',run:()=>{
      job=resumeShift(db,job.base.city,job,p.rod)
      notice(job.name+' • ไปที่หมุดทอง')
    }}
    if(job?.id===3 && !ride && distance(job)<3)return {label:job.name,run:timberStep}
    if (!rooms.active && !ride && waypoint?.jobId != null && distance(waypoint) < 4) {
      return {
        label: 'สมัคร • ' + waypoint.name,
        run() {
          const i = waypoint.jobId
          waypoint = null
          startJob(i)
        },
      }
    }
    if (rooms.active) return rooms.insideCommand()
    if (repair)
      return {
        label: 'ยกเลิกซ่อม',
        run() {
          repair = 0
        },
      }
    if (grip > 0)
      return {
        label: 'ดิ้น • ' + Math.round((grip / 3) * 100) + '%',
        run() {
          grip = 0
          immune = t + 14
          notice('หลุดจากสายตรวจ')
        },
      }
    if(job?.stage==='return' && distance(job)<4 && !rooms.active) return {label:'รับรอบถัดไป • หรือจบในเมนูงาน',run:()=>{
      job=resumeShift(db,job.base.city,job,p.rod)
      notice(job.name+' • ไปที่หมุดทอง')
    }}
    if(job?.id===3 && !ride)return null
    if (ride)
      return {
        label: 'ลงรถ',
        run() {
          drive(0)
          memory[2] *= 0.72
        },
      }
    const opts = []
    function add(o, max, label, run) {
      const d = distance(o)
      if (d < max) opts.push({ d, label, run })
    }
    for (const [k, ob, id] of [
      [bikeKey, scooter, 1],
      [carKey, taxi, 2],
    ]) {
      if (!ob.visible) continue
      const npc = id === 2 && !carReady
      add(ob.position, id === 1 ? 2.55 : 3.35, (npc ? 'ชิงรถ ' : 'ขับ ') + cars[k][0], () => {
        if (repair) return notice('กำลังซ่อมรถ')
        if (npc) return steal(ob, k, true)
        p.vehicle = k
        drive(id)
      })
    }
    if (traffic.visible)
      add(traffic.position, 4, 'ชิงรถ ' + cars[trafficKey][0], () => steal(traffic, trafficKey))
    for (const n of guides) if (!quest && !match) add(n, 3.5, n.q.id + ' • ' + n.q.title, () => accept(n))
    for (const o of drops)
      add(o, 2, 'เก็บ ' + o.name, () => {
        const message = acquire(p, o.name)
        if (message) return notice(message)
        scene.remove(o.mesh)
        drops.splice(drops.indexOf(o), 1)
        notice('เข้ากระเป๋าแล้ว • Q เลือก')
        saveGame()
      })
    for (const n of civilians)
      add(n, 2.8, 'คุยกับ ' + n.name, () => {
        if (n.talk > t) return notice('รอสักครู่')
        n.talk = t + 5
        p.bonds[n.name] = (p.bonds[n.name] || 0) + 1
        notice(
          n.name +
            ' • ' +
            ['เจอกันที่ลานดนตรีนะ', 'วันนี้ไปซ้อมกันไหม', 'มีปัญหาโทรหาเราได้'][
              Math.min(2, p.bonds[n.name] - 1)
            ] +
            ' ♥ ' +
            p.bonds[n.name],
        )
      })
    for (const n of view.nearby)
      if (n.type === 'teak_seat')
        add(n, 2.4, 'นั่งพัก', () => {
          seat = n
        })
    const stair = rooms.stairs()
    if (stair && !wanted && !quest && !match && !job)
      return { label: 'ขึ้นสถานี', run: () => rooms.climb(stair) }
    for (const o of view.nearby)
      if (usable(o) && o.type !== 'station')
        add(o, o.type === 'pump' ? 3 : 3.55, (db.anchors[o.type] ? 'เข้า ' : '') + o.name, () => visit(o))
    return opts.sort((a, b) => a.d - b.d)[0]
  }
  function use() {
    interact()?.run()
  }

  function jump() {
    if (jailed() || attraction || seat) return
    if (ride === 1 && velocity > 4) {
      wheelieUntil = t + 1.15
      return
    }
    if (!rooms.active && !ride && !vy && !jumpY && !swim && p.sp >= 11) {
      vy = 6.26
      p.sp -= 11
      audio.tone(180, 0.17, 380)
    }
  }
  const input = bind($, {
    wheel,
    cover,
    rage,
    chat,
    shoot,
    jump,
    use,
    menu,
    strike,
    crime,
    camera() {
      tilt = tilt > 0.5 ? 0.23 : 0.74
      zoom = tilt > 0.5 ? 11 : 5.7
    },
    turn(a, b) {
      if (rooms.active) return rooms.turn(a, b)
      theta += a
      tilt = clamp(tilt + b, 0.12, 1.29)
    },
    zoom(a) {
      zoom = clamp(zoom + a, 3.4, 18)
    },
  })
  function motion(dt) {
    const [right, down, run] = jailed() || attraction ? [0, 0, false] : input(),
      mag = seat ? 0 : hypot(right, down),
      k = Math.max(1, mag)
    swim = water(p.x, p.z) && !jumpY && !ride
    const sprint = run && p.sp > 1
    speed = mag ? Math.min(1, mag) * (sprint ? 1 : 0.72) : 0
    if (mag || ride) covering = false
    if (repair) speed = 0
    if (ride) {
      const ob = ride === 1 ? scooter : taxi,
        v = state(),
        maxSpeed = cars[current()][2] + (v.boost||0) + Math.min(6, p.rideStyle)
      v.fuel = clamp(v.fuel - abs(velocity) * dt * 0.009)
      v.hp = clamp(v.hp - dt * (v.fault ? 1.3 : abs(velocity) * 0.0015))
      velocity = clamp(velocity - down * dt * 12, -6, maxSpeed)
      velocity *= Math.exp(-dt * (down ? 0.22 : 2.1))
      if (!v.hp || !v.fuel) velocity = 0
      angle -= right * dt * 1.88 * (velocity < 0 ? -1 : 1)
      targetAngle = angle
      const diff = angle - PI - theta
      if (mag) theta += atan2(sin(diff), cos(diff)) * Math.min(1, dt * 4)
      const oldX=p.x,oldZ=p.z
      const steps = Math.ceil((abs(velocity) * dt) / 0.35)
      for (let i = 0; i < steps; i++)
        move((sin(angle) * velocity * dt) / steps, (cos(angle) * velocity * dt) / steps)
      const today=daily(p);today.road=(today.road||0)+hypot(p.x-oldX,p.z-oldZ)
      ob.position.set(p.x, isMarine(current()) ? -0.65 : elevation, p.z)
      if (ride === 1) scooter.rotation.x = t < wheelieUntil ? -0.32 : 0
      ob.rotation.y = angle
    } else if (!repair && mag && t - lastHit > 0.19) {
      const dx = (right * cos(theta) + down * sin(theta)) / k,
        dz = (down * cos(theta) - right * sin(theta)) / k
      const rate = swim ? 2.44 : sprint ? 6.9 : 3.84
      move(dx * rate * dt, dz * rate * dt)
      targetAngle = atan2(dx, dz)
      const diff = targetAngle - angle
      angle += atan2(sin(diff), cos(diff)) * Math.min(1, dt * 16)
      steps += dt * rate
      if (steps > 1.5) {
        steps = 0
        audio.tone(swim ? 185 : 90, 0.092, 37, 0.11)
      }
    }
    if (vy || jumpY) {
      vy -= 16 * dt
      jumpY += vy * dt
      if (jumpY <= 0) {
        jumpY = 0
        vy = 0
      }
    }
    const tired = Math.min(p.food, p.rest, p.water) < 10
    const drain = swim ? 3 : !ride && mag && sprint ? 9 : t - lastHit > 0.6 ? (tired ? -3 : -10) : 0
    p.sp = clamp(p.sp - drain * dt)
    if (swim && !p.sp) {
      p.sp = 40
      travel(...home())
      notice('หมดแรงในน้ำ • กลับสถาบัน')
    }
    p.food = clamp(p.food - 0.036 * dt)
    p.water = clamp(p.water - 0.057 * dt)
    p.rest = clamp(p.rest - 0.024 * dt)
    player.root.position.set(p.x, jumpY - (swim ? 0.98 : 0), p.z)
    player.root.rotation.y = angle
    player.root.visible = ride !== 2
    action = clamp((t - lastHit) / 0.36, 0, 1)
    pose(player, t * (sprint ? 1.35 : 1), speed, action, didKick, style, jumpY * 0.82, swim, !!ride)
    if (covering) {
      player.bones.trunk.position.y -= 0.34
      player.bones.trunk.rotation.x = 0.5
    }
    if (didKick && style === 4 && action < 1) player.root.rotation.y += action * PI * 2
    const y = elevation
    player.root.position.y += y
    player.root.rotation.z = 0
    if (moveName === 'slide' && action < 1) {
      player.bones.trunk.position.y -= 0.49 * sin(action * PI)
      player.bones.trunk.rotation.x -= 0.95 * sin(action * PI)
      move(sin(angle) * dt * 5, cos(angle) * dt * 5)
    }
    if (moveName === 'throw' && action < 1) {
      player.bones.armL.rotation.x = player.bones.armR.rotation.x = -2.24 * sin(PI * action)
      player.bones.trunk.rotation.x = 0.77 * sin(PI * action)
    }
    if (seat) {
      player.root.position.set(seat.x, 0.01, seat.z)
      player.root.rotation.y = -PI / 2
      pose(player, t, 0, 0, false, 0, 0, false, true)
      player.bones.trunk.position.y = 0.49
      p.rest = clamp(p.rest + dt * 3)
    } else if (dance > t && !mag && !ride) {
      player.bones.armL.rotation.x = -1.9 + sin(6 * t)
      player.bones.armR.rotation.x = -1.9 - sin(6 * t)
      player.bones.trunk.rotation.z = 0.34 * sin(6 * t)
    }
    if (p.injury > Date.now()) {
      player.root.rotation.z = PI / 2
      player.root.position.y = 0.27
    }
    const aiming=!ride && isRanged(p.gear)
    if(aiming && (jammed>t || reloading>t)){
      const k=jammed>t?Math.abs(sin((jammed-t)*9)):sin((reloading-t)*PI/1.2)
      player.bones.armL.rotation.x=-.88-k*1.6
      player.bones.armR.rotation.x=-1.25-.32*k
      player.bones.trunk.rotation.y=.2*k
    }
    const radius = aiming? 2.7 : zoom * (ride ? (current() === 'thai_bus' ? 2.1 : 1.27) : 1)
    cam.position.set(
      p.x + sin(theta) * cos(tilt) * radius,
      y + 0.89 + sin(tilt) * radius,
      p.z + cos(theta) * cos(tilt) * radius,
    )
    cam.lookAt(p.x, y + (current() === 'thai_bus' && ride ? 1.67 : 1.17) + jumpY * 0.27, p.z)
    if(aiming)cam.translateX(.47)
    if (p.dizzy > Date.now()) cam.rotateZ(0.065 * sin(t * 2))
    if (attraction?.kart) {
      const r = attraction,
        [turn, forward] = input()
      r.a -= turn * dt * 2.7
      r.x = clamp(r.x - forward * dt * 12 * sin(r.a), r.o.x - 22, r.o.x + 33)
      r.z = clamp(r.z - forward * dt * 12 * cos(r.a), r.o.z - 20, r.o.z + 20)
      r.kart.position.set(r.x, 0, r.z)
      r.kart.rotation.y = r.a
      player.root.visible = false
      cam.position.set(r.x, 0.93, r.z)
      cam.lookAt(r.x + sin(r.a) * 5, 0.54, r.z + cos(r.a) * 5)
      if (t - r.start > 30) {
        scene.remove(r.kart)
        attraction = null
      }
    } else if (attraction) {
      const { o, start } = attraction,
        phase = (t - start) * 0.52
      const high = o.type === 'ferris_wheel'
      cam.position.set(
        o.x + Math.sin(phase) * 17,
        high ? 17 - 13 * cos(phase) : 5 + sin(phase * 3) * 2,
        o.z + Math.cos(phase) * 17,
      )
      cam.lookAt(o.x, high ? 10 : 2, o.z)
      if (high && zoom > 8) {
        cam.position.set(o.x + 13 * sin(phase), 17 - 13 * cos(phase), o.z + 1.5)
        cam.lookAt(cam.position.x, cam.position.y - 3, cam.position.z + 15)
      }
      if (t - start > 12) attraction = null
    }
    vehicles(dt)
    audio.update(
      p.mute,
      velocity,
      ride,
      water(p.x + 10, p.z) || water(p.x - 10, p.z) || swim,
      p.rain,
      speed && !ride && !swim && !jumpY,
      train.visible && distance(train.position) < 23,
    )
  }

  function startJob(i) {
    if (
      jailed() ||
      rooms.active ||
      repair ||
      isSea(region(db, p.x, p.z)[0]) ||
      city() > p.open ||
      (i === 6 && p.open === 0)
    )
      return notice('ต้องอยู่บนถนนที่เปิดแล้ว • งานข้ามเมืองต้องเปิดเกาะที่สอง')
    if (match || quest || wanted || job || crewRun) return notice('ทำกิจกรรมเดิมให้จบก่อน')
    const wait=remaining(p,i)
    if(wait) return notice('พักงานอีก '+wait+' วินาที')
    if(ride)return notice('ลงรถก่อนเริ่มกะ')
    job=newShift(db,city(),i,p.rod)
    replaceAvatar()
    panel.close()
    const key=serviceCars[i]
    if(key) {
      displayVehicle(key,roadCenterAt(world,p.x)+1.6,p.z+3)
      carReady=true
      stolenKey=''
    }
    notice(job.name+' • '+(key?'ขึ้นรถงานใกล้จุดรับงาน':'ไปที่หมุดทอง'))
  }
  function endShift(){
    if(!job)return
    const vehicle=serviceCars[job.id]
    finishShift(p,job.id)
    job=null
    timber.visible=logTree.visible=false
    if (vehicle) {
      if(ride)drive(0)
      const bike=isBike(vehicle)
      if((bike?bikeKey:carKey)===vehicle){
        displayVehicle(bike?'scooter':'taxi',roadCenterAt(world,p.x)-1.5,p.z+4)
        carReady=p.owned.includes('taxi')
        p.vehicle='scooter'
      }
    }
    replaceAvatar()
    saveGame()
  }
  function timberStep(){
    if(job?.id!==3||ride||distance(job)>3)return
    const pay=advanceTimber(job)
    if(pay){daily(p).job=1;p.resources++;collect(55,pay)}
    else notice(job.name)
  }
  const allies = []
  function begin(i) {
    if (jailed() || rooms.active || city() > p.open || repair || isSea(region(db, p.x, p.z)[0]))
      return notice('ออกมาบนถนนก่อน')
    if (quest || job || wanted || match) return notice('ทำกิจกรรมเดิมให้จบก่อน')
    panel.close()
    clear(foes)
    mode = i
    team = p.school % 2
    const [x, z] = places[city()]
    const active = [...peers.values()].filter((a) => a.info.mode === i)
    if (i === 2 && active.length)
      team = active.filter((a) => a.info.team === 0).length > active.length / 2 ? 1 : 0
    travel(x, z + (i === 2 && team ? -6 : 0))
    clear(foes)
    match = { x, z, start: t, count: 0, participants: new Set() }
    if (i === 3) {
      scooter.position.set(x - 9.5, 0, z)
      scooter.rotation.y = PI
      drive(1)
      match.path = [
        [x - 9.5, z - 65],
        [x - 9.5, z - 133],
        [x - 9.5, z - 204],
      ]
      notice('ขี่ผ่าน 3 จุดใน 35 วินาที')
    } else {
      const other = [...peers.values()].filter((a) => a.info.mode === i)
      const slots = i === 1 ? 7 : 4
      let n = slots - other.filter((a) => i === 1 || a.info.team !== team).length
      for (let j = 0; j < n; j++)
        foes.push(actor(rivals[j % 4], '#b03737', x + (j % 2 ? 2 : -2), z - 7 - j * 2, 'enemy', 125))
      if (i === 2)
        for (let j = 0; j < 3 - other.filter((a) => a.info.team === team).length; j++) {
          allies.push(actor('ทีมเรา ' + (j + 1), '#1789bf', x - 2 + j * 2, z + 1, 'ally'))
        }
      match.participants = new Set([...peers].filter(([, a]) => a.info.mode === i).map(([id]) => id))
      notice(i === 1 ? 'อยู่ในวงจนเป็นคนสุดท้าย' : 'ทีมสีน้ำเงิน • บอตเติมตำแหน่งว่าง')
    }
  }
  function cancel() {
    mode = 0
    endShift()
    quest = job = match = null
    clear(foes)
    clear(allies)
    ring.visible = false
  }
  function win() {
    daily(p).win=1
    cancel()
    collect(95, 210)
  }
  function progress(dt) {
    ring.visible = false
    liveCanvas.hidden = job?.id !== 5
    if (job?.id === 5) artwork(job.done / 12)
    const logging=job?.id===3
    logTree.visible=logging && job.stage==='cut'
    timber.visible=logging && ['lift','deliver'].includes(job.stage)
    if(logging){
      logTree.position.set(job.x,0,job.z)
      if(job.stage==='deliver'){
        timber.position.set(p.x+.37*sin(angle),1.04,p.z+.37*cos(angle))
        timber.rotation.y=angle
        player.bones.armL.rotation.x=player.bones.armR.rotation.x=-1.05
      } else timber.position.set(job.x,.09,job.z)
    }
    if(job?.stage==='work' && !logging && distance(job)<4 && (!serviceCars[job.id] || (ride && current()===serviceCars[job.id]))) {
      job.done+=dt
      if(job.done>=job.duration){
        daily(p).job=1
        const i=job.id,pay=job.wage
        if([4,8,9,10].includes(i))p.resources++
        if(i===5)p.items.push('ภาพวาด')
        if(i===11)p.items.push(catches[floor(Math.random()*4)])
        returnForNext(job)
        collect(i===6?170:36,pay)
      }
    }
    if (match && mode === 3) {
      const [x, z] = match.path[match.count]
      if (ride && hypot(p.x - x, p.z - z) < 4) match.count++
      if (match.count === 3) {
        win()
        return
      }
      if (t - match.start > 35) {
        cancel()
        notice('หมดเวลา')
        return
      }
    } else if (match) {
      if (mode === 1 && hypot(p.x - match.x, p.z - match.z) > Math.max(3, 36 - (t - match.start) * 0.64))
        hurt(dt * 11)
      if (!match) return
      for (const a of allies) {
        const e = foes[0]
        if (!e) break
        const d = hypot(e.x - a.x, e.z - a.z)
        a.root.rotation.y = atan2(e.x - a.x, e.z - a.z)
        if (d > 1.43) {
          a.x += ((e.x - a.x) * dt * 2.42) / d
          a.z += ((e.z - a.z) * dt * 2.42) / d
        } else if (t - a.hit > 1.21) {
          a.hit = t
          e.hp -= 7
          if (e.hp <= 0) {
            erase(e)
            foes.shift()
          }
        }
        a.root.position.set(a.x, 0, a.z)
        pose(a, t, d > 1.43 ? 0.74 : 0, clamp((t - a.hit) * 3, 0, 1))
      }
      let competing = 0
      for (const [id, a] of peers) {
        if (a.info.mode !== mode) continue
        const opponent = canDuel(a.info, netState())
        if (opponent) competing++
        if (!match.participants.has(id)) {
          match.participants.add(id)
          const pool = opponent ? foes : allies
          if (pool.length) erase(pool.pop())
        }
      }
      if (!foes.length && !competing) win()
    }
    const goal = destination()
    if (goal && distance(goal) < 70) {
      ring.visible = true
      ring.position.set(goal.x, 1.09 + 0.16 * sin(t * 4), goal.z)
      ring.rotation.y = t * 2
    }
  }
  function destination() {
    if (runGoal()) return runGoal()
    if (quest?.walk) return quest.walk
    if (job) return job
    if (match && mode === 3) {
      const [x, z] = match.path[match.count]
      return { x, z }
    }
    return waypoint
  }
  const labelsOnScreen=[]
  function portrait(a) {
    const pos = a.root.position
    v.copy(pos)
    v.y += a.kind === 'enemy' ? 2.66 : 2.27
    v.project(cam)
    const top = ((1 - v.y) * innerHeight) / 2
    const show =
      !rooms.active &&
      distance(a) < 20 &&
      a.root.visible &&
      abs(v.z) < 1 &&
      abs(v.x) < 0.97 &&
      abs(v.y) < 0.95 &&
      top > (abs(v.x) < 0.38 ? 92 : 130)
    const cx=(v.x+1)*innerWidth/2
    a.tag.hidden=!show||labelsOnScreen.some(([x,y])=>Math.abs(x-cx)<130&&Math.abs(y-top)<23)
    if(!a.tag.hidden){
      labelsOnScreen.push([cx,top])
      a.tag.style.left = (v.x + 1) * 50 + '%'
      a.tag.style.top = (1 - v.y) * 50 + '%'
      a.tag.textContent =
        a.name +
        (a.kind === 'police' || a.kind === 'enemy' || a.kind === 'peer' ? '  ' + Math.ceil(a.hp) + ' HP' : '')
    }
  }
  function map(cn, full = false) {
    const c = cn.getContext('2d'),
      w = cn.width,
      scale = full ? w / (edge * 2) : w / 145
    const X = (x) => w / 2 + (x - (full ? 0 : p.x)) * scale,
      Z = (z) => w / 2 + (z - (full ? 0 : p.z)) * scale
    c.fillStyle = '#133651'
    c.fillRect(0, 0, w, w)
    const rect = (x, z, b, h, color) => {
      c.fillStyle = color
      c.fillRect(X(x - b * 0.5), Z(z - h * 0.5), b * scale, h * scale)
    }
    function dot(x, z, r, color, label = '') {
      c.fillStyle = color
      c.beginPath()
      c.arc(X(x), Z(z), r, 0, 2 * PI)
      c.fill()
      if (label) {
        c.font = 'bold 13px sans-serif'
        c.fillText(label, X(x) + 6, Z(z) - 7)
      }
    }
    if (full) {
      for (const [tile, x, z, i] of db.zones) {
        if (!isSea(tile)) rect(x - 32, z - 32, 262, 262, i > p.open ? '#344054' : '#28655a')
        else
          for (const axis of ['X', 'Z'])
            if (tile === 'bridge' + axis || tile === 'bridgeCross')
              rect(x - 32, z - 32, axis === 'X' ? 259 : 36, axis === 'X' ? 36 : 259, '#acbfd1')
      }
      c.save()
      c.lineWidth = 1
      c.strokeStyle = '#b9e1f443'
      for (let i = 1; i < 30; i++) {
        c.beginPath()
        c.moveTo((i * w) / 30, 0)
        c.lineTo((i * w) / 30, w)
        c.moveTo(0, (i * w) / 30)
        c.lineTo(w, (i * w) / 30)
        c.stroke()
      }
      c.setLineDash([4, 4])
      c.strokeStyle = '#e89ae1'
      c.lineWidth = 1.45
      for (const line of db.express) {
        c.beginPath()
        line.forEach(([x, z], j) => (j ? c.lineTo(X(x), Z(z)) : c.moveTo(X(x), Z(z))))
        c.stroke()
      }
      c.restore()
      for (const [i, loop] of db.rail.entries()) {
        c.beginPath()
        for (const leg of db.legs[i]) leg.forEach(([x,z],j)=>j?c.lineTo(X(x),Z(z)):c.moveTo(X(x),Z(z)))
        c.strokeStyle = i > p.open ? '#7489a6' : '#77c8ff'
        c.stroke()
        for (const [x, z] of loop) dot(x, z, 2.5, '#ebfaff')
      }
      for (const [x, z, dir] of db.gates) rect(x, z, dir === 1 ? 268 : 32, dir === 1 ? 32 : 268, '#d4c5ae')
      places.forEach(([x, z], i) => dot(x, z, 6, i > p.open ? '#aab4c3' : '#ffe1a0', db.towns[i]))
    } else {
      const cell = zoneAt(world, p.x, p.z)
      for (let j = Math.max(0, cell.gz - 1); j <= Math.min(119, cell.gz + 1); j++)
        for (let i = Math.max(0, cell.gx - 1); i <= Math.min(119, cell.gx + 1); i++) {
          const [tile, x, z] = db.zones[j * world.columns + i]
          if (abs(x - p.x) > 248 || abs(z - p.z) > 248) continue
          if (!isSea(tile)) rect(x - 32, z - 32, 257, 257, '#263343')
          else
            for (const axis of ['X', 'Z'])
              if (tile === 'bridge' + axis || tile === 'bridgeCross')
                rect(x - 32, z - 32, axis === 'X' ? 256 : 11, axis === 'X' ? 11 : 256, '#798898')
        }
      for (const [key, tr] of view.roads) {
        const x = tr.elements[12],
          z = tr.elements[14]
        if (key === 'canal') rect(x, z, 28, 63, '#156184')
        else if (key === 'junction') rect(x, z, 10, 10, '#758599')
        else {
          const ns = abs(tr.elements[0]) > 0.5
          rect(x, z, ns ? 10 : 54, ns ? 54 : 10, '#758599')
        }
      }
      for (const [id, x, , z, r] of db.ring)
        if(id==='slip') rect(x,z,64,7,'#ff9940')
        else if(id==='merge') rect(x,z,8,37,'#ff9940')
        else if (id.startsWith('deck')) rect(x, z, r ? 64 : 8, r ? 8 : 64, '#e9b062')
      for (const [x, z, b, h] of view.blockers) rect(x, z, b * 2, h * 2, '#516176')
      for (const o of view.nearby)
        if (usable(o))
          dot(o.x, o.z, o.type === 'station' ? 6 : 3, o.type === 'station' ? '#409fff' : '#81d7b1')
      for (const a of guides) dot(a.x, a.z, 5, '#ffd167', a.q.id)
      for (const a of guards) dot(a.x, a.z, 4, '#ff495e')
      for (const a of foes) dot(a.x, a.z, 3, '#e88970')
      for (const a of peers.values()) if (!a.info.indoor) dot(a.x, a.z, 4, '#c898ff')
      if (wanted) {
        c.beginPath()
        c.arc(w / 2, w / 2, 30 + wanted * 8, 0, PI * 2)
        c.strokeStyle = '#ff546e'
        c.lineWidth = 2
        c.stroke()
      }
    }
    const d = destination()
    if (d) {
      const k = full ? 1 : Math.min(1, 62 / (distance(d) || 1))
      dot(p.x + (d.x - p.x) * k, p.z + (d.z - p.z) * k, 8, '#ffbf55')
    }
    c.save()
    c.translate(X(p.x), Z(p.z))
    c.rotate(PI - angle)
    c.fillStyle = 'white'
    c.beginPath()
    c.moveTo(0, -12)
    c.lineTo(-8, 9)
    c.lineTo(0, 6)
    c.lineTo(8, 9)
    c.fill()
    c.restore()
  }
  $('eventsBtn').onclick=()=>menu(15)
  function hud() {
    const day=daily(p)
    const ready=goals.filter(([k,,target],i)=>day[k]>=target&&!day.claimed.includes(i)).length
    $('eventsBtn').textContent='★ กิจกรรม'+(ready?'  '+ready:'')
    $('dash').hidden=!ride
    if(ride){
      $('km').textContent=String(Math.round(abs(velocity)*3.6)).padStart(3,'0')
      $('tank').value=state().fuel
    }
    $('hud').dataset.skin=p.skinHUD||'classic'
    $('warning').textContent = wanted
      ? '★'.repeat(wanted) +
        '☆'.repeat(6 - wanted) +
        (arrest ? ' ' + Math.round((arrest / 2.6) * 100) + '%' : '')
      : ''
    const badges = $('recognition')
    badges.hidden = !wanted
    if (wanted) {
      if (!badges.children.length)
        for (const n of ['ชุด', 'หมวก', 'รถ']) {
          const b = document.createElement('span')
          b.textContent = n
          badges.append(b)
        }
      memory.forEach((n, i) => badges.children[i].style.setProperty('--n', n + '%'))
    }
    $('combo').textContent = t - comboTime < 3.6 && combo > 1 ? combo + ' × COMBO' : ''
    $('rage').firstElementChild.style.width = (until > t ? ((until - t) * 100) / frenzy(p) : fury) + '%'
    $('burstBtn').hidden = fury < 100
    $('wheelBtn').textContent = (p.gear || 'มือเปล่า') + (isRanged(p.gear) ? ' • ' + p.ammo : '') + ' ▾'
    $('hideBtn').textContent = covering ? 'ออก' : 'กำบัง'
    const v = state()
    $('way').textContent =
      rooms.caption ||
      (ride
        ? cars[current()][0] +
          ' • น้ำมัน ' +
          floor(v.fuel) +
          '% • สภาพ ' +
          floor(v.hp) +
          '%' +
          (v.fault ? ' ⚠' : '')
        : repair
          ? 'ซ่อมรถ ' + Math.ceil(repair - t) + ' วิ'
          : until > t
            ? 'พลัง ' + Math.ceil(until - t) + ' วิ'
            : '')
    $('shoot').textContent = ride
      ? '♫ ' + ['วิทยุ', 'River', 'Night'][p.disc]
      : p.gear
        ? isRanged(p.gear)
          ? 'ยิง'
          : 'ใช้'
        : 'ไอเทม'
    $('jump').textContent = ride === 1 ? 'ยกล้อ' : 'โดด'
    if(isRanged(p.gear)&&reloading>t)$('way').textContent='รีโหลด…'
    if(focusEnds>performance.now()&&isRanged(p.gear))$('way').textContent='โฟกัส '+Math.ceil((focusEnds-performance.now())/1000)+' วิ'
    if (p.injury > Date.now())
      $('way').textContent = 'รอแพทย์ • ' + Math.ceil((p.injury - Date.now()) / 1000) + ' วิ'
    else if (jailed())
      $('way').textContent = 'สถานีตำรวจ • ' + Math.ceil((p.jail - Date.now()) / 1000) + ' วิ'
    else if (!rooms.active && !ride && safe()) $('way').textContent = 'เขตปลอดภัย • ลานต้อนรับ'
    $('rain').hidden = !p.rain || rooms.active
    $('reticle').hidden = rooms.active || !isRanged(p.gear)
    $('sp').style.opacity = p.sp >= 99.9 ? 0.28 : 1
    if (waypoint && waypoint.jobId == null && distance(waypoint) < 2.8) waypoint = null
    const d = destination()
    $('marker').textContent =
      d && !rooms.active ? '◆ ' + (d.name || 'เป้าหมาย') + ' · ' + Math.ceil(distance(d)) + ' ม.' : ''
  }

  function updateUI() {
    $('hud').dataset.wanted = wanted ? 'active' : ''
    $('user').textContent = p.name + '  ·  ฿' + p.money+'  ◆'+p.credits
    $('level').textContent = String(p.level).padStart(2, '0')
    $('hp').style.width = (p.hp * 100) / p.maxHp + '%'
    $('sp').style.width = p.sp + '%'
    $('xp').style.width = p.xp / p.level + '%'
    if (shownCity !== city()) {
      shownCity = city()
      $('place').textContent = db.towns[shownCity]
      $('area').animate(
        [{ opacity: 0 }, { opacity: 1, offset: 0.14 }, { opacity: 1, offset: 0.72 }, { opacity: 0 }],
        2800,
      )
    }
    $('status').textContent =
      (net ? net.status + ' • ' + (peers.size + 1) + ' คน' : 'เล่นคนเดียว') +
      (ride ? ' • ' + Math.round(abs(velocity) * 3.6) + ' กม./ชม.' : '')
    $('clock').textContent = timeString(p.minutes) + '  ' + floor(p.x) + ',' + floor(p.z)
    hud()
    selected = interact()
    $('use').hidden = !selected
    $('use').querySelector('span').textContent = selected?.label || ''
    const i = lesson(p.minutes),
      needs = p.food < 15 ? 'หิว' : p.water < 15 ? 'กระหายน้ำ' : p.rest < 15 ? 'ง่วง' : ''
    $('quest').textContent = crewRun
      ? 'HEIST  '+(crewRun.step+1)+'/7  •  '+Math.max(0,Math.ceil((crewRun.end-Date.now())/1000))+'s  •  '+(crewRun.step===6&&!wanted?(Date.now()<crewRun.until?'รอ '+Math.ceil((crewRun.until-Date.now())/1000)+' วิ':'รับรางวัล'):stages[crewRun.step])
      : quest
        ? quest.walk
          ? quest.name + ' • ไปยังลานทดสอบ'
          : quest.name +
            ' · ' +
            (quest.wave === 5 ? 'BOSS' : 'WAVE ' + quest.wave + '/4') +
            ' • ' +
            foes.length +
            ' คน'
        : job
          ? job.name +
            ' • ' +
            (job.duration && distance(job)<4 ? Math.ceil(job.duration - job.done) + ' วิ' : Math.ceil(distance(job)) + ' ม.')
          : match
            ? modes[mode] +
              ' • ' +
              (mode === 3
                ? match.count + '/3  ' + Math.ceil(35 - t + match.start) + ' วิ'
                : foes.length +
                  ' คู่ต่อสู้' +
                  (mode === 1 ? ' • วง ' + Math.max(3, floor(36 - (t - match.start) * 0.64)) + ' ม.' : ''))
            : needs ||
              (i >= 0 && floor(p.minutes / 60) !== p.lastClass
                ? 'คาบเรียน • ' + courses[i] + '  › เมนูโรงเรียน'
                : 'M แผนที่ • หา AJ หรือ MK ที่ลานเกิด')
    map($('mini'))
    labelsOnScreen.length=0
    for (const a of [...guides,...guards,...peers.values(),...foes,...allies,...civilians,schoolPatrol])
      if (a) portrait(a)
  }
  function menu(index) {
    if ((rooms.sleeping || jailed() || attraction) && index !== 13) return
    if (!panel.open || topic !== index) panel.scrollTop = 0
    topic = index
    if (!panel.open) {
      panel.showModal()
      $('content').scrollTop = 0
    }
    $('tabs').replaceChildren()
    $('content').replaceChildren()
    $('title').textContent = tabs[topic] + '  •  ฿' + p.money
    const el = (tag, txt, node = $('content')) => {
      const ob = document.createElement(tag)
      ob.textContent = txt
      node.append(ob)
      return ob
    }
    tabs.forEach((label, i) => {
      if (i===17 || i === 10 || i === 11 || (i === 12 && !admin)) return
      const b = el('button', label, $('tabs'))
      b.onclick = () => menu(i)
      if (i === index) b.className = 'active'
    })
    const info = (text) => el('p', text)
    const row = (text, caption, fn) => {
      const r = el('div', '')
      r.className = 'row'
      const vehicle = Object.keys(cars).find((k) => cars[k][0] === String(text).split(' • ')[0])
      const icon =
        vehicle ||
        (String(text).startsWith('กางเกง') ? 'thighR' : String(text).startsWith('รองเท้า') ? 'shinR' : '') ||
        (catalog.includes(text)
          ? prop(text)
          : {
              โซฟา: 'sofa',
              ชั้นวาง: 'rack',
              ตู้เย็น: 'cooler',
              เสื้อช็อปสถาบัน: 'trunk',
              แจ็กเก็ตดำ: 'trunk',
              เสื้อครีม: 'trunk',
              เสื้อแดง: 'trunk',
              กระเป๋า: 'satchel',
              หมวก: 'cap',
            }[text])
      if (typeof icon === 'string' && Object.hasOwn(db.models, icon)) {
        const img = el('img', '', r)
        img.className = 'product'
        const shade = { กางเกงเดนิม:'#232c40',กางเกงดำ:'#171820',กางเกงเขียว:'#515941',กางเกงฟอก:'#51769d',รองเท้าดำ:'#192337',รองเท้าแดง:'#a7352a',รองเท้าขาว:'#d8dad3',รองเท้าเขียว:'#187884',เสื้อครีม: '#ffe5b5', เสื้อแดง: '#ae404a', แจ็กเก็ตดำ: '#17202a' }[text]
        requestAnimationFrame(() => {
          if (img.isConnected) img.src = view.preview(icon, shade)
        })
      }
      el('span', text, r)
      const b = el('button', caption, r)
      b.onclick = () => {
        const result = fn()
        saveGame()
        if (panel.open) {
          menu(topic)
          if (typeof result === 'string') notice(result)
        }
      }
    }
    function purchase(name, cost, action) {
      row(name, '฿' + cost, () => {
        if (p.money < cost + (buy ? 100 : 0)) return 'เงินไม่พอ'
        p.money -= cost
        action()
        audio.tone(445, 0.16, 777)
        return 'สำเร็จ • เหลือ ฿' + p.money
      })
    }
    if(index===0)row('รูปแบบ HUD',({classic:'ริเวอร์ไซด์',round:'วงกลม',lite:'มินิมอล'})[p.skinHUD||'classic'],()=>{p.skinHUD=({classic:'round',round:'lite',lite:'classic'})[p.skinHUD||'classic'];$('hud').dataset.skin=p.skinHUD})
    boards(index, row, info, el)
    if (index === 0) {
      info(
        p.name +
          '  •  ' +
          db.schools[p.school] +
          '  •  LV ' +
          p.level +
          '  •  EXP ' +
          p.xp +
          '/' +
          p.level * 100,
      )
      info(`HP ${floor(p.hp)}  •  เกราะ ${p.armor}  •  สตามินา ${floor(p.sp)}`)
      info(`อิ่ม ${floor(p.food)}  •  น้ำ ${floor(p.water)}  •  พักผ่อน ${floor(p.rest)}`)
      info(
        'ฝึก ' +
          p.training +
          '/20 • ฝีมือ ' +
          p.power +
          ' • พลัง ' +
          frenzy(p) +
          ' วิ • จบ ' +
          p.records.length +
          ' ภารกิจ',
      )
      info(
        (account?.role || 'ผู้เยี่ยมชม') +
          ' • ' +
          (p.crew || 'อิสระ') +
          ' • เปิดแล้ว ' +
          (1 + p.open) +
          '/8 เกาะ • บ้าน ' +
          Object.keys(p.properties).length,
      )
      info('ความประพฤติ ' + p.conduct + ' • HP สูงสุด ' + p.maxHp + ' • ' + p.vip)
      if (account && !account.id.startsWith('cloud-'))
        row('รหัสกู้คืนบัญชีในเครื่อง', 'สร้างรหัสใหม่', () => {
          recovery(account).catch(() => notice('บันทึกรหัสไม่ได้'))
        })
      info('สถาบันถาวร • '+db.schools[p.school]+' • '+(p.trade||'ช่างกล'))
      if (admin) info('โหมดผู้ดูแล • บันทึกแยกจากตัวละครออนไลน์')
      if (account && !admin && account.role !== 'Player') info('เข้าเล่นแบบออฟไลน์เพื่อใช้เมนูผู้ดูแล')
      row('เลือกจุดเกิด • ' + db.towns[p.lastTown], 'ลาน ' + ((p.spawn || 0) + 1), () => {
        p.spawn = ((p.spawn || 0) + 1) % 3
      })
      outfit()
      row('เสียงเมืองและเอฟเฟกต์', p.mute ? 'เปิด' : 'ปิด', () => {
        p.mute = !p.mute
      })
      row('บันทึกในเครื่องอัตโนมัติ', 'กลับหน้าแรก', () => {
        saveGame()
        location.reload()
      })
      info('ลากเพื่อหมุนกล้อง • แตะ ◉ สลับมุม • จอยซ้ายเดินหรือขับ • E ขึ้นลงรถและโต้ตอบ • F แชท • G ก่อเหตุ')
    }
    if (index === 1) {
      const cn = el('canvas', '')
      cn.width = cn.height = 540
      map(cn, true)
      info('30 × 30 เขต • 120 × 120 ช่องย่อย • 30.72 กม./ด้าน • แตะแผนที่เพื่อปักหมุด')
      cn.onclick = (e) => {
        const b = cn.getBoundingClientRect()
        setWaypoint({
          x: ((e.clientX - b.left) / b.width - 0.5) * edge * 2,
          z: ((e.clientY - b.top) / b.height - 0.5) * edge * 2,
          name: 'หมุดของฉัน',
        })
      }
      const art = el('details', '')
      el('summary', 'แผนที่ต้นแบบ • ภาพอ้างอิง', art)
      const img = el('img', '', art)
      img.className = 'atlas'
      img.src = './art/atlas.webp'
      img.alt = 'แผนที่แนวคิด Riverside'
      for (const [key, x, z, i] of db.zones)
        if (i <= p.open) {
          if (key.startsWith('themepark')) pinRow({ x, z: z - 82, name: 'สวนสนุก • ' + db.towns[i] })
          if (key === 'airport' || key === 'sports')
            pinRow({ x, z, name: key === 'sports' ? 'สนามกีฬา' : 'สนามบิน' })
        }
      for (const [j, [x, z]] of db.rail[p.lastTown].entries())
        pinRow({ x: x - db.stairsOffset, z: z + 23.8, name: 'สถานี ' + (j + 1) + ' • ' + db.towns[p.lastTown] })
      for (const [x, z, , n] of db.gates)
        if (n <= p.open + 1) pinRow({ x, z, name: 'ด่านสะพาน • ' + db.towns[n] + (n > p.open ? ' 🔒' : '') })
      for (const [i, [x, z]] of db.spawns[Math.min(city(), p.open)].entries())
        pinRow({ x, z, name: 'ลานต้อนรับ ' + (i + 1) })
      if (waypoint)
        row(waypoint.name, 'ลบหมุด', () => {
          waypoint = null
        })
      for (const q of contacts(p, db, city()))
        pinRow({ ...q, name: q.id + ' • ' + q.title + (q.done ? ' ✓' : '') })
      pinRow({ x: school()[0], z: school()[1], name: db.schools[p.school] })
      for (const [i, [x, z]] of places.entries()) {
        if (i <= p.open) pinRow({ x, z, name: db.towns[i] + ' • ลานหลัก' })
        else info('🔒 ' + db.towns[i] + ' • ผ่านบอส ' + db.towns[i - 1])
      }
      directory()
    }
    if (index === 2) {
      info(timeString(p.minutes) + ' • เข้าเรียน 08.00–13.00 น. ทุกสถาบัน')
      info(courses.map((c, i) => c + ' ' + p.skills[i]).join(' / '))
      row(lesson(p.minutes) < 0 ? 'นอกเวลาเรียน' : courses[lesson(p.minutes)], 'เข้าเรียน', () => {
        if (!at(school(), 33) || ride) return 'ลงรถที่แคมปัสของตนเอง'
        return attend(p)
      })
      row('พักถึงคาบถัดไป', 'พัก', () => {
        if (match || quest || wanted || job || !at(school(), 33)) return 'พักได้ที่สถาบันเมื่อว่าง'
        const hour = floor(p.minutes / 60) % 24
        p.minutes = (floor(p.minutes / 60) + (hour >= 12 ? 32 - hour : hour < 8 ? 8 - hour : 1)) * 60
        p.rest = 100
      })
      if (p.gear)
        row('สภาพไอเทม ' + (p.wears[p.gear] ?? 100) + '%', 'ฟื้นสภาพ', () => {
          if (!p.skills[1]) return 'ต้องเรียนซ่อมบำรุง'
          p.wears[p.gear] = 100
        })
      row('วัสดุ ' + p.resources + ' • ต้องใช้ 1 ชิ้น', 'สร้างเกราะ', () => {
        if (!p.skills[2] || !p.resources) return 'ใช้ทักษะ DIY และวัสดุจากงานเกษตรหรือตัดไม้'
        p.resources--
        p.armor = 50
      })
      row('อุปกรณ์ฝึกในเกม', 'ประดิษฐ์', () => {
        if (!p.skills[2] || !p.resources) return 'ต้องมี DIY และวัสดุ'
        const err = acquire(p, 'ไม้ฝึก')
        if (err) return err
        p.resources--
      })
      pinRow({ name: db.schools[p.school], x: school()[0], z: school()[1] })
      info(story[p.school] + ' • ทำ AJ กับ MK สลับกันได้ แล้วหา BK เมื่อถึง Lv.' + (city() + 2))
      for (const q of contacts(p, db, city()))
        pinRow({ ...q, name: q.id + ' • ' + q.title + (q.done ? ' ✓' : '') })
    }
    if (index === 3) {
      if (job) {
        info(job.name)
        if (job.id === 5) {
          const art = el('progress', '')
          art.max = 12
          art.value = job.done
        }
      }
      info('ปักหมุดแล้วเดินไปกด E สมัครงาน')
      if(job) row('จบงาน • พัก 3 นาที','คืนชุด',endShift)
      else work.forEach(([name,,,wage],i)=>{
        const a=office(db,p.lastTown,i), wait=remaining(p,i)
        if(wait)info(name+' • เริ่มอีกครั้งใน '+wait+' วิ')
        else pinRow({...a,name:name+' • ฿'+wage})
      })
      row('ร้านค้าและ NPC ใกล้ตัว', 'ปล้น', () => {
        panel.close()
        crime()
      })
    }
    function setWaypoint(o) {
      waypoint = o
      panel.close()
      notice('ปักหมุด • ' + o.name)
    }
    function pinRow(o) {
      row(o.name + ' • ' + Math.ceil(distance(o)) + ' ม.', 'นำทาง', () => setWaypoint(o))
    }
    function directory() {
      const chosen = new Set()
      for (const o of [...view.nearby].sort((a, b) => distance(a) - distance(b))) {
        if (!usable(o) || chosen.has(o.name)) continue
        chosen.add(o.name)
        pinRow(o)
      }
    }
    function outfit() {
      row('เสื้อช็อปสถาบัน', 'สวม', () => {
        if (p.uniform) memory[0] *= 0.74
        p.uniform = 0
        replaceAvatar()
      })
      const wear = (k, n, v, price) => {
        const apply = () => {
          if (k === 'cap' || k === 'uniform') memory[k === 'cap' ? 1 : 0] *= 0.74
          p[k] = typeof v === 'boolean' ? !p[k] : v
          replaceAvatar()
        }
        if (p.items.includes(n)) row(n, p[k] === v ? 'สวมอยู่' : 'เลือก', apply)
        else if (index === 10)
          purchase(n, price, () => {
            p.items.push(n)
            apply()
          })
      }
      for (const [j, n] of ['แจ็กเก็ตดำ', 'เสื้อครีม', 'เสื้อแดง'].entries()) wear('uniform', n, j + 1, 135)
      for (const [k, n] of Object.entries({
        watch: 'นาฬิกา',
        headset: 'หูฟัง',
        cap: 'หมวก',
        bag: 'กระเป๋า',
        studs: 'ต่างหู',
        chain: 'สร้อย',
        glasses: 'แว่นตา',
      }))
        wear(k, n, true, 90)
      for (const [i, n] of ['เดนิม', 'ดำ', 'เขียว', 'ฟอก'].entries()) wear('pants', 'กางเกง' + n, i, 110)
      for (const [j, n] of ['ดำ', 'แดง', 'ขาว', 'เขียว'].entries()) wear('shoe', 'รองเท้า' + n, j, j ? 80 : 0)
      for (const [k, n, m] of [
        ['style', 'ทรงผม', 3],
        ['hair', 'สีผม', 5],
        ['skin', 'ผิว', 5],
        ['face', 'ใบหน้า', 3],
      ])
        row(n, String(p[k] + 1) + ' / ' + m, () => {
          p[k] = (p[k] + 1) % m
          replaceAvatar()
        })
    }
    function gearBuy(n, cost, premium = false) {
      if (p.items.includes(n) || p.stash.includes(n)) return
      const wallet = premium ? 'credits' : 'money'
      row(n, premium ? cost + ' ◆' : '฿' + cost, () => {
        if (p[wallet] < cost) return 'ยอดไม่พอ'
        const err = acquire(p, n)
        if (err) return err
        p[wallet] -= cost
        return 'เก็บเข้ากระเป๋า • Q เลือก'
      })
    }
    function showroom(premium = false) {
      for (const [k, [name, price, spec, gas]] of Object.entries(cars)) {
        if (exclusive.includes(k) !== premium || p.owned.includes(k)) continue
        const label = name + ' • ' + Math.round(spec * 3.6) + ' กม./ชม. • ' + gas
        if (!premium) purchase(label, price, () => p.owned.push(k))
        else
          row(label, '180 ◆', () => {
            if (p.credits < 180) return 'เครดิตไม่พอ'
            p.credits -= 180
            p.owned.push(k)
          })
      }
    }
    function garage() {
      for (const k of p.owned)
        row(cars[k][0] + ' • ' + floor(state(k).hp) + '% • ' + cars[k][3], 'เรียกรถ', () => callCar(k))
      if (!ride && !rooms.active && (state().hp < 100 || state().fault)) {
        row('ซ่อมเอง • ' + (p.skills[0] ? 12 : 35) + ' วิ', repair ? 'กำลังซ่อม' : 'เริ่ม', () => {
          if (repair) return
          repair = t + (p.skills[0] ? 12 : 35)
          panel.close()
        })
      }
    }
    function cash() {
      if (p.red)
        row('เครดิตกิจกรรม ' + p.red, 'แลกรางวัล 50%', () => {
          if (wanted) return 'ยังติดดาว'
          p.money += floor(p.red / 2)
          p.red = 0
          if (Math.random() < 0.22) {
            panel.close()
            rooms.exit()
            alertPolice('กิจกรรมสุ่ม • สายตรวจ')
          }
        })
      const input = el('input', '')
      input.type = 'number'
      input.placeholder = 'จำนวนเงิน'
      input.min = '1'
      input.inputMode = 'numeric'
      info('ยอดบัญชี ฿' + p.bank)
      for (const [a, b, label] of [
        ['bank', 'money', 'ถอน'],
        ['money', 'bank', 'ฝาก'],
      ])
        row('ATM', label, () => {
          const amount = Number(input.value)
          if (!Number.isSafeInteger(amount) || amount <= 0 || amount > p[a]) return 'ยอดไม่ถูกต้อง'
          p[a] -= amount
          p[b] += amount
        })
    }
    function shopPanel(o) {
      if (!o) return
      info(o.name)
      const n = o.name
      if (n==='ร้านอุปกรณ์ตกปลา'){
        if(!p.rod)purchase('คันเบ็ด • ใช้เวลา 5 วิ',95,()=>p.rod=true)
        for(const fish of catches)if(p.items.includes(fish))row(fish,'ขาย ฿35',()=>{p.items.splice(p.items.indexOf(fish),1);p.money+=35})
        row('หาจุดตกปลา','GPS',()=>{rooms.exit();setWaypoint(office(db,city(),11))})
      }
      if(n==='ร้านขายยา')purchase('ชุดดูแลสุขภาพ',55,()=>p.hp=p.maxHp)
      if (n === 'ครัวบ้านเรา')
        purchase('เครื่องดื่มในเกม • มึน 2 นาที', 45, () => {
          p.dizzy = Date.now() + 120000
        })
      if (n === '7-ELEVEN' && !p.phone)
        purchase('โทรศัพท์ + ซิม', 190, () => {
          p.phone = 'BF-' + String(1000000 + floor(Math.random() * 9000000))
        })
      if (n === 'ร้านตัดผม')
        for (const [i, name] of ['สั้น', 'ผมยาว', 'ปัดข้าง'].entries())
          purchase(name, 35, () => {
            p.style = i
            replaceAvatar()
          })
      if (o.private) {
        const bag = (p.furniture[coord(o)] ??= [])
        for (const [i, item] of ['โซฟา', 'ชั้นวาง', 'ตู้เย็น'].entries())
          if (!bag.includes(i)) {
            const wallet = i === 2 ? 'credits' : 'money',
              price = [150, 110, 35][i]
            row(item, i === 2 ? '35 ◆ จำลอง' : '฿' + price, () => {
              if (p[wallet] < price) return 'ยอดไม่พอ'
              p[wallet] -= price
              bag.push(i)
              o.floor = 1
              rooms.furnish()
            })
          }
      }
      if(o.type==='gacha_machine') {
        row('เปิดกล่องของขวัญ • วันละครั้ง','รับฟรี',()=>{
          if(daily(p).box)return 'รับไปแล้ววันนี้'
          daily(p).box=true
          p.resources+=1+floor(Math.random()*3)
          return 'ได้รับวัสดุแล้ว'
        })
      } else if(o.type==='slot_machine')row('เกมจังหวะ','เล่น',()=>menu(15))
      else if (o.type === 'bus_stop') {
        info('เส้นทางในเมือง • ลงอัตโนมัติที่ลานต้อนรับ')
        for (const [index, [x, z]] of db.spawns[city()].entries()) {
          for (const [k, cost] of [
            ['thai_bus', 8],
            ['thai_pickup', 12],
            ['taxi', 35],
            ['thai_motorbike', 22],
          ]) {
            if (hypot(p.x - x, p.z - z) < 10) continue
            row(cars[k][0] + ' ไปยังลาน ' + (index + 1), '฿' + cost, () => {
              if (p.money < cost) return 'เงินไม่พอ'
              p.money -= cost
              panel.close()
              travel(x, z)
              notice('ถึงลาน ' + (index + 1) + ' • ' + db.towns[city()])
            })
          }
        }
      } else if (o.type === 'staff_kiosk') {
        const pic = el('img', '')
        pic.src = './art/riverside.webp'
        pic.className = 'atlas'
        pic.alt = 'วิทยาลัยเทคนิคริเวอร์ไซด์'
        info('คุยกับ AJ และ MK • ตามหมุดไปลานทดสอบ • เรียนที่วิทยาลัย 08.00–13.00 น.')
        if (!p.welcome)
          row('ทุนแรกเข้า', 'รับ ฿250', () => {
            p.welcome = true
            p.money += 250
          })
        row('ชุดประจำตัว','เลือก',()=>menu(0))
        row('ร้านพิเศษ • เครดิตจำลอง','เลือก',()=>menu(9))
        row('ร้านอุปกรณ์ตกปลา','ซื้อเบ็ด ฿95',()=>{if(p.rod||p.money<95)return 'มีเบ็ดแล้วหรือเงินไม่พอ';p.rod=true;p.money-=95})
        row('ดูงานประจำเมือง', 'เปิด', () => menu(3))
      } else if (o.type === 'kart') {
        purchase('โกคาร์ท • 30 วินาที • จอยซ้ายเร่งและเลี้ยว', 25, () => {
          panel.close()
          attraction = { o, start: t, kart: addModel('kart'), x: o.x, z: o.z, a: 0 }
        })
      } else if (o.type === 'park_gate') {
        info('สวนสนุก • เดินไปหาเครื่องเล่นแล้วกด E')
        directory()
      } else if (['carousel', 'roller_coaster', 'ferris_wheel'].includes(o.type)) {
        purchase('ชมวิวรอบเครื่องเล่น 12 วิ', 25, () => {
          panel.close()
          attraction = { o, start: t }
        })
      } else if (['ห้องพัก', 'บ้าน'].includes(o.name) && !o.private) {
        purchase(n + ' • สิทธิ์ส่วนตัวในเซฟนี้', n === 'บ้าน' ? 3000 : 900, () => {
          p.properties[coord(o)] = n
          panel.close()
          visit(o)
        })
      } else if (o.private) {
        if (o.name === 'บ้าน')
          for (const [i, name] of ['พักผ่อน', 'ครัว', 'ห้องแต่งตัว', 'สตูดิโอ'].entries())
            row(name, 'ชั้น ' + (i + 1), () => {
              o.floor = i + 1
              rooms.furnish()
              panel.close()
            })
        info('ห้องส่วนตัว • เปลี่ยนเฉพาะเวลาของตัวเอง')
        for (const h of [2, 6, 8])
          row('นอน ' + h + ' ชม.', 'นอนและเซฟ', () => {
            if (confirm('บันทึกเกมและนอน ' + h + ' ชั่วโมง?')) {
              panel.close()
              rooms.sleep(h)
            }
          })
        purchase('เปลี่ยนชุดเฟอร์นิเจอร์', 95, () => {
          p.decor = (p.decor % 4) + 1
          rooms.furnish()
        })
      } else if (n === 'ธนาคาร' || o.type === 'atm') cash()
      else if (o.type === 'pump') {
        const k = current(),
          v = state(),
          field = el('input', '')
        field.type = 'number'
        field.min=10;field.max=1000;field.placeholder = 'งบ 10–1,000 บาท • หน่วยละ 4'
        field.inputMode = 'numeric'
        info(cars[k][0] + ' • ต้องการ ' + cars[k][3] + ' • มี ' + floor(v.fuel) + '% • ผิดชนิดรถจะเสียหาย')
        for (const type of isBike(k)?['91','95']:['91','95','ดีเซล']) {
          row('หัวจ่าย ' + type, 'เติม', () => {
            const ob = isBike(k) ? scooter : taxi
            if (distance(ob.position) > 7) return 'นำรถมาที่จุดเติม'
            return refill(v, k, type, Number(field.value), p)
          })
        }
      } else if (n === 'รับซื้อรถ') {
        const k = stolenKey
        if (k) {
          const value = Math.max(55, floor((cars[k][1] * 0.23 * state(k).hp) / 100))
          row(cars[k][0], 'ขาย ฿' + value, () => {
            const ob = isBike(k) ? scooter : taxi
            if (distance(ob.position) > 14) return 'จอดรถใกล้ร้านก่อน'
            ob.visible = false
            stolenKey = ''
            p.money += value
            p.vehicle = 'scooter'
          })
        } else info('ไม่มีรถที่รับซื้อ')
      } else if (n === 'อู่ช่างกล') {
        purchase('ซ่อม ' + cars[current()][0], 110, fix)
        if (p.rideStyle < 6) purchase('ปรับแต่งรถ +' + (p.rideStyle + 1), 155, () => p.rideStyle++)
      } else if (n === 'โชว์รูม') showroom()
      else if (n === 'ร้านเสื้อผ้า' || n === 'แฟชั่น' || n === 'ห้าง' || n === 'ร้านทอง') outfit()
      else if (n === 'สกิล') {
        if (p.training > p.power && p.power < 20)
          purchase('ฝีมือช่างกล • ' + (p.power + 1), 120 + p.power * 50, () => p.power++)
        else info('ไปฝึกที่ยิมก่อนซื้อสกิลขั้นถัดไป')
      } else if (o.type === 'dojo') {
        info(
          'ระดับฝึก ' +
            p.training +
            '/20 • ' +
            p.practice +
            '/' +
            trainCost(p) +
            ' • ปลดพลัง ' +
            frenzy(p) +
            ' วิ',
        )
        row('กด J / K หรือแตะต่อยและเตะในยิม', 'เริ่มซ้อม', () => panel.close())
      } else if (o.type === 'college') {
        row(db.schools[p.school], 'เข้าเรียน', () => (at(school(), 22) ? attend(p) : 'ไปที่สถาบันของคุณ'))
      } else if (n === 'ร้านอุปกรณ์' || n === 'คลังอุปกรณ์') {
        info('ร้านอาวุธ • ไอเทมสมมติในเกม • ช่อง ' + slots(p) + '/' + capacity(p) + '')
        if (equipment(p).some(isRanged)) purchase('กระสุนเกม ×30', 48, () => (p.ammo += 30))
        if (p.gear && catalog.includes(p.gear)) {
          if ((p.mods[p.gear] || 0) < 10)
            purchase('อัปเกรด ' + p.gear, 145, () => (p.mods[p.gear] = (p.mods[p.gear] || 0) + 1))
          purchase('ฟื้นสภาพไอเทม', 65, () => (p.wears[p.gear] = 100))
        }
        shop.forEach((n, i) => gearBuy(n, 130 + i * 35))
      } else
        for (const [n, cost, k] of foods)
          purchase(n, cost, () => (p[k] = clamp(p[k] + 55, 0, k === 'hp' ? p.maxHp : 100)))
      if (rooms.inside)
        row('กลับสู่ถนน', 'ออก', () => {
          panel.close()
          rooms.exit()
        })
    }
    if(index===4){
      const gallery=el('div','')
      gallery.className='showcase'
      for(const [id,[name,price,speed]] of Object.entries(cars)){
        const tile=el('button','',gallery)
        const img=el('img','',tile)
        img.alt=name
        el('b',name,tile)
        el('small',Math.round(speed*3.6)+' กม./ชม.  ·  '+(p.owned.includes(id)?'มีแล้ว':exclusive.includes(id)?'180 ◆':'฿'+price),tile)
        tile.onclick=()=>{
          if(p.owned.includes(id)){const message=callCar(id);if(message)notice(message);return}
          if(exclusive.includes(id)){menu(9);return}
          if(p.money<price)return notice('เงินไม่พอ')
          if(confirm('ซื้อ '+name+' ราคา ฿'+price+' ด้วยเงินในเกม?')){
            p.money-=price;p.owned.push(id);saveGame();menu(4)
          }
        }
        const io=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){img.src=view.preview(id);io.disconnect()}})
        io.observe(tile)
      }

      info('โรงรถ • ลงรถแล้วกด E ที่ประตูเพื่อเข้าใช้บริการ')
      garage()
      directory()
    }
    if (index === 5) {
      info(
        'กระเป๋า ' + slots(p) + '/' + capacity(p) + ' • ' + (p.gear || 'มือเปล่า') + ' • กระสุนเกม ' + p.ammo,
      )
      row('วงล้ออุปกรณ์', 'Q', () => {
        panel.close()
        wheel()
      })
      for (const n of equipment(p)) {
        row(
          n + ' +' + (p.mods[n] || 0) + ' • ' + (p.wears[n] ?? 100) + '%',
          p.gear === n ? 'เก็บ' : 'ถือ',
          () => {
            p.gear = p.gear === n ? '' : n
            equip()
          },
        )
        if (!loot.includes(n) && sale !== n)
          row('ย้าย ' + n, 'ฝากคลัง', () => {
            p.items.splice(p.items.indexOf(n), 1)
            p.stash.push(n)
            if (p.gear === n) p.gear = ''
          })
      }
      for (const n of p.stash)
        row(n, 'เบิก', () => {
          const error = acquire(p, n)
          if (error) return error
          p.stash.splice(p.stash.indexOf(n), 1)
        })
      info('สิ่งของ • ' + p.items.filter((n) => !equipment(p).includes(n)).join(' • '))
      for (const [n, value] of [
        ['ภาพวาด', 95],
        ['ไม้ฝึก', 150],
      ])
        if (p.items.includes(n) && sale !== n)
          row(n, 'ขาย ฿' + value, () => {
            p.money += value
            p.items.splice(p.items.indexOf(n), 1)
            if (p.gear === n) p.gear = ''
          })
    }
    if (index === 9) {
      info('ร้านทดลอง • เครดิตจำลอง ' + p.credits + ' ◆ • ไม่มีการเรียกเก็บเงินจริง')
      if (online) info('ทดสอบร้านพิเศษได้ในโหมดเล่นคนเดียว')
      else {
        if (!p.demo)
          row('แพ็กเริ่มต้น', 'รับ 500 ◆', () => {
            p.demo = true
            p.credits += 500
          })
        for (const [i, vip] of ['VIP', 'SuperVIP', 'HeadVIP'].entries())
          if (p.vip !== vip)
            row('ป้ายแชท ' + vip, (i + 1) * 50 + ' ◆', () => {
              const n = (i + 1) * 50
              if (p.credits < n) return 'เครดิตไม่พอ'
              p.credits -= n
              p.vip = vip
            })
        showroom(true)
        tokens.filter((n) => n !== 'ไม้ฝึก').forEach((n, i) => gearBuy(n, 40 + i * 15, true))
        if (!p.items.includes('แจ็กเก็ตแดงพิเศษ'))
          row('แจ็กเก็ตแดงพิเศษ + สกิล', '50 ◆', () => {
            if (p.credits < 50) return 'เครดิตไม่พอ'
            p.credits -= 50
            p.items.push('แจ็กเก็ตแดงพิเศษ', 'เสื้อแดง')
            p.uniform = 3
            p.power = Math.min(20, p.power + 1)
            replaceAvatar()
          })
      }
    }
    if (index === 10) shopPanel(rooms.inside || service)
    if (index === 11) rooms.railPanel(row, info, panel)
    if (index === 12 && admin) {
      info(account.user + ' • ' + account.role + ' • ใช้กับเซฟทดสอบออฟไลน์เท่านั้น')
      if (!rooms.active) {
        row('City Studio • GLB', 'แก้ไขเมือง', () => {
          panel.close()
          editor.start()
        })
        if(owner){
          row('กิจกรรมกลุ่ม',net.event?'หยุด':'เริ่ม 10 นาที',send(net.event?'event 0 end':'event 0 start'))
          if(net.event)row('กิจกรรมกลุ่ม','ดึงทุกคน',()=>{if(confirm('รวมผู้เล่นที่ว่างมายังกิจกรรม?'))send('gather')()})
        }
        row('เงินทดสอบ', '+ ฿10,000', () => {
          p.money += 10000
        })
        row('วัสดุ • เกราะ • กระสุนเกม', 'รับไอเทม', () => {
          p.resources += 10
          p.armor = 100
          p.ammo += 100
        })
        for (const [k, [n]] of Object.entries(cars))
          row(n, 'สร้างรถ', () => {
            if (!p.owned.includes(k)) p.owned.push(k)
            return callCar(k)
          })
        for (const n of catalog) row(n, 'เพิ่มในกระเป๋า', () => acquire(p, n))
        places.forEach(([x, z], i) =>
          row(db.towns[i], 'วาร์ปทดสอบ', () => {
            cancel()
            release()
            p.open = Math.max(i, p.open)
            p.lastTown = i
            travel(x, z)
            panel.close()
          }),
        )
      }
      for (const a of roles(account))
        row(a.user + ' • ' + a.role, a.role === 'Admin' ? 'ถอดสิทธิ์' : 'ตั้ง Admin', () =>
          promote(account, a.id),
        )
    }

    if (index === 6) {
      const field = el('input', '')
      field.maxLength = 14
      field.placeholder = 'ตั้งชื่อแก๊งหรือกรอกชื่อเดียวกับเพื่อน'
      field.value = p.crew
      row('สังกัด ' + (p.crew || 'อิสระ'), 'เข้าร่วม', () => {
        p.crew = field.value.trim()
        flag = -1
      })
      row(db.towns[city()] + ' • ' + (p.land[city()] || 'พื้นที่ว่าง'), 'ยึดพื้นที่', () => {
        if (
          rooms.active ||
          city() > p.open ||
          !view.nearby.some((o) =>
            ['hub', 'college'].includes(o.type) || o.name === 'ห้าง' ? distance(o) < 23 : false,
          )
        )
          return 'ยึดได้ที่ห้าง สถาบัน หรือลานเกิด'
        if (!p.crew) return 'สร้างแก๊งก่อน'
        const nearby = [...peers.values()].filter((a) => distance(a) < 30)
        if (
          1 + nearby.filter((a) => a.info.crew === p.crew).length <=
          nearby.filter((a) => a.info.crew && a.info.crew !== p.crew).length
        )
          return 'จำนวนสมาชิกฝ่ายเราไม่พอ'
        flag = city()
        p.land[flag] = p.crew
        setTimeout(() => (flag = -1), 3000)
      })
      info('ผู้เล่นใกล้ตัวภายใน 30 ม. นับเป็นกำลังของแก๊ง')
      row('ผู้เล่นออนไลน์ ' + peers.size, 'ดูรายชื่อ', () => {})
      for (const a of peers.values())
        info(a.name + ' • ' + db.schools[a.info.school] + ' • ' + Math.ceil(distance(a)) + ' ม.')
    }
    if (index === 7) {
      info('โลกอิสระเปิด PvP ต่างสถาบัน • โหมดทดลองใช้บอตเมื่อผู้เล่นไม่ครบ')
      modes.slice(1).forEach((m, i) => row(m, 'ลงสนาม', () => begin(i + 1)))
    }
    if (index === 8) {
      info('ตลาดเซิร์ฟเวอร์ • ผู้เล่นที่เชื่อมต่อกัน • ราคาต่อชิ้น ฿100')
      if (!net) info('เปิดออนไลน์ที่หน้าแรกเพื่อแลกเปลี่ยนกับผู้อื่น')
      else {
        if (sale)
          row(sale, 'ยกเลิกขาย', () => {
            sale = ''
          })
        else
          for (const name of new Set(
            p.items.filter((n) => ['ไม้ฝึก', 'ตราสถาบัน', 'ภาพวาด', ...loot].includes(n)),
          ))
            row(name, 'ลงขาย', () => {
              sale = name
            })
        for (const [id, a] of peers)
          if (a.info.sale)
            row(a.name + ' · ' + a.info.sale, 'ซื้อ', () => {
              if (a.info.sale === 'ไม้ฝึก' && slots(p) >= capacity(p)) return 'ไม่มีช่องว่าง'
              if (p.money < 100 || buy) return 'เงินไม่พอหรือกำลังรอรายการ'
              buy = id
              item = a.info.sale
              a.order = a.info.sale
              setTimeout(() => (buy = ''), 2500)
              return 'ส่งคำขอแล้ว'
            })
      }
    }
    if (match || job || quest) row('กิจกรรมปัจจุบัน', 'ยกเลิก', cancel)
  }
  window.addEventListener('pagehide', saveGame)
  return {
    tick(dt) {
      if (editor.active) {
        editor.tick(t)
        return
      }
      if(crewRun&&Date.now()>=crewRun.end){stopRun();panel.close();notice('หมดเวลาภารกิจ')}
      const pause = !p.cell && !p.injury && (panel.open || $('wheel').open || $('chat').open) && !net
      if (pause) {
        audio.update(p.mute, 0, false, false)
        return
      }
      if (p.injury && p.injury <= Date.now()) {
        p.injury = 0
        p.hp = p.maxHp
        const [x, z] = places[p.lastTown]
        travel(x + 79, z + 2)
        notice('ออกจากโรงพยาบาล')
      }
      if (p.cell && p.jail <= Date.now()) {
        p.jail=0
        p.cell = false
        rooms.exit()
        const [x, z] = places[p.lastTown]
        travel(x + 79, z - 16)
        notice('พ้นโทษแล้ว')
      }
      const stair = rooms.stairs()
      if (!stair && !rooms.active) stairLock = false
      if (
        stair &&
        !rooms.active &&
        !stairLock &&
        !ride &&
        !wanted &&
        !quest &&
        !job &&
        !match &&
        !jailed() &&
        input()[1] < -0.1
      ) {
        rooms.climb(stair)
        stairLock = true
      }
      if(net&&!net.id&&crewRun?.id)crewRun=null
      if (t < crashUntil) dt *= 0.34
      t += dt
      p.minutes += dt * 2
      const bell = floor(p.minutes / 60)
      if (bell !== p.lastBell) {
        if (bell === p.lastBell + 1 && lesson(p.lastBell * 60) >= 0 && p.lastClass !== p.lastBell)
          p.conduct = Math.max(0, p.conduct - 2)
        p.lastBell = bell
      }
      if (t > weatherChange) {
        weatherChange = t + 90
        p.rain = Math.random() < 0.27
      }
      view.stream(p.x, p.z)
      equip()
      player.aura(until > t || (p.form === 2 && t - lastHit < 0.32))
      if (until > t) p.sp = clamp(p.sp + dt * 12)
      if (pulse.visible) {
        pulse.scale.multiplyScalar(1 + dt * 5)
        if (t - lastHit > 0.14) {
          pulse.visible = false
          pulse.scale.setScalar(1)
        }
      }
      if (mist.visible) {
        mist.position.y += dt
        mist.visible = t - lastHit < 0.37
      }
      if (rooms.active) {
        rooms.tick(dt, t, input())
        if (rooms.inside?.name.includes('ยิม')) {
          pose(player, t, 0, clamp((t - lastHit) * 2.6, 0, 1), didKick, style)
          if (t - lastHit > 0.68) p.sp = clamp(p.sp + dt * 11)
        }
        audio.update(p.mute, rooms.riding ? 15 : 0, rooms.riding, false)
      } else {
        motion(dt)
        updateAI(focusEnds>performance.now() && isRanged(p.gear) ? dt*.33 : dt)
        progress(dt)
      }
      if (net && t - lastNet > 0.095) {
        lastNet = t
        net.send(netState())
      }
      if (t - lastSave > 5) {
        lastSave = t
        saveGame()
      }
      view.render(p.x, p.z, (p.minutes / 60) % 24, t, p.rain && !rooms.active)
      if (t - lastUI > 0.083) {
        lastUI = t
        updateUI()
      }
    },
  }
}
