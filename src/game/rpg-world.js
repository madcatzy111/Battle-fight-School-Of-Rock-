// MMO RPG regional progression and gathering rules.
// Keep reward validation on the authoritative server; never trust client-calculated loot.
export const RPG_REGIONS = Object.freeze([
  { id: 'riverside', name: 'Riverside City', level: 1, quest: null, type: 'city', activities: ['delivery', 'mechanic', 'farming', 'foraging', 'fishing', 'street_jobs'] },
  { id: 'fishing_jerry', name: 'Fishing Jerry', level: 3, quest: 'riverside_fishing_license', type: 'coastal_town', activities: ['fishing', 'boat_delivery', 'seafood_market'] },
  { id: 'country_tree', name: 'Country Tree', level: 4, quest: 'country_tree_work_permit', type: 'rural_town', activities: ['woodcutting', 'farming', 'fruit_picking', 'herbalism', 'livestock'] },
  { id: 'western_city', name: 'Western City', level: 7, quest: 'western_trade_pass', type: 'city', activities: ['mechanic', 'delivery', 'salvage', 'street_jobs', 'crafting'] },
  { id: 'quarry_ridge', name: 'Quarry Ridge', level: 9, quest: 'quarry_safety_certificate', type: 'mining_town', activities: ['mining', 'smelting', 'stonecutting', 'ore_delivery'] },
  { id: 'chinatown', name: 'Chinatown', level: 11, quest: 'chinatown_merchant_intro', type: 'market_district', activities: ['herbalism', 'specialty_crafting', 'trade', 'food_stalls'] },
  { id: 'boyaland', name: 'Boyaland', level: 14, quest: 'boyaland_challenge', type: 'industrial_town', activities: ['advanced_mining', 'salvage', 'rare_crafting', 'combat_contracts'] },
]);

export const GATHERING_NODES = Object.freeze([
  { id: 'riverside_reeds', region: 'riverside', name: 'กออ้อริมคลอง', resource: 'reeds', skill: 'foraging', level: 1, tool: null, xp: 8, min: 1, max: 2, stamina: 2, respawn: 45 },
  { id: 'riverside_herbs', region: 'riverside', name: 'แปลงสมุนไพรชุมชน', resource: 'herbs', skill: 'herbalism', level: 2, tool: null, xp: 10, min: 1, max: 2, stamina: 3, respawn: 60 },
  { id: 'jerry_fishing_spot', region: 'fishing_jerry', name: 'ท่าแพตกปลา', resource: 'fish', skill: 'fishing', level: 3, tool: 'fishing_rod', xp: 18, min: 1, max: 3, stamina: 4, respawn: 35 },
  { id: 'jerry_shell_bank', region: 'fishing_jerry', name: 'แนวหาหอย', resource: 'shells', skill: 'foraging', level: 3, tool: null, xp: 13, min: 1, max: 2, stamina: 3, respawn: 55 },
  { id: 'country_tree_oak', region: 'country_tree', name: 'ป่าตัดไม้', resource: 'timber', skill: 'woodcutting', level: 4, tool: 'axe', xp: 22, min: 1, max: 3, stamina: 6, respawn: 75 },
  { id: 'country_tree_farm', region: 'country_tree', name: 'ไร่ผลไม้', resource: 'fruit', skill: 'farming', level: 4, tool: null, xp: 16, min: 1, max: 3, stamina: 4, respawn: 50 },
  { id: 'country_tree_ginseng', region: 'country_tree', name: 'ดงสมุนไพรหายาก', resource: 'rare_herbs', skill: 'herbalism', level: 6, tool: 'herb_knife', xp: 28, min: 1, max: 2, stamina: 5, respawn: 100 },
  { id: 'western_scrapyard', region: 'western_city', name: 'ลานแยกอะไหล่', resource: 'scrap', skill: 'salvage', level: 7, tool: 'wrench', xp: 20, min: 1, max: 3, stamina: 5, respawn: 65 },
  { id: 'quarry_iron', region: 'quarry_ridge', name: 'เหมืองแร่เหล็ก', resource: 'iron_ore', skill: 'mining', level: 9, tool: 'pickaxe', xp: 32, min: 1, max: 3, stamina: 8, respawn: 90 },
  { id: 'quarry_copper', region: 'quarry_ridge', name: 'เหมืองแร่ทองแดง', resource: 'copper_ore', skill: 'mining', level: 10, tool: 'pickaxe', xp: 36, min: 1, max: 2, stamina: 9, respawn: 110 },
  { id: 'chinatown_spice', region: 'chinatown', name: 'สวนเครื่องเทศ', resource: 'spices', skill: 'herbalism', level: 11, tool: null, xp: 34, min: 1, max: 2, stamina: 5, respawn: 85 },
  { id: 'boyaland_alloy', region: 'boyaland', name: 'ซากโรงงานโลหะ', resource: 'alloy_scrap', skill: 'salvage', level: 14, tool: 'advanced_wrench', xp: 48, min: 1, max: 3, stamina: 9, respawn: 120 },
]);

