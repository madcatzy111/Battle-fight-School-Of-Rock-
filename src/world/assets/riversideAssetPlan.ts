import { MODEL_ASSETS } from './assetManifest'
export type WorldAssetPlacement = { id:string; model:string; position:[number,number,number]; rotation?:number; scale?:number; purpose:'landmark'|'street-prop'|'vegetation'|'vehicle' }
/** Riverside City GLB anchors in the actual world-coordinate range. */
export const RIVERSIDE_ASSET_PLAN: WorldAssetPlacement[] = [
 {id:'riverside-shop-row-a',model:MODEL_ASSETS.thaiShop,position:[-820,0,-1580],scale:1.1,purpose:'landmark'},
 {id:'riverside-shophouse-b',model:MODEL_ASSETS.thaiShophouse,position:[-690,0,-1510],rotation:Math.PI/2,purpose:'landmark'},
 {id:'riverside-workshop',model:MODEL_ASSETS.workshop,position:[-500,0,-1640],scale:1.2,purpose:'landmark'},
 {id:'riverside-school',model:MODEL_ASSETS.school,position:[-480,0,-1280],rotation:Math.PI/2,scale:1.35,purpose:'landmark'},
 {id:'riverside-market',model:MODEL_ASSETS.marketStall,position:[-900,0,-1210],purpose:'landmark'},
 {id:'riverside-bus-stop',model:MODEL_ASSETS.busStop,position:[-600,0,-1430],rotation:Math.PI/2,purpose:'street-prop'},
 {id:'riverside-bridge',model:MODEL_ASSETS.canalBridge,position:[105,0,-1300],purpose:'landmark'},
 {id:'riverside-palm-01',model:MODEL_ASSETS.palmTree,position:[-930,0,-1740],scale:1.2,purpose:'vegetation'},
 {id:'riverside-tree-02',model:MODEL_ASSETS.tropicalTree,position:[-870,0,-1350],scale:1.1,purpose:'vegetation'},
 {id:'riverside-scooter-display',model:MODEL_ASSETS.scooter,position:[-740,0,-1560],rotation:-Math.PI/2,purpose:'vehicle'},
]
