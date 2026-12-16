// Optional development relay. No server code or credentials ship with Pages.
import { WebSocketServer, WebSocket } from 'ws'
import { createInterface } from 'node:readline'
import { pathToFileURL } from 'node:url'
import { cleanState } from '../src/game/packet.js'

export function localRelay(port = 9011) {
  const clients = new Map()
  let serial = 0
  const server = new WebSocketServer({
    host: '127.0.0.1',
    port,
    maxPayload: 8192,
    perMessageDeflate: false,
    verifyClient: ({ origin }) => ['http://localhost:5173', 'http://127.0.0.1:5173'].includes(origin),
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
    if (action !== 'role' || !['Owner', 'Admin', 'Player'].includes(rest[0])) return false
    client.role = rest[0]
    send(client, { id, role: client.role })
    return true
  }
  server.on('connection', (socket) => {
    if (clients.size >= 8) {
      socket.close(4002, 'Full')
      return
    }
    const id = String(++serial)
    const c = { id, socket, name: '', role: 'Player', last: 0 }
    clients.set(id, c)
    send(c, { id, role: c.role })
    socket.on('error', () => socket.terminate())
    socket.on('close', () => clients.delete(id))
    socket.on('message', (data, binary) => {
      if (binary || Date.now() - c.last < 30) return
      c.last = Date.now()
      let value
      try {
        value = JSON.parse(data.toString())
      } catch {
        return
      }
      const msg = cleanState(value)
      if (!msg) return
      c.name = msg.name
      if (msg.chatId !== c.chatId && msg.text.startsWith('/') && c.role !== 'Player') {
        c.chatId = msg.chatId
        const cmd = msg.text.slice(1)
        if (cmd.startsWith('say ') || (c.role === 'Owner' && cmd.startsWith('kick '))) command(cmd)
      }
      if (msg.text.startsWith('/') && c.role !== 'Player') msg.text = ''
      broadcast({ from: id, msg: { ...msg, role: c.role } }, c)
    })
  })
  return { server, command }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { server, command } = localRelay()
  server.on('listening', () =>
    console.log('127.0.0.1:9011 • list | role <id> Owner/Admin/Player | say <message> | kick <id>'),
  )
  createInterface({ input: process.stdin }).on('line', (s) => console.log(command(s)))
}
