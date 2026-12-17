import test from 'node:test'
import assert from 'node:assert/strict'
import { cityDrawBudget, buildingScale } from '../src/game/cityStyle.js'
test('mobile instance budgets are bounded and lower', () => {
  assert.ok(cityDrawBudget({mobile:true}) < cityDrawBudget())
  assert.ok(cityDrawBudget({mobile:true,distance:120}) < cityDrawBudget({mobile:true}))
  assert.ok(cityDrawBudget({distance:Infinity}) > 0)
})
test('transit geometry keeps original proportions', () => {
  for (const key of ['road','train','rail','bridge','canal']) assert.deepEqual(buildingScale(4,21,key),[1,1,1])
})
