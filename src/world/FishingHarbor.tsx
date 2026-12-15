import { useMemo } from 'react'
import * as THREE from 'three'

/** Fishing Jerry coastal piers, fish stalls and moored local fishing boats. */
export function FishingHarbor() {
  const harbor = useMemo(() => {
    const group = new THREE.Group()
    const timber = new THREE.MeshStandardMaterial({color:'#806044',roughness:.88})
    const darkTimber = new THREE.MeshStandardMaterial({color:'#49382b',roughness:.94})
    const roofBlue = new THREE.MeshStandardMaterial({color:'#287c91',roughness:.78})
    const roofRed = new THREE.MeshStandardMaterial({color:'#a94e35',roughness:.82})
    const concrete = new THREE.MeshStandardMaterial({color:'#aaa69a',roughness:.94})
    const hulls = [
      new THREE.MeshStandardMaterial({color:'#8b3e2f',roughness:.72}),
      new THREE.MeshStandardMaterial({color:'#315b68',roughness:.72}),
      new THREE.MeshStandardMaterial({color:'#b17b32',roughness:.76})
    ]
    const fish = new THREE.MeshStandardMaterial({color:'#b8c4c0',metalness:.25,roughness:.38})
    const crate = new THREE.MeshStandardMaterial({color:'#9b754b',roughness:.9})
    const stations = [1450,1850,2250]
    stations.forEach((z,index)=>{
      // Concrete shoreline landing and long timber jetty.
      const landing = new THREE.Mesh(new THREE.BoxGeometry(22,.48,18),concrete)
      landing.position.set(2460,.18,z)
      landing.receiveShadow=true
      landing.castShadow=true
      group.add(landing)
      const deck = new THREE.Mesh(new THREE.BoxGeometry(112,.42,8),timber)
      deck.position.set(2518,.35,z)
      deck.receiveShadow=true
      deck.castShadow=true
      group.add(deck)
      // Plank seams run across the pier.
      for(let x=2465;x<=2572;x+=2.8){
        const seam=new THREE.Mesh(new THREE.BoxGeometry(.055,.035,7.8),darkTimber)
        seam.position.set(x,.575,z)
        group.add(seam)
      }
      for(let x=2470;x<=2570;x+=8){
        for(const side of [-1,1]){
          const pile=new THREE.Mesh(new THREE.CylinderGeometry(.18,.22,3.4,8),darkTimber)
          pile.position.set(x,-1.05,z+side*3.05)
          pile.castShadow=true
          group.add(pile)
        }
      }
      // Bollards and simple rope rails at the shore end.
      for(const side of [-1,1]){
        for(const x of [2470,2490,2510]){
          const post=new THREE.Mesh(new THREE.CylinderGeometry(.12,.15,.8,10),darkTimber)
          post.position.set(x,.95,z+side*3.55)
          group.add(post)
        }
      }
      // Moored wooden fishing boat, oriented along the pier.
      const boat=new THREE.Group()
      const hull=new THREE.Mesh(new THREE.BoxGeometry(2.5,.68,11),hulls[index])
      hull.position.y=-.48
      hull.castShadow=true
      hull.receiveShadow=true
      boat.add(hull)
      const bow=new THREE.Mesh(new THREE.ConeGeometry(1.22,2.5,4),hulls[index])
      bow.rotation.x=Math.PI/2
      bow.rotation.z=Math.PI/4
      bow.position.set(0,-.47,5.8)
      boat.add(bow)
      const inner=new THREE.Mesh(new THREE.BoxGeometry(1.85,.16,8.6),timber)
      inner.position.set(0,-.04,-.1)
      boat.add(inner)
      for(const seatZ of [-3,-1,1,3]){
        const seat=new THREE.Mesh(new THREE.BoxGeometry(1.8,.16,.28),darkTimber)
        seat.position.set(0,.18,seatZ)
        boat.add(seat)
      }
      const motor=new THREE.Mesh(new THREE.BoxGeometry(.42,.42,.55),darkTimber)
      motor.position.set(0,.05,-5.4)
      boat.add(motor)
      boat.position.set(2570,.05,z+index*5)
      boat.rotation.y=Math.PI/2
      group.add(boat)
    })

    // Open-air fish market: roofed counters, iced fish trays and stacked crates.
    const stallPositions=[{x:2320,z:1450},{x:2360,z:1450},{x:2320,z:1850},{x:2360,z:1850},{x:2320,z:2250}]
    stallPositions.forEach((p,index)=>{
      const roofMat=index%2===0?roofBlue:roofRed
      const floor=new THREE.Mesh(new THREE.BoxGeometry(13,.24,9),concrete)
      floor.position.set(p.x,.12,p.z)
      floor.receiveShadow=true
      group.add(floor)
      const counter=new THREE.Mesh(new THREE.BoxGeometry(8,1.15,1.35),timber)
      counter.position.set(p.x,.78,p.z+2.3)
      counter.castShadow=true
      group.add(counter)
      const canopy=new THREE.Mesh(new THREE.BoxGeometry(13,.22,9),roofMat)
      canopy.position.set(p.x,4.15,p.z)
      canopy.castShadow=true
      group.add(canopy)
      for(const dx of [-5.7,5.7]){
        for(const dz of [-3.7,3.7]){
          const post=new THREE.Mesh(new THREE.BoxGeometry(.2,4,.2),darkTimber)
          post.position.set(p.x+dx,2.1,p.z+dz)
          post.castShadow=true
          group.add(post)
        }
      }
      for(let tray=0;tray<3;tray++){
        const tub=new THREE.Mesh(new THREE.BoxGeometry(1.9,.28,1.05),fish)
        tub.position.set(p.x-2.3+tray*2.3,1.52,p.z+2.15)
        group.add(tub)
        for(let item=0;item<3;item++){
          const catchFish=new THREE.Mesh(new THREE.SphereGeometry(.16,10,7),fish)
          catchFish.scale.set(1,.45,2.1)
          catchFish.position.set(p.x-2.8+tray*2.3+item*.38,1.72,p.z+2.15)
          group.add(catchFish)
        }
      }
      for(let stack=0;stack<2;stack++){
        const box=new THREE.Mesh(new THREE.BoxGeometry(.85,.75,.85),crate)
        box.position.set(p.x-5+stack*1.1,.55,p.z-2.2)
        group.add(box)
      }
    })
    // Net-drying frames and coiled fishing gear along the market-side shore.
    stations.forEach((z,index)=>{
      const frameX=2395
      const frame=new THREE.Mesh(new THREE.BoxGeometry(7,.16,.16),darkTimber)
      frame.position.set(frameX,2.7,z+18)
      group.add(frame)
      for(const dx of [-3.3,3.3]){
        const leg=new THREE.Mesh(new THREE.BoxGeometry(.16,2.7,.16),darkTimber)
        leg.position.set(frameX+dx,1.35,z+18)
        group.add(leg)
      }
      const net=new THREE.Mesh(new THREE.PlaneGeometry(6.2,2.2,8,4),new THREE.MeshStandardMaterial({
        color:'#7b8b7c',wireframe:true,transparent:true,opacity:.62,side:THREE.DoubleSide
      }))
      net.position.set(frameX,1.55,z+18)
      group.add(net)
      for(let basket=0;basket<3;basket++){
        const tub=new THREE.Mesh(new THREE.CylinderGeometry(.48,.38,.62,12),crate)
        tub.position.set(2400+basket*1.25,.42,z+24)
        group.add(tub)
      }
      // Floating marker buoys identify the safe mooring side of each pier.
      for(const side of [-1,1]){
        const buoy=new THREE.Mesh(new THREE.SphereGeometry(.42,14,10),index%2===0?roofRed:roofBlue)
        buoy.scale.set(1,.72,1)
        buoy.position.set(2580, -.35, z+side*12)
        group.add(buoy)
        const stem=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,.65,8),darkTimber)
        stem.position.set(2580,.12,z+side*12)
        group.add(stem)
      }
    })

    // Main fish-market sign and a small weighing / auction counter.
    const signBoard=new THREE.Mesh(new THREE.BoxGeometry(25,3.2,.55),roofRed)
    signBoard.position.set(2340,6.4,1320)
    signBoard.castShadow=true
    group.add(signBoard)
    const signTrim=new THREE.Mesh(new THREE.BoxGeometry(25.8,.18,.7),timber)
    signTrim.position.set(2340,8.05,1320)
    group.add(signTrim)
    const auctionBase=new THREE.Mesh(new THREE.BoxGeometry(7,1.1,1.6),darkTimber)
    auctionBase.position.set(2280,.58,1850)
    group.add(auctionBase)
    const scalePlatform=new THREE.Mesh(new THREE.BoxGeometry(2.1,.16,1.5),fish)
    scalePlatform.position.set(2280,1.22,1850)
    group.add(scalePlatform)
    const scaleDisplay=new THREE.Mesh(new THREE.BoxGeometry(.75,.48,.18),roofBlue)
    scaleDisplay.position.set(2280,1.62,1850.72)
    group.add(scaleDisplay)
    harbor.position.x=-40\n    return group
  },[])
  return <primitive object={harbor}/>
}
