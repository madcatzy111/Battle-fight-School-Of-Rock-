// Deterministic district palettes for all eight cities. No random redraw flicker.
export const CITY_STYLES = [
  { hue: .10, saturation: .39, lightness: .72, lamps: [0xffc58a, 0xffa86e] },
  { hue: .47, saturation: .48, lightness: .70, lamps: [0x7be7ee, 0x4dc4ff] },
  { hue: .03, saturation: .44, lightness: .75, lamps: [0xffb28d, 0xffdb91] },
  { hue: .55, saturation: .42, lightness: .68, lamps: [0x8bbaff, 0xd0a5ff] },
  { hue: .23, saturation: .37, lightness: .70, lamps: [0xb2ef91, 0xffd68c] },
  { hue: .51, saturation: .45, lightness: .73, lamps: [0x80cfff, 0xf4a6df] },
  { hue: .74, saturation: .40, lightness: .72, lamps: [0xc69aff, 0xffb5d6] },
  { hue: .62, saturation: .35, lightness: .74, lamps: [0x94b9ff, 0xffc18e] },
]
export function cityStyle(city, seed = 0) {
  const index = Number.isInteger(city) ? ((city % CITY_STYLES.length) + CITY_STYLES.length) % CITY_STYLES.length : 0
  const palette = CITY_STYLES[index]
  const variation = ((Math.abs(seed) % 17) - 8) / 240
  return {
    hue: (palette.hue + variation + 1) % 1,
    saturation: palette.saturation,
    lightness: Math.max(.52, Math.min(.84, palette.lightness + variation)),
    lamp: palette.lamps[Math.abs(seed) % palette.lamps.length],
  }
}

// City-specific building massing; roads and natural features stay dimensionally stable.
const CITY_MASSING = [[.94,1.12],[.88,1.35],[1.20,.82],[.92,1.48],[1.16,.76],[1.08,1.06],[.91,1.22],[1.12,.90]];
export function buildingScale(city, seed=0, kind='building') {
 if (['road','express','junction','canal','sea','riverwalk','tree','lamp'].includes(kind)) return [1,1,1];
 const index=Number.isInteger(city)?((city%8)+8)%8:0;
 const [width,height]=CITY_MASSING[index];
 const v=(Math.abs(seed)%9)/40;
 return [width+v,height+v*.65,width+v];
}
