export const CITY_STYLES = [
  {hue:.10,saturation:.39,lightness:.72,lamps:[0xffc58a,0xffa86e]},
  {hue:.47,saturation:.48,lightness:.70,lamps:[0x7be7ee,0x4dc4ff]},
  {hue:.03,saturation:.44,lightness:.75,lamps:[0xffb28d,0xffdb91]},
  {hue:.55,saturation:.42,lightness:.68,lamps:[0x8bbaff,0xd0a5ff]},
  {hue:.23,saturation:.37,lightness:.70,lamps:[0xb2ef91,0xffd68c]},
  {hue:.51,saturation:.45,lightness:.73,lamps:[0x80cfff,0xf4a6df]},
  {hue:.74,saturation:.40,lightness:.72,lamps:[0xc69aff,0xffb5d6]},
  {hue:.62,saturation:.35,lightness:.74,lamps:[0x94b9ff,0xffc18e]},
]
export function cityStyle(city,seed=0){
 const index=Number.isInteger(city)?((city%8)+8)%8:0
 const p=CITY_STYLES[index],v=((Math.abs(seed)%17)-8)/240
 return {hue:(p.hue+v+1)%1,saturation:p.saturation,lightness:Math.max(.52,Math.min(.84,p.lightness+v)),lamp:p.lamps[Math.abs(seed)%p.lamps.length]}
}

// Stable architectural massing variation for each city; keep roads and transit unchanged.
const CITY_MASSING = [
  [0.94, 1.12], [0.88, 1.35], [1.20, 0.82], [0.92, 1.48],
  [1.16, 0.76], [1.08, 1.06], [0.91, 1.22], [1.12, 0.90],
]
export function buildingScale(city, seed = 0, kind = 'building') {
  if (['road', 'express', 'junction', 'canal', 'sea', 'riverwalk', 'tree', 'lamp', 'rail', 'train', 'bridge'].includes(kind)) return [1, 1, 1]
  const index = Number.isInteger(city) ? ((city % 8) + 8) % 8 : 0
  const [width, height] = CITY_MASSING[index]
  const variation = (Math.abs(seed) % 9) / 40
  return [width + variation, height + variation * 0.65, width + variation]
}

// Adaptive draw budget for instanced architecture; mobile gets a lower default.
// This only controls visibility budgets, not the original source mesh quality.
export function cityDrawBudget({ mobile = false, distance = 0 } = {}) {
  const d = Number.isFinite(distance) ? Math.max(0, distance) : 0
  const base = mobile ? 60 : 112
  return d > 100 ? Math.floor(base * .45) : d > 55 ? Math.floor(base * .72) : base
}
