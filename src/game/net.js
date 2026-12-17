import {voice} from './voice.js'
export function lobby(onData, notice, apply, session) {
  const url =
    import.meta.env.VITE_GAME_WS ||
    (location.protocol === 'https:'
      ? 'wss://' + location.host + '/live'
      : 'ws://' + location.hostname + ':9011/live')
  let ws,
    retry = 0
  const api = {
    id: '',
    role: 'Player',
    list: [],
    status: 'กำลังเชื่อมต่อ',
    send(msg) {
      if (ws?.readyState === 1 && ws.bufferedAmount < 32768) ws.send(JSON.stringify(msg))
    },
    login(node) {
      if (!api.client) return notice('ยังไม่ได้ตั้งค่า Google Client ID ที่เซิร์ฟเวอร์')
      const init = () => {
        const g = window.google.accounts.id
        g.initialize({
          client_id: api.client,
          nonce: api.nonce,
          callback: (r) => api.send({ auth: r.credential }),
        })
        g.renderButton(node, { theme: 'outline', size: 'medium' })
      }
      if (window.google?.accounts) return init()
      const js = document.createElement('script')
      js.src = 'https://accounts.google.com/gsi/client'
      js.onload = init
      js.onerror = () => notice('โหลดระบบยืนยันบัญชีไม่สำเร็จ')
      document.head.append(js)
    },
  }
  api.audio=buf=>{if(ws?.readyState===1 && ws.bufferedAmount<12288)ws.send(buf)}
  const proximity=voice(api,notice)
  function connect() {
    ws = new WebSocket(url)
    ws.binaryType='arraybuffer'
    ws.onmessage = async (e) => {
      if(e.data instanceof ArrayBuffer)return proximity.play(e.data)
      const packet = JSON.parse(e.data)
      if(packet.requireSession){
        const conn=ws
        try{
          if(url.startsWith('wss://') || ['localhost','127.0.0.1'].includes(new URL(url).hostname)){
            const token=await session?.()
            if(token && conn===ws)return api.send({session:token})
          }
        }catch{}
        notice('เซิร์ฟเวอร์ต้องการบัญชี Supabase ที่ยืนยันแล้ว')
        return conn.close(4001)
      }
      if(packet.list)Object.assign(api,{event:packet.event,accounts:packet.accounts,ipBan:packet.ipBan})
      if (packet.id) {
        Object.assign(api, {
          id: packet.id,
          role: packet.role,
          status: 'Online #' + packet.id + ' ' + packet.role,
        })
        if (packet.nonce) {
          api.nonce = packet.nonce
          api.client = packet.client
        }
        retry = 0
      }
      if (packet.list) api.list = packet.list
      if (packet.notice) notice(packet.notice)
      if (packet.msg) onData(packet.from, packet.msg)
      if (packet.effect) apply(packet.effect)
    }
    ws.onclose = (e) => {
      proximity.reset()
      Object.assign(api, { status: 'ออฟไลน์', role: 'Player', list: [], id: '', client: null })
      if (e.code !== 4001 && retry++ < 5) setTimeout(connect, 1500 * retry)
      else notice('ออกจากเซิร์ฟเวอร์ • เล่นต่อในเครื่อง')
    }
  }
  connect()
  return api
}
