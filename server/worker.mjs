import { DurableObject } from 'cloudflare:workers'
import { clampMovement, calculatePvpDamage, canPvpDuel, isValidPvpHit } from './simulation.mjs'

const MAX_PLAYERS = 32
const WORLD_LIMIT = 10240
const MAX_PACKET = 8192
const ORIGIN_DEFAULT = 'https://madcatzy111.github.io'

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8' } })
}
function finite(value, fallback = 0) {
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}
function safeName(value) {
  return String(value || 'Rocker').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 18) || 'Rocker'
}
const RANGED_WEAPONS = new Set(['Colt','Glock 17','ลูกโม่','M4A1','M16','Shotgun','Combat Shotgun','Uzi','Mini Uzi','RPG','Minigun','Sniper'])
function safeAppearance(input, previous) {
  const model = typeof input.model === 'string' ? input.model.slice(0, 24) : ''
  const held = typeof input.held === 'string' && previous.ownedItems.includes(input.held) ? input.held : previous.held
  return {
    name: previous.name,
    school: previous.school,
    crew: previous.crew,
    mode: previous.mode,
    team: previous.team,
    cap: !!input.cap,
    bag: !!input.bag,
    ride: (input.ride === 1 || input.ride === 2) && previous.ownedVehicles.includes(model) ? input.ride : 0,
    model,
    held,
    outfit: Number.isInteger(input.outfit) && input.outfit >= 0 && input.outfit <= 3 ? input.outfit : previous.outfit,
    hair: Number.isInteger(input.hair) && input.hair >= 0 && input.hair <= 4 ? input.hair : previous.hair,
    headset: !!input.headset,
    look: Array.isArray(input.look) && input.look.length === 8
      ? input.look.map((v, i) => Number.isInteger(v) && v >= 0 && v < [5,3,3,4,2,2,2,2][i] ? v : 0)
      : previous.look,
    indoor: false,
    ranged: RANGED_WEAPONS.has(held),
  }
}
async function gameControl(env, token, body) {
  const response = await fetch(env.SUPABASE_URL + '/functions/v1/game-control', {
    method: 'POST',
    headers: {
      apikey: env.SUPABASE_PUBLISHABLE_KEY,
      authorization: 'Bearer ' + token,
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok || result.error) throw new Error(result.error || 'Game account validation failed')
  return result
}
async function verifyUser(env, token) {
  const response = await fetch(env.SUPABASE_URL + '/auth/v1/user', {
    headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, authorization: 'Bearer ' + token },
  })
  if (!response.ok) throw new Error('เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่')
  const user = await response.json()
  if (!user?.id) throw new Error('ไม่สามารถยืนยันบัญชีผู้เล่นได้')
  return user
}
function initialPlayer(user, character, id) {
  const position = character?.position || {}
  const outfit = character?.outfit || {}
  const combatLevel = Math.max(1, Math.min(20, finite(outfit.combatLevel, 1)))
  const maxHp = 220 + (combatLevel - 1) * 12
  return {
    id,
    userId: user.id,
    sessionId: '',
    name: safeName(character?.character_name || user.user_metadata?.display_name || user.email?.split('@')[0]),
    x: finite(position.x),
    z: finite(position.z),
    hp: maxHp,
    maxHp,
    angle: 0,
    school: Number.isInteger(outfit.school) && outfit.school >= 0 && outfit.school < 4 ? outfit.school : 0,
    crew: typeof outfit.crew === 'string' ? outfit.crew.slice(0, 14) : '',
    mode: [0,1,2,3].includes(outfit.mode) ? outfit.mode : 0,
    team: outfit.team === 1 ? 1 : 0,
    cap: false, bag: false, ride: 0, model: '', held: '',
    outfit: Number.isInteger(outfit.uniform) ? outfit.uniform : 0,
    hair: Number.isInteger(outfit.hair) ? outfit.hair : 0, headset: false,
    look: [0,0,0,0,0,0,0,0], indoor: false, ranged: false,
    ownedItems: Array.isArray(outfit.items) ? outfit.items.map(String).slice(0, 200) : [],
    ownedVehicles: Array.isArray(outfit.owned) ? outfit.owned.map(String).slice(0, 40) : ['scooter'],
    lastAt: Date.now(), lastAttackAt: 0, attackStamp: 0, chain: 0, chatId: 0, text: '',
  }
}
function publicState(p) {
  const { userId, sessionId, lastAt, lastAttackAt, attackStamp, chain, ownedItems, ownedVehicles, ...state } = p
  return state
}
function distance(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z)
}
function angleDifference(a, b) {
  let d = (a - b + Math.PI) % (Math.PI * 2)
  if (d < 0) d += Math.PI * 2
  return Math.abs(d - Math.PI)
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const allowed = (env.ALLOWED_ORIGINS || ORIGIN_DEFAULT).split(',').map((v) => v.trim())
    const origin = request.headers.get('Origin') || ''
    if (request.method === 'GET' && url.pathname === '/health') {
      return json({ ok: true, service: 'battle-fight-authoritative-mmo', protocol: 1 })
    }
    if (request.method !== 'GET' || url.pathname !== '/ws') return json({ error: 'Not found' }, 404)
    if (!allowed.includes(origin)) return json({ error: 'Origin not allowed' }, 403)
    if (request.headers.get('Upgrade') !== 'websocket') return json({ error: 'WebSocket upgrade required' }, 426)
    const shard = String(url.searchParams.get('shard') || 'riverside-0').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48)
    const room = env.GAME_ROOM.getByName(shard || 'riverside-0')
    return room.fetch(request)
  },
}

