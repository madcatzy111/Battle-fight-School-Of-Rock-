// Positions are metres relative to each city's first plaza. Prefer junctions and sidewalks.
export const work = [
 ['ส่งอาหาร',0,0,88],['ส่งพิซซ่า',0,1,96],['ส่งพัสดุ',1,0,105],
 ['ตัดไม้',-6,-1,145],['เกษตร',-3,2,115],['วาดรูป',0,-1,110],
 ['ขนส่งทางไกล',2,0,850],['เข้าเวรอู่',1,-1,132],['ขุดแร่',4,1,185],
 ['เก็บผลไม้',-3,-2,124],['ปลูกผัก',-2,2,122],['ตกปลา',0,0,98],
 ['แท็กซี่',-1,0,148],['วินมอเตอร์ไซค์',-1,1,127],['ส่งอะไหล่',1,2,133],
 ['ซ่อมรถ',2,2,162],['ดนตรีเปิดหมวก',0,2,99],['เก็บขยะ',-2,-1,135],
 ['ขนสินค้า',2,-1,195],['ดับเพลิง',1,1,183],['รถยก',-2,0,175]
]
export const serviceCars={12:'taxi',13:'thai_motorbike',17:'waste120',18:'cargo120',19:'rescue120',20:'tow120'}
export const catches=['ปลาตะเพียน','ปลากะพง','ปลานิล','ปลาสวาย']
export const shiftColors=['#f45b39','#3668db','#e6b237','#975130','#358950','#5756ac','#2c3752','#294559','#bd762c','#62933f','#6c9348','#278da2','#fab52a','#ff631a','#75559c','#3e628a','#c63168','#39ab74','#5476ae','#ce3034','#e2b139']
export function office(db,city,i){
 const [a,b]=db.rail[city][0], [name,u,v]=work[i]
 return {name,city,jobId:i,x:a+u*64+2,z:b+v*64-32+(i%3)*2}
}
export function newShift(db,city,i,rod){
 const start=office(db,city,i)
 const [a,b]=db.rail[city][0]
 const j={...start,id:i,base:start,rounds:0,duration:0,done:0,wage:work[i][3],stage:'work'}
 if(i===3)return {...j,stage:'tools',name:'รับอุปกรณ์ที่จุดตัดไม้'}
 if(i===11){
   // The east-bank canal is three streaming cells from each central plaza.
   return {...j,x:a+768+16,z:b+2,name:'ตกปลาริมคลอง',duration:rod?5:10,wage:rod?132:98}
 }
 if(i===6){const [x,z]=db.rail[city===0?1:0][0];return {...j,x,z:z-32}}
 const dx=i%2?-1:1
 return {...j,x:start.x+dx*64*(1+i%3),z:start.z+64,duration:[0,0,0,9,15,12,0,20,11,12,13,8,1,1,2,8,12,5,4,9,7][i]}
}
export function advanceTimber(j){
 if(j.stage==='tools'||j.stage==='unloaded'){
   j.stage='cut';j.name='ตัดไม้ • ต้นที่ '+(1+j.rounds)
   j.x=j.base.x+6;j.z=j.base.z+14+9*(j.rounds%4)
 }else if(j.stage==='cut'){
   j.stage='lift';j.name='ยกกองไม้'
 }else if(j.stage==='lift'){
   j.stage='deliver';j.name='ส่งไม้เข้าคลัง';j.x=j.base.x;j.z=j.base.z
 }else if(j.stage==='deliver'){
   j.stage='unloaded';j.name='เริ่มรอบใหม่ หรือจบงานที่เมนูงาน';j.rounds++
   return j.wage
 }
 return 0
}
export function finishShift(p,i,now=Date.now()){
 p.jobReset ??={}
 p.jobReset[i]=now+180000
}
export function remaining(p,i,now=Date.now()){
 return Math.max(0,Math.ceil(((p.jobReset?.[i]||0)-now)/1000))
}
// Return to the pickup office before taking another load. Keep the uniform and work vehicle.
export function returnForNext(j){
 j.rounds++
 j.done=0
 j.stage='return'
 j.x=j.base.x
 j.z=j.base.z
 j.name='กลับจุดรับงาน • รอบ '+(j.rounds+1)
}
export function resumeShift(db,city,j,rod){
 const next=newShift(db,city,j.id,rod)
 next.rounds=j.rounds
 return next
}
