import test from 'node:test'
import assert from 'node:assert/strict'
import { cityStyle, buildingScale } from '../src/game/cityStyle.js'

test('all eight cities have unique palettes and stable output', () => {
 const styles=Array.from({length:8},(_,i)=>cityStyle(i,23))
 assert.equal(new Set(styles.map(s=>s.hue)).size,8)
 assert.deepEqual(cityStyle(3,23),cityStyle(3,23))
})
test('architectural silhouettes differ across all eight cities',()=>{
 const values=Array.from({length:8},(_,i)=>buildingScale(i,42,'apartment'))
 assert.equal(new Set(values.map(v=>v.join(','))).size,8)
 assert.deepEqual(buildingScale(3,42,'road'),[1,1,1])
 assert.deepEqual(buildingScale(3,42,'tree'),[1,1,1])
})
