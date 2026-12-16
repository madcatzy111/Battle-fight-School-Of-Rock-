/**
 * Deterministic, road-aware building footprints shared by rendering and collision.
 * Every block keeps a clear central road/sidewalk cross; buildings occupy the four
 * surrounding lots instead of appearing as unfinished empty fields.
 */
const LOT_OFFSETS = [-91, -40, 40, 91];
const URBAN = [
  'thai-shop','thai-shophouse','townhouse','apartment','workshop','convenience-store',
  'cafe','restaurant','clinic','barber','market','warehouse','office','house',
  'mechanic-shop','pharmacy'
];
const SUBURBAN = [
  'house','house','townhouse','townhouse','cafe','convenience-store','clinic','barber',
  'workshop','market','restaurant','house','apartment','pharmacy','garage','house'
];
const RURAL = [
  'rural-house','rural-house','farmhouse','farm-shed','cafe','market','workshop','rural-house',
  'greenhouse','farm-shed','rural-house','farmhouse','clinic','rural-house','warehouse','market'
];
const COASTAL = [
  'coastal-house','coastal-house','seafood-shop','seafood-shop','fish-market','restaurant',
  'cold-storage','boat-workshop','convenience-store','cafe','coastal-house','warehouse',
  'coastal-house','fish-market','clinic','coastal-house'
];
const CAMPUS = [
  'college-workshop','college-classroom','college-lab','college-library',
  'college-canteen','college-gym','college-dorm','college-office'
];
const SIZE = {
  house:[17,15,7], 'rural-house':[19,16,7], farmhouse:[22,18,8],
  'coastal-house':[19,16,7], townhouse:[19,17,10], apartment:[23,19,21],
  'thai-shop':[18,16,8], 'thai-shophouse':[17,19,13], workshop:[22,20,9],
  'mechanic-shop':[22,19,9], 'convenience-store':[19,17,7], cafe:[17,15,7],
  restaurant:[20,18,8], clinic:[19,17,9], barber:[15,14,6],
  market:[22,18,7], warehouse:[24,22,10], office:[21,18,14],
  pharmacy:[16,15,7], garage:[21,18,7], 'farm-shed':[22,18,6],
  greenhouse:[20,18,5], 'seafood-shop':[18,16,7], 'fish-market':[22,18,7],
  'cold-storage':[24,20,9], 'boat-workshop':[23,20,9],
  'college-workshop':[25,20,10], 'college-classroom':[23,18,12],
  'college-lab':[22,18,10], 'college-library':[23,19,13],
  'college-canteen':[22,18,8], 'college-gym':[25,22,12],
  'college-dorm':[23,19,17], 'college-office':[19,17,10]
};
const hash = (x,z) => Math.abs(Math.imul(x+37,73856093) ^ Math.imul(z+19,19349663)) >>> 0;

export function buildingsForZone(gx, gz, kind='urban') {
  const seed = hash(gx,gz);
  const types = kind==='campus' ? CAMPUS : kind==='rural' ? RURAL : kind==='coastal' ? COASTAL : kind==='suburban' ? SUBURBAN : URBAN;
  const count = kind==='campus' ? 8 : 16;
  const result = [];
  for (let i=0;i<count;i++) {
    const lotIndex = kind==='campus' ? [0,3,5,6,9,10,12,15][i] : i;
    const lotX = LOT_OFFSETS[lotIndex%4];
    const lotZ = LOT_OFFSETS[Math.floor(lotIndex/4)];
    const type = types[(i + (seed%types.length)) % types.length];
    const [width,depth,height] = SIZE[type] || [18,16,8];
    result.push({
      id:`zone-building-${gx}-${gz}-${i}`,
      type, x:gx*256-10240+128+lotX, z:gz*256-10240+128+lotZ,
      width, depth, height
    });
  }
  return result;
}

export function buildingLotsAreRoadSafe(buildings) {
  return buildings.every(b =>
    Math.abs(((b.x + 10240) % 256) - 128) - b.width/2 > 13.5 &&
    Math.abs(((b.z + 10240) % 256) - 128) - b.depth/2 > 13.5
  );
}
