import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { CharacterSummary } from './characterService';
import {
  getCharacterAppearance, saveCharacterAppearance,
  type CharacterAppearance,
} from './characterService';

type Props = { character: CharacterSummary; onBack: () => void; onSaved: () => void; onEnter: (appearance: CharacterAppearance) => void };
const SKIN = [
  { value: '#f2c9a5', label: 'ผิวขาว' }, { value: '#d9a078', label: 'ผิวสองสี' },
  { value: '#b97850', label: 'ผิวน้ำผึ้ง' }, { value: '#8c563d', label: 'ผิวเข้ม' },
  { value: '#f5dfc5', label: 'ผิวขาวอมชมพู' },
];
const COLORS = [
  { value: '#263b66', label: 'น้ำเงินช่าง' }, { value: '#a52c35', label: 'แดงเลือดหมู' },
  { value: '#222831', label: 'ดำ' }, { value: '#e0b12c', label: 'เหลือง' },
  { value: '#f0f0f0', label: 'ขาว' }, { value: '#2b6b4b', label: 'เขียว' },
  { value: '#7b4d9e', label: 'ม่วง' },
];

function buildAvatar(appearance: CharacterAppearance): THREE.Group {
  const root = new THREE.Group();
  const mat = (color: string, roughness = 0.82) => new THREE.MeshStandardMaterial({ color, roughness });
  const skin = mat(appearance.skinColor);
  const hair = mat(appearance.hairColor);
  const shirt = mat(appearance.outfitColor);
  const pants = mat(appearance.bottom === 'shorts' ? '#303744' : '#252b35');
  const shoe = mat('#171a20');
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, position: [number,number,number], scale?: [number,number,number]) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...position);
    if (scale) mesh.scale.set(...scale);
    mesh.castShadow = true;
    root.add(mesh);
    return mesh;
  };
  const sphere = new THREE.SphereGeometry(1, 20, 14);
  const cylinder = (rt: number, rb: number, h: number) => new THREE.CylinderGeometry(rt, rb, h, 16);
  // Stylized full-body preview mannequin. Production character rig is loaded in a later runtime phase.
  add(cylinder(.22,.27,.66), shirt, [0,1.37,0], [1,1,0.58]);
  add(sphere, skin, [0,1.95,0], [.205,.245,.19]);
  if (appearance.hair !== 'bald') {
    const cap = add(sphere, hair, [0,2.105,0], [.215,.12,.2]);
    if (appearance.hair === 'spiky') {
      for (let i=0;i<5;i++) add(new THREE.ConeGeometry(.065,.22,8),hair,[-.15+i*.075,2.25+(i%2)*.035,0]);
    } else if (appearance.hair === 'long' || appearance.hair === 'ponytail') {
      add(cylinder(.055,.07,.35),hair,[0,1.91,-.13]);
      if (appearance.hair === 'ponytail') add(sphere,hair,[.15,2.02,-.2],[.07,.12,.07]);
    } else if (appearance.hair === 'crew') {
      cap.scale.set(.21,.07,.2);
    }
  }
  add(sphere, skin, [-.255,1.38,0], [.09,.3,.09]).rotation.z = -.13;
  add(sphere, skin, [.255,1.38,0], [.09,.3,.09]).rotation.z = .13;
  add(sphere, skin, [-.29,1.08,.01], [.075,.09,.075]);
  add(sphere, skin, [.29,1.08,.01], [.075,.09,.075]);
  add(cylinder(.105,.13,.62), pants, [-.13,.82,0], [1,1,.9]);
  add(cylinder(.105,.13,.62), pants, [.13,.82,0], [1,1,.9]);
  add(sphere, shoe, [-.13,.45,.055], [.12,.075,.2]);
  add(sphere, shoe, [.13,.45,.055], [.12,.075,.2]);
  // Uniform details: collar and chest badge.
  if (appearance.top === 'mechanic_uniform' || appearance.top === 'school_uniform') {
    add(new THREE.BoxGeometry(.11,.1,.025), mat('#e8e8e8'), [.0,1.55,.145]);
    add(new THREE.BoxGeometry(.055,.065,.025), mat('#e0b12c'), [.13,1.48,.15]);
  } else if (appearance.top === 'jacket') {
    add(new THREE.BoxGeometry(.035,.55,.025), mat('#171a20'), [.0,1.37,.16]);
  }
  return root;
}

