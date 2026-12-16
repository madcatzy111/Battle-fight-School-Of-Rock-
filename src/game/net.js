import { cleanState } from './packet.js'
function loopback(onData, notice) {
  let id = '',
    status = 'Local',
    role = ''
  const ws = new WebSocket('ws://127.0.0.1:9011')
  ws.onclose = () => {
    status = 'ออฟไลน์'
    role = ''
    notice('สิ้นสุดการเชื่อมต่อในเครื่อง')
  }
  ws.onmessage = (e) => {
    const packet = JSON.parse(e.data)
    if (packet.id) {
      id = packet.id
      role = packet.role
      status = 'Local #' + id + ' ' + role
    }
    if (packet.notice) notice(packet.notice)
    if (packet.msg) onData(packet.from, packet.msg)
  }
  return {
    get status() {
      return status
    },
    get id() {
      return id
    },
    get role() {
      return role
    },
    send(msg) {
      if (ws.readyState === 1 && ws.bufferedAmount < 32768) ws.send(JSON.stringify(msg))
    },
  }
}

// One public discovery ID. The first browser holds the relay; clients re-elect on loss.
export function lobby(onData, notice) {
  if (import.meta.env.VITE_LOCAL_RELAY === '1' && ['localhost', '127.0.0.1'].includes(location.hostname))
    return loopback(onData, notice)
  const host = 'sor-madcatzy111-campus-05',
    links = new Map()
  let peer,
    owner = false,
    serial = 0,
    retry,
    status = 'กำลังเชื่อมต่อ',
    attempts = 0
  const forward = (packet, except) => {
    for (const [id, link] of links)
      if (id !== except && link.open && link.bufferSize < 12) {
        try {
          link.send(packet)
        } catch {}
      }
  }
  const api = {
    get status() {
      return status
    },
    get id() {
      return peer?.id || ''
    },
    send(msg) {
      forward({ from: peer?.id, msg })
    },
  }
  function later() {
    if (retry) return
    status = 'ออฟไลน์ · เชื่อมใหม่'
    if (++attempts > 5) {
      status = 'ออฟไลน์'
      notice('เชื่อม P2P ไม่สำเร็จ เล่นคนเดียวได้')
      return
    }
    retry = setTimeout(
      () => {
        retry = null
        start(true)
      },
      2000 + Math.random() * 3500,
    )
  }
  function wire(c, token) {
    if (token !== serial || links.size >= 7) {
      c.close()
      return
    }
    let last = 0
    c.on('open', () => {
      if (token !== serial || links.size >= 7) {
        c.close()
        return
      }
      links.set(c.peer, c)
      attempts = 0
      status = 'P2P'
    })
    c.on('data', (packet) => {
      if (token !== serial || !links.has(c.peer) || !packet || typeof packet !== 'object') return
      if (owner && performance.now() - last < 24) return
      last = performance.now()
      const from = owner ? c.peer : packet.from,
        m = packet.msg
      if (typeof from !== 'string' || from === peer.id || from.length > 80) return
      const safe = cleanState(m)
      if (!safe) return
      if (owner) forward({ from, msg: safe }, from)
      onData(from, safe)
    })
    function closed() {
      if (token !== serial) return
      links.delete(c.peer)
      if (!owner) later()
    }
    c.on('close', closed)
    c.on('error', closed)
    setTimeout(() => {
      if (!c.open && token === serial && !owner) later()
    }, 12000)
  }
  async function start(elect) {
    const token = ++serial
    links.clear()
    peer?.destroy()
    try {
      const { Peer } = await import('peerjs')
      const opts = import.meta.env.VITE_PEER_HOST
        ? { host: import.meta.env.VITE_PEER_HOST, port: 9000, secure: false, config: { iceServers: [] } }
        : {}
      owner = elect
      peer = elect ? new Peer(host, opts) : new Peer(opts)
      peer.on('open', () => {
        if (token !== serial) return
        if (owner) {
          status = 'P2P · โฮสต์'
          attempts = 0
        } else wire(peer.connect(host, { serialization: 'json', reliable: true }), token)
      })
      peer.on('connection', (c) => {
        if (owner) wire(c, token)
        else c.close()
      })
      peer.on('error', (e) => {
        if (token !== serial) return
        if (e.type === 'unavailable-id' && elect) start(false)
        else if (!owner || !links.size) later()
      })
      peer.on('disconnected', () => {
        if (token === serial) later()
      })
    } catch {
      later()
    }
  }
  start(true)
  return api
}
