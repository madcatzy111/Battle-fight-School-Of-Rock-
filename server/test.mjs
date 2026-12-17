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
test('guest cannot issue admin commands, team shares a single objective', { timeout: 5000 }, async (t) => {
  const { server, command } = localRelay(0)
  await once(server, 'listening')
  const join = () =>
    new WebSocket('ws://127.0.0.1:' + server.address().port, { origin: 'http://localhost:5173' })
  const read = async (s) => JSON.parse((await once(s, 'message'))[0])
  const a = join(),
    b = join()
  t.after(() => {
    a.terminate()
    b.terminate()
    server.close()
  })
  const [main] = await Promise.all([read(a), read(b)])
  b.send(JSON.stringify({ admin: 'money', role: 'Owner' }))
  assert.equal((await read(b)).notice, 'ไม่มีสิทธิ์')
  a.send(JSON.stringify({ run: 'create', kind: 'bank' }))
  const start = (await read(a)).effect
  b.send(JSON.stringify({ run: 'join', id: main.id }))
  const [a1, b1] = await Promise.all([read(a), read(b)])
  start[1].size=2;assert.deepEqual(a1.effect, start)
  assert.deepEqual(b1.effect, start)
  command('role ' + main.id + ' Admin')
  assert.equal((await read(a)).role, 'Admin')
  a.send(JSON.stringify({ admin: 'vehicle taxi' }))
  assert.deepEqual((await read(a)).effect, ['vehicle', 'taxi'])
})
import {contract} from '../src/game/night.js'
import {melody} from '../src/game/story.js'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
test('two sockets alternate six checkpoints and both receive one award', {timeout:35000},async t=>{
 const db=JSON.parse(gunzipSync(readFileSync(new URL('../public/world/sor279.bin',import.meta.url))))
 const {server}=localRelay(0)
 await once(server,'listening')
 const players=[0,1].map(()=>new WebSocket('ws://127.0.0.1:'+server.address().port,{origin:'http://localhost:5173'}))
 t.after(()=>{players.forEach(s=>s.terminate());server.close()})
 const read=async s=>{while(true){const m=JSON.parse((await once(s,'message'))[0]);if(m.id||m.effect)return m}}
 const both=()=>Promise.all(players.map(read))
 const [main]=await both()
 const send=(i,m)=>players[i].send(JSON.stringify(m))
 send(0,{run:'create',kind:'jewel',level:2})
 await read(players[0])
 send(1,{run:'join',id:main.id})
 let r=(await both())[0].effect[1]
 const path=contract(db,r.kind,r.index,'pier')
 const last=[null,null]
 for(let i=0;i<6;i++){
   const idx=i%2,pt=path[i],prev=last[idx]
   if(prev){
     const n=Math.ceil(Math.hypot(pt.x-prev.x,pt.z-prev.z)/10)
     for(let j=1;j<n;j++){
       send(idx,{x:prev.x+(pt.x-prev.x)*j/n,z:prev.z+(pt.z-prev.z)*j/n,ride:2,angle:0,hp:220,speed:0,attack:0,crew:'',mode:0,school:0,name:'Player'+idx})
       await new Promise(resolve=>setTimeout(resolve,85))
     }
   }
   last[idx]=pt
   send(i%2,{...path[i],ride:2,angle:0,hp:220,speed:0,attack:0,crew:'',mode:0,school:0,name:'Player'+i%2})
   await new Promise(resolve=>setTimeout(resolve,65))
   send(i%2,{run:'next',step:i,choice:i===3?'pier':i===4?melody(r).join('|'):null})
   const [a,b]=await both()
   assert.deepEqual(a,b);r=a.effect[1];assert.equal(r.step,i+1)
 }
 await new Promise(resolve=>setTimeout(resolve,15100))
 send(0,{run:'next',step:6})
 for(const a of await both())assert.deepEqual(a.effect,['complete',{kind:'jewel',level:2,size:2}])
})
import {supabaseGate} from './session.mjs'
test('optional identity gate, role checks, scoped gifts and temporary ban', {timeout:5000},async t=>{
 const gate=supabaseGate({SUPABASE_URL:'https://auth.example',SUPABASE_PUBLISHABLE_KEY:'test'},async(url,opts)=>{
    assert.equal(url.pathname,'/auth/v1/user')
    return {ok:opts.headers.apikey==='test',json:async()=>({id:opts.headers.Authorization,email_confirmed_at:'ok'})}
 })
 const {server,command}=localRelay(0,gate)
 await once(server,'listening')
 const sockets=[]
 t.after(()=>{for(const s of sockets)s.terminate();server.close()})
 const read=async s=>JSON.parse((await once(s,'message'))[0])
 async function join(session){
   const s=new WebSocket('ws://127.0.0.1:'+server.address().port,{origin:'http://localhost:5173'})
   sockets.push(s)
   assert.ok((await read(s)).requireSession)
   s.send(JSON.stringify({session}))
   return s
 }
 const a=await join('sessionA'),m=await read(a)
 const b=await join('sessionB'),n=await read(b)
 b.send(JSON.stringify({admin:'gift '+m.id+' money'}))
 assert.equal((await read(b)).notice,'ไม่มีสิทธิ์')
 command('role '+m.id+' Owner')
 await read(a)
 a.send(JSON.stringify({admin:'gift '+n.id+' credits'}))
 assert.deepEqual((await read(b)).effect,['gift','credits'])
 a.send(JSON.stringify({admin:'ban '+n.id}))
 assert.equal((await once(b,'close'))[0],4001)
 const banned=await join('sessionB')
 assert.equal((await once(banned,'close'))[0],4001)
})
test('voice packets use the relay and reach only nearby opted-in players', {timeout:5000},async t=>{
 const {server}=localRelay(0,null)
 await once(server,'listening')
 const players=[0,1,2,3].map(()=>new WebSocket('ws://127.0.0.1:'+server.address().port,{origin:'http://localhost:5173'}))
 t.after(()=>{players.forEach(s=>s.terminate());server.close()})
 const got=[]
 const first=await Promise.all(players.map(s=>once(s,'message')))
 players.forEach((s,i)=>{
   s.on('message',(buf,binary)=>{if(binary)got.push([i,buf.readUInt32BE(0),buf.length])})
   s.send(JSON.stringify({x:i===2?29:i,z:0,angle:0,hp:100,speed:0,attack:0,name:'P',school:1,crew:'',mode:0}))
   s.send(JSON.stringify({voice:i!==3}))
 })
 await new Promise(r=>setTimeout(r,110))
 players[0].send(Buffer.alloc(1024,128))
 await new Promise(r=>setTimeout(r,100))
 assert.deepEqual(got,[[1,Number(JSON.parse(first[0][0]).id),1028]])
})
