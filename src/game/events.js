export const goals=[
 ['login','เข้าเมือง',1,50,15],
 ['road','เดินทางด้วยรถ • เมตร',500,100,40],
 ['job','ทำงาน RP',1,120,45],
 ['chain','ทำคอมโบต่อเนื่อง',5,95,35],
 ['music','เล่นดนตรีถูกจังหวะ',6,150,60],
 ['win','ชนะการแข่งขัน',1,200,80]
]
export function daily(p,now=Date.now()){
 const date=Math.floor((now+25200000)/86400000)
 if(!p.daily||p.daily.date<date)p.daily={date,login:1,claimed:[]}
 return p.daily
}
export function take(p,i,now){
 const d=daily(p,now), [key,,target,money,xp]=goals[i]
 if(!(d[key]>=target)||d.claimed.includes(i))return null
 d.claimed.push(i)
 return {money,xp}
}
export function beatScore(ms){
 const beat=Math.round(ms/600)
 return beat>=1&&beat<=12&&Math.abs(ms-600*beat)<135?beat:0
}
export function concert(el,audio,done){
 const stage=el('section','')
 stage.className='liveStage'
 el('b','RIVERSIDE LIVE   /   100 BPM',stage)
 const score=el('div','แตะเมื่อเส้นวิ่งถึงกลางแถบ • 12 จังหวะ',stage)
 const track=el('div','',stage), cursor=el('i','',track)
 track.className='tempo'
 const btn=el('button','เริ่มเล่น',stage)
 let start=0,n=0,hits=new Set()
 function frame(){
  if(!stage.isConnected||!stage.closest('dialog')?.open)return
  const ms=performance.now()-start
  cursor.style.left=((ms+300)%600)/6+'%'
  if(Math.floor(ms/600)>n&&n<12){
   n=Math.floor(ms/600)
   const f=[220,330,440,392,294,330][(n-1)%6]
   audio.tone(f,.24,f,.22)
  }
  if(ms>7500){
   score.textContent='จบเพลง • '+hits.size+' / 12'
   btn.textContent='เล่นอีกครั้ง'; start=0;done(hits.size);return
  }
  requestAnimationFrame(frame)
 }
 btn.onclick=()=>{
  if(!start){start=performance.now();hits.clear();n=0;btn.textContent='เคาะจังหวะ';score.textContent='0 / 12';frame();return}
  const b=beatScore(performance.now()-start)
  const good=b&&!hits.has(b)
  if(good)hits.add(b)
  score.textContent=(good?'PERFECT  +1':'ลองอีกครั้ง')+'  •  '+hits.size+' / 12'
  if(good)audio.tone(660,.12,880)
 }
}