export const REGIONAL_JOBS = Object.freeze([
  { id: 'woodcutter', region: 'country_tree', title: 'คนงานตัดไม้', skill: 'woodcutting', level: 4, reward: { currency: 85, xp: 35, item: 'timber', quantity: 2 } },
  { id: 'mine_worker', region: 'quarry_ridge', title: 'คนงานเหมือง', skill: 'mining', level: 9, reward: { currency: 145, xp: 55, item: 'iron_ore', quantity: 2 } },
  { id: 'fisher', region: 'fishing_jerry', title: 'ชาวประมงชายฝั่ง', skill: 'fishing', level: 3, reward: { currency: 95, xp: 40, item: 'fish', quantity: 2 } },
  { id: 'scrap_runner', region: 'western_city', title: 'รับซื้อเศษอะไหล่', skill: 'salvage', level: 7, reward: { currency: 120, xp: 45, item: 'scrap', quantity: 2 } },
  { id: 'spice_trader', region: 'chinatown', title: 'ส่งเครื่องเทศ', skill: 'herbalism', level: 11, reward: { currency: 180, xp: 65, item: 'spices', quantity: 1 } },
]);

export const CRAFT_RECIPES = Object.freeze([
  { id: 'wood_plank', name: 'ไม้กระดาน', skill: 'woodcutting', rank: 1, ingredients: { timber: 2 }, output: { item: 'wood_plank', quantity: 1 }, xp: 12 },
  { id: 'basic_ingot', name: 'เหล็กแท่ง', skill: 'mining', rank: 1, ingredients: { iron_ore: 2 }, output: { item: 'iron_ingot', quantity: 1 }, xp: 22 },
  { id: 'repair_kit', name: 'ชุดซ่อมพื้นฐาน', skill: 'salvage', rank: 1, ingredients: { scrap: 2, wood_plank: 1 }, output: { item: 'repair_kit', quantity: 1 }, xp: 24 },
  { id: 'herbal_tonic', name: 'ยาบำรุงสมุนไพร', skill: 'herbalism', rank: 2, ingredients: { herbs: 2, rare_herbs: 1 }, output: { item: 'herbal_tonic', quantity: 1 }, xp: 30 },
  { id: 'reinforced_alloy', name: 'โลหะผสมเสริมแรง', skill: 'mining', rank: 3, ingredients: { iron_ingot: 2, copper_ore: 2, alloy_scrap: 1 }, output: { item: 'reinforced_alloy', quantity: 1 }, xp: 55 },
]);

export function createRpgProgress(seed = {}) {
  return {
    level: Math.max(1, Number(seed.level) || 1),
    xp: Math.max(0, Number(seed.xp) || 0),
    currency: Math.max(0, Number(seed.currency) || 0),
    stamina: Math.max(0, Number(seed.stamina ?? 100)),
    unlockedRegions: [...new Set(['riverside', ...(seed.unlockedRegions || [])])],
    completedQuests: [...new Set(seed.completedQuests || [])],
    inventory: { ...(seed.inventory || {}) },
    tools: [...new Set(seed.tools || [])],
    skills: { ...(seed.skills || {}) },
    nodeCooldowns: { ...(seed.nodeCooldowns || {}) },
  };
}