export class GameRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.ctx = ctx
    this.env = env
    this.sequence = 0
  }

  async fetch(request) {
    if (this.ctx.getWebSockets().length >= MAX_PLAYERS) return json({ error: 'ห้องนี้เต็มแล้ว' }, 429)
    const pair = new WebSocketPair()
    const [client, server] = Object.values(pair)
    this.ctx.acceptWebSocket(server)
    server.serializeAttachment({ authenticated: false, connectedAt: Date.now() })
    server.send(JSON.stringify({ type: 'auth_required', protocol: 1 }))
    return new Response(null, { status: 101, webSocket: client })
  }

  async webSocketMessage(ws, raw) {
    const attachment = ws.deserializeAttachment() || { authenticated: false }
    if (typeof raw !== 'string' || raw.length > MAX_PACKET) return ws.close(1009, 'Packet too large')
    let packet
    try { packet = JSON.parse(raw) } catch { return ws.close(1007, 'Invalid JSON') }

    if (!attachment.authenticated) {
      if (packet.type !== 'auth' || typeof packet.token !== 'string' || packet.token.length > 4096) {
        return ws.close(4001, 'Authentication required')
      }
      try {
        const user = await verifyUser(this.env, packet.token)
        if (typeof packet.character_id !== 'string' || !/^[0-9a-f-]{36}$/i.test(packet.character_id)) throw new Error('กรุณาเลือกตัวละครก่อนเข้าเกม')
        const query = new URLSearchParams({
          select: 'id,character_name,position,outfit,institution',
          id: 'eq.' + packet.character_id,
          user_id: 'eq.' + user.id,
          limit: '1',
        })
        const savedResponse = await fetch(this.env.SUPABASE_URL + '/rest/v1/characters?' + query, {
          headers: { apikey: this.env.SUPABASE_PUBLISHABLE_KEY, authorization: 'Bearer ' + packet.token },
        })
        const savedRows = savedResponse.ok ? await savedResponse.json().catch(() => []) : []
        const saved = savedRows?.[0]
        if (!saved || saved.id !== packet.character_id) throw new Error('ไม่พบตัวละครที่เลือกในบัญชีนี้')
        const presence = await gameControl(this.env, packet.token, {
          action: 'player_presence', character_id: packet.character_id, device_label: 'Authoritative MMO', app_version: 'server-v1', platform: 'web',
        })
        const player = initialPlayer(user, saved, crypto.randomUUID())
        if (!saved?.position && packet.spawn && Number.isFinite(Number(packet.spawn.x)) && Number.isFinite(Number(packet.spawn.z)) && Math.abs(Number(packet.spawn.x)) <= WORLD_LIMIT && Math.abs(Number(packet.spawn.z)) <= WORLD_LIMIT) {
          player.x = Number(packet.spawn.x)
          player.z = Number(packet.spawn.z)
        }
        player.sessionId = presence.session_id || ''
        attachment.authenticated = true
        attachment.token = packet.token
        attachment.lastHeartbeatAt = Date.now()
        attachment.player = player
        ws.serializeAttachment(attachment)
        ws.send(JSON.stringify({ type: 'auth_ok', id: player.id, state: publicState(player), players: this.snapshots(ws) }))
        this.broadcast({ type: 'joined', from: player.id, state: publicState(player) }, ws)
      } catch (error) {
        ws.send(JSON.stringify({ type: 'auth_error', message: error.message || 'เข้าสู่เซิร์ฟเวอร์ไม่สำเร็จ' }))
        ws.close(4003, 'Authentication failed')
      }
      return
    }

    if (packet.type === 'heartbeat') {
      const p = attachment.player
      if (p?.sessionId && Date.now() - (attachment.lastHeartbeatAt || 0) >= 15000) {
        await gameControl(this.env, attachment.token, { action: 'heartbeat', session_id: p.sessionId }).catch(() => {})
        attachment.lastHeartbeatAt = Date.now()
        ws.serializeAttachment(attachment)
      }
      return
    }
    if (packet.type === 'refresh' && typeof packet.token === 'string' && packet.token.length <= 4096) {
      try {
        const user = await verifyUser(this.env, packet.token)
        if (user.id !== attachment.player?.userId) return ws.close(4003, 'Account changed')
        attachment.token = packet.token
        ws.serializeAttachment(attachment)
      } catch { ws.close(4003, 'Session expired') }
      return
    }
    if (packet.type !== 'input' || !packet.state || typeof packet.state !== 'object') return
    const p = attachment.player
    const input = packet.state
    const now = Date.now()
    if (p.sessionId && now - (attachment.lastHeartbeatAt || 0) > 30000) {
      await gameControl(this.env, attachment.token, { action: 'heartbeat', session_id: p.sessionId }).catch(() => {})
      attachment.lastHeartbeatAt = now
    }
    const elapsed = Math.max(0.04, Math.min(0.25, (now - p.lastAt) / 1000))
    const maxSpeed = p.ride ? 24 : 8.5
    const wantedX = finite(input.x, p.x)
    const wantedZ = finite(input.z, p.z)
    if (Math.abs(wantedX) <= WORLD_LIMIT && Math.abs(wantedZ) <= WORLD_LIMIT) {
      const safePosition = clampMovement(p, { x: wantedX, z: wantedZ }, elapsed, maxSpeed)
      p.x = safePosition.x
      p.z = safePosition.z
    }
    Object.assign(p, safeAppearance(input, p))
    p.angle = finite(input.angle, p.angle)
    if (Number.isSafeInteger(input.chatId) && input.chatId !== p.chatId && typeof input.text === 'string') {
      p.chatId = input.chatId
      p.text = input.text.replace(/[<>\u0000-\u001f]/g, '').slice(0, 120)
    } else {
      p.text = ''
    }

    const requestedStamp = Number.isSafeInteger(input.stamp) ? input.stamp : p.attackStamp
    if (requestedStamp > p.attackStamp && requestedStamp - p.attackStamp <= 1 && typeof input.target === 'string') {
      const targetSocket = this.ctx.getWebSockets().find((candidate) => {
        const other = candidate.deserializeAttachment()?.player
        return other?.id === input.target
      })
      const targetAttachment = targetSocket?.deserializeAttachment()
      const target = targetAttachment?.player
      if (target && canPvpDuel(p, target)) {
        if (isValidPvpHit(p, target, now)) {
          p.chain = now - p.lastAttackAt > 3600 ? 1 : p.chain + 1
          const result = calculatePvpDamage(p.chain, p.ranged)
          const { damage, critical } = result
          target.hp = Math.max(0, target.hp - damage)
          targetSocket.serializeAttachment({ ...targetAttachment, player: target })
          targetSocket.send(JSON.stringify({ type: 'self', state: publicState(target), damage, critical, attacker: p.id }))
          p.lastAttackAt = now
          this.broadcast({ type: 'combat', from: p.id, target: target.id, damage, critical, chain: p.chain }, null)
        }
      }
      p.attackStamp = requestedStamp
    }
    p.lastAt = now
    attachment.player = p
    ws.serializeAttachment(attachment)
    ws.send(JSON.stringify({ type: 'self', state: publicState(p) }))
    this.broadcast({ type: 'state', from: p.id, state: publicState(p) }, ws)
  }

  snapshots(except) {
    return this.ctx.getWebSockets().filter((ws) => ws !== except).map((ws) => {
      const player = ws.deserializeAttachment()?.player
      return player ? { id: player.id, state: publicState(player) } : null
    }).filter(Boolean)
  }

  broadcast(packet, except) {
    const payload = JSON.stringify(packet)
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === except) continue
      try { ws.send(payload) } catch {}
    }
  }

  async webSocketClose(ws) {
    const attachment = ws.deserializeAttachment()
    const player = attachment?.player
    if (player) {
      this.broadcast({ type: 'left', from: player.id }, ws)
      if (attachment.token && player.sessionId) {
        await gameControl(this.env, attachment.token, { action: 'player_leave', session_id: player.sessionId }).catch(() => {})
      }
    }
    ws.close()
  }

  async webSocketError(ws) {
    const attachment = ws.deserializeAttachment()
    const player = attachment?.player
    if (player) this.broadcast({ type: 'left', from: player.id }, ws)
  }
}
