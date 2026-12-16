import { DurableObject } from 'cloudflare:workers'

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
function safeAppearance(input, previous) {
  return {
    name: safeName(input.name || previous.name),
    school: Number.isInteger(input.school) && input.school >= 0 && input.school < 4 ? input.school : previous.school,
    crew: typeof input.crew === 'string' ? input.crew.slice(0, 14) : previous.crew,
    mode: [0, 1, 2, 3].includes(input.mode) ? input.mode : previous.mode,
    team: input.team === 1 ? 1 : 0,
    cap: !!input.cap,
    bag: !!input.bag,
    ride: input.ride === 1 || input.ride === 2 ? input.ride : 0,
    model: typeof input.model === 'string' ? input.model.slice(0, 24) : '',
    held: typeof input.held === 'string' ? input.held.slice(0, 24) : '',
    outfit: Number.isInteger(input.outfit) && input.outfit >= 0 && input.outfit <= 3 ? input.outfit : 0,
    hair: Number.isInteger(input.hair) && input.hair >= 0 && input.hair <= 4 ? input.hair : 0,
    headset: !!input.headset,
    look: Array.isArray(input.look) && input.look.length === 8
      ? input.look.map((v, i) => Number.isInteger(v) && v >= 0 && v < [5,3,3,4,2,2,2,2][i] ? v : 0)
      : previous.look,
    indoor: !!input.indoor,
    ranged: !!input.ranged,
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
  return {
    id,
    userId: user.id,
    sessionId: '',
    name: safeName(character?.character_name || user.user_metadata?.display_name || user.email?.split('@')[0]),
    x: finite(position.x),
    z: finite(position.z),
    hp: Math.max(1, Math.min(500, finite(outfit.hp, 220))),
    maxHp: Math.max(1, Math.min(500, finite(outfit.maxHp, 220))),
    angle: 0, school: 0, crew: '', mode: 0, team: 0, cap: false, bag: false,
    ride: 0, model: '', held: '', outfit: 0, hair: 0, headset: false,
    look: [0,0,0,0,0,0,0,0], indoor: false, ranged: false,
    lastAt: Date.now(), lastAttackAt: 0, attackStamp: 0, chain: 0, chatId: 0, text: '',
  }
}
function publicState(p) {
  const { userId, sessionId, lastAt, lastAttackAt, attackStamp, chain, ...state } = p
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
        const presence = await gameControl(this.env, packet.token, {
          action: 'player_presence', device_label: 'Authoritative MMO', app_version: 'server-v1', platform: 'web',
        })
        const query = new URLSearchParams({
          select: 'id,character_name,position,outfit,institution',
          user_id: 'eq.' + user.id,
          order: 'updated_at.desc',
          limit: '1',
        })
        const savedResponse = await fetch(this.env.SUPABASE_URL + '/rest/v1/characters?' + query, {
          headers: { apikey: this.env.SUPABASE_PUBLISHABLE_KEY, authorization: 'Bearer ' + packet.token },
        })
        const savedRows = savedResponse.ok ? await savedResponse.json().catch(() => []) : []
        const player = initialPlayer(user, savedRows?.[0], String(++this.sequence))
        player.sessionId = presence.session_id || ''
        attachment.authenticated = true
        attachment.token = packet.token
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

    if (packet.type !== 'input' || !packet.state || typeof packet.state !== 'object') return
    const p = attachment.player
    const input = packet.state
    const now = Date.now()
    const elapsed = Math.max(0.04, Math.min(0.25, (now - p.lastAt) / 1000))
    const maxSpeed = p.ride ? 24 : 8.5
    const wantedX = finite(input.x, p.x)
    const wantedZ = finite(input.z, p.z)
    if (Math.abs(wantedX) <= WORLD_LIMIT && Math.abs(wantedZ) <= WORLD_LIMIT) {
      const dx = wantedX - p.x
      const dz = wantedZ - p.z
      const maxStep = maxSpeed * elapsed + 0.28
      const step = Math.hypot(dx, dz)
      if (step <= maxStep) {
        p.x = wantedX
        p.z = wantedZ
      } else if (step > 0) {
        const scale = maxStep / step
        p.x += dx * scale
        p.z += dz * scale
      }
    }
    p.angle = finite(input.angle, p.angle)
    Object.assign(p, safeAppearance(input, p))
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
      if (target && target.userId !== p.userId && !p.indoor && !target.indoor &&
          p.mode !== 3 && p.mode === target.mode &&
          (p.mode === 1 || (p.mode === 2 ? p.team !== target.team : p.school !== target.school && (!p.crew || p.crew !== target.crew)))) {
        const range = p.ranged ? 11 : 3.7
        const d = distance(p, target)
        const facing = Math.atan2(target.x - p.x, target.z - p.z)
        if (d <= range && angleDifference(p.angle, facing) <= 1.25 && now - p.lastAttackAt >= 360) {
          p.chain = now - p.lastAttackAt > 3600 ? 1 : p.chain + 1
          const multiplier = Math.min(2.6, 1 + p.chain * 0.105)
          const critical = p.chain >= 5 && p.chain % 5 === 0
          const damage = Math.max(1, Math.round((p.ranged ? 9 : 6) * multiplier * (critical ? 1.42 : 1)))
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
