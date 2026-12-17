import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { plausibleMove } from './movement.mjs'
test('normal movement and vehicle speeds', () => {
 assert.equal(plausibleMove(null,{x:640,z:640},0),true)
 assert.equal(plausibleMove({x:0,z:0},{x:3,z:0},100),true)
 assert.equal(plausibleMove({x:0,z:0},{x:1000,z:0},100),false)
 assert.equal(plausibleMove({x:0,z:0},{x:20,z:0,ride:1},200),true)
 assert.equal(plausibleMove({x:0,z:0},{x:1000,z:0},100,true),true)
 assert.equal(plausibleMove(null,{x:Infinity,z:0},100),false)
})
