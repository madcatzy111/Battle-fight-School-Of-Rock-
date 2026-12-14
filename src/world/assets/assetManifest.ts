/**
 * Local GLB/PBR asset registry.
 * Put licensed .glb files in public/assets/models using these filenames.
 * Missing files are handled by AssetModel's fallback so the world never hard-crashes.
 */
export const MODEL_ASSETS = {
  thaiShop: '/assets/models/thai-shop-01.glb',
  thaiShophouse: '/assets/models/thai-shophouse-01.glb',
  apartment: '/assets/models/apartment-block-01.glb',
  workshop: '/assets/models/mechanic-workshop-01.glb',
  school: '/assets/models/vocational-school-01.glb',
  palmTree: '/assets/models/palm-tree-01.glb',
  tropicalTree: '/assets/models/tropical-tree-01.glb',
  bush: '/assets/models/tropical-bush-01.glb',
  streetLamp: '/assets/models/thai-street-lamp-01.glb',
  marketStall: '/assets/models/market-stall-01.glb',
  busStop: '/assets/models/thai-bus-stop-01.glb',
  scooter: '/assets/models/scooter-01.glb',
  pickup: '/assets/models/pickup-truck-01.glb',
  canalBridge: '/assets/models/canal-bridge-01.glb',
} as const

export const PBR_TEXTURES = {
  asphalt: '/assets/textures/asphalt/',
  sidewalk: '/assets/textures/sidewalk-concrete/',
  grass: '/assets/textures/tropical-grass/',
  canalWall: '/assets/textures/canal-concrete/',
  roof: '/assets/textures/terracotta-roof/',
}
