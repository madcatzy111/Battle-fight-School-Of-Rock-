// Ring dimensions are in metres, measured from Central.
export function roadY(db, x, z) {
  const [a,b]=db.ringCenter,u=x-a,v=z-b
  if (Math.abs(Math.max(Math.abs(u),Math.abs(v))-320)<=5) return 16.06
  const side=Math.sign(v), along=side*u
  if (along>=126 && along<=132 && Math.abs(v)>=320 && Math.abs(v)<=356) return 16.06
  if (along>=0 && along<=128 && Math.abs(Math.abs(v)-352)<=3.38) return .06+along/8
  return 0
}
// Separate ground and deck even when their X/Z footprints cross.
export function laneHeight(db,x,z,previous=0) {
  const surface=roadY(db,x,z)
  return Math.abs(surface-previous)<.4 ? surface : previous>.4 ? null : 0
}
export function rank(points) {
  return ['เด็กช่างฝึกหัด', 'รุ่นพี่ช่างกล', 'หัวหน้าทีม', 'หัวหน้าช่างกล', 'ตำนานริเวอร์ไซด์'][
    [40, 120, 300, 700].filter((n) => points >= n).length
  ]
}
export const stages = [
  'รับบัตรงาน',
  'รับชุดดนตรี',
  'จองช่องเก็บของ',
  'เลือกจุดนัดพบ',
  'เล่นลำดับดนตรี',
  'ส่งมอบ',
  'รอให้ดาวหมด',
]
export function contract(db, kind, index,routeId='stage') {
  const [a, b] = db.rail[0][0]
  const route = [
    [12, 4],
    kind==='bank'?[-64,0]:[64,32],
    kind==='bank'?[-64,-64]:[64,-32],
    [0, -64],
    [
      [64, 0],
      [64, -64],
      [0, -128],
      [-128, 0],
      [-64, 64],
    ][index],
    routeId==='pier'?[0,96]:[-128,-32],
  ]
  return route.map(([x, z], j) => ({ name: kind + ' • ' + stages[j], x: x + a, z: z + b }))
}
export const reward = { bank: 350, jewel: 470, xp: 160, rep: 25 }
export function combatMove(kick, right, down, run, air) {
  if (kick)
    return air
      ? 'air'
      : run && Math.hypot(right, down) > 0.2
        ? 'slide'
        : Math.abs(right) > 0.6
          ? 'spin'
          : 'kick'
  return down > 0.65 ? 'throw' : 'punch'
}
