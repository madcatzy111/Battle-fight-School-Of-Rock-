// Nearby voice, 12 kHz mono unsigned PCM. No peer discovery or peer connections.
export function voice(api, notice) {
  const button=document.getElementById('voice')
  let ctx, stream, node, source, live=false
  const queues=new Map()
  const reset=()=>{
    live=false
    if(node){node.onaudioprocess=null;node.disconnect()}
    source?.disconnect()
    stream?.getTracks().forEach(track=>track.stop())
    stream=node=source=null
    queues.clear()
    button.textContent='เปิดไมค์และฟัง • ระยะ 25 ม.'
    button.setAttribute('aria-pressed','false')
    api.send({voice:false})
  }
  button.hidden=false
  button.onclick=async()=>{
    if(live)return reset()
    if(!api.id || !navigator.mediaDevices?.getUserMedia)return notice('ต้องออนไลน์ผ่าน HTTPS หรือ localhost')
    live=true
    try{
      ctx ||= new AudioContext()
      await ctx.resume()
      const input=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false})
      if(!live||!api.id){input.getTracks().forEach(track=>track.stop());return}
      stream=input
      source=ctx.createMediaStreamSource(stream)
      node=ctx.createScriptProcessor(4096,1,1)
      const mute=ctx.createGain()
      mute.gain.value=0
      node.onaudioprocess=e=>{
        if(!live)return
        const samples=e.inputBuffer.getChannelData(0)
        const ratio=ctx.sampleRate/12000
        const data=new Uint8Array(Math.round(samples.length/ratio))
        for(let i=0;i<data.length;i++){
          const sample=samples[Math.floor(i*ratio)]
          data[i]=128+Math.round(127*Math.min(1,Math.max(-1,sample)))
        }
        api.audio(data)
      }
      source.connect(node).connect(mute).connect(ctx.destination)
      stream.getAudioTracks()[0].onended=reset
      api.send({voice:true})
      button.textContent='● กำลังส่งเสียง • ปิดไมค์'
      button.setAttribute('aria-pressed','true')
    }catch{reset();notice('เปิดไมค์ไม่ได้ • ตรวจสิทธิ์ไมโครโฟน')}
  }
  document.getElementById('chat').addEventListener('close',reset)
  window.addEventListener('pagehide',reset)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)reset()})
  function play(packet){
    if(!live||!node||!ctx||packet.byteLength<=4)return
    const sender=new DataView(packet).getUint32(0)
    const bytes=new Uint8Array(packet,4)
    const b=ctx.createBuffer(1,bytes.length,12000)
    const samples=b.getChannelData(0)
    for(let i=0;i<bytes.length;i++)samples[i]=(bytes[i]-128)/128
    const out=ctx.createBufferSource()
    out.buffer=b
    const next=Math.max(ctx.currentTime+.018,queues.get(sender)||0)
    if(next>ctx.currentTime+.35)return
    out.connect(ctx.destination)
    out.start(next)
    queues.set(sender,next+b.duration)
  }
  return {play,reset}
}
