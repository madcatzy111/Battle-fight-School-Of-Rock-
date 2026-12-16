export const CAREER_JOBS = Object.freeze([
  { id: 0, name: 'ส่งอาหาร', category: 'legal', mode: 'delivery', duration: 0, cycles: 1, xp: 35, cash: 95, requiresVehicle: true, vehicle: 'any' },
  { id: 1, name: 'ส่งพิซซ่า', category: 'legal', mode: 'delivery', duration: 0, cycles: 1, xp: 42, cash: 120, requiresVehicle: true, vehicle: 'any' },
  { id: 2, name: 'ส่งพัสดุ', category: 'legal', mode: 'delivery', duration: 0, cycles: 1, xp: 48, cash: 145, requiresVehicle: true, vehicle: 'any' },
  { id: 3, name: 'ตัดไม้', category: 'legal', mode: 'woodcutting', duration: 5, cycles: 3, xp: 28, cash: 42, requiresVehicle: false },
  { id: 4, name: 'เกษตร', category: 'legal', mode: 'farming', duration: 5, cycles: 4, xp: 34, cash: 48, requiresVehicle: false },
  { id: 5, name: 'วาดรูป', category: 'legal', mode: 'craft', duration: 12, cycles: 1, xp: 36, cash: 125, requiresVehicle: false },
  { id: 6, name: 'ขนส่งทางไกล', category: 'legal', mode: 'delivery', duration: 0, cycles: 1, xp: 95, cash: 420, requiresVehicle: true, vehicle: 'car' },
  { id: 7, name: 'เข้าเวรอู่', category: 'legal', mode: 'mechanic', duration: 7, cycles: 3, xp: 42, cash: 80, requiresVehicle: false },
  { id: 8, name: 'ขุดแร่', category: 'legal', mode: 'mining', duration: 6, cycles: 3, xp: 39, cash: 62, requiresVehicle: false },
  { id: 9, name: 'เก็บผลไม้', category: 'legal', mode: 'fruit', duration: 5, cycles: 4, xp: 31, cash: 46, requiresVehicle: false },
  { id: 10, name: 'ปลูกผัก', category: 'legal', mode: 'planting', duration: 6, cycles: 4, xp: 38, cash: 54, requiresVehicle: false },
  { id: 11, name: 'รับส่งผู้โดยสาร', category: 'legal', mode: 'taxi', duration: 0, cycles: 1, xp: 58, cash: 190, requiresVehicle: true, vehicle: 'taxi' },
  { id: 12, name: 'ตกปลา', category: 'legal', mode: 'fishing', duration: 8, cycles: 3, xp: 32, cash: 72, requiresVehicle: false },
  { id: 13, name: 'ส่งของตลาดมืด', category: 'illegal', mode: 'black_delivery', duration: 0, cycles: 1, xp: 88, cash: 360, requiresVehicle: true, vehicle: 'any', wantedChance: 0.42 },
  { id: 14, name: 'แข่งรถใต้ดิน', category: 'illegal', mode: 'street_race', duration: 0, cycles: 3, xp: 105, cash: 520, requiresVehicle: true, vehicle: 'car', wantedChance: 0.3 },
  { id: 15, name: 'ทีมปล้นโกดัง', category: 'illegal', mode: 'heist', duration: 0, cycles: 1, xp: 155, cash: 820, requiresVehicle: false, wantedChance: 0.75 },
  { id: 16, name: 'คุ้มกันขบวนสินค้า', category: 'legal', mode: 'escort', duration: 0, cycles: 1, xp: 92, cash: 285, requiresVehicle: true, vehicle: 'car' },
])

export const CAREER_BY_ID = Object.freeze(Object.fromEntries(CAREER_JOBS.map((job) => [job.id, job])))

export function careerCategoryLabel(category) {
  return category === 'illegal' ? 'งานดำ • ความเสี่ยงสูง' : 'งานขาว • ถูกกฎหมาย'
}

export function careerPayout(job, completedCycles = 1, quality = 1) {
  return {
    xp: Math.max(0, Math.round(job.xp * Math.max(1, completedCycles) * quality)),
    cash: Math.max(0, Math.round(job.cash * Math.max(1, completedCycles) * quality)),
  }
}
