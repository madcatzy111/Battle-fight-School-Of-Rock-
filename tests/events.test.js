import {test} from 'node:test'
import assert from 'node:assert/strict'
import {daily,take,beatScore} from '../src/game/events.js'
test('Thai midnight resets daily claims exactly once',()=>{
 const p={},mid=Date.parse('2026-12-16T17:00:00Z')
 assert.equal(take(p,0,mid-1).money,50)
 assert.equal(take(p,0,mid-1),null)
 assert.equal(take(p,0,mid).money,50)
 assert.equal(take(p,1,mid),null)
 daily(p,mid).road=500
 assert.equal(take(p,1,mid).xp,40)
})
test('twelve notes, missed taps and timing window',()=>{
 for(let i=1;i<=12;i++)assert.equal(beatScore(i*600+100),i)
 for(const ms of [0,420,900,7800])assert.equal(beatScore(ms),0)
})
