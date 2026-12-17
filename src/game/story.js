export const stories={
 bank:{title:'ธนาคาร • เทปที่หายไป',intro:'วงดนตรีของ AJ กำลังจะขึ้นเวที แต่เทปเดโมถูกเก็บในคลังริเวอร์ไซด์ ตามหาต้นฉบับแล้วนำกลับมาที่ลานแสดง',item:'เทปเดโม',notes:['DO','MI','SOL','DO'],stars:3},
 jewel:{title:'ร้านเพชร • แสงสุดท้าย',intro:'ตามหาปิ๊กคริสตัลของมือกีตาร์ที่หายไปในคืนเปิดงาน เทียบสีไฟบนเวทีเพื่อรับของคืนก่อนเพลงสุดท้าย',item:'ปิ๊กคริสตัล',notes:['◆','★','▲','●'],stars:5}
}
export const levels=[
 {name:'ฝึกซ้อม',seconds:600,factor:.6},
 {name:'ปกติ',seconds:720,factor:1},
 {name:'ท้าทาย',seconds:840,factor:1.5}
]
export function createStory(kind,level=1,index=Math.floor(Math.random()*5),now=Date.now()){
 if(!Object.hasOwn(stories,kind)||![0,1,2].includes(level))throw Error('invalid story')
 return {kind,level,index,step:0,start:now,end:now+levels[level].seconds*1000,kit:false,slot:false,route:'',cargo:false}
}
export function melody(r){
 const notes=stories[r.kind].notes
 return Array.from({length:4+r.level},(_,j)=>notes[(r.index+j*(r.kind==='bank'?1:3)+Math.floor(j/3))%4])
}
export function transition(r,choice,now=Date.now()){
 if(now>=r.end||r.step>6)return false
 switch(r.step){
 case 1:r.kit=true;break
 case 2:if(!r.kit)return false;r.slot=true;break
 case 3:if(!['pier','stage'].includes(choice))return false;r.route=choice;break
 case 4:if(!r.slot||!r.route||choice!==melody(r).join('|'))return false;r.cargo=true;break
 case 5:if(!r.cargo)return false;r.cargo=false;r.until=now+15000;break
 case 6:if(now<r.until)return false;break
 }
 r.step++
 return true
}
export function payout(r){
 return {red:Math.round((r.kind==='bank'?350:470)*levels[r.level].factor/Math.max(1,r.size||1)),xp:Math.round(160*levels[r.level].factor)}
}
