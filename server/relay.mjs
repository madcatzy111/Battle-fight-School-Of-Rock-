import {supabaseGate} from './session.mjs'
import {createStory,transition} from '../src/game/story.js'
import { contract } from '../src/game/night.js'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
const city = JSON.parse(gunzipSync(readFileSync(new URL('../public/world/sor279.bin', import.meta.url))))
import { randomBytes } from 'node:crypto'
import { ownerClaim } from './identity.mjs'
// Optional development relay. No server code or credentials ship with Pages.
import { WebSocketServer, WebSocket } from 'ws'
import { createInterface } from 'node:readline'
import { pathToFileURL } from 'node:url'
import { cleanState } from '../src/game/packet.js'
import { plausibleMove } from './movement.mjs'

export function localRelay(port = 9011, gate = supabaseGate()) {
  const clients = new Map(), banned = new Set(), blockedIPs = new Set()
  let eventUntil = 0
  function targetMove(to, at) {
    if(!to || !at?.state || at.state.indoor || to.run || at.run || to.state?.indoor)return
    to.allowWarp=true
    send(to,{effect:['relocate',[at.state.x,at.state.z]]})
  }
  function moderate(c,raw) {
    if(!['Admin','Owner'].includes(c.role))return send(c,{notice:'ไม่มีสิทธิ์'})
    const [op,id,arg]=raw.split(' '), u=clients.get(id)
    const owner=c.role==='Owner'
    if(op==='say')return command(raw)
    if(op==='event' && owner){
      eventUntil=arg==='end'?0:Date.now()+600000
      return broadcast({notice:eventUntil?'เริ่มกิจกรรม 10 นาที':'ปิดกิจกรรมแล้ว'})
    }
    if(op==='gather'&&owner&&eventUntil>Date.now()){
      for(const v of clients.values())if(v!==c)targetMove(v,c)
      return
    }
    if(['money','vehicle','item','warp'].includes(op)){
      if(op==='warp')c.allowWarp=true
      return send(c,{effect:[op,id]})
    }
    if(!u||u===c||u.role==='Owner'||(!owner&&u.role!=='Player'))return
    if(op==='kick')return command('kick '+u.id)
    if(op==='warn')return send(u,{notice:'คำเตือนจากผู้ดูแล • กรุณาปฏิบัติตามกติกา'})
    if(op==='goto')return targetMove(c,u)
    if(op==='bring')return targetMove(u,c)
    if(owner && ['grant','revoke','staff','moderator'].includes(op))
      return command('role '+u.id+' '+({grant:'Admin',revoke:'Player',staff:'Staff',moderator:'Moderator'})[op])
    if(op==='gift'&&['money','credits','taxi','item'].includes(arg))return send(u,{effect:['gift',arg]})
    if(op==='ban' && owner && u.uid){
      banned.add(u.uid)
      return u.socket.close(4001,'Account blocked')
    }
    if(op==='blockIP'&&owner&&u.ip&&u.ip!==c.ip&&process.env.DIRECT_IP_BANS==='1'){
      blockedIPs.add(u.ip)
      for(const other of clients.values())if(other.ip===u.ip)other.socket.close(4001,'Address blocked')
      return
    }
    send(c,{notice:'ไม่รองรับคำสั่งนี้ในการเชื่อมต่อปัจจุบัน'})
  }
  let serial = 0
  const server = new WebSocketServer({
    host: process.env.GAME_HOST || '127.0.0.1',
    port,
    maxPayload: 8192,
    perMessageDeflate: false,
    verifyClient: ({ origin }) =>
      (
        process.env.GAME_ORIGINS ||
        'http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173'
      )
        .split(',')
        .includes(origin),
  })
  function send(c, packet) {
    if (c.socket.readyState === WebSocket.OPEN && c.socket.bufferedAmount < 32768)
      c.socket.send(JSON.stringify(packet))
  }
  function broadcast(packet, omit) {
    for (const c of clients.values()) if (omit !== c) send(c, packet)
  }
  function command(raw) {
    const [action, id, ...rest] = raw.trim().split(/\s+/)
    if (action === 'list') return [...clients.values()].map(({ id, name, role }) => ({ id, name, role }))
    if (action === 'say') {
      broadcast({ notice: raw.slice(4, 124) })
      return true
    }
    const client = clients.get(id)
    if (!client) return false
    if (action === 'kick') {
      client.socket.close(4001, 'Moderator')
      return true
    }
    if (action !== 'role' || !['Owner', 'Admin', 'Player','Staff','Moderator'].includes(rest[0])) return false
    client.role = rest[0]
    send(client, { id, role: client.role })
    return true
  }
  function announce(run) {
    const {members,...payload}=run
    for (const m of run.members)
      send(m, { effect: ['mission', {...payload,size:members.size}] })
  }
  function leave(c) {
    const run = c.run
    if (!run) return
    run.members.delete(c)
    c.run = null
    send(c, { effect: ['mission', null] })
    if(run.id===c.id){run.closed=true;for(const m of [...run.members])leave(m)}else if(!run.closed)announce(run)
  }
  function mission(c, m) {
    if (m.run === 'leave') return leave(c)
    if (m.run === 'create' && !c.run && ['bank', 'jewel'].includes(m.kind)) {
      c.run = { id:c.id,...createStory(m.kind,[0,1,2].includes(m.level)?m.level:1), members: new Set([c]) }
      return announce(c.run)
    }
    if (m.run === 'join' && !c.run) {
      const run = clients.get(m.id)?.run
      if (!run || run.step > 2 || run.members.size >= 4) return send(c, { notice: 'ทีมนี้ปิดรับแล้ว' })
      run.members.add(c)
      c.run = run
      return announce(run)
    }
    const r = c.run
    if (!r || m.run !== 'next' || !c.state) return
    if(m.step!==r.step||c.state.indoor||c.state.hp<=0)return
    const point=contract(city,r.kind,r.index,r.route)[r.step]
    if(point&&Math.hypot(c.state.x-point.x,c.state.z-point.z)>6)return send(c,{notice:'กลับมาที่หมุดภารกิจ'})
    if(!transition(r,m.choice))return send(c,{notice:'ขั้นตอนยังไม่ครบ'})
    if(r.step<7)return announce(r)
    for(const u of r.members){
      send(u,{effect:['complete',{kind:r.kind,level:r.level,size:r.members.size}]})
      u.run=null
    }
  }
  const pulse = setInterval(() => {
    for(const c of clients.values())if(c.run?.id===c.id&&Date.now()>=c.run.end)leave(c)
    const list = [...clients.values()].map(({ id, name, role, ping, run }) => ({
      id,
      name,
      role,
      ping,
      mission: run?.id === id && run.step < 3,
    }))
    broadcast({ list, event:eventUntil>Date.now(), accounts:!!gate, ipBan:process.env.DIRECT_IP_BANS==='1' })
    for (const c of clients.values()) {
      if (c.waiting) {
        if (Date.now() - c.waiting > 12000) c.socket.terminate()
        continue
      }
      c.waiting = Date.now()
      c.socket.ping()
    }
  }, 2000)
  server.on('close', () => clearInterval(pulse))
  let pending=0
  server.on('connection', (socket,req) => {
    const ip=req.socket.remoteAddress
    if(blockedIPs.has(ip))return socket.close(4001,'Address blocked')
    if(clients.size+pending>=32)return socket.close(4002,'Full')
    if(!gate)return welcome(socket,ip)
    ++pending
    const timer=setTimeout(()=>socket.close(4001,'Login required'),10000)
    let waiting=true
    const finish=()=>{if(waiting){waiting=false;pending--;clearTimeout(timer)}}
    socket.on('error',()=>socket.terminate())
    socket.once('close',finish)
    socket.once('message',async data=>{
      let uid
      try{uid=await gate(JSON.parse(data.toString()).session)}catch{}
      finish()
      if(socket.readyState!==WebSocket.OPEN)return
      if(!uid || banned.has(uid)||[...clients.values()].some(u=>u.uid===uid))return socket.close(4001,'Login failed')
      welcome(socket,ip,uid)
    })
    socket.send(JSON.stringify({requireSession:true}))
  })
  function welcome(socket,ip,uid=null) {
    if (clients.size >= 32) {
      socket.close(4002, 'Full')
      return
    }
    const id = String(++serial)
    const c = { id, socket, ip, uid, name: '', role: 'Player', last: 0 }
    clients.set(id, c)
    c.nonce = randomBytes(24).toString('hex')
    socket.on('pong', () => {
      if (c.waiting) c.ping = Date.now() - c.waiting
      c.waiting = 0
    })
    send(c, { id, role: c.role, nonce: c.nonce, client: process.env.GOOGLE_CLIENT_ID || '' })
    socket.on('error', () => socket.terminate())
    socket.on('close', () => {
      leave(c)
      clients.delete(id)
    })
    socket.on('message', async (data, binary) => {
      const sec = Math.floor(Date.now() / 1000)
      if (c.sec !== sec) {
        c.sec = sec
        c.count = 0
      }
      if (++c.count > 32) return
      if(binary){
        if(!c.voice||!c.state||c.state.indoor||data.length>4096||data.length<128)return
        const packet=Buffer.allocUnsafe(data.length+4)
        packet.writeUInt32BE(Number(c.id),0)
        data.copy(packet,4)
        for(const u of clients.values()){
          if(u===c||!u.voice||!u.state||u.state.indoor||u.socket.readyState!==1||u.socket.bufferedAmount>12288)continue
          if(Math.hypot(u.state.x-c.state.x,u.state.z-c.state.z)<=25)u.socket.send(packet)
        }
        return
      }
      let value
      try {
        value = JSON.parse(data.toString())
      } catch {
        return
      }
      if (typeof value?.voice==='boolean'){c.voice=value.voice;return}
      if (value?.run) return mission(c, value)
      if (value?.auth && !c.busy) {
        c.busy = true
        try {
          if (c.name === 'Rocker' && (await ownerClaim(value.auth, c.nonce))) {
            c.nonce = ''
            command('role ' + id + ' Owner')
            send(c, { notice: 'Owner • Rocker' })
          } else send(c, { notice: 'ยืนยัน Owner ไม่ผ่าน' })
        } catch {
          send(c, { notice: 'ยืนยันบัญชีไม่ได้' })
        } finally {
          c.busy = false
        }
        return
      }
      if (typeof value?.admin === 'string') {
        return moderate(c,value.admin)
      }
      if (Date.now() - c.last < 30) return
      c.last = Date.now()
      const msg = cleanState(value)
      if (!msg) return
      const now = Date.now()
      if (!plausibleMove(c.state, msg, now - (c.lastAccepted || now), c.allowWarp)) {
        send(c, { notice: 'ตำแหน่งเคลื่อนที่เร็วผิดปกติ' })
        return
      }
      c.allowWarp = false
      c.lastAccepted = now
      c.state = msg
      c.name = msg.name
      if (msg.chatId !== c.chatId && msg.text.startsWith('/') && ['Admin','Owner'].includes(c.role)) {
        c.chatId = msg.chatId
        const cmd = msg.text.slice(1)
        if (cmd.startsWith('say ') || (c.role === 'Owner' && cmd.startsWith('kick '))) command(cmd)
      }
      if (msg.text.startsWith('/') && ['Admin','Owner'].includes(c.role)) msg.text = ''
      broadcast({ from: id, msg: { ...msg, role: c.role } }, c)
    })
  }
  return { server, command }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { server, command } = localRelay()
  server.on('listening', () =>
    console.log('127.0.0.1:9011 • list | role <id> Owner/Admin/Player | say <message> | kick <id>'),
  )
  createInterface({ input: process.stdin }).on('line', (s) => console.log(command(s)))
}
