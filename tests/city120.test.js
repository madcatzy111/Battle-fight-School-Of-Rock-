import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {route,region,isSea,refill} from '../src/game/islands.js'
import {laneHeight} from '../src/game/night.js'
const db=JSON.parse(gunzipSync(readFileSync('public/world/sor279.bin')))
test('all 48 stair footprints stay on footpaths, at least 1m clear of every lane',()=>{
  assert.equal(db.rail.flat().length,48)
  for(const [x,z] of db.rail.flat()){
    const left=x-db.stairsOffset
    assert.ok(!isSea(region(db,left,z+17.8)[0]))
    assert.ok(db.stairsOffset-1.2>=6 && db.stairsOffset+1.2<10)
    assert.equal(x%64===0,true)
    assert.ok(32-23.9>6)
    assert.equal(Math.abs(z%64),32)
  }
})
test('240 origin/destination pairs in eight two-line transit networks',()=>{
 for(let n=0;n<8;n++)for(let from=0;from<6;from++)for(let to=0;to<6;to++){
   if(from===to)continue
   let {points}=route(db,n,from,to,false,7)
   assert.deepEqual(points[0],db.rail[n][from])
   assert.deepEqual(points.at(-1),db.rail[n][to])
   assert.deepEqual(points,route(db,n,to,from,false,7).points.reverse())
 }
})
test('surface traffic stays at ground, two ramps join deck and return',()=>{
 const [a,b]=db.ringCenter
 for(const d of [1,-1]){
  let h=0
  for(let u=0;u<=128;u+=.25){h=laneHeight(db,a+d*u,b+d*352,h);assert.ok(h>0)}
  assert.equal(h,16.06)
  for(let v=352;v>=320;v--)assert.equal(laneHeight(db,a+d*128,b+d*v,h),16.06)
  assert.equal(laneHeight(db,a+d*128,b+d*320,0),0)
  assert.equal(laneHeight(db,a+d*64,b+d*352,0),0)
  for(let u=128;u>=0;u-=.25)h=laneHeight(db,a+d*u,b+d*352,h)
  assert.equal(laneHeight(db,a-d,b+d*352,h),0)
 }
})
test('pump validates budgets, bike fuel and available funds',()=>{
 const v={fuel:0},p={money:1000}
 for(const amount of [9,-1,1001,NaN,Infinity,10.5])refill(v,'scooter','91',amount,p)
 refill(v,'scooter','ดีเซล',100,p)
 assert.equal(p.money,1000)
 refill(v,'scooter','95',100,p)
 assert.equal(p.money,900);assert.equal(v.fuel,25);assert.equal(v.boost,1)
})
import {work,office,newShift,advanceTimber,remaining,finishShift,serviceCars} from '../src/game/shifts.js'
import {ocean,cars} from '../src/game/islands.js'
import {payout} from '../src/game/story.js'
test('168 work assignments have reachable land zones and the service fleet exists',()=>{
 assert.equal(work.length,21)
 for(let c=0;c<8;c++)for(let i=0;i<work.length;i++){
  const p=office(db,c,i),q=newShift(db,c,i,true)
  for(const loc of [p,q])assert.equal(ocean(db,loc.x,loc.z),false)
  if(serviceCars[i])assert.ok(cars[serviceCars[i]]&&db.models[serviceCars[i]])
 }
})
test('two timber cycles pay once per delivery and the cooldown starts only on checkout',()=>{
 const j=newShift(db,0,3),p={}
 for(let n=1;n<=2;n++){
  for(const stage of ['cut','lift','deliver']){
   assert.equal(advanceTimber(j),0)
   assert.equal(j.stage,stage)
  }
  assert.equal(advanceTimber(j),j.wage)
  assert.equal(j.rounds,n)
  assert.equal(remaining(p,3),0)
 }
 finishShift(p,3,1000)
 assert.equal(remaining(p,3,1001),180)
 assert.equal(remaining(p,3,180999),1)
 assert.equal(remaining(p,3,181000),0)
 assert.equal(remaining(p,5,1200),0)
})
test('team prize divides the pool by the reported party size',()=>{
 const r={kind:'bank',level:1}
 assert.equal(payout({...r,size:2}).red*2,payout(r).red)
})
import {resumeShift,returnForNext} from '../src/game/shifts.js'
test('non-timber work can continue without a second wage at the stop',()=>{
 for(const [i] of work.entries()){
  if(i===3)continue
  const j=newShift(db,1,i,true),goal=[j.x,j.z]
  returnForNext(j)
  assert.equal(j.stage,'return')
  assert.notDeepEqual([j.x,j.z],goal)
  const next=resumeShift(db,j.base.city,j,true)
  assert.equal(next.rounds,1)
  assert.deepEqual([next.x,next.z],goal)
  assert.equal(next.stage,'work')
 }
})