export default function CharacterStudio({ character, onBack, onSaved, onEnter }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [appearance, setAppearance] = useState<CharacterAppearance>(() => getCharacterAppearance(character));
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const update = <K extends keyof CharacterAppearance>(key: K, value: CharacterAppearance[K]) =>
    setAppearance(current => ({ ...current, [key]: value }));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#171d29');
    const camera = new THREE.PerspectiveCamera(34, 1, .1, 100);
    camera.position.set(0, 1.45, 5.4);
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: window.devicePixelRatio < 2, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    const ambient = new THREE.HemisphereLight(0xdce8ff, 0x252b38, 2.1);
    scene.add(ambient);
    const key = new THREE.DirectionalLight(0xffffff, 2.3);
    key.position.set(3,5,4); scene.add(key);
    const rim = new THREE.DirectionalLight(0xe47b83, 1.2);
    rim.position.set(-3,2,-3); scene.add(rim);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(1.5,48), new THREE.MeshStandardMaterial({ color:'#242d3c', roughness:1 }));
    floor.rotation.x = -Math.PI/2; floor.position.y = .36; scene.add(floor);
    const avatar = buildAvatar(appearance);
    scene.add(avatar);
    let dragging = false;
    let previousX = 0;
    const down = (event: PointerEvent) => { dragging = true; previousX = event.clientX; canvas.setPointerCapture(event.pointerId); };
    const move = (event: PointerEvent) => {
      if (!dragging) return;
      avatar.rotation.y += (event.clientX - previousX) * .012;
      previousX = event.clientX;
    };
    const up = () => { dragging = false; };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    const resize = () => {
      const width = Math.max(1, canvas.clientWidth);
      const height = Math.max(1, canvas.clientHeight);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    let frame = 0;
    let active = true;
    const render = () => {
      if (!active) return;
      frame = requestAnimationFrame(render);
      if (!dragging) avatar.rotation.y += .003;
      renderer.render(scene,camera);
    };
    render();
    return () => {
      active = false; cancelAnimationFrame(frame); observer.disconnect();
      canvas.removeEventListener('pointerdown',down); canvas.removeEventListener('pointermove',move);
      canvas.removeEventListener('pointerup',up); canvas.removeEventListener('pointercancel',up);
      scene.traverse(object => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach(material => material.dispose());
        }
      });
      renderer.dispose();
    };
  }, [appearance]);

  const save = async () => {
    setSaving(true); setNotice('');
    try { await saveCharacterAppearance(character.id, appearance); setNotice('บันทึกรูปลักษณ์ตัวละครแล้ว'); onSaved(); }
    catch (error) { setNotice(error instanceof Error ? error.message : 'บันทึกไม่สำเร็จ'); }
    finally { setSaving(false); }
  };

  const saveAndEnter = async () => {
    setSaving(true); setNotice('');
    try {
      await saveCharacterAppearance(character.id, appearance);
      onSaved();
      onEnter(appearance);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'บันทึกรูปลักษณ์ไม่สำเร็จ');
    } finally { setSaving(false); }
  };

  return (
    <section className="studio-shell">
      <div className="studio-heading">
        <div><span className="kicker">CHARACTER CUSTOMIZATION</span><h2>แต่งตัวละคร</h2><p className="muted">{character.character_name} · ปรับรูปลักษณ์ก่อนเข้าเมือง</p></div>
        <button className="secondary-button" onClick={onBack}>กลับ</button>
      </div>
      <div className="studio-layout">
        <div className="avatar-stage">
          <canvas ref={canvasRef} aria-label="ตัวอย่างตัวละครสามมิติ ลากเพื่อหมุนดูรอบตัว" />
          <span className="stage-hint">ลากเพื่อหมุนตัวละคร · 3D PREVIEW</span>
        </div>
        <div className="appearance-panel">
          <label>เพศตัวละคร</label>
          <div className="choice-row">
            <button className={appearance.gender==='male'?'active':''} onClick={()=>update('gender','male')}>ชาย</button>
            <button className={appearance.gender==='female'?'active':''} onClick={()=>update('gender','female')}>หญิง</button>
          </div>
          <label htmlFor="hair-style">ทรงผม</label>
          <select id="hair-style" value={appearance.hair} onChange={e=>update('hair',e.target.value as CharacterAppearance['hair'])}>
            <option value="short">ผมสั้น</option><option value="spiky">ผมตั้ง</option><option value="crew">รองทรง</option><option value="long">ผมยาว</option><option value="ponytail">หางม้า</option><option value="bald">โกนศีรษะ</option>
          </select>
          <label htmlFor="top-style">เสื้อ / เครื่องแบบ</label>
          <select id="top-style" value={appearance.top} onChange={e=>update('top',e.target.value as CharacterAppearance['top'])}>
            <option value="mechanic_uniform">ชุดช่างกล</option><option value="school_uniform">ชุดนักเรียน</option><option value="streetwear">ชุดลำลอง</option><option value="jacket">เสื้อแจ็กเก็ต</option>
          </select>
          <label htmlFor="bottom-style">กางเกง</label>
          <select id="bottom-style" value={appearance.bottom} onChange={e=>update('bottom',e.target.value as CharacterAppearance['bottom'])}>
            <option value="work_pants">กางเกงช่าง</option><option value="jeans">กางเกงยีนส์</option><option value="shorts">กางเกงขาสั้น</option>
          </select>
          <label htmlFor="skin-tone">สีผิว</label>
          <select id="skin-tone" value={appearance.skinColor} onChange={e=>update('skinColor',e.target.value)}>
            {SKIN.map(x=><option key={x.value} value={x.value}>{x.label}</option>)}
          </select>
          <label htmlFor="hair-color">สีผม</label>
          <select id="hair-color" value={appearance.hairColor} onChange={e=>update('hairColor',e.target.value)}>
            {COLORS.map(x=><option key={x.value} value={x.value}>{x.label}</option>)}
          </select>
          <label htmlFor="outfit-color">สีเสื้อ</label>
          <select id="outfit-color" value={appearance.outfitColor} onChange={e=>update('outfitColor',e.target.value)}>
            {COLORS.map(x=><option key={x.value} value={x.value}>{x.label}</option>)}
          </select>
          <button className="secondary-button full-width" onClick={()=>void save()} disabled={saving}>{saving?'กำลังบันทึก…':'บันทึกรูปลักษณ์'}</button>
          <button className="primary-button full-width" onClick={()=>void saveAndEnter()} disabled={saving}>{saving?'กำลังบันทึกและเชื่อมต่อ…':'บันทึกและเข้าสู่เมือง'}</button>
          {notice && <p className="notice success" role="status">{notice}</p>}
          <p className="small-note">ตัวอย่างนี้เป็นโมเดล Preview ชั่วคราว การผูกเข้ากับโมเดลตัวละครจริงและ Animation Rig จะทำในขั้นตอน 3D World Runtime</p>
        </div>
      </div>
    </section>
  );
}
