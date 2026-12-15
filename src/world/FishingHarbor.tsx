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
    const leafMat = new THREE.MeshStandardMaterial({color:'#47764a',roughness:.92})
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

    // Tropical sand shoreline, low dune grass and coconut palms.
    const sand=new THREE.MeshStandardMaterial({color:'#c9b27c',roughness:1})
    const duneGrass=new THREE.MeshStandardMaterial({color:'#687b43',roughness:1})
    const palmTrunk=new THREE.MeshStandardMaterial({color:'#765238',roughness:.92})
    const palmLeaf=new THREE.MeshStandardMaterial({color:'#315b36',roughness:.88,side:THREE.DoubleSide})
    const beach=new THREE.Mesh(new THREE.BoxGeometry(34,.32,1120),sand)
    beach.position.set(2490,-.02,1850)
    beach.receiveShadow=true
    group.add(beach)
    for(let i=0;i<34;i++){
      const z=1320+i*32
      const x=2472+(i%3)*7
      const tuft=new THREE.Mesh(new THREE.ConeGeometry(.65,1.4,5),duneGrass)
      tuft.position.set(x,.7,z)
      tuft.rotation.z=(i%2?-.16:.16)
      group.add(tuft)
    }
    // Coconut palms: curved-looking segmented trunks with broad radial fronds.
    const palmPositions=[{x:2440,z:1370},{x:2428,z:1610},{x:2440,z:1770},{x:2428,z:2010},{x:2440,z:2170},{x:2428,z:2390}]
    palmPositions.forEach((p,index)=>{
      const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.28,.42,8.5,9),palmTrunk)
      trunk.position.set(p.x,4.25,p.z)
      trunk.rotation.z=(index%2?-.08:.08)
      trunk.castShadow=true
      group.add(trunk)
      for(let frond=0;frond<9;frond++){
        const angle=frond*Math.PI*2/9
        const leaf=new THREE.Mesh(new THREE.ConeGeometry(.42,5.2,5),palmLeaf)
        leaf.position.set(p.x+Math.cos(angle)*2.05,8.15+Math.sin(frond*1.7)*.35,p.z+Math.sin(angle)*2.05)
        leaf.rotation.z=Math.cos(angle)*.95
        leaf.rotation.x=Math.sin(angle)*.95
        leaf.rotation.y=-angle
        leaf.castShadow=true
        group.add(leaf)
      }
      const coconut=new THREE.Mesh(new THREE.SphereGeometry(.24,10,8),new THREE.MeshStandardMaterial({color:'#72502f',roughness:.9}))
      for(let n=0;n<3;n++){
        coconut.position.set(p.x+Math.cos(n*2.1)*.48,7.55,p.z+Math.sin(n*2.1)*.48)
        group.add(coconut.clone())
      }
    })

    // Fisher family cottages: raised timber homes with pitched roofs and shaded verandas.
    const cottagePositions=[{x:2180,z:1510},{x:2180,z:1900},{x:2180,z:2290}]
    const wallMat=new THREE.MeshStandardMaterial({color:'#c6b18a',roughness:.9})
    const roofMat=new THREE.MeshStandardMaterial({color:'#704b36',roughness:.9})
    const windowMat=new THREE.MeshStandardMaterial({color:'#284c56',roughness:.45,metalness:.12})
    cottagePositions.forEach((p,index)=>{
      const stilts=new THREE.Mesh(new THREE.BoxGeometry(12,.65,10),darkTimber)
      stilts.position.set(p.x,.5,p.z)
      group.add(stilts)
      for(const dx of [-5,5]){
        for(const dz of [-4,4]){
          const post=new THREE.Mesh(new THREE.CylinderGeometry(.18,.22,2.8,8),darkTimber)
          post.position.set(p.x+dx,1.55,p.z+dz)
          post.castShadow=true
          group.add(post)
        }
      }
      const walls=new THREE.Mesh(new THREE.BoxGeometry(11,4.1,9),wallMat)
      walls.position.set(p.x,4.25,p.z)
      walls.castShadow=true
      walls.receiveShadow=true
      group.add(walls)
      const roof=new THREE.Mesh(new THREE.ConeGeometry(8.4,3.8,4),roofMat)
      roof.rotation.y=Math.PI/4
      roof.scale.set(1,.65,.78)
      roof.position.set(p.x,7.9,p.z)
      roof.castShadow=true
      group.add(roof)
      for(const side of [-1,1]){
        const window=new THREE.Mesh(new THREE.BoxGeometry(.12,1.15,1.25),windowMat)
        window.position.set(p.x+side*5.58,4.6,p.z-.8)
        group.add(window)
      }
      const veranda=new THREE.Mesh(new THREE.BoxGeometry(13,.22,3),timber)
      veranda.position.set(p.x,2.25,p.z+6)
      group.add(veranda)
      for(const dx of [-5.5,5.5]){
        const railPost=new THREE.Mesh(new THREE.BoxGeometry(.16,1.1,.16),darkTimber)
        railPost.position.set(p.x+dx,2.8,p.z+7.2)
        group.add(railPost)
      }
      const stair=new THREE.Mesh(new THREE.BoxGeometry(2.2,.25,3.2),timber)
      stair.position.set(p.x,1.45,p.z+8.4)
      group.add(stair)
      // Each cottage gets a small net basket and water jar.
      const basket=new THREE.Mesh(new THREE.CylinderGeometry(.55,.42,.75,10),crate)
      basket.position.set(p.x-7,.55,p.z+5)
      group.add(basket)
      const jar=new THREE.Mesh(new THREE.SphereGeometry(.48,12,10),new THREE.MeshStandardMaterial({color:'#567c82',roughness:.35}))
      jar.scale.y=1.2
      jar.position.set(p.x+7,.65,p.z+5)
      group.add(jar)
    })

    // Coastal access road, raised sidewalks and warm street lighting.
    const asphalt=new THREE.MeshStandardMaterial({color:'#343b3d',roughness:.96})
    const sidewalk=new THREE.MeshStandardMaterial({color:'#aaa99f',roughness:.95})
    const roadLine=new THREE.MeshStandardMaterial({color:'#e4d9a7',roughness:.8})
    const road=new THREE.Mesh(new THREE.BoxGeometry(9,.18,1080),asphalt)
    road.position.set(2260,.03,1850)
    road.receiveShadow=true
    group.add(road)
    for(const side of [-1,1]){
      const path=new THREE.Mesh(new THREE.BoxGeometry(2.2,.28,1080),sidewalk)
      path.position.set(2260+side*5.8,.1,1850)
      path.receiveShadow=true
      group.add(path)
      const kerb=new THREE.Mesh(new THREE.BoxGeometry(.22,.34,1080),concrete)
      kerb.position.set(2260+side*4.55,.17,1850)
      group.add(kerb)
    }
    for(let z=1320;z<=2380;z+=80){
      const dash=new THREE.Mesh(new THREE.BoxGeometry(.16,.025,5.2),roadLine)
      dash.position.set(2260,.13,z)
      group.add(dash)
      const pole=new THREE.Mesh(new THREE.CylinderGeometry(.11,.16,6.4,9),darkTimber)
      pole.position.set(2260+7.8,.0+3.2,z)
      group.add(pole)
      const arm=new THREE.Mesh(new THREE.BoxGeometry(1.3,.12,.12),darkTimber)
      arm.position.set(2260+7.25,6.1,z)
      group.add(arm)
      const lamp=new THREE.Mesh(new THREE.BoxGeometry(.8,.2,.42),new THREE.MeshStandardMaterial({color:'#fff0c3',emissive:'#ffbd58',emissiveIntensity:1.4,roughness:.4}))
      lamp.position.set(2260+6.65,5.95,z)
      group.add(lamp)
    }
    // Two seafood dining huts with open fronts, shaded decks and outdoor tables.
    const restaurantWall=new THREE.MeshStandardMaterial({color:'#d5c29b',roughness:.9})
    const restaurantRoof=new THREE.MeshStandardMaterial({color:'#8c4933',roughness:.88})
    const tableMat=new THREE.MeshStandardMaterial({color:'#6d4c34',roughness:.9})
    ;[{x:2220,z:1650},{x:2220,z:2050}].forEach((p,index)=>{
      const deck=new THREE.Mesh(new THREE.BoxGeometry(18,.35,22),timber)
      deck.position.set(p.x,.28,p.z)
      deck.receiveShadow=true
      group.add(deck)
      const back=new THREE.Mesh(new THREE.BoxGeometry(16,3.8,.45),restaurantWall)
      back.position.set(p.x,2.25,p.z-8)
      group.add(back)
      const left=new THREE.Mesh(new THREE.BoxGeometry(.45,3.8,15),restaurantWall)
      left.position.set(p.x-7.8,2.25,p.z)
      group.add(left)
      const right=left.clone()
      right.position.x=p.x+7.8
      group.add(right)
      const roof=new THREE.Mesh(new THREE.BoxGeometry(20,.35,24),restaurantRoof)
      roof.position.set(p.x,4.45,p.z)
      roof.castShadow=true
      group.add(roof)
      for(const dx of [-8,8]){
        for(const dz of [-10,10]){
          const post=new THREE.Mesh(new THREE.CylinderGeometry(.16,.19,4.3,8),darkTimber)
          post.position.set(p.x+dx,2.25,p.z+dz)
          group.add(post)
        }
      }
      for(const tableZ of [-3,5]){
        const top=new THREE.Mesh(new THREE.CylinderGeometry(1.25,1.25,.18,12),tableMat)
        top.position.set(p.x,1.35,p.z+tableZ)
        group.add(top)
        const leg=new THREE.Mesh(new THREE.CylinderGeometry(.12,.16,1.2,8),darkTimber)
        leg.position.set(p.x,.72,p.z+tableZ)
        group.add(leg)
        for(const dx of [-1.9,1.9]){
          const stool=new THREE.Mesh(new THREE.CylinderGeometry(.42,.42,.48,10),timber)
          stool.position.set(p.x+dx,.55,p.z+tableZ)
          group.add(stool)
        }
      }
      const menuBoard=new THREE.Mesh(new THREE.BoxGeometry(3.8,1.8,.18),darkTimber)
      menuBoard.position.set(p.x,2.25,p.z+10.8)
      group.add(menuBoard)
    })
    // Fishery cold-storage and packing shed behind the auction area.
    const coldWall=new THREE.MeshStandardMaterial({color:'#c8d0c9',roughness:.82})
    const coldRoof=new THREE.MeshStandardMaterial({color:'#52666a',roughness:.78,metalness:.18})
    const shutterMat=new THREE.MeshStandardMaterial({color:'#78888a',roughness:.62,metalness:.28})
    const coldTrim=new THREE.MeshStandardMaterial({color:'#d7dfd9',roughness:.7})
    const coldCenter={x:2070,z:1850}
    const coldFloor=new THREE.Mesh(new THREE.BoxGeometry(28,.32,20),concrete)
    coldFloor.position.set(coldCenter.x,.16,coldCenter.z)
    coldFloor.receiveShadow=true
    group.add(coldFloor)
    const coldBuilding=new THREE.Mesh(new THREE.BoxGeometry(25,7.2,17),coldWall)
    coldBuilding.position.set(coldCenter.x,3.9,coldCenter.z)
    coldBuilding.castShadow=true
    coldBuilding.receiveShadow=true
    group.add(coldBuilding)
    const coldTop=new THREE.Mesh(new THREE.BoxGeometry(27,.5,19),coldRoof)
    coldTop.position.set(coldCenter.x,7.75,coldCenter.z)
    coldTop.castShadow=true
    group.add(coldTop)
    // Loading shutters and insulated service doors face the access lane.
    for(const dx of [-6.5,6.5]){
      const shutter=new THREE.Mesh(new THREE.BoxGeometry(5.2,4.5,.18),shutterMat)
      shutter.position.set(coldCenter.x+dx,2.65,coldCenter.z+8.62)
      group.add(shutter)
      for(let y=0;y<9;y++){
        const slat=new THREE.Mesh(new THREE.BoxGeometry(5.15,.045,.22),coldTrim)
        slat.position.set(coldCenter.x+dx,.62+y*.49,coldCenter.z+8.75)
        group.add(slat)
      }
      const lintel=new THREE.Mesh(new THREE.BoxGeometry(5.8,.22,.35),darkTimber)
      lintel.position.set(coldCenter.x+dx,5.05,coldCenter.z+8.72)
      group.add(lintel)
    }
    const personnelDoor=new THREE.Mesh(new THREE.BoxGeometry(2.1,3.5,.2),darkTimber)
    personnelDoor.position.set(coldCenter.x,2.05,coldCenter.z+8.7)
    group.add(personnelDoor)
    // Roof vents and insulated refrigeration units.
    for(const dx of [-8,0,8]){
      const ventBase=new THREE.Mesh(new THREE.BoxGeometry(2.2,.35,2),shutterMat)
      ventBase.position.set(coldCenter.x+dx,8.15,coldCenter.z-3)
      group.add(ventBase)
      const ventCap=new THREE.Mesh(new THREE.BoxGeometry(2.6,.18,2.4),coldTrim)
      ventCap.position.set(coldCenter.x+dx,8.55,coldCenter.z-3)
      group.add(ventCap)
    }
    for(const dx of [-8,8]){
      const compressor=new THREE.Mesh(new THREE.BoxGeometry(2.6,2.2,1.8),shutterMat)
      compressor.position.set(coldCenter.x+dx,1.25,coldCenter.z-10.5)
      group.add(compressor)
      for(let fin=0;fin<7;fin++){
        const grille=new THREE.Mesh(new THREE.BoxGeometry(2.25,.055,.08),darkTimber)
        grille.position.set(coldCenter.x+dx,.55+fin*.22,coldCenter.z-9.55)
        group.add(grille)
      }
    }
    // Ice boxes, insulated fish bins and hand pallet trolleys at the loading apron.
    const iceMat=new THREE.MeshStandardMaterial({color:'#b8d7d8',roughness:.28,metalness:.08})
    for(let i=0;i<4;i++){
      const bin=new THREE.Mesh(new THREE.BoxGeometry(2.2,1.35,1.7),iceMat)
      bin.position.set(coldCenter.x-9+i*5.8,.84,coldCenter.z+13)
      bin.castShadow=true
      group.add(bin)
      const lid=new THREE.Mesh(new THREE.BoxGeometry(2.28,.16,1.78),coldTrim)
      lid.position.set(coldCenter.x-9+i*5.8,1.58,coldCenter.z+13)
      group.add(lid)
    }
    for(const dx of [-4,4]){
      const trolley=new THREE.Group()
      const platform=new THREE.Mesh(new THREE.BoxGeometry(1.5,.16,2.1),darkTimber)
      platform.position.y=.65
      trolley.add(platform)
      const handle=new THREE.Mesh(new THREE.BoxGeometry(1.35,1.35,.12),shutterMat)
      handle.position.set(0,1.3,-.92)
      trolley.add(handle)
      for(const wx of [-.58,.58]){
        const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.22,.22,.14,12),darkTimber)
        wheel.rotation.z=Math.PI/2
        wheel.position.set(wx,.28,.72)
        trolley.add(wheel)
      }
      trolley.position.set(coldCenter.x+dx,.02,coldCenter.z+23)
      group.add(trolley)
    }
    // A small awning marks the receiving bay without blocking the road.
    const loadingAwning=new THREE.Mesh(new THREE.BoxGeometry(23,.22,4.5),roofRed)
    loadingAwning.position.set(coldCenter.x,6.1,coldCenter.z+11)
    group.add(loadingAwning)
    for(const dx of [-10,10]){
      const awningPost=new THREE.Mesh(new THREE.CylinderGeometry(.12,.15,5.8,8),darkTimber)
      awningPost.position.set(coldCenter.x+dx,3.2,coldCenter.z+12.8)
      group.add(awningPost)
    }

    // Seafood logistics parking yard and short service spur connecting to the coastal road.
    const parkingAsphalt=new THREE.MeshStandardMaterial({color:'#454b4b',roughness:.98})
    const parkingLine=new THREE.MeshStandardMaterial({color:'#e8dfbd',roughness:.9})
    const parkingPaint=new THREE.MeshStandardMaterial({color:'#d7d7cc',roughness:.85})
    const yard=new THREE.Mesh(new THREE.BoxGeometry(52,.2,48),parkingAsphalt)
    yard.position.set(2100,.015,1850)
    yard.receiveShadow=true
    group.add(yard)
    // Concrete perimeter kerbs and a pedestrian apron.
    for(const side of [-1,1]){
      const kerbX=new THREE.Mesh(new THREE.BoxGeometry(.35,.32,48),concrete)
      kerbX.position.set(2100+side*26,.16,1850)
      group.add(kerbX)
      const kerbZ=new THREE.Mesh(new THREE.BoxGeometry(52,.32,.35),concrete)
      kerbZ.position.set(2100,.16,1850+side*24)
      group.add(kerbZ)
    }
    const apron=new THREE.Mesh(new THREE.BoxGeometry(9,.16,48),sidewalk)
    apron.position.set(2130,.08,1850)
    group.add(apron)
    // The spur meets the existing north-south road, leaving a clear turning apron.
    const spur=new THREE.Mesh(new THREE.BoxGeometry(92,.18,8),asphalt)
    spur.position.set(2170,.025,1850)
    spur.receiveShadow=true
    group.add(spur)
    for(let x=2060;x<=2205;x+=8){
      const dash=new THREE.Mesh(new THREE.BoxGeometry(4,.025,.12),roadLine)
      dash.position.set(x,.13,1850)
      group.add(dash)
    }
    // Mark eight compact parking bays, four on each side of the central aisle.
    for(const rowX of [2087,2113]){
      for(let bay=0;bay<4;bay++){
        const z=1834+bay*10.5
        const divider=new THREE.Mesh(new THREE.BoxGeometry(.12,.025,9.4),parkingLine)
        divider.position.set(rowX,.13,z)
        group.add(divider)
      }
      const endLine=new THREE.Mesh(new THREE.BoxGeometry(10.5,.025,.14),parkingLine)
      endLine.position.set(rowX+5.25,.13,1829)
      group.add(endLine)
      const farLine=endLine.clone()
      farLine.position.z=1871
      group.add(farLine)
    }
    // Two small delivery pickups with cabins, beds, bumpers and wheels.
    const pickupPaint=[new THREE.MeshStandardMaterial({color:'#d8d7c9',roughness:.62}),new THREE.MeshStandardMaterial({color:'#52727a',roughness:.58})]
    const rubber=new THREE.MeshStandardMaterial({color:'#202526',roughness:.95})
    const glass=new THREE.MeshStandardMaterial({color:'#263f49',roughness:.28,metalness:.12})
    ;[{x:2081,z:1840,paint:0},{x:2119,z:1860,paint:1}].forEach(v=>{
      const truck=new THREE.Group()
      const chassis=new THREE.Mesh(new THREE.BoxGeometry(2.25,.55,4.5),pickupPaint[v.paint])
      chassis.position.y=1.0
      chassis.castShadow=true
      truck.add(chassis)
      const cabin=new THREE.Mesh(new THREE.BoxGeometry(2.15,1.25,2.0),pickupPaint[v.paint])
      cabin.position.set(0,1.82,-.65)
      cabin.castShadow=true
      truck.add(cabin)
      const windscreen=new THREE.Mesh(new THREE.BoxGeometry(1.8,.78,.06),glass)
      windscreen.position.set(0,1.88,.38)
      truck.add(windscreen)
      const bed=new THREE.Mesh(new THREE.BoxGeometry(2.05,.32,1.8),darkTimber)
      bed.position.set(0,1.43,1.35)
      truck.add(bed)
      for(const wx of [-1.12,1.12]){
        for(const wz of [-1.35,1.35]){
          const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.42,.42,.22,12),rubber)
          wheel.rotation.z=Math.PI/2
          wheel.position.set(wx,.55,wz)
          truck.add(wheel)
        }
      }
      const bumper=new THREE.Mesh(new THREE.BoxGeometry(2.35,.22,.18),darkTimber)
      bumper.position.set(0,.78,2.3)
      truck.add(bumper)
      truck.position.set(v.x,.02,v.z)
      truck.rotation.y=Math.PI/2
      group.add(truck)
    })
    // Marked loading bay for ice crates and hand trolleys.
    const loadingBay=new THREE.Mesh(new THREE.BoxGeometry(12,.12,7),parkingPaint)
    loadingBay.position.set(2050,.12,1880)
    group.add(loadingBay)
    for(const dx of [-5,5]){
      const bayEdge=new THREE.Mesh(new THREE.BoxGeometry(.14,.025,7),parkingLine)
      bayEdge.position.set(2050+dx,.2,1880)
      group.add(bayEdge)
    }

    // Fishing tackle and bait shop at the northern neighborhood entrance.
    const gearWall=new THREE.MeshStandardMaterial({color:'#d8c79d',roughness:.88})
    const gearRoof=new THREE.MeshStandardMaterial({color:'#315d68',roughness:.78})
    const gearDoor=new THREE.MeshStandardMaterial({color:'#49382b',roughness:.86})
    const gearGlass=new THREE.MeshStandardMaterial({color:'#6e9999',roughness:.3,metalness:.12})
    const gearCenter={x:2180,z:1160}
    const gearPad=new THREE.Mesh(new THREE.BoxGeometry(18,.3,14),concrete)
    gearPad.position.set(gearCenter.x,.15,gearCenter.z)
    gearPad.receiveShadow=true
    group.add(gearPad)
    const gearBody=new THREE.Mesh(new THREE.BoxGeometry(15,5.4,11),gearWall)
    gearBody.position.set(gearCenter.x,3.0,gearCenter.z)
    gearBody.castShadow=true
    gearBody.receiveShadow=true
    group.add(gearBody)
    const gearTop=new THREE.Mesh(new THREE.BoxGeometry(16.5,.35,12.5),gearRoof)
    gearTop.position.set(gearCenter.x,5.85,gearCenter.z)
    gearTop.castShadow=true
    group.add(gearTop)
    const shopFront=new THREE.Mesh(new THREE.BoxGeometry(5.2,2.5,.12),gearGlass)
    shopFront.position.set(gearCenter.x-3,2.65,gearCenter.z+5.58)
    group.add(shopFront)
    const shopDoor=new THREE.Mesh(new THREE.BoxGeometry(1.25,2.7,.18),gearDoor)
    shopDoor.position.set(gearCenter.x+4.8,1.55,gearCenter.z+5.6)
    group.add(shopDoor)
    const gearSign=new THREE.Mesh(new THREE.BoxGeometry(10.5,1.35,.35),gearDoor)
    gearSign.position.set(gearCenter.x,5.0,gearCenter.z+5.8)
    group.add(gearSign)
    const signCap=new THREE.Mesh(new THREE.BoxGeometry(11,.16,.48),roofRed)
    signCap.position.set(gearCenter.x,5.72,gearCenter.z+5.8)
    group.add(signCap)
    const gearAwning=new THREE.Mesh(new THREE.BoxGeometry(16,.18,2.2),roofRed)
    gearAwning.position.set(gearCenter.x,4.15,gearCenter.z+6.5)
    group.add(gearAwning)
    for(let i=0;i<5;i++){
      const float=new THREE.Mesh(new THREE.SphereGeometry(.28,10,8),i%2?roofBlue:roofRed)
      float.position.set(gearCenter.x-5+i*2.5,3.2,gearCenter.z+7.8)
      group.add(float)
    }
    for(const row of [-1,1]){
      const rack=new THREE.Mesh(new THREE.BoxGeometry(5.2,.12,.5),darkTimber)
      rack.position.set(gearCenter.x+row*8,1.2,gearCenter.z-1)
      group.add(rack)
      for(let rod=0;rod<7;rod++){
        const pole=new THREE.Mesh(new THREE.CylinderGeometry(.025,.035,4.5,6),darkTimber)
        pole.position.set(gearCenter.x+row*8-2.2+rod*.72,2.8,gearCenter.z-1)
        pole.rotation.z=(rod%2?-.04:.04)
        group.add(pole)
      }
    }
    const baitChiller=new THREE.Mesh(new THREE.BoxGeometry(3.2,1.5,2.2),iceMat)
    baitChiller.position.set(gearCenter.x-10,.85,gearCenter.z+5)
    group.add(baitChiller)
    const chillerLid=new THREE.Mesh(new THREE.BoxGeometry(3.25,.12,2.25),coldTrim)
    chillerLid.position.set(gearCenter.x-10,1.62,gearCenter.z+5)
    group.add(chillerLid)
    const gearAccess=new THREE.Mesh(new THREE.BoxGeometry(82,.16,7),asphalt)
    gearAccess.position.set(gearCenter.x+40,.025,1160)
    gearAccess.receiveShadow=true
    group.add(gearAccess)
    const gearLane=new THREE.Mesh(new THREE.BoxGeometry(7,.16,160),asphalt)
    gearLane.position.set(gearCenter.x+80,.025,1240)
    gearLane.receiveShadow=true
    group.add(gearLane)
    for(const side of [-1,1]){
      const laneEdge=new THREE.Mesh(new THREE.BoxGeometry(.14,.025,160),roadLine)
      laneEdge.position.set(gearCenter.x+80+side*3.35,.13,1240)
      group.add(laneEdge)
    }

    // Community net-mending shed and open work yard.
    const netShedCenter={x:2120,z:1300}
    const netShedPad=new THREE.Mesh(new THREE.BoxGeometry(20,.28,16),concrete)
    netShedPad.position.set(netShedCenter.x,.14,netShedCenter.z)
    netShedPad.receiveShadow=true
    group.add(netShedPad)
    const netShedBody=new THREE.Mesh(new THREE.BoxGeometry(15,4.4,11),wallMat)
    netShedBody.position.set(netShedCenter.x,2.45,netShedCenter.z)
    netShedBody.castShadow=true
    group.add(netShedBody)
    const netShedRoof=new THREE.Mesh(new THREE.BoxGeometry(17,.3,13),roofBlue)
    netShedRoof.position.set(netShedCenter.x,4.8,netShedCenter.z)
    netShedRoof.castShadow=true
    group.add(netShedRoof)
    const shedDoor=new THREE.Mesh(new THREE.BoxGeometry(4.2,3.2,.18),darkTimber)
    shedDoor.position.set(netShedCenter.x,1.85,netShedCenter.z+5.62)
    group.add(shedDoor)
    // Long timber frames hold nets while villagers patch torn sections.
    for(let frame=0;frame<3;frame++){
      const fx=netShedCenter.x-10+frame*10
      const top=new THREE.Mesh(new THREE.BoxGeometry(7,.14,.14),darkTimber)
      top.position.set(fx,3.4,netShedCenter.z+13)
      group.add(top)
      for(const dx of [-3.3,3.3]){
        const leg=new THREE.Mesh(new THREE.BoxGeometry(.14,3.4,.14),darkTimber)
        leg.position.set(fx+dx,1.7,netShedCenter.z+13)
        group.add(leg)
      }
      const hangingNet=new THREE.Mesh(new THREE.PlaneGeometry(6.3,2.7,9,5),new THREE.MeshStandardMaterial({
        color:'#87968a',wireframe:true,transparent:true,opacity:.72,side:THREE.DoubleSide
      }))
      hangingNet.position.set(fx,1.95,netShedCenter.z+13)
      group.add(hangingNet)
    }
    const repairBench=new THREE.Mesh(new THREE.BoxGeometry(6,.22,1.8),timber)
    repairBench.position.set(netShedCenter.x,1.0,netShedCenter.z+7)
    group.add(repairBench)
    for(const dx of [-2.5,2.5]){
      const benchLeg=new THREE.Mesh(new THREE.BoxGeometry(.18,.9,.18),darkTimber)
      benchLeg.position.set(netShedCenter.x+dx,.48,netShedCenter.z+7)
      group.add(benchLeg)
    }
    // Rope coils, floats and woven baskets bring activity to the repair yard.
    for(let i=0;i<5;i++){
      const coil=new THREE.Mesh(new THREE.TorusGeometry(.48,.12,8,18),roofRed)
      coil.rotation.x=Math.PI/2
      coil.position.set(netShedCenter.x-7+i*3.5,.48,netShedCenter.z+8.5)
      group.add(coil)
      const float=new THREE.Mesh(new THREE.SphereGeometry(.25,10,8),i%2?roofBlue:roofRed)
      float.position.set(netShedCenter.x-8+i*2.4,.65,netShedCenter.z-7)
      group.add(float)
    }
    for(const dx of [-7,7]){
      const basket=new THREE.Mesh(new THREE.CylinderGeometry(.58,.42,.72,12),crate)
      basket.position.set(netShedCenter.x+dx,.5,netShedCenter.z+5)
      group.add(basket)
    }
    // A short paved lane links the work yard to the existing village access road.
    const netYardLane=new THREE.Mesh(new THREE.BoxGeometry(105,.16,6),asphalt)
    netYardLane.position.set(2172,.025,1300)
    netYardLane.receiveShadow=true
    group.add(netYardLane)
    for(const side of [-1,1]){
      const edge=new THREE.Mesh(new THREE.BoxGeometry(105,.025,.12),roadLine)
      edge.position.set(2172,.13,1300+side*2.8)
      group.add(edge)
    }

    // Sea-view lookout deck, railings and benches at the sandy edge.
    const lookout=new THREE.Mesh(new THREE.BoxGeometry(22,.38,18),timber)
    lookout.position.set(2480,.22,1850)
    lookout.receiveShadow=true
    lookout.castShadow=true
    group.add(lookout)
    for(const side of [-1,1]){
      const rail=new THREE.Mesh(new THREE.BoxGeometry(22,.16,.16),darkTimber)
      rail.position.set(2480,1.45,1850+side*8.6)
      group.add(rail)
      for(let x=-10;x<=10;x+=2){
        const post=new THREE.Mesh(new THREE.BoxGeometry(.14,1.5,.14),darkTimber)
        post.position.set(2480+x,.9,1850+side*8.6)
        group.add(post)
      }
    }
    for(const z of [1845,1855]){
      const bench=new THREE.Mesh(new THREE.BoxGeometry(4,.22,.75),timber)
      bench.position.set(2473,1.0,z)
      group.add(bench)
      for(const dx of [-1.5,1.5]){
        const leg=new THREE.Mesh(new THREE.BoxGeometry(.16,.85,.16),darkTimber)
        leg.position.set(2473+dx,.55,z)
        group.add(leg)
      }
    }

    // Deep-water main fishing pier for larger coastal trawlers.
    const mainDockZ=2470
    const mainLanding=new THREE.Mesh(new THREE.BoxGeometry(30,.62,24),concrete)
    mainLanding.position.set(2370,.22,mainDockZ)
    mainLanding.receiveShadow=true
    mainLanding.castShadow=true
    group.add(mainLanding)
    const mainPier=new THREE.Mesh(new THREE.BoxGeometry(145,.52,14),timber)
    mainPier.position.set(2455,.38,mainDockZ)
    mainPier.receiveShadow=true
    mainPier.castShadow=true
    group.add(mainPier)
    for(let x=2388;x<=2522;x+=3){
      const seam=new THREE.Mesh(new THREE.BoxGeometry(.055,.035,13.8),darkTimber)
      seam.position.set(x,.66,mainDockZ)
      group.add(seam)
    }
    for(let x=2390;x<=2520;x+=10){
      for(const side of [-1,1]){
        const pile=new THREE.Mesh(new THREE.CylinderGeometry(.28,.34,5.2,10),darkTimber)
        pile.position.set(x,-1.85,mainDockZ+side*5.2)
        pile.castShadow=true
        group.add(pile)
      }
    }
    // Heavy bollards and mooring cleats along the outer edge.
    for(const x of [2390,2420,2450,2480,2510]){
      for(const side of [-1,1]){
        const bollard=new THREE.Mesh(new THREE.CylinderGeometry(.22,.28,1.05,10),darkTimber)
        bollard.position.set(x,1.0,mainDockZ+side*6.2)
        group.add(bollard)
      }
    }
    // Large wooden fishing trawler with raised bow, working deck and wheelhouse.
    const trawler=new THREE.Group()
    const trawlerHull=new THREE.Mesh(new THREE.BoxGeometry(12,2.5,34),hulls[1])
    trawlerHull.position.y=-.45
    trawlerHull.castShadow=true
    trawlerHull.receiveShadow=true
    trawler.add(trawlerHull)
    const bowCap=new THREE.Mesh(new THREE.ConeGeometry(6,8,4),hulls[1])
    bowCap.rotation.x=Math.PI/2
    bowCap.rotation.z=Math.PI/4
    bowCap.position.set(0,-.45,20)
    trawler.add(bowCap)
    const trawlerDeck=new THREE.Mesh(new THREE.BoxGeometry(10.8,.3,29),timber)
    trawlerDeck.position.set(0,.9,-1)
    trawler.add(trawlerDeck)
    const cabin=new THREE.Mesh(new THREE.BoxGeometry(7,4.4,8),wallMat)
    cabin.position.set(0,3.15,-8)
    cabin.castShadow=true
    trawler.add(cabin)
    const cabinRoof=new THREE.Mesh(new THREE.BoxGeometry(8,.35,9),roofRed)
    cabinRoof.position.set(0,5.55,-8)
    trawler.add(cabinRoof)
    const wheelWindows=new THREE.Mesh(new THREE.BoxGeometry(7.1,1.35,.12),windowMat)
    wheelWindows.position.set(0,3.9,-3.9)
    trawler.add(wheelWindows)
    for(const z of [-13,-5,3,11]){
      const crateBox=new THREE.Mesh(new THREE.BoxGeometry(2.4,1.2,2),crate)
      crateBox.position.set(-3,1.65,z)
      trawler.add(crateBox)
    }
    // A-frame net winch and boom on the working deck.
    for(const side of [-1,1]){
      const support=new THREE.Mesh(new THREE.CylinderGeometry(.16,.2,7,8),darkTimber)
      support.position.set(side*3.7,4.0,10)
      support.rotation.z=side*.42
      trawler.add(support)
    }
    const boom=new THREE.Mesh(new THREE.CylinderGeometry(.16,.16,9,8),darkTimber)
    boom.position.set(0,7.0,10)
    boom.rotation.z=Math.PI/2
    trawler.add(boom)
    const netRoll=new THREE.Mesh(new THREE.CylinderGeometry(.55,.55,6.5,12),darkTimber)
    netRoll.rotation.z=Math.PI/2
    netRoll.position.set(0,2.3,7)
    trawler.add(netRoll)
    trawler.position.set(2510,-.15,mainDockZ-17)
    trawler.rotation.y=Math.PI/2
    group.add(trawler)
    // Cargo staging zone, fish tubs and a compact dockside gantry.
    const cargoApron=new THREE.Mesh(new THREE.BoxGeometry(26,.22,20),concrete)
    cargoApron.position.set(2350,.12,mainDockZ)
    cargoApron.receiveShadow=true
    group.add(cargoApron)
    for(let i=0;i<6;i++){
      const fishTub=new THREE.Mesh(new THREE.CylinderGeometry(.9,.78,1.05,12),crate)
      fishTub.position.set(2342+(i%3)*7,.75,mainDockZ-6+Math.floor(i/3)*11)
      group.add(fishTub)
    }
    const gantryPostMat=darkTimber
    for(const x of [2338,2362]){
      const post=new THREE.Mesh(new THREE.BoxGeometry(.35,7,.35),gantryPostMat)
      post.position.set(x,3.5,mainDockZ+8)
      group.add(post)
    }
    const gantryBeam=new THREE.Mesh(new THREE.BoxGeometry(24,.42,.42),gantryPostMat)
    gantryBeam.position.set(2350,7,mainDockZ+8)
    group.add(gantryBeam)
    const hoist=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,3,8),darkTimber)
    hoist.position.set(2350,5.3,mainDockZ+8)
    group.add(hoist)
    const hook=new THREE.Mesh(new THREE.TorusGeometry(.28,.07,8,12),darkTimber)
    hook.position.set(2350,3.65,mainDockZ+8)
    group.add(hook)

    // Boat repair workshop and slipway for the Fishing Jerry fleet.
    const boatyardCenter={x:2140,z:2460}
    const yardFloor=new THREE.Mesh(new THREE.BoxGeometry(34,.28,28),concrete)
    yardFloor.position.set(boatyardCenter.x,.14,boatyardCenter.z)
    yardFloor.receiveShadow=true
    group.add(yardFloor)
    const repairShop=new THREE.Mesh(new THREE.BoxGeometry(22,6.2,15),wallMat)
    repairShop.position.set(boatyardCenter.x,3.35,boatyardCenter.z)
    repairShop.castShadow=true
    repairShop.receiveShadow=true
    group.add(repairShop)
    const repairRoof=new THREE.Mesh(new THREE.BoxGeometry(24,.42,17),roofBlue)
    repairRoof.position.set(boatyardCenter.x,6.65,boatyardCenter.z)
    repairRoof.castShadow=true
    group.add(repairRoof)
    const workshopDoor=new THREE.Mesh(new THREE.BoxGeometry(8,4.4,.22),darkTimber)
    workshopDoor.position.set(boatyardCenter.x,2.35,boatyardCenter.z+7.62)
    group.add(workshopDoor)
    const workshopLintel=new THREE.Mesh(new THREE.BoxGeometry(9,.3,.3),roofRed)
    workshopLintel.position.set(boatyardCenter.x,4.75,boatyardCenter.z+7.8)
    group.add(workshopLintel)
    // Boat cradle rails and timber blocks on the open repair apron.
    for(const side of [-1,1]){
      const rail=new THREE.Mesh(new THREE.BoxGeometry(24,.22,.32),darkTimber)
      rail.position.set(boatyardCenter.x+side*5,.48,boatyardCenter.z+18)
      group.add(rail)
      for(let n=0;n<5;n++){
        const block=new THREE.Mesh(new THREE.BoxGeometry(1.1,.9,1.1),timber)
        block.position.set(boatyardCenter.x+side*5,.95,boatyardCenter.z+8+n*4)
        group.add(block)
      }
    }
    const repairHull=new THREE.Mesh(new THREE.BoxGeometry(5,1.5,17),hulls[2])
    repairHull.position.set(boatyardCenter.x+13,1.05,boatyardCenter.z+14)
    repairHull.castShadow=true
    group.add(repairHull)
    for(let i=0;i<4;i++){
      const toolChest=new THREE.Mesh(new THREE.BoxGeometry(1.8,1.1,1.2),crate)
      toolChest.position.set(boatyardCenter.x-12+i*2.4,.7,boatyardCenter.z-10)
      group.add(toolChest)
    }
    const workshopCranePost=new THREE.Mesh(new THREE.BoxGeometry(.45,7,.45),darkTimber)
    workshopCranePost.position.set(boatyardCenter.x+15,3.5,boatyardCenter.z-9)
    group.add(workshopCranePost)
    const workshopCraneArm=new THREE.Mesh(new THREE.BoxGeometry(7,.38,.38),darkTimber)
    workshopCraneArm.position.set(boatyardCenter.x+12,6.8,boatyardCenter.z-9)
    group.add(workshopCraneArm)
    const craneCable=new THREE.Mesh(new THREE.CylinderGeometry(.055,.055,3.4,8),darkTimber)
    craneCable.position.set(boatyardCenter.x+9,5.0,boatyardCenter.z-9)
    group.add(craneCable)

    // Insulated seafood cold store with loading dock and refrigeration equipment.
    const coldStoreCenter={x:2220,z:2460}
    const coldPad=new THREE.Mesh(new THREE.BoxGeometry(28,.3,22),concrete)
    coldPad.position.set(coldStoreCenter.x,.15,coldStoreCenter.z)
    coldPad.receiveShadow=true
    group.add(coldPad)
    const coldWalls=new THREE.Mesh(new THREE.BoxGeometry(22,7.2,16),new THREE.MeshStandardMaterial({color:'#d7dedb',roughness:.72}))
    coldWalls.position.set(coldStoreCenter.x,3.9,coldStoreCenter.z)
    coldWalls.castShadow=true
    coldWalls.receiveShadow=true
    group.add(coldWalls)
    const coldStoreRoofMesh=new THREE.Mesh(new THREE.BoxGeometry(23,.38,17),gearRoof)
    coldStoreRoofMesh.position.set(coldStoreCenter.x,7.7,coldStoreCenter.z)
    group.add(coldStoreRoofMesh)
    const coldDoor=new THREE.Mesh(new THREE.BoxGeometry(5,4.8,.2),gearDoor)
    coldDoor.position.set(coldStoreCenter.x,2.55,coldStoreCenter.z+8.1)
    group.add(coldDoor)
    for(const x of [coldStoreCenter.x-7,coldStoreCenter.x+7]){
      const condenser=new THREE.Mesh(new THREE.BoxGeometry(3.4,2.2,1.1),gearGlass)
      condenser.position.set(x,2.0,coldStoreCenter.z-8.7)
      group.add(condenser)
      for(let fan=0;fan<2;fan++){
        const rotor=new THREE.Mesh(new THREE.CylinderGeometry(.48,.48,.12,12),darkTimber)
        rotor.rotation.x=Math.PI/2
        rotor.position.set(x-0.75+fan*1.5,2.0,coldStoreCenter.z-9.3)
        group.add(rotor)
      }
    }
    const loadingCanopy=new THREE.Mesh(new THREE.BoxGeometry(18,.2,5),roofRed)
    loadingCanopy.position.set(coldStoreCenter.x,5.2,coldStoreCenter.z+11)
    group.add(loadingCanopy)
    for(let i=0;i<4;i++){
      const iceCrate=new THREE.Mesh(new THREE.BoxGeometry(2.2,1.6,2),iceMat)
      iceCrate.position.set(coldStoreCenter.x-6+i*4,.95,coldStoreCenter.z+13)
      group.add(iceCrate)
    }
    const palletJack=new THREE.Mesh(new THREE.BoxGeometry(1.2,.22,2.4),roofRed)
    palletJack.position.set(coldStoreCenter.x+11,.22,coldStoreCenter.z+12)
    group.add(palletJack)

    // Marine fuel point for fishing boats, with protected tanks and two dispensers.
    const fuelCenter={x:2320,z:2350}
    const fuelPad=new THREE.Mesh(new THREE.BoxGeometry(34,.24,28),concrete)
    fuelPad.position.set(fuelCenter.x,.12,fuelCenter.z)
    fuelPad.receiveShadow=true
    group.add(fuelPad)
    const fuelCanopy=new THREE.Mesh(new THREE.BoxGeometry(22,.32,14),roofRed)
    fuelCanopy.position.set(fuelCenter.x,5.2,fuelCenter.z+1)
    fuelCanopy.castShadow=true
    group.add(fuelCanopy)
    for(const dx of [-9,9]){
      const canopyPost=new THREE.Mesh(new THREE.BoxGeometry(.32,5,.32),darkTimber)
      canopyPost.position.set(fuelCenter.x+dx,2.5,fuelCenter.z+1)
      group.add(canopyPost)
    }
    const fuelPumpMat=new THREE.MeshStandardMaterial({color:'#d9dfd8',metalness:.25,roughness:.42})
    const fuelScreenMat=new THREE.MeshStandardMaterial({color:'#172b30',emissive:'#173b42',emissiveIntensity:.45,roughness:.35})
    for(const dx of [-5,5]){
      const pump=new THREE.Mesh(new THREE.BoxGeometry(1.35,2.2,1.05),fuelPumpMat)
      pump.position.set(fuelCenter.x+dx,1.35,fuelCenter.z+1)
      group.add(pump)
      const screen=new THREE.Mesh(new THREE.BoxGeometry(.82,.48,.06),fuelScreenMat)
      screen.position.set(fuelCenter.x+dx,1.85,fuelCenter.z+1.56)
      group.add(screen)
      const hose=new THREE.Mesh(new THREE.TorusGeometry(.42,.055,8,16,Math.PI),darkTimber)
      hose.rotation.z=Math.PI/2
      hose.position.set(fuelCenter.x+dx+.72,1.1,fuelCenter.z+1.25)
      group.add(hose)
    }
    // Bunded diesel tanks set behind a low safety wall.
    const tankMat=new THREE.MeshStandardMaterial({color:'#66777a',metalness:.55,roughness:.38})
    const tankWall=new THREE.Mesh(new THREE.BoxGeometry(25,1.2,8),concrete)
    tankWall.position.set(fuelCenter.x, .6, fuelCenter.z-12)
    group.add(tankWall)
    for(const dx of [-7,0,7]){
      const tank=new THREE.Mesh(new THREE.CylinderGeometry(1.45,1.45,7,16),tankMat)
      tank.rotation.z=Math.PI/2
      tank.position.set(fuelCenter.x+dx,2.1,fuelCenter.z-12)
      tank.castShadow=true
      group.add(tank)
      const cap=new THREE.Mesh(new THREE.CylinderGeometry(.22,.22,.18,12),roofRed)
      cap.rotation.z=Math.PI/2
      cap.position.set(fuelCenter.x+dx+3.55,2.1,fuelCenter.z-12)
      group.add(cap)
    }
    const fuelSign=new THREE.Mesh(new THREE.BoxGeometry(8,2.2,.22),roofBlue)
    fuelSign.position.set(fuelCenter.x,6.8,fuelCenter.z+8)
    group.add(fuelSign)
    const safetyPost=new THREE.Mesh(new THREE.BoxGeometry(8,.16,.16),roofRed)
    safetyPost.position.set(fuelCenter.x,1.25,fuelCenter.z-6)
    group.add(safetyPost)

    // Cargo pier with a sheltered loading platform and mooring bollards.
    const cargoPierZ=2360
    const cargoLanding=new THREE.Mesh(new THREE.BoxGeometry(28,.5,22),concrete)
    cargoLanding.position.set(2370,.2,cargoPierZ)
    cargoLanding.receiveShadow=true
    group.add(cargoLanding)
    const cargoPier=new THREE.Mesh(new THREE.BoxGeometry(132,.5,12),timber)
    cargoPier.position.set(2448,.36,cargoPierZ)
    cargoPier.receiveShadow=true
    cargoPier.castShadow=true
    group.add(cargoPier)
    for(let x=2386;x<=2510;x+=3){
      const seam=new THREE.Mesh(new THREE.BoxGeometry(.05,.035,11.8),darkTimber)
      seam.position.set(x,.63,cargoPierZ)
      group.add(seam)
    }
    for(let x=2390;x<=2510;x+=12){
      for(const side of [-1,1]){
        const pile=new THREE.Mesh(new THREE.CylinderGeometry(.24,.3,4.8,9),darkTimber)
        pile.position.set(x,-1.65,cargoPierZ+side*4.5)
        group.add(pile)
      }
    }
    for(const x of [2390,2430,2470,2510]){
      const bollard=new THREE.Mesh(new THREE.CylinderGeometry(.2,.25,.9,10),darkTimber)
      bollard.position.set(x,.95,cargoPierZ-5.1)
      group.add(bollard)
    }
    const cargoShed=new THREE.Mesh(new THREE.BoxGeometry(18,4.8,9),wallMat)
    cargoShed.position.set(2380,2.9,cargoPierZ)
    cargoShed.castShadow=true
    group.add(cargoShed)
    const cargoShedRoof=new THREE.Mesh(new THREE.BoxGeometry(20,.3,11),roofBlue)
    cargoShedRoof.position.set(2380,5.45,cargoPierZ)
    group.add(cargoShedRoof)
    for(let i=0;i<5;i++){
      const cargoCrate=new THREE.Mesh(new THREE.BoxGeometry(2.4,1.8,2.2),crate)
      cargoCrate.position.set(2392+i*4,1.0,cargoPierZ+2)
      group.add(cargoCrate)
    }
    // Loading gantry on the outer section of the cargo pier.
    for(const x of [2470,2500]){
      const gantryLeg=new THREE.Mesh(new THREE.BoxGeometry(.4,6,.4),darkTimber)
      gantryLeg.position.set(x,3.35,cargoPierZ)
      group.add(gantryLeg)
    }
    const cargoBeam=new THREE.Mesh(new THREE.BoxGeometry(30,.42,.42),darkTimber)
    cargoBeam.position.set(2485,6.35,cargoPierZ)
    group.add(cargoBeam)
    const cargoHoist=new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,3.2,8),darkTimber)
    cargoHoist.position.set(2485,4.5,cargoPierZ)
    group.add(cargoHoist)
    const cargoHook=new THREE.Mesh(new THREE.TorusGeometry(.25,.06,8,12),darkTimber)
    cargoHook.position.set(2485,2.85,cargoPierZ)
    group.add(cargoHook)

    // Staff and visitor parking yard beside the coastal access road.
    const parkingCenter={x:2350,z:2100}
    const parkingYardSurface=new THREE.Mesh(new THREE.BoxGeometry(42,.18,48),asphalt)
    parkingYardSurface.position.set(parkingCenter.x,.09,parkingCenter.z)
    parkingYardSurface.receiveShadow=true
    group.add(parkingYardSurface)
    const parkingLineMat=new THREE.MeshStandardMaterial({color:'#e9e5d6',roughness:.8})
    for(let row=0;row<2;row++){
      for(let bay=0;bay<6;bay++){
        const line=new THREE.Mesh(new THREE.BoxGeometry(.12,.025,7.2),parkingLineMat)
        line.position.set(parkingCenter.x-15+bay*6, .2, parkingCenter.z-16+row*32)
        group.add(line)
      }
    }
    const parkingEnd=new THREE.Mesh(new THREE.BoxGeometry(36,.025,.12),parkingLineMat)
    parkingEnd.position.set(parkingCenter.x,.2,parkingCenter.z)
    group.add(parkingEnd)
    // Two parked local pickup trucks, kept clear of the marked drive aisle.
    for(const p of [{x:parkingCenter.x-13,z:parkingCenter.z-9},{x:parkingCenter.x+13,z:parkingCenter.z+9}]){
      const truck=new THREE.Group()
      const body=new THREE.Mesh(new THREE.BoxGeometry(2.2,.85,4.4),hulls[2])
      body.position.y=.85
      truck.add(body)
      const cabin=new THREE.Mesh(new THREE.BoxGeometry(2.05,1.0,2.0),windowMat)
      cabin.position.set(0,1.65,-.45)
      truck.add(cabin)
      const bed=new THREE.Mesh(new THREE.BoxGeometry(2.0,.3,1.7),darkTimber)
      bed.position.set(0,1.35,1.25)
      truck.add(bed)
      for(const wx of [-1.05,1.05]){
        for(const wz of [-1.35,1.35]){
          const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.42,.42,.24,12),darkTimber)
          wheel.rotation.z=Math.PI/2
          wheel.position.set(wx,.48,wz)
          truck.add(wheel)
        }
      }
      truck.position.set(p.x,.05,p.z)
      group.add(truck)
    }

    // Fishing Jerry seafood commercial street: three customer-facing shops and a shared promenade.
    const seafoodStreetCenter={x:1980,z:1690}
    const seafoodStreetPaving=new THREE.Mesh(new THREE.BoxGeometry(24,.18,470),sidewalk)
    seafoodStreetPaving.position.set(seafoodStreetCenter.x,.09,1690)
    seafoodStreetPaving.receiveShadow=true
    group.add(seafoodStreetPaving)
    const seafoodShopWall=new THREE.MeshStandardMaterial({color:'#d9c8a5',roughness:.9})
    const seafoodShopGlass=new THREE.MeshStandardMaterial({color:'#42666a',roughness:.28,metalness:.12})
    const seafoodShopTrim=new THREE.MeshStandardMaterial({color:'#684936',roughness:.88})
    const seafoodShopRoof=[roofRed,roofBlue,new THREE.MeshStandardMaterial({color:'#b18a45',roughness:.84})]
    const seafoodShopNames=['SEAFOOD MARKET','DRIED FISH & SNACKS','LOCAL FISH KITCHEN']
    const seafoodShopZ=[1500,1690,1880]
    seafoodShopZ.forEach((shopZ,index)=>{
      const shopX=1980
      const shopBase=new THREE.Mesh(new THREE.BoxGeometry(16,.28,17),concrete)
      shopBase.position.set(shopX,.14,shopZ)
      shopBase.receiveShadow=true
      group.add(shopBase)
      const shopBody=new THREE.Mesh(new THREE.BoxGeometry(14,5.2,14),seafoodShopWall)
      shopBody.position.set(shopX,2.9,shopZ)
      shopBody.castShadow=true
      shopBody.receiveShadow=true
      group.add(shopBody)
      const shopRoofMesh=new THREE.Mesh(new THREE.BoxGeometry(15.5,.42,15.5),seafoodShopRoof[index])
      shopRoofMesh.position.set(shopX,5.65,shopZ)
      shopRoofMesh.castShadow=true
      group.add(shopRoofMesh)
      const shopFrontGlass=new THREE.Mesh(new THREE.BoxGeometry(9.5,2.7,.16),seafoodShopGlass)
      shopFrontGlass.position.set(shopX-1,2.15,shopZ+7.08)
      group.add(shopFrontGlass)
      const shopDoorMesh=new THREE.Mesh(new THREE.BoxGeometry(1.5,2.8,.2),seafoodShopTrim)
      shopDoorMesh.position.set(shopX+5.3,1.65,shopZ+7.1)
      group.add(shopDoorMesh)
      const shopAwning=new THREE.Mesh(new THREE.BoxGeometry(15,.22,3.2),seafoodShopRoof[index])
      shopAwning.position.set(shopX,4.0,shopZ+8.2)
      group.add(shopAwning)
      for(const postSide of [-1,1]){
        const awningSupport=new THREE.Mesh(new THREE.BoxGeometry(.18,2.6,.18),seafoodShopTrim)
        awningSupport.position.set(shopX+postSide*6.8,2.65,shopZ+8.5)
        group.add(awningSupport)
      }
      const shopSign=new THREE.Mesh(new THREE.BoxGeometry(10,1.15,.28),seafoodShopTrim)
      shopSign.position.set(shopX,4.75,shopZ+7.18)
      group.add(shopSign)
      const displayCounter=new THREE.Mesh(new THREE.BoxGeometry(8,.95,1.6),darkTimber)
      displayCounter.position.set(shopX, .78,shopZ+9.8)
      group.add(displayCounter)
      for(let bin=0;bin<3;bin++){
        const displayBin=new THREE.Mesh(new THREE.BoxGeometry(1.8,.42,1.25),bin%2===0?iceMat:crate)
        displayBin.position.set(shopX-2.5+bin*2.5,1.45,shopZ+9.75)
        group.add(displayBin)
      }
      for(let stack=0;stack<2;stack++){
        const crateStack=new THREE.Mesh(new THREE.BoxGeometry(1.25,1.1,1.2),crate)
        crateStack.position.set(shopX-5.2+stack*10.4,.72,shopZ-5.2)
        group.add(crateStack)
      }
      const warmShopLight=new THREE.Mesh(new THREE.BoxGeometry(5,.16,.24),new THREE.MeshStandardMaterial({color:'#ffe3a3',emissive:'#ffb84a',emissiveIntensity:.75}))
      warmShopLight.position.set(shopX,3.65,shopZ+7.3)
      group.add(warmShopLight)
    })
    // Small pedestrian crossing pads and street furniture connect the shop fronts.
    const seafoodStreetBenchMat=new THREE.MeshStandardMaterial({color:'#76553b',roughness:.9})
    for(const z of [1595,1785]){
      const crossing=new THREE.Mesh(new THREE.BoxGeometry(16,.06,4),new THREE.MeshStandardMaterial({color:'#eee7d5',roughness:.9}))
      crossing.position.set(1980,.2,z)
      group.add(crossing)
      const benchSeat=new THREE.Mesh(new THREE.BoxGeometry(3,.18,.65),seafoodStreetBenchMat)
      benchSeat.position.set(1980,.72,z+8)
      group.add(benchSeat)
      for(const dx of [-1.2,1.2]){
        const benchLeg=new THREE.Mesh(new THREE.BoxGeometry(.16,.65,.16),darkTimber)
        benchLeg.position.set(1980+dx,.38,z+8)
        group.add(benchLeg)
      }
    }

    // Seafood processing and packing cooperative: wash, grade, chill and dispatch.
    const processingCenter={x:2040,z:2140}
    const processingPad=new THREE.Mesh(new THREE.BoxGeometry(42,.24,34),concrete)
    processingPad.position.set(processingCenter.x,.12,processingCenter.z)
    processingPad.receiveShadow=true
    group.add(processingPad)
    const processingWalls=new THREE.Mesh(new THREE.BoxGeometry(30,6.8,22),wallMat)
    processingWalls.position.set(processingCenter.x,3.5,processingCenter.z)
    processingWalls.castShadow=true
    processingWalls.receiveShadow=true
    group.add(processingWalls)
    const processingRoof=new THREE.Mesh(new THREE.BoxGeometry(32,.42,24),gearRoof)
    processingRoof.position.set(processingCenter.x,7.05,processingCenter.z)
    processingRoof.castShadow=true
    group.add(processingRoof)
    const processingDoor=new THREE.Mesh(new THREE.BoxGeometry(7,4.6,.2),gearDoor)
    processingDoor.position.set(processingCenter.x-8,2.4,processingCenter.z+11.15)
    group.add(processingDoor)
    const processingCanopy=new THREE.Mesh(new THREE.BoxGeometry(18,.22,6),roofBlue)
    processingCanopy.position.set(processingCenter.x+7,5.3,processingCenter.z+14)
    group.add(processingCanopy)
    for(const dx of [-1,1]){
      const dockPost=new THREE.Mesh(new THREE.BoxGeometry(.28,5,.28),darkTimber)
      dockPost.position.set(processingCenter.x+7+dx*8,2.5,processingCenter.z+14)
      group.add(dockPost)
    }
    // Visible stainless wash tanks and grading conveyor.
    const stainless=new THREE.MeshStandardMaterial({color:'#aebdc0',metalness:.72,roughness:.3})
    for(let tank=0;tank<3;tank++){
      const washTank=new THREE.Mesh(new THREE.CylinderGeometry(1.35,1.35,1.15,16),stainless)
      washTank.position.set(processingCenter.x-10+tank*8,1.0,processingCenter.z-4)
      group.add(washTank)
      const tankRim=new THREE.Mesh(new THREE.TorusGeometry(1.28,.08,8,20),gearGlass)
      tankRim.rotation.x=Math.PI/2
      tankRim.position.set(processingCenter.x-10+tank*8,1.6,processingCenter.z-4)
      group.add(tankRim)
    }
    const gradingBelt=new THREE.Mesh(new THREE.BoxGeometry(13,.42,2.4),darkTimber)
    gradingBelt.position.set(processingCenter.x,1.35,processingCenter.z+2)
    group.add(gradingBelt)
    for(let roller=0;roller<9;roller++){
      const beltRoller=new THREE.Mesh(new THREE.CylinderGeometry(.16,.16,2.3,10),stainless)
      beltRoller.rotation.x=Math.PI/2
      beltRoller.position.set(processingCenter.x-5.8+roller*1.45,1.62,processingCenter.z+2)
      group.add(beltRoller)
    }
    // Insulated dispatch crates, pallet stacks and refrigerated loading units.
    for(let stack=0;stack<3;stack++){
      const pallet=new THREE.Mesh(new THREE.BoxGeometry(2.5,.18,2.2),darkTimber)
      pallet.position.set(processingCenter.x+11,.35,processingCenter.z-7+stack*5)
      group.add(pallet)
      for(let level=0;level<2;level++){
        const packCrate=new THREE.Mesh(new THREE.BoxGeometry(2.15,1.25,1.9),iceMat)
        packCrate.position.set(processingCenter.x+11,1.05+level*1.28,processingCenter.z-7+stack*5)
        group.add(packCrate)
      }
    }
    for(let unit=0;unit<2;unit++){
      const chiller=new THREE.Mesh(new THREE.BoxGeometry(4.2,2.6,2.2),gearGlass)
      chiller.position.set(processingCenter.x-10+unit*8,1.55,processingCenter.z-10.2)
      group.add(chiller)
      const vent=new THREE.Mesh(new THREE.CylinderGeometry(.62,.62,.12,14),darkTimber)
      vent.rotation.x=Math.PI/2
      vent.position.set(processingCenter.x-10+unit*8,1.6,processingCenter.z-11.35)
      group.add(vent)
    }
    // A marked service apron links the packing floor to the dispatch side.
    const processingApron=new THREE.Mesh(new THREE.BoxGeometry(46,.16,10),asphalt)
    processingApron.position.set(processingCenter.x+1,.08,processingCenter.z+24)
    processingApron.receiveShadow=true
    group.add(processingApron)
    const processingMarkMat=new THREE.MeshStandardMaterial({color:'#eee8d8',roughness:.8})
    for(let bay=0;bay<4;bay++){
      const dispatchLine=new THREE.Mesh(new THREE.BoxGeometry(.14,.025,8),processingMarkMat)
      dispatchLine.position.set(processingCenter.x-20+bay*13,.18,processingCenter.z+24)
      group.add(dispatchLine)
    }
    const dispatchTruck=new THREE.Group()
    const dispatchBody=new THREE.Mesh(new THREE.BoxGeometry(2.5,1.0,5.4),hulls[1])
    dispatchBody.position.y=.95
    dispatchTruck.add(dispatchBody)
    const dispatchBox=new THREE.Mesh(new THREE.BoxGeometry(2.35,1.8,2.8),iceMat)
    dispatchBox.position.set(0,2.25,-.55)
    dispatchTruck.add(dispatchBox)
    const dispatchCab=new THREE.Mesh(new THREE.BoxGeometry(2.25,1.35,1.55),windowMat)
    dispatchCab.position.set(0,2.0,1.75)
    dispatchTruck.add(dispatchCab)
    for(const wx of [-1.18,1.18]){
      for(const wz of [-1.7,1.7]){
        const dispatchWheel=new THREE.Mesh(new THREE.CylinderGeometry(.42,.42,.22,12),darkTimber)
        dispatchWheel.rotation.z=Math.PI/2
        dispatchWheel.position.set(wx,.48,wz)
        dispatchTruck.add(dispatchWheel)
      }
    }
    dispatchTruck.position.set(processingCenter.x+16,.05,processingCenter.z+24)
    group.add(dispatchTruck)

    // Wholesale fish auction hall with covered sorting floor and insulated auction tables.
    const wholesaleHallCenter={x:2460,z:1710}
    const wholesaleApron=new THREE.Mesh(new THREE.BoxGeometry(34,.22,28),concrete)
    wholesaleApron.position.set(wholesaleHallCenter.x,.11,wholesaleHallCenter.z)
    wholesaleApron.receiveShadow=true
    group.add(wholesaleApron)
    const wholesaleWalls=new THREE.Mesh(new THREE.BoxGeometry(26,5.8,18),wallMat)
    wholesaleWalls.position.set(wholesaleHallCenter.x,3.05,wholesaleHallCenter.z)
    wholesaleWalls.castShadow=true
    wholesaleWalls.receiveShadow=true
    group.add(wholesaleWalls)
    const wholesaleRoof=new THREE.Mesh(new THREE.BoxGeometry(29,.48,21),roofBlue)
    wholesaleRoof.position.set(wholesaleHallCenter.x,6.15,wholesaleHallCenter.z)
    wholesaleRoof.castShadow=true
    group.add(wholesaleRoof)
    const wholesaleFront=new THREE.Mesh(new THREE.BoxGeometry(18,3.6,.18),windowMat)
    wholesaleFront.position.set(wholesaleHallCenter.x,2.25,wholesaleHallCenter.z+9.12)
    group.add(wholesaleFront)
    const wholesaleSign=new THREE.Mesh(new THREE.BoxGeometry(13,1.5,.3),darkTimber)
    wholesaleSign.position.set(wholesaleHallCenter.x,5.1,wholesaleHallCenter.z+9.35)
    group.add(wholesaleSign)
    // Sorting tables and auction scales beneath the roof.
    for(let row=0;row<2;row++){
      for(let bay=0;bay<3;bay++){
        const table=new THREE.Mesh(new THREE.BoxGeometry(6.2,.42,3.1),darkTimber)
        table.position.set(wholesaleHallCenter.x-7+bay*7,.95,wholesaleHallCenter.z-4+row*7)
        group.add(table)
        const iceBed=new THREE.Mesh(new THREE.BoxGeometry(5.5,.18,2.5),iceMat)
        iceBed.position.set(wholesaleHallCenter.x-7+bay*7,1.25,wholesaleHallCenter.z-4+row*7)
        group.add(iceBed)
        for(let fish=0;fish<4;fish++){
          const fishShape=new THREE.Mesh(new THREE.SphereGeometry(.22,8,6),fish%2===0?roofRed:gearGlass)
          fishShape.scale.set(1.9,.55,.65)
          fishShape.position.set(wholesaleHallCenter.x-9+bay*7+fish*1.1,1.43,wholesaleHallCenter.z-4+row*7)
          group.add(fishShape)
        }
      }
    }
    for(let i=0;i<4;i++){
      const digitalScale=new THREE.Mesh(new THREE.BoxGeometry(1.1,.65,.85),gearDoor)
      digitalScale.position.set(wholesaleHallCenter.x-10+i*6.6,1.45,wholesaleHallCenter.z+10)
      group.add(digitalScale)
      const scaleDisplay=new THREE.Mesh(new THREE.BoxGeometry(.72,.28,.08),fuelScreenMat)
      scaleDisplay.position.set(wholesaleHallCenter.x-10+i*6.6,1.85,wholesaleHallCenter.z+10.4)
      group.add(scaleDisplay)
    }
    // Pallet staging lane, hand carts and marked loading bays outside the auction hall.
    const wholesaleLoadingLane=new THREE.Mesh(new THREE.BoxGeometry(48,.16,12),asphalt)
    wholesaleLoadingLane.position.set(wholesaleHallCenter.x-5,.08,wholesaleHallCenter.z+25)
    wholesaleLoadingLane.receiveShadow=true
    group.add(wholesaleLoadingLane)
    const bayPaint=new THREE.MeshStandardMaterial({color:'#e8e1cf',roughness:.82})
    for(let bay=0;bay<5;bay++){
      const bayLine=new THREE.Mesh(new THREE.BoxGeometry(.14,.025,10),bayPaint)
      bayLine.position.set(wholesaleHallCenter.x-25+bay*10,.18,wholesaleHallCenter.z+25)
      group.add(bayLine)
    }
    for(let cart=0;cart<3;cart++){
      const trolley=new THREE.Group()
      const trolleyBase=new THREE.Mesh(new THREE.BoxGeometry(1.7,.18,2.2),darkTimber)
      trolleyBase.position.y=.65
      trolley.add(trolleyBase)
      for(const side of [-1,1]){
        const handle=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,1.1,7),darkTimber)
        handle.position.set(side*.72,1.15,-.8)
        trolley.add(handle)
        const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.2,.2,.12,10),darkTimber)
        wheel.rotation.z=Math.PI/2
        wheel.position.set(side*.82,.35,.7)
        trolley.add(wheel)
      }
      const fishCrate=new THREE.Mesh(new THREE.BoxGeometry(1.45,.75,1.8),crate)
      fishCrate.position.set(0,1.1,0)
      trolley.add(fishCrate)
      trolley.position.set(wholesaleHallCenter.x-15+cart*14,.05,wholesaleHallCenter.z+23)
      group.add(trolley)
    }

    // Coastal public promenade and a shaded sea-view pavilion.
    const promenadeCenter={x:2480,z:1250}
    const promenadeWalk=new THREE.Mesh(new THREE.BoxGeometry(34,.18,118),concrete)
    promenadeWalk.position.set(promenadeCenter.x,.09,promenadeCenter.z)
    promenadeWalk.receiveShadow=true
    group.add(promenadeWalk)
    const promenadeEdgeMat=new THREE.MeshStandardMaterial({color:'#d4c8ae',roughness:.9})
    for(const edgeSide of [-1,1]){
      const promenadeCurb=new THREE.Mesh(new THREE.BoxGeometry(.42,.32,118),promenadeEdgeMat)
      promenadeCurb.position.set(promenadeCenter.x+edgeSide*16.8,.18,promenadeCenter.z)
      group.add(promenadeCurb)
    }
    // A raised timber viewing deck sits beside, not across, the pedestrian route.
    const seaViewDeck=new THREE.Mesh(new THREE.BoxGeometry(22,.32,18),darkTimber)
    seaViewDeck.position.set(promenadeCenter.x-3,.22,promenadeCenter.z+52)
    seaViewDeck.receiveShadow=true
    group.add(seaViewDeck)
    for(let plank=0;plank<12;plank++){
      const deckSeam=new THREE.Mesh(new THREE.BoxGeometry(.055,.025,17.4),timber)
      deckSeam.position.set(promenadeCenter.x-13+plank*1.8,.395,promenadeCenter.z+52)
      group.add(deckSeam)
    }
    // Four benches and paired low bollard lights make the promenade readable at night.
    for(let benchIndex=0;benchIndex<4;benchIndex++){
      const benchGroup=new THREE.Group()
      const benchSeat=new THREE.Mesh(new THREE.BoxGeometry(2.8,.18,.62),timber)
      benchSeat.position.y=.72
      benchGroup.add(benchSeat)
      const benchBack=new THREE.Mesh(new THREE.BoxGeometry(2.8,.72,.16),darkTimber)
      benchBack.position.set(0,1.08,-.24)
      benchGroup.add(benchBack)
      for(const legSide of [-1,1]){
        const benchLeg=new THREE.Mesh(new THREE.BoxGeometry(.16,.7,.5),darkTimber)
        benchLeg.position.set(legSide*1.12,.35,0)
        benchGroup.add(benchLeg)
      }
      benchGroup.position.set(promenadeCenter.x+9,.02,promenadeCenter.z-42+benchIndex*27)
      group.add(benchGroup)
    }
    for(let lightIndex=0;lightIndex<6;lightIndex++){
      const bollard=new THREE.Mesh(new THREE.CylinderGeometry(.16,.2,1.05,10),darkTimber)
      bollard.position.set(promenadeCenter.x-13,.55,promenadeCenter.z-48+lightIndex*19)
      group.add(bollard)
      const bollardLens=new THREE.Mesh(new THREE.CylinderGeometry(.13,.13,.12,10),fuelScreenMat)
      bollardLens.position.set(promenadeCenter.x-13,1.08,promenadeCenter.z-48+lightIndex*19)
      group.add(bollardLens)
    }
    // Open-sided shade pavilion with a timber frame and a weathered tiled roof.
    const pavilionCenter={x:promenadeCenter.x+4,z:promenadeCenter.z-12}
    const pavilionDeck=new THREE.Mesh(new THREE.BoxGeometry(17,.3,13),darkTimber)
    pavilionDeck.position.set(pavilionCenter.x,.2,pavilionCenter.z)
    pavilionDeck.receiveShadow=true
    group.add(pavilionDeck)
    for(const postX of [-7.5,7.5]){
      for(const postZ of [-5.5,5.5]){
        const pavilionPost=new THREE.Mesh(new THREE.BoxGeometry(.42,4.2,.42),timber)
        pavilionPost.position.set(pavilionCenter.x+postX,2.35,pavilionCenter.z+postZ)
        pavilionPost.castShadow=true
        group.add(pavilionPost)
      }
    }
    const pavilionBeamX=new THREE.Mesh(new THREE.BoxGeometry(16,.38,.48),darkTimber)
    pavilionBeamX.position.set(pavilionCenter.x,4.35,pavilionCenter.z-5.5)
    group.add(pavilionBeamX)
    const pavilionBeamZ=new THREE.Mesh(new THREE.BoxGeometry(.48,.38,12),darkTimber)
    pavilionBeamZ.position.set(pavilionCenter.x-7.5,4.35,pavilionCenter.z)
    group.add(pavilionBeamZ)
    const pavilionRoof=new THREE.Mesh(new THREE.BoxGeometry(19,.42,15),roofBlue)
    pavilionRoof.position.set(pavilionCenter.x,4.75,pavilionCenter.z)
    pavilionRoof.castShadow=true
    group.add(pavilionRoof)
    for(let planterIndex=0;planterIndex<3;planterIndex++){
      const promenadePlanter=new THREE.Mesh(new THREE.BoxGeometry(2.8,.62,2.8),concrete)
      promenadePlanter.position.set(promenadeCenter.x+12,.32,promenadeCenter.z-30+planterIndex*29)
      group.add(promenadePlanter)
      const planterPlant=new THREE.Mesh(new THREE.SphereGeometry(1.05,10,7),leafMat)
      planterPlant.scale.set(1.2,.8,1.2)
      planterPlant.position.set(promenadeCenter.x+12,1.25,promenadeCenter.z-30+planterIndex*29)
      group.add(planterPlant)
    }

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
    harbor.position.x=-40
    return group
  },[])
  return <primitive object={harbor}/>
}
