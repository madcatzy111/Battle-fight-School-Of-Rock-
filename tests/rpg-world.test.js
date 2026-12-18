import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createRpgProgress, regionAccess, unlockRegion, gatherResource, craftItem, availableRegionalJobs,
} from '../src/game/rpg-world.js';

test('new character starts in Riverside only', () => {
  const p = createRpgProgress();
  assert.deepEqual(p.unlockedRegions, ['riverside']);
  assert.equal(regionAccess(p, 'riverside').ok, true);
  assert.equal(regionAccess(p, 'country_tree').ok, false);
});

test('sub-city requires level and its regional quest', () => {
  const low = createRpgProgress({ level: 3 });
  assert.match(regionAccess(low, 'country_tree').reason, /เลเวล 4/);
  const ready = createRpgProgress({ level: 4 });
  assert.equal(unlockRegion(ready, 'country_tree', 'wrong_quest').ok, false);
  const result = unlockRegion(ready, 'country_tree', 'country_tree_work_permit');
  assert.equal(result.ok, true);
  assert.equal(regionAccess(result.progress, 'country_tree').ok, true);
});

test('gathering checks access, required tools, stamina and respawn', () => {
  const p = createRpgProgress({ level: 4, unlockedRegions: ['country_tree'], stamina: 20 });
  assert.match(gatherResource(p, 'country_tree_oak', 1000, () => 0).reason, /เครื่องมือ/);
  const equipped = createRpgProgress({ ...p, tools: ['axe'] });
  const gathered = gatherResource(equipped, 'country_tree_oak', 1000, () => 0);
  assert.equal(gathered.ok, true);
  assert.equal(gathered.quantity, 1);
  assert.equal(gathered.progress.inventory.timber, 1);
  assert.equal(gatherResource(gathered.progress, 'country_tree_oak', 2000).ok, false);
});

test('crafting consumes ingredients and produces a recipe output', () => {
  const p = createRpgProgress({ skills: { woodcutting: 30 }, inventory: { timber: 2 } });
  const result = craftItem(p, 'wood_plank');
  assert.equal(result.ok, true);
  assert.equal(result.progress.inventory.timber, 0);
  assert.equal(result.progress.inventory.wood_plank, 1);
});

test('regional jobs appear only after the region is unlocked', () => {
  const p = createRpgProgress({ level: 9, unlockedRegions: ['riverside', 'country_tree'] });
  assert.equal(availableRegionalJobs(p).some((job) => job.id === 'woodcutter'), true);
  assert.equal(availableRegionalJobs(p).some((job) => job.id === 'mine_worker'), false);
});
