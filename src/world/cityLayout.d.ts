export type CityBuilding = { id:string; type:string; x:number; z:number; width:number; depth:number; height:number }
export function buildingsForZone(gx:number,gz:number,kind?:string):CityBuilding[]
export function buildingLotsAreRoadSafe(buildings:CityBuilding[]):boolean
