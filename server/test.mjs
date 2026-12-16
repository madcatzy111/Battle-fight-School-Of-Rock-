import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { WebSocket } from 'ws'
import { localRelay } from './relay.mjs'
test('loopback roles and chat are assigned by the relay', { timeout: 5000 }, async (t) => {
  const { server, command } = localRelay(0)
  await once(server, 'listening')
  const join = () =>
    new WebSocket('ws://127.0.0.1:' + server.address().port, { origin: 'http://localhost:5173' })
  const read = async (socket) => JSON.parse((await once(socket, 'message'))[0].toString())
  const a = join(),
    b = join()
  t.after(() => {
    a.terminate()
    b.terminate()
    server.close()
  })
  const [{ id }, guest] = await Promise.all([read(a), read(b)])
  assert.equal(guest.role, 'Player')
  const base = {
    x: 1,
    z: 2,
    hp: 220,
    speed: 0,
    angle: 0,
    attack: 0,
    name: 'A',
    crew: '',
    mode: 0,
    school: 1,
    text: 'สวัสดี',
    chatId: 1,
    role: 'Owner',
  }
  a.send(JSON.stringify(base))
  const first = await read(b)
  assert.equal(first.msg.role, 'Player')
  assert.equal(first.msg.text, 'สวัสดี')
  command('role ' + id + ' Admin')
  assert.equal((await read(a)).role, 'Admin')
  await new Promise((r) => setTimeout(r, 45))
  a.send(JSON.stringify({ ...base, text: '/say Riverside', chatId: 2 }))
  assert.equal((await read(b)).notice, 'Riverside')
  assert.equal(command('list').length, 2)
})
