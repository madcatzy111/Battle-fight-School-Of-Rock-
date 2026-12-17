import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createStory,transition,payout,melody} from '../src/game/story.js'
import {contract} from '../src/game/night.js'
for(const kind of ['bank','jewel'])for(const level of [0,1,2]){
 test(kind+' difficulty '+level+' all locations, both endings and one payout',()=>{
  for(let i=0;i<5;i++)for(const route of ['pier','stage']){
    const r=createStory(kind,level,i,1000)
    const path=contract({rail:[[[0,0]]]},kind,i,route)
    assert.equal(path.length,6)
    for(let j=0;j<3;j++)assert.ok(transition(r,null,1500))
    assert.ok(!transition(r,'',1600))
    assert.ok(transition(r,route,1700))
    assert.ok(!transition(r,'bad',1800))
    assert.ok(transition(r,melody(r).join('|'),1900))
    assert.ok(r.cargo)
    assert.ok(transition(r,null,2000))
    assert.ok(!transition(r,null,16999))
    assert.ok(transition(r,null,17000))
    assert.equal(r.step,7)
    assert.ok(!transition(r,null,18000))
    assert.ok(payout(r).red>0)
  }
 })
}
test('expired mission rejects progress',()=>{const r=createStory('bank');assert.ok(!transition(r,null,r.end))})