export function regionAccess(progress, regionId) {
  const region = RPG_REGIONS.find((entry) => entry.id === regionId);
  if (!region) return { ok: false, reason: 'ไม่พบพื้นที่นี้' };
  if (progress.unlockedRegions.includes(regionId)) return { ok: true, region };
  if (progress.level < region.level) return { ok: false, reason: 'ต้องเลเวล ' + region.level + ' ขึ้นไป' };
  if (region.quest && !progress.completedQuests.includes(region.quest)) {
    return { ok: false, reason: 'ต้องทำภารกิจ ' + region.quest + ' ให้สำเร็จก่อน' };
  }
  return { ok: false, reason: 'พื้นที่นี้ยังไม่ถูกปลดล็อก' };
}

export function unlockRegion(progress, regionId, completedQuestId) {
  const region = RPG_REGIONS.find((entry) => entry.id === regionId);
  if (!region) return { ok: false, reason: 'ไม่พบพื้นที่นี้' };
  if (progress.level < region.level) return { ok: false, reason: 'ต้องเลเวล ' + region.level + ' ขึ้นไป' };
  if (region.quest !== completedQuestId) return { ok: false, reason: 'ภารกิจปลดล็อกไม่ถูกต้อง' };
  const next = createRpgProgress(progress);
  next.completedQuests = [...new Set([...next.completedQuests, completedQuestId])];
  next.unlockedRegions = [...new Set([...next.unlockedRegions, regionId])];
  return { ok: true, progress: next, region };
}

export function availableGatheringNodes(progress, regionId) {
  if (!regionAccess(progress, regionId).ok) return [];
  return GATHERING_NODES.filter((node) =>
    node.region === regionId &&
    progress.level >= node.level &&
    (!node.tool || progress.tools.includes(node.tool))
  );
}

export function gatherResource(progress, nodeId, now = Date.now(), roll = Math.random) {
  const node = GATHERING_NODES.find((entry) => entry.id === nodeId);
  if (!node) return { ok: false, reason: 'ไม่พบจุดเก็บทรัพยากร' };
  const access = regionAccess(progress, node.region);
  if (!access.ok) return { ok: false, reason: access.reason };
  if (progress.level < node.level) return { ok: false, reason: 'ต้องเลเวล ' + node.level + ' ขึ้นไป' };
  if (node.tool && !progress.tools.includes(node.tool)) return { ok: false, reason: 'ต้องมีเครื่องมือ ' + node.tool };
  if (progress.stamina < node.stamina) return { ok: false, reason: 'สตามินาไม่เพียงพอ' };
  const readyAt = Number(progress.nodeCooldowns[nodeId] || 0);
  if (now < readyAt) return { ok: false, reason: 'จุดนี้กำลังฟื้นฟูทรัพยากร' };
  const quantity = node.min + Math.floor(Math.max(0, Math.min(0.999999, roll())) * (node.max - node.min + 1));
  const next = createRpgProgress(progress);
  next.stamina -= node.stamina;
  next.xp += node.xp;
  next.inventory[node.resource] = (next.inventory[node.resource] || 0) + quantity;
  next.skills[node.skill] = (next.skills[node.skill] || 0) + node.xp;
  next.nodeCooldowns[nodeId] = now + node.respawn * 1000;
  return { ok: true, progress: next, node, quantity, resource: node.resource, xp: node.xp };
}

export function craftItem(progress, recipeId) {
  const recipe = CRAFT_RECIPES.find((entry) => entry.id === recipeId);
  if (!recipe) return { ok: false, reason: 'ไม่พบสูตรคราฟต์' };
  const rank = Number(progress.skills[recipe.skill] || 0);
  if (rank < recipe.rank * 25) return { ok: false, reason: 'ทักษะ ' + recipe.skill + ' ยังไม่ถึงระดับที่ต้องการ' };
  for (const [item, amount] of Object.entries(recipe.ingredients)) {
    if ((progress.inventory[item] || 0) < amount) return { ok: false, reason: 'วัตถุดิบไม่เพียงพอ: ' + item };
  }
  const next = createRpgProgress(progress);
  for (const [item, amount] of Object.entries(recipe.ingredients)) next.inventory[item] -= amount;
  next.inventory[recipe.output.item] = (next.inventory[recipe.output.item] || 0) + recipe.output.quantity;
  next.xp += recipe.xp;
  next.skills[recipe.skill] = rank + recipe.xp;
  return { ok: true, progress: next, recipe };
}

export function availableRegionalJobs(progress) {
  return REGIONAL_JOBS.filter((job) => progress.level >= job.level && regionAccess(progress, job.region).ok);
}
