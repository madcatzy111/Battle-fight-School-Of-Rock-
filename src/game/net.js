import { accessToken } from './account.js'

export function lobby(onData, notice, getPosition = () => ({ x: 0, z: 0 })) {
  let socket = null
  let id = ''
  let status = 'กำลังเชื่อมต่อเซิร์ฟเวอร์'
  let attempts = 0
  let retry = null
  let refreshTimer = null
  let closed = false
  let authenticated = false

  const endpoint = import.meta.env.VITE_MMO_SERVER_URL || 'https://battle-fight-mmo.madcatzy111.workers.dev'
  const api = {
    get status() { return status },
    get id() { return id },
    send(state) {
      if (!authenticated || socket?.readyState !== WebSocket.OPEN || socket.bufferedAmount > 32768) return
      try { socket.send(JSON.stringify({ type: 'input', state })) } catch {}
    },
    close() {
      closed = true
      clearTimeout(retry)
      clearInterval(refreshTimer)
      socket?.close(1000, 'Client closed')
    },
  }

  function scheduleReconnect(message) {
    authenticated = false
    id = ''
    clearInterval(refreshTimer)
    status = 'ออฟไลน์ · กำลังเชื่อมใหม่'
    if (message) notice(message)
    if (closed || retry || attempts >= 12) {
      if (attempts >= 12) {
        status = 'ออฟไลน์'
        notice('เชื่อมต่อ MMO Server ไม่สำเร็จ กรุณาลองใหม่ภายหลัง')
      }
      return
    }
    const delay = Math.min(15000, 1000 * (2 ** attempts)) + Math.random() * 350
    attempts++
    retry = setTimeout(() => {
      retry = null
      connect()
    }, delay)
  }

  async function connect() {
    if (closed) return
    if (!endpoint) {
      status = 'ยังไม่ได้ตั้งค่า MMO Server'
      notice('เซิร์ฟเวอร์ออนไลน์ยังไม่พร้อมใช้งาน • ต้องตั้งค่า VITE_MMO_SERVER_URL')
      return
    }
    try {
      const token = await accessToken()
      if (!token) {
        status = 'กรุณาเข้าสู่ระบบ'
        notice('เข้าสู่ระบบก่อนเชื่อมต่อเมืองออนไลน์')
        return
      }
      const base = new URL(endpoint)
      base.protocol = base.protocol === 'https:' ? 'wss:' : base.protocol === 'http:' ? 'ws:' : base.protocol
      base.pathname = '/ws'
      base.search = ''
      const position = getPosition() || { x: 0, z: 0 }
      const shard = Math.floor((Number(position.x) || 0) / 2048) + '_' + Math.floor((Number(position.z) || 0) / 2048)
      base.searchParams.set('shard', shard)
      status = 'กำลังเชื่อมต่อ MMO Server'
      socket = new WebSocket(base.toString())
      socket.addEventListener('open', () => {
        socket.send(JSON.stringify({ type: 'auth', token, spawn: position }))
      })
      socket.addEventListener('message', (event) => {
        let packet
        try { packet = JSON.parse(event.data) } catch { return }
        if (packet.type === 'auth_required') return
        if (packet.type === 'auth_error') {
          notice(packet.message || 'ยืนยันตัวตนไม่สำเร็จ')
          socket.close(4003, 'Authentication failed')
          return
        }
        if (packet.type === 'auth_ok') {
          id = String(packet.id || '')
          authenticated = !!id
          attempts = 0
          status = 'MMO Server · ออนไลน์'
          clearInterval(refreshTimer)
          refreshTimer = setInterval(async () => {
            if (socket?.readyState !== WebSocket.OPEN || !authenticated) return
            try {
              const nextToken = await accessToken()
              if (nextToken) socket.send(JSON.stringify({ type: 'refresh', token: nextToken }))
            } catch {}
          }, 45000)
          for (const player of packet.players || []) {
            if (player?.id && player.state) onData(String(player.id), player.state)
          }
          notice('เชื่อมต่อเซิร์ฟเวอร์กลางแล้ว')
          return
        }
        if (packet.type === 'self' && packet.state) {
          onData('__self__', packet.state)
          return
        }
        if ((packet.type === 'state' || packet.type === 'joined') && packet.from && packet.state) {
          onData(String(packet.from), packet.state)
          return
        }
        if (packet.type === 'left' && packet.from) {
          onData(String(packet.from), null)
          return
        }
        if (packet.type === 'combat') {
          notice((packet.critical ? 'CRITICAL HIT! ' : 'HIT! ') + '-' + packet.damage + ' • COMBO ' + packet.chain)
        }
      })
      socket.addEventListener('close', (event) => {
        authenticated = false
        clearInterval(refreshTimer)
        if (closed || event.code === 1000) return
        scheduleReconnect(event.code === 4003 ? 'การยืนยันบัญชีไม่ผ่าน' : '')
      })
      socket.addEventListener('error', () => {
        status = 'เครือข่าย MMO ขัดข้อง'
      })
    } catch (error) {
      scheduleReconnect(error?.message || 'เชื่อมต่อ MMO Server ไม่สำเร็จ')
    }
  }

  connect()
  return api
}
