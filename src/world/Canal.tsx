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
    vertexShader: `varying vec3 vWorld; void main(){vec4 w=modelMatrix*vec4(position,1.0);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform float uTime; uniform vec3 uColor; varying vec3 vWorld;
      void main(){float a=sin(vWorld.x*.12+uTime*1.1)*.035;float b=cos(vWorld.z*.17-uTime*.8)*.03;
      float ripple=sin((vWorld.x+vWorld.z)*.22+uTime*1.7)*.025;
      vec3 deep=mix(uColor,vec3(.025,.20,.25),.30);float shine=pow(max(0.0,sin(vWorld.x*.16+vWorld.z*.11+uTime)),18.0)*.22;
      gl_FragColor=vec4(deep+vec3(a+b+ripple+shine),.96);}`,
    transparent:true, depthWrite:false
  }),[])
  useFrame((_,delta)=>{waterMaterial.uniforms.uTime.value += delta})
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
  </group>
}
