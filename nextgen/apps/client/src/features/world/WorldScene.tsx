import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { loadPack, createView, pose, uniforms } from '../../../../../../src/game/view.js';
import type { AuthoritativePlayerState, MmoConnection } from '../mmo/mmoClient';
import type { CharacterAppearance } from '../character/characterService';

type Props = {
  connection: MmoConnection;
  initialState: AuthoritativePlayerState;
  appearance: CharacterAppearance;
  nearbyPlayers: number;
  connected: boolean;
  onLeave: () => void;
  onLogout: () => void;
};

type Direction = 'forward' | 'back' | 'left' | 'right';
const SKIN_TONES = ['#f2c9a5', '#d9a078', '#b97850', '#8c563d', '#f5dfc5'];

export default function WorldScene({
  connection, initialState, appearance, nearbyPlayers, connected, onLeave, onLogout,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const keysRef = useRef(new Set<string>());
  const touchRef = useRef(new Set<Direction>());
  const authoritativeRef = useRef(initialState);
  authoritativeRef.current = initialState;
  const [loadState, setLoadState] = useState('กำลังเตรียมระบบแผนที่ 80×80…');
  const [worldReady, setWorldReady] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let active = true;
    let frame = 0;
    let runtime: any = null;
    let actor: any = null;
    let x = initialState.x;
    let z = initialState.z;
    let angle = initialState.angle || 0;
    let lastFrame = performance.now();
    let lastSend = 0;
    let lastStreamX = x;
    let lastStreamZ = z;
    let moving = false;
    let fallbackGround: THREE.Mesh | null = null;

    const onKeyDown = (event: KeyboardEvent) => {
      if (['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.code)) {
        event.preventDefault();
        keysRef.current.add(event.code);
      }
    };
    const onKeyUp = (event: KeyboardEvent) => keysRef.current.delete(event.code);
    const onBlur = () => { keysRef.current.clear(); touchRef.current.clear(); };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    const start = async () => {
      try {
        setLoadError('');
        setWorldReady(false);
        setLoadState('กำลังอ่านข้อมูลโลกและเตรียมจุดเกิด…');
        const worldUrl = import.meta.env.VITE_WORLD_PACK_URL || '/Battle-fight-School-Of-Rock/world/sor279.bin?v=84';
        const db = await loadPack(worldUrl);
        if (!active) return;

        setLoadState('สร้างฉาก 3D และตัวละคร…');
        runtime = createView(canvas, db);
        const skinIndex = Math.max(0, SKIN_TONES.indexOf(appearance.skinColor));
        const hairStyle = appearance.hair === 'spiky' || appearance.hair === 'crew' ? 2
          : appearance.hair === 'long' || appearance.hair === 'ponytail' ? 1 : 0;
        const school = Math.max(0, Math.min(uniforms.length - 1, initialState.school || 0));
        actor = runtime.human(uniforms[school], appearance.hairColor, {
          skin: skinIndex,
          face: appearance.gender === 'female' ? 1 : 0,
          style: hairStyle,
          shoe: 0,
          palette: {
            shirt: appearance.outfitColor,
            denim: appearance.bottom === 'jeans' ? '#263b66' : '#252b35',
            lining: '#e4d7bd',
          },
        });
        actor.root.position.set(x, 0, z);
        actor.root.rotation.y = angle;
        runtime.camera.position.set(x + 5.2, 6.2, z + 9.5);
        runtime.camera.lookAt(x, 1.15, z);

        fallbackGround = new THREE.Mesh(
          new THREE.PlaneGeometry(90, 90),
          new THREE.MeshStandardMaterial({ color: '#66724f', roughness: 1 }),
        );
        fallbackGround.rotation.x = -Math.PI / 2;
        fallbackGround.position.set(x, -0.22, z);
        runtime.scene.add(fallbackGround);

        const render = (now: number) => {
          if (!active || !runtime || !actor) return;
          frame = requestAnimationFrame(render);
          const dt = Math.min(0.05, Math.max(0, (now - lastFrame) / 1000));
          const time = now / 1000;
          lastFrame = now;

          const keys = keysRef.current;
          const touch = touchRef.current;
          const dx = Number(keys.has('KeyD') || keys.has('ArrowRight') || touch.has('right'))
            - Number(keys.has('KeyA') || keys.has('ArrowLeft') || touch.has('left'));
          const dz = Number(keys.has('KeyS') || keys.has('ArrowDown') || touch.has('back'))
            - Number(keys.has('KeyW') || keys.has('ArrowUp') || touch.has('forward'));
          moving = dx !== 0 || dz !== 0;
          if (moving) {
            const length = Math.hypot(dx, dz) || 1;
            const nx = dx / length;
            const nz = dz / length;
            const speed = 5.8;
            const nextX = THREE.MathUtils.clamp(x + nx * speed * dt, -10238, 10238);
            const nextZ = THREE.MathUtils.clamp(z + nz * speed * dt, -10238, 10238);
            const blocked = (px: number, pz: number) => runtime.blockers.some(
              ([cx, cz, halfX, halfZ]: [number, number, number, number]) =>
                Math.abs(cx - px) < halfX + 0.8 && Math.abs(cz - pz) < halfZ + 0.8,
            );
            if (!blocked(nextX, z)) x = nextX;
            if (!blocked(x, nextZ)) z = nextZ;
            angle = Math.atan2(nx, -nz);
            actor.root.rotation.y = angle;
          }

          const serverState = authoritativeRef.current;
          if (Math.hypot(serverState.x - x, serverState.z - z) > 2.1) {
            x = serverState.x;
            z = serverState.z;
          }
          actor.root.position.set(x, 0, z);
          pose(actor, time, moving ? 0.85 : 0);
          const cameraTarget = new THREE.Vector3(x + 5.2, 6.2, z + 9.5);
          runtime.camera.position.lerp(cameraTarget, 1 - Math.pow(0.001, dt));
          runtime.camera.lookAt(x, 1.15, z);
          runtime.render(x, z, 8.5, time);

          if (Math.hypot(x - lastStreamX, z - lastStreamZ) > 24) {
            lastStreamX = x;
            lastStreamZ = z;
            void runtime.stream(x, z).catch((error: unknown) => {
              console.warn('[BATTLE FIGHT] background chunk stream failed', error);
            });
          }
          if (now - lastSend >= 100) {
            lastSend = now;
            connection.sendInput({ x, z, angle });
          }
        };

        frame = requestAnimationFrame(render);
        setLoadState('กำลังเติมพื้นที่รอบจุดเกิด…');
        void runtime.stream(x, z, true).then(() => {
          if (!active) return;
          if (fallbackGround) {
            runtime.scene.remove(fallbackGround);
            fallbackGround.geometry.dispose();
            (fallbackGround.material as THREE.Material).dispose();
            fallbackGround = null;
          }
          setWorldReady(true);
          setLoadState('พื้นที่เริ่มต้นพร้อมแล้ว · กำลังโหลดพื้นที่รอบเมืองต่อ');
        }).catch((error: unknown) => {
          console.warn('[BATTLE FIGHT] initial district stream failed', error);
          if (active) {
            setWorldReady(true);
            setLoadState('เข้าเมืองแล้ว · ระบบจะพยายามเติมพื้นที่รอบตัวต่อ');
          }
        });
      } catch (error) {
        if (!active) return;
        setLoadError(error instanceof Error ? error.message : 'โหลดโลกไม่สำเร็จ');
        setLoadState('ไม่สามารถโหลดข้อมูลโลกได้');
      }
    };

    void start();
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      if (fallbackGround) {
        fallbackGround.geometry.dispose();
        (fallbackGround.material as THREE.Material).dispose();
      }
      if (actor) {
        runtime?.scene.remove(actor.root);
        actor.glow?.dispose();
      }
      runtime?.dispose?.();
    };
  }, [connection, initialState.id, appearance.gender, appearance.hair, appearance.hairColor, appearance.skinColor, appearance.outfitColor, appearance.bottom, retry]);

  const hold = (direction: Direction, pressed: boolean) => {
    if (pressed) touchRef.current.add(direction);
    else touchRef.current.delete(direction);
  };

  return (
    <section className="world-runtime">
      <canvas ref={canvasRef} className="world-canvas" aria-label="โลกเกม Battle Fight 3D" />
      <div className="world-top-hud">
        <div className="world-brand"><strong>BATTLE FIGHT</strong><small>SCHOOL OF ROCK · 80×80 · {connected ? 'ONLINE' : 'OFFLINE'}</small></div>
        <div className="world-player-hud">
          <strong>{initialState.name}</strong>
          <span>HP {initialState.hp}/{initialState.maxHp}</span>
          <span>ผู้เล่นใกล้เคียง {nearbyPlayers}</span>
        </div>
      </div>
      <div className={'world-load-status' + (loadError ? ' has-error' : worldReady ? ' ready' : '')}>
        <span className="status-dot" />
        <span>{loadError || loadState}</span>
        {loadError && <button onClick={() => setRetry(value => value + 1)}>ลองอีกครั้ง</button>}
      </div>
      <div className="world-desktop-help">W A S D / ลูกศร เพื่อเดิน · กล้องติดตามตัวละคร</div>
      <div className="world-mobile-pad" aria-label="ปุ่มเดินตัวละคร">
        <button aria-label="เดินหน้า" onPointerDown={() => hold('forward', true)} onPointerUp={() => hold('forward', false)} onPointerCancel={() => hold('forward', false)} onPointerLeave={() => hold('forward', false)}>▲</button>
        <div>
          <button aria-label="เดินซ้าย" onPointerDown={() => hold('left', true)} onPointerUp={() => hold('left', false)} onPointerCancel={() => hold('left', false)} onPointerLeave={() => hold('left', false)}>◀</button>
          <button aria-label="เดินถอยหลัง" onPointerDown={() => hold('back', true)} onPointerUp={() => hold('back', false)} onPointerCancel={() => hold('back', false)} onPointerLeave={() => hold('back', false)}>▼</button>
          <button aria-label="เดินขวา" onPointerDown={() => hold('right', true)} onPointerUp={() => hold('right', false)} onPointerCancel={() => hold('right', false)} onPointerLeave={() => hold('right', false)}>▶</button>
        </div>
      </div>
      <div className="world-exit-actions">
        <button onClick={onLeave}>ออกจากเมือง</button>
        <button onClick={onLogout}>ออกจากระบบ</button>
      </div>
    </section>
  );
}
