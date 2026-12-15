import { MODEL_ASSETS } from './assetManifest'
export type WorldAssetPlacement = { id:string; model:string; position:[number,number,number]; rotation?:number; scale?:number; purpose:'landmark'|'street-prop'|'vegetation'|'vehicle' }
/** Riverside City GLB anchors in the actual world-coordinate range. */
export const RIVERSIDE_ASSET_PLAN: WorldAssetPlacement[] = [
 {id:'riverside-shop-row-a',model:MODEL_ASSETS.thaiShop,position:[-820,0,-1580],scale:1.1,purpose:'landmark'},
 {id:'riverside-shophouse-b',model:MODEL_ASSETS.thaiShophouse,position:[-690,0,-1510],rotation:Math.PI/2,purpose:'landmark'},
 {id:'riverside-workshop',model:MODEL_ASSETS.workshop,position:[-500,0,-1640],scale:1.2,purpose:'landmark'},
 {id:'school-of-rock-campus',model:MODEL_ASSETS.school,position:[0,0,0],rotation:0,scale:1.0,purpose:'landmark'},
 {id:'riverside-market',model:MODEL_ASSETS.marketStall,position:[-900,0,-1210],purpose:'landmark'},
 {id:'riverside-bus-stop',model:MODEL_ASSETS.busStop,position:[-600,0,-1430],rotation:Math.PI/2,purpose:'street-prop'},
 {id:'riverside-bridge',model:MODEL_ASSETS.canalBridge,position:[-1434,0,0],purpose:'landmark'},
 {id:'riverside-palm-01',model:MODEL_ASSETS.palmTree,position:[-930,0,-1740],scale:1.2,purpose:'vegetation'},
 {id:'riverside-tree-02',model:MODEL_ASSETS.tropicalTree,position:[-870,0,-1350],scale:1.1,purpose:'vegetation'},
 {id:'riverside-scooter-display',model:MODEL_ASSETS.scooter,position:[-740,0,-1560],rotation:-Math.PI/2,purpose:'vehicle'},
 {id:'city-convenience-store',model:MODEL_ASSETS.convenienceStore,position:[820,0,-940],purpose:'landmark'},
 {id:'industrial-gas-station',model:MODEL_ASSETS.gasStation,position:[-1500,0,180],purpose:'landmark'},
 {id:'industrial-electric-pole',model:MODEL_ASSETS.electricPole,position:[-1250,0,420],purpose:'street-prop'},
 {id:'canal-village-house-west-01',model:MODEL_ASSETS.thaiShophouse,position:[-1488,0,-1536],rotation:Math.PI/2,scale:.92,purpose:'landmark'},
 {id:'canal-village-house-east-01',model:MODEL_ASSETS.thaiShophouse,position:[-1380,0,-512],rotation:-Math.PI/2,scale:.92,purpose:'landmark'},
 {id:'canal-village-house-west-02',model:MODEL_ASSETS.thaiShop,position:[-1488,0,512],rotation:Math.PI/2,scale:.88,purpose:'landmark'},
 {id:'canal-village-house-east-02',model:MODEL_ASSETS.thaiShophouse,position:[-1380,0,1536],rotation:-Math.PI/2,scale:.92,purpose:'landmark'},
 {id:'canal-village-market-01',model:MODEL_ASSETS.marketStall,position:[-1502,0,-512],rotation:Math.PI/2,purpose:'landmark'},
 {id:'canal-village-market-02',model:MODEL_ASSETS.marketStall,position:[-1366,0,512],rotation:-Math.PI/2,purpose:'landmark'},
 {id:'canal-village-palm-01',model:MODEL_ASSETS.palmTree,position:[-1528,0,-1640],scale:1.05,purpose:'vegetation'},
 {id:'canal-village-palm-02',model:MODEL_ASSETS.palmTree,position:[-1340,0,-420],scale:1.05,purpose:'vegetation'},
 {id:'canal-village-tree-03',model:MODEL_ASSETS.tropicalTree,position:[-1530,0,620],scale:.95,purpose:'vegetation'},
 {id:'canal-village-tree-04',model:MODEL_ASSETS.tropicalTree,position:[-1340,0,1640],scale:.95,purpose:'vegetation'},
]
