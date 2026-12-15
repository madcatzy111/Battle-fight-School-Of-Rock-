import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { PBRMaterial } from './assets/PBRMaterial'
import { PBR_TEXTURES } from './assets/assetManifest'

/** Deep canal cross-section with concrete sloped banks, submerged bed and animated reflective water. */
export function Canal({ length=1800, width=22, depth=5.5, position=[0,0,0] as [number,number,number] }: {
  length?:number; width?:number; depth?:number; position?:[number,number,number]
}) {
  const waterMaterial = useMemo(() => new THREE.ShaderMaterial({
    uniforms: { uTime:{value:0}, uColor:{value:new THREE.Color('#167f91')} },
    vertexShader: `varying vec3 vWorld; varying vec2 vUv;
      void main(){vec4 w=modelMatrix*vec4(position,1.0);vWorld=w.xyz;vUv=uv;
      gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform float uTime; uniform vec3 uColor; varying vec3 vWorld; varying vec2 vUv;
      void main(){
        float waveA=sin(vWorld.x*.16+uTime*1.15)*.035;
        float waveB=cos(vWorld.z*.12-uTime*.82)*.028;
        float ripple=sin((vWorld.x+vWorld.z)*.24+uTime*1.65)*.022;
        float detail=sin(vWorld.x*.72+vWorld.z*.55+uTime*2.1)*.009;
        vec3 deep=mix(uColor,vec3(.018,.105,.14),.38);
        float fresnel=pow(1.0-max(0.0,abs(normalize(cameraPosition-vWorld).y)),3.0);
        float glint=pow(max(0.0,sin(vWorld.x*.19+vWorld.z*.13+uTime*1.3)),22.0)*.24;
        float edge=min(vUv.x,1.0-vUv.x);
        float foam=(1.0-smoothstep(.015,.075,edge))*.16;
        vec3 color=deep+vec3(waveA+waveB+ripple+detail+glint+fresnel*.07+foam*.65);
        gl_FragColor=vec4(color,.97);
      }`,
    transparent:true, depthWrite:false, side:THREE.DoubleSide
  }),[])
  useFrame((_,delta)=>{waterMaterial.uniforms.uTime.value += Math.min(delta,.05)})

  const canalGuardrails = useMemo(() => {
    const group = new THREE.Group()
    const metal = new THREE.MeshStandardMaterial({color:'#46565a',metalness:.72,roughness:.34})
    const postSpacing = 4
    const postCount = Math.ceil(length/postSpacing)-2
    const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(.13,1.05,.13),metal,Math.max(0,postCount*2))
    const topRails = new THREE.InstancedMesh(new THREE.BoxGeometry(.13,.13,length),metal,2)
    const midRails = new THREE.InstancedMesh(new THREE.BoxGeometry(.10,.10,length),metal,2)
    const matrix = new THREE.Matrix4()
    let postIndex = 0
    for(const side of [-1,1]){
      const railX = side*(width/2+4.25)
      for(let z=-length/2+postSpacing;z<length/2-postSpacing;z+=postSpacing){
        matrix.makeTranslation(railX,.98,z)
        posts.setMatrixAt(postIndex++,matrix)
      }
      matrix.makeTranslation(railX,1.38,0)
      topRails.setMatrixAt(side===-1?0:1,matrix)
      matrix.makeTranslation(railX,.88,0)
      midRails.setMatrixAt(side===-1?0:1,matrix)
    }
    posts.instanceMatrix.needsUpdate=true
    topRails.instanceMatrix.needsUpdate=true
    midRails.instanceMatrix.needsUpdate=true
    posts.castShadow=true
    group.add(posts,topRails,midRails)
    return group
  },[length,width])

  // Raised road crossings connect both canal banks at regular city-grid intervals.
  const canalBridges = useMemo(() => {
    const group = new THREE.Group()
    const deckMaterial = new THREE.MeshStandardMaterial({color:'#777b78',roughness:.88})
    const railMaterial = new THREE.MeshStandardMaterial({color:'#46565a',metalness:.68,roughness:.38})
    const positions = [-2048,-1024,0,1024,2048]
    for(const z of positions){
      const deck = new THREE.Mesh(new THREE.BoxGeometry(width+14,.42,10),deckMaterial)
      deck.position.set(0,.34,z)
      deck.receiveShadow=true
      deck.castShadow=true
      group.add(deck)
      for(const side of [-1,1]){
        const rail = new THREE.Mesh(new THREE.BoxGeometry(width+14,.12,.12),railMaterial)
        rail.position.set(0,1.02,z+side*4.55)
        rail.castShadow=true
        group.add(rail)
        for(let x=-(width+12)/2;x<=(width+12)/2;x+=3){
          const post = new THREE.Mesh(new THREE.BoxGeometry(.12,.78,.12),railMaterial)
          post.position.set(x,.78,z+side*4.55)
          post.castShadow=true
          group.add(post)
        }
      }
    }
    return group
  },[width])

  // Short timber access walks connect each landing pier to the riverside footpath.
  const canalAccessWalks = useMemo(() => {
    const group = new THREE.Group()
    const timber = new THREE.MeshStandardMaterial({color:'#806044',roughness:.88})
    const supports = new THREE.MeshStandardMaterial({color:'#59432f',roughness:.94})
    const stations = [-1536,-512,512,1536]
    for(let i=0;i<stations.length;i++){
      const side=i%2===0?-1:1
      const walk=new THREE.Mesh(new THREE.BoxGeometry(17,.32,3.8),timber)
      walk.position.set(side*22,.16,stations[i])
      walk.receiveShadow=true
      walk.castShadow=true
      group.add(walk)
      for(let x=side*15;x!==side*31;x+=side*4){
        const support=new THREE.Mesh(new THREE.BoxGeometry(.24,.65,.24),supports)
        support.position.set(x,-.12,stations[i]-1.45)
        group.add(support)
        const other=support.clone()
        other.position.z=stations[i]+1.45
        group.add(other)
      }
      for(let plank=-1;plank<=1;plank++){
        const seam=new THREE.Mesh(new THREE.BoxGeometry(16.8,.035,.045),supports)
        seam.position.set(side*22,.335,stations[i]+plank*1.15)
        group.add(seam)
      }
    }
    return group
  },[])

  // Small Thai long-tail boats moored beside the landing piers.
  const canalBoats = useMemo(() => {
    const group = new THREE.Group()
    const hullMaterials = [
      new THREE.MeshStandardMaterial({color:'#8b3e2f',roughness:.72}),
      new THREE.MeshStandardMaterial({color:'#315b68',roughness:.7}),
      new THREE.MeshStandardMaterial({color:'#c18b35',roughness:.74}),
      new THREE.MeshStandardMaterial({color:'#496344',roughness:.78})
    ]
    const wood = new THREE.MeshStandardMaterial({color:'#a17b4f',roughness:.86})
    const dark = new THREE.MeshStandardMaterial({color:'#343b3b',metalness:.5,roughness:.55})
    const stations = [-1536,-512,512,1536]
    stations.forEach((z,index)=>{
      const side=index%2===0?-1:1
      const boat=new THREE.Group()
      const hull=new THREE.Mesh(new THREE.BoxGeometry(1.35,.42,5.8),hullMaterials[index])
      hull.position.y=-.58
      hull.castShadow=true
      hull.receiveShadow=true
      boat.add(hull)
      const bow=new THREE.Mesh(new THREE.ConeGeometry(.68,1.25,4),hullMaterials[index])
      bow.rotation.x=Math.PI/2
      bow.rotation.z=Math.PI/4
      bow.position.set(0,-.57,3.1)
      bow.castShadow=true
      boat.add(bow)
      const gunwale=new THREE.Mesh(new THREE.BoxGeometry(1.52,.12,5.45),wood)
      gunwale.position.y=-.32
      boat.add(gunwale)
      for(const seatZ of [-1.45,.15,1.55]){
        const seat=new THREE.Mesh(new THREE.BoxGeometry(1.12,.13,.24),wood)
        seat.position.set(0,-.08,seatZ)
        boat.add(seat)
      }
      const engine=new THREE.Mesh(new THREE.BoxGeometry(.32,.35,.5),dark)
      engine.position.set(0,-.03,-2.75)
      boat.add(engine)
      const longTail=new THREE.Mesh(new THREE.CylinderGeometry(.045,.065,2.5,8),dark)
      longTail.rotation.x=Math.PI/2
      longTail.position.set(0,-.02,-3.85)
      boat.add(longTail)
      const propeller=new THREE.Mesh(new THREE.BoxGeometry(.42,.07,.12),dark)
      propeller.position.set(0,-.22,-5.05)
      boat.add(propeller)
      boat.position.set(side*5.2,0,z+side*1.5)
      boat.rotation.y=side===-1?.035:-.035
      group.add(boat)
    })
    return group
  },[])

  // Timber landing piers alternate along both banks, away from road bridge spans.
  const canalDocks = useMemo(() => {
    const group = new THREE.Group()
    const wood = new THREE.MeshStandardMaterial({color:'#806044',roughness:.86})
    const darkWood = new THREE.MeshStandardMaterial({color:'#59432f',roughness:.92})
    const metal = new THREE.MeshStandardMaterial({color:'#46565a',metalness:.62,roughness:.42})
    const stations = [-1536,-512,512,1536]
    for(let i=0;i<stations.length;i++){
      for(const side of (i%2===0?[-1]:[1])){
        const x=side*8.5,z=stations[i]
        const deck=new THREE.Mesh(new THREE.BoxGeometry(13,.5,9),wood)
        deck.position.set(x,.18,z)
        deck.receiveShadow=true
        deck.castShadow=true
        group.add(deck)
        for(let plank=-4;plank<=4;plank++){
          const seam=new THREE.Mesh(new THREE.BoxGeometry(12.8,.035,.055),darkWood)
          seam.position.set(x,.445,z+plank)
          group.add(seam)
        }
        for(const postX of [-4.7,4.7]){
          for(const postZ of [-3.1,3.1]){
            const pile=new THREE.Mesh(new THREE.CylinderGeometry(.16,.2,depth+1.1,8),darkWood)
            pile.position.set(x+postX,-depth/2-.25,z+postZ)
            pile.castShadow=true
            group.add(pile)
          }
        }
        for(const bollardZ of [-3.5,3.5]){
          const bollard=new THREE.Mesh(new THREE.CylinderGeometry(.13,.16,.65,8),metal)
          bollard.position.set(x-side*5.4,.72,z+bollardZ)
          group.add(bollard)
        }
        const signPost=new THREE.Mesh(new THREE.BoxGeometry(.12,1.65,.12),darkWood)
        signPost.position.set(x-side*5.2,1.05,z-3.5)
        group.add(signPost)
        const sign=new THREE.Mesh(new THREE.BoxGeometry(.95,.48,.08),wood)
        sign.position.set(x-side*5.2,1.72,z-3.5)
        group.add(sign)
      }
    }
    return group
  },[depth])

  const canalLadders = useMemo(() => {
    const group = new THREE.Group()
    const ladderMaterial = new THREE.MeshStandardMaterial({color:'#d5d0bd',roughness:.78,metalness:.12})
    const stations:number[] = []
    for(let z=-length/2+120;z<length/2-80;z+=400) stations.push(z)
    const railCount=stations.length*4
    const rungCount=stations.length*10
    const rails=new THREE.InstancedMesh(new THREE.BoxGeometry(.11,4.7,.11),ladderMaterial,railCount)
    const rungs=new THREE.InstancedMesh(new THREE.BoxGeometry(1.35,.09,.09),ladderMaterial,rungCount)
    const matrix=new THREE.Matrix4()
    let railIndex=0,rungIndex=0
    for(const side of [-1,1]){
      const x=side*(width/2-.35)
      for(const z of stations){
        // Two vertical rails sit across the canal-width axis at each ladder station.
        for(const railSide of [-1,1]){
          matrix.makeTranslation(x+railSide*.62,-depth/2,z)
          rails.setMatrixAt(railIndex++,matrix)
        }
        // Rungs span between rails (X axis), with evenly spaced vertical steps.
        for(let rung=0;rung<5;rung++){
          matrix.makeTranslation(x,-.62-rung*(depth-.8)/4,z)
          rungs.setMatrixAt(rungIndex++,matrix)
        }
      }
    }
    rails.instanceMatrix.needsUpdate=true
    rungs.instanceMatrix.needsUpdate=true
    rails.castShadow=true
    rungs.castShadow=true
    group.add(rails,rungs)
    return group
  },[depth,length,width])
  return <group position={position}>
    <mesh position={[0,-depth-.2,0]} receiveShadow>
      <boxGeometry args={[width+10,.5,length]}/><meshStandardMaterial color="#454b49" roughness={.96}/>
    </mesh>
    {[-1,1].map(side=><group key={side} position={[side*(width/2+2),-depth/2,0]}>
      <mesh rotation={[0,0,side*.28]} castShadow receiveShadow>
        <boxGeometry args={[5,depth+1,length]}/><PBRMaterial maps={PBR_TEXTURES.canalConcrete} color="#858780" repeat={[2,32]} roughness={.9}/>
      </mesh>
      <mesh position={[side*1.1,depth/2+.1,0]} castShadow>
        <boxGeometry args={[2.8,.65,length]}/><PBRMaterial maps={PBR_TEXTURES.canalConcrete} color="#b9b5a8" repeat={[2,32]} roughness={.85}/>
      </mesh>
      <mesh position={[side*2.8,-depth/2,0]}>
        <boxGeometry args={[.18,.35,length]}/><meshStandardMaterial color="#303b3c" metalness={.25} roughness={.65}/>
      </mesh>
    </group>)}
    <mesh position={[0,-.55,0]} rotation={[-Math.PI/2,0,0]}>
      <planeGeometry args={[width,length]}/><primitive object={waterMaterial} attach="material"/>
    </mesh>
    <mesh position={[0,-depth+.08,0]} receiveShadow>
      <boxGeometry args={[width-1,.16,length]}/><meshStandardMaterial color="#353d37" roughness={1}/>
    </mesh>
    <primitive object={canalBridges}/>
    <primitive object={canalBoats}/>
    <primitive object={canalAccessWalks}/>
    <primitive object={canalDocks}/>
    <primitive object={canalGuardrails}/>
    <primitive object={canalLadders}/>
  </group>
}
