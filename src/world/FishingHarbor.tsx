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
    return group
  },[])
  return <primitive object={harbor}/>
}
