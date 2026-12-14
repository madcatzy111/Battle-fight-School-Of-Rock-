import { MODEL_ASSETS } from './assetManifest'

export type WorldAssetPlacement = {
  id:string
  model:string
  position:[number,number,number]
  rotation?:number
  scale?:number
  purpose:'landmark'|'street-prop'|'vegetation'|'vehicle'
}

/** Riverside City first-pass asset layout. Model paths resolve to licensed local GLB files. */
export const RIVERSIDE_ASSET_PLAN: WorldAssetPlacement[] = [
  {id:'riverside-shop-row-a',model:MODEL_ASSETS.thaiShop,position:[-760,0,-760],rotation:0,scale:1.1,purpose:'landmark'},
  {id:'riverside-shophouse-b',model:MODEL_ASSETS.thaiShophouse,position:[-690,0,-710],rotation:Math.PI/2,scale:1,purpose:'landmark'},
  {id:'riverside-workshop',model:MODEL_ASSETS.workshop,position:[-500,0,-690],rotation:0,scale:1.2,purpose:'landmark'},
  {id:'riverside-school',model:MODEL_ASSETS.school,position:[-480,0,-440],rotation:Math.PI/2,scale:1.35,purpose:'landmark'},
  {id:'riverside-market',model:MODEL_ASSETS.marketStall,position:[-740,0,-440],rotation:0,scale:1,purpose:'landmark'},
  {id:'riverside-bus-stop',model:MODEL_ASSETS.busStop,position:[-600,0,-590],rotation:Math.PI/2,scale:1,purpose:'street-prop'},
  {id:'riverside-bridge',model:MODEL_ASSETS.canalBridge,position:[-110,0,-300],rotation:0,scale:1,purpose:'landmark'},
  {id:'riverside-palm-01',model:MODEL_ASSETS.palmTree,position:[-900,0,-850],scale:1.2,purpose:'vegetation'},
  {id:'riverside-tree-02',model:MODEL_ASSETS.tropicalTree,position:[-870,0,-620],scale:1.1,purpose:'vegetation'},
  {id:'riverside-scooter-display',model:MODEL_ASSETS.scooter,position:[-660,0,-750],rotation:-Math.PI/2,scale:1,purpose:'vehicle'},
]
