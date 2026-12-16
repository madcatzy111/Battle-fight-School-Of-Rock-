import { useCallback, useEffect, useRef, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured } from './lib/supabase';
import { requestPasswordReset, restoreSession, signIn, signOut, signUp, subscribeToAuth } from './features/auth/authService';
import { createCharacter, listCharacters, type CharacterSummary } from './features/character/characterService';
import CharacterStudio from './features/character/CharacterStudio';
import { connectToMmo, type AuthoritativePlayerState, type MmoConnection } from './features/mmo/mmoClient';

type Screen = 'login' | 'register' | 'characters' | 'studio' | 'game';
type Notice = { text: string; kind: 'info' | 'error' | 'success' };
function friendlyError(error: unknown): string {
  if (error instanceof Error) return error.message;
  return 'เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง';
}

export default function App() {
  const configured = isSupabaseConfigured();
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [screen, setScreen] = useState<Screen>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [characters, setCharacters] = useState<CharacterSummary[]>([]);
  const [characterLoading, setCharacterLoading] = useState(false);
  const [selectedCharacter, setSelectedCharacter] = useState<string | null>(null);
  const [newCharacterName, setNewCharacterName] = useState('');
  const [newCharacterInstitution, setNewCharacterInstitution] = useState('Riverside');
  const [mmoStatus, setMmoStatus] = useState<'idle' | 'connecting' | 'connected' | 'disconnected'>('idle');
  const [playerState, setPlayerState] = useState<AuthoritativePlayerState | null>(null);
  const [nearbyPlayers, setNearbyPlayers] = useState(0);
  const mmoConnectionRef = useRef<MmoConnection | null>(null);
  const user: User | null = session?.user ?? null;

  const loadCharacters = useCallback(async (currentUser: User) => {
    setCharacterLoading(true);
    try {
      setCharacters(await listCharacters(currentUser));
    } catch (error) {
      setNotice({ text: 'เข้าสู่ระบบแล้ว แต่โหลดรายชื่อตัวละครไม่สำเร็จ: ' + friendlyError(error), kind: 'error' });
    } finally { setCharacterLoading(false); }
  }, []);

  useEffect(() => {
    if (!configured) { setAuthReady(true); return; }
    let alive = true;
    let unsubscribe = () => {};
    try {
      unsubscribe = subscribeToAuth((nextSession) => {
        if (!alive) return;
        setSession(nextSession);
        setAuthReady(true);
        if (nextSession?.user) setScreen('characters');
        else { setScreen('login'); setCharacters([]); setSelectedCharacter(null); }
      });
    } catch (error) { setNotice({ text: friendlyError(error), kind: 'error' }); }

    const timeout = window.setTimeout(() => {
      if (alive) {
        setAuthReady(true);
        setNotice({ text: 'ตรวจสอบเซสชันใช้เวลานานเกินไป คุณยังสามารถลองเข้าสู่ระบบใหม่ได้', kind: 'error' });
      }
    }, 8000);

    restoreSession().then((restored) => {
      if (!alive) return;
      window.clearTimeout(timeout);
      setSession(restored);
      setAuthReady(true);
      setScreen(restored?.user ? 'characters' : 'login');
    }).catch((error: unknown) => {
      if (!alive) return;
      window.clearTimeout(timeout);
      setAuthReady(true);
      setNotice({ text: 'ไม่สามารถกู้คืนเซสชันได้: ' + friendlyError(error), kind: 'error' });
    });
    return () => { alive = false; window.clearTimeout(timeout); unsubscribe(); };
  }, [configured]);

  useEffect(() => {
    if (user && screen === 'characters') void loadCharacters(user);
  }, [user?.id, screen, loadCharacters]);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    if (!email.trim() || password.length < 8) {
      setNotice({ text: 'กรอกอีเมลและรหัสผ่านอย่างน้อย 8 ตัวอักษร', kind: 'error' }); return;
    }
    setBusy(true); setNotice(null);
    try {
      if (screen === 'register') {
        const result = await signUp(email, password);
        if (result.session) {
          setSession(result.session); setScreen('characters');
          setNotice({ text: 'สมัครสมาชิกสำเร็จ', kind: 'success' });
        } else {
          setNotice({ text: 'สมัครสมาชิกแล้ว กรุณาตรวจสอบอีเมลเพื่อยืนยันบัญชีก่อนเข้าสู่ระบบ', kind: 'success' });
          setScreen('login');
        }
      } else {
        const result = await signIn(email, password);
        setSession(result.session); setScreen('characters');
        setNotice({ text: 'เข้าสู่ระบบสำเร็จ', kind: 'success' });
      }
    } catch (error) { setNotice({ text: friendlyError(error), kind: 'error' }); }
    finally { setBusy(false); }
  };

  const resetPassword = async () => {
    if (!email.trim()) { setNotice({ text: 'กรอกอีเมลก่อนขอลิงก์รีเซ็ตรหัสผ่าน', kind: 'error' }); return; }
    setBusy(true); setNotice(null);
    try {
      await requestPasswordReset(email);
      setNotice({ text: 'ส่งลิงก์ตั้งรหัสผ่านใหม่ไปยังอีเมลแล้ว', kind: 'success' });
    } catch (error) { setNotice({ text: friendlyError(error), kind: 'error' }); }
    finally { setBusy(false); }
  };

  const logout = async () => {
    mmoConnectionRef.current?.close(); mmoConnectionRef.current = null;
    setMmoStatus('idle'); setPlayerState(null); setNearbyPlayers(0);
    setBusy(true);
    try { await signOut(); setSession(null); setScreen('login'); setNotice({ text: 'ออกจากระบบแล้ว', kind: 'success' }); }
    catch (error) { setNotice({ text: friendlyError(error), kind: 'error' }); }
    finally { setBusy(false); }
  };

  const submitNewCharacter = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || !user) return;
    setBusy(true);
    setNotice(null);
    try {
      await createCharacter(newCharacterName, newCharacterInstitution);
      setNewCharacterName('');
      await loadCharacters(user);
      setNotice({ text: 'สร้างตัวละครเรียบร้อยแล้ว', kind: 'success' });
    } catch (error) {
      setNotice({ text: friendlyError(error), kind: 'error' });
    } finally { setBusy(false); }
  };

  useEffect(() => () => { mmoConnectionRef.current?.close(); }, []);

  const enterWorld = async () => {
    if (!selectedCharacter || busy || mmoStatus === 'connecting') return;
    mmoConnectionRef.current?.close();
    mmoConnectionRef.current = null;
    setBusy(true); setMmoStatus('connecting'); setNotice(null); setPlayerState(null);
    try {
      const result = await connectToMmo(selectedCharacter, (packet) => {
        if (packet.type === 'auth_ok' || packet.type === 'self' || packet.type === 'state') {
          if (packet.state) setPlayerState(packet.state);
        }
        if (packet.type === 'auth_ok' && Array.isArray(packet.players)) setNearbyPlayers(packet.players.length);
        if (packet.type === 'joined') setNearbyPlayers(count => count + 1);
        if (packet.type === 'left') setNearbyPlayers(count => Math.max(0, count - 1));
      }, (reason) => {
        mmoConnectionRef.current = null;
        setMmoStatus('disconnected');
        setNotice({ text: 'การเชื่อมต่อเกมสิ้นสุด: ' + reason, kind: 'error' });
      });
      mmoConnectionRef.current = result.connection;
      setMmoStatus('connected'); setScreen('game');
    } catch (error) {
      setMmoStatus('disconnected');
      setNotice({ text: friendlyError(error), kind: 'error' });
    } finally { setBusy(false); }
  };

  const leaveWorld = () => {
    mmoConnectionRef.current?.close(); mmoConnectionRef.current = null;
    setMmoStatus('idle'); setPlayerState(null); setNearbyPlayers(0); setScreen('studio');
  };

  const selectCharacter = (characterId: string) => {
    setSelectedCharacter(characterId);
    setScreen('studio');
    setNotice(null);
  };

  return (
    <main className="shell">
      <div className="ambient ambient-one" /><div className="ambient ambient-two" />
      <header className="topbar">
        <div className="brand-mark">BF</div>
        <div className="brand-copy"><span className="eyebrow">MADCATZYAPP.INC PRESENTS</span><strong>BATTLE FIGHT</strong><span className="subtitle">SCHOOL OF ROCK · NEXT GENERATION</span></div>
        <span className="version">v1.0 ALPHA</span>
      </header>
      <section className="auth-layout">
        <div className="hero-copy">
          <p className="kicker">A NEW GENERATION BEGINS</p>
          <h1>เมืองของเรา<br /><span>กติกาของเรา</span></h1>
          <p className="intro">โลกโรงเรียนช่างกลออนไลน์ของเรา กำลังเริ่มต้นใหม่ด้วยระบบบัญชีที่แยกจากการโหลดแผนที่ เพื่อให้คุณเข้าสู่ระบบได้ แม้โลกเกมกำลังเตรียมพื้นที่อยู่เบื้องหลัง</p>
          <div className="preserve-note"><strong>โลกเดิมยังอยู่ครบตามเป้าหมาย</strong><span>80×80 Cells · 8 Districts · MMO RPG · Action Fighting</span></div>
        </div>
        <section className="auth-card" aria-label="บัญชีผู้เล่น">
          {!configured ? <>
            <span className="kicker">ACCOUNT SETUP</span><h2>ตั้งค่าระบบบัญชี</h2>
            <p className="muted">ยังไม่ได้กำหนดค่า Supabase ใน Environment Variables ของ Client ใหม่</p>
            <code>VITE_SUPABASE_URL</code><code>VITE_SUPABASE_PUBLISHABLE_KEY</code>
            <p className="small-note">ใช้ Publishable Key เท่านั้น ห้ามใส่ Service Role Key ในหน้าเว็บ</p>
          </> : user && screen === 'studio' && characters.some(character => character.id === selectedCharacter) ? <>
            <CharacterStudio character={characters.find(character => character.id === selectedCharacter)!} onBack={() => setScreen('characters')} onSaved={() => { void loadCharacters(user); }} onEnter={() => void enterWorld()} />
            <button className="text-button" onClick={() => void logout()} disabled={busy}>ออกจากระบบ</button>
          </> : user && screen === 'game' ? <>
            <div className="game-session-panel">
              <span className="kicker">AUTHORITATIVE MMO SESSION</span>
              <h2>เชื่อมต่อโลกเกมแล้ว</h2>
              <p className="muted">ยืนยันบัญชีและตัวละครกับเซิร์ฟเวอร์เรียบร้อย</p>
              <div className={'connection-status' + (mmoStatus === 'connected' ? '' : ' offline')}><span className="status-dot" /> {mmoStatus === 'connected' ? 'ONLINE · WSS' : 'DISCONNECTED'}</div>
              <div className="session-stats">
                <div><small>PLAYER</small><strong>{playerState?.name || 'กำลังรับข้อมูล…'}</strong></div>
                <div><small>HP</small><strong>{playerState ? playerState.hp + ' / ' + playerState.maxHp : '—'}</strong></div>
                <div><small>POSITION X</small><strong>{playerState ? Math.round(playerState.x) : '—'}</strong></div>
                <div><small>POSITION Z</small><strong>{playerState ? Math.round(playerState.z) : '—'}</strong></div>
                <div><small>NEARBY PLAYERS</small><strong>{nearbyPlayers}</strong></div>
                <div><small>SERVER AUTHORITY</small><strong>ACTIVE</strong></div>
              </div>
              <p className="small-note">ตอนนี้ยืนยันการเชื่อมต่อ Dedicated MMO และสถานะตัวละครแล้ว ส่วนฉาก 3D และการสตรีม Chunk แผนที่ 80×80 จะเชื่อมในเฟส World Runtime ถัดไป หน้านี้ยังไม่ใช่ฉากเล่นเกม</p>
              <button className="secondary-button full-width" onClick={leaveWorld}>ออกจากเซสชันกลับไปหน้าตัวละคร</button>
              <button className="text-button" onClick={() => void logout()} disabled={busy}>ออกจากระบบ</button>
            </div>
          </> : user && screen === 'characters' ? <>
            <span className="kicker">PLAYER ACCOUNT</span><h2>เลือกตัวละคร</h2><p className="muted">{user.email}</p>
            {characterLoading ? <div className="inline-loading"><span className="spinner" /> กำลังโหลดรายชื่อตัวละคร…</div> : characters.length ? (
              <div className="character-list">{characters.map((character) => (
                <button className={'character-card' + (selectedCharacter === character.id ? ' selected' : '')} key={character.id} onClick={() => selectCharacter(character.id)}>
                  <span className="character-avatar">BF</span><span className="character-info"><strong>{character.character_name}</strong><small>{character.institution || 'ยังไม่ได้เลือกสถาบัน'} · Level {character.level}</small></span><span className="character-arrow">›</span>
                </button>
              ))}</div>
            ) : <div className="empty-state">
              <strong>สร้างตัวละครแรกของคุณ</strong>
              <p>ตั้งชื่อตัวละครและเลือกสถาบันก่อนเข้าสู่โลกเกม</p>
              <form className="character-create-form" onSubmit={submitNewCharacter}>
                <label htmlFor="character-name">ชื่อตัวละคร</label>
                <input id="character-name" value={newCharacterName} onChange={(event) => setNewCharacterName(event.target.value)} minLength={2} maxLength={24} placeholder="ชื่อในเกม" required />
                <label htmlFor="character-institution">สถาบันเริ่มต้น</label>
                <select id="character-institution" value={newCharacterInstitution} onChange={(event) => setNewCharacterInstitution(event.target.value)}>
                  <option value="Riverside">Riverside</option>
                  <option value="Western City">Western City</option>
                  <option value="Chinatown">Chinatown</option>
                  <option value="Boyaland">Boyaland</option>
                </select>
                <button className="primary-button" type="submit" disabled={busy}>{busy ? 'กำลังสร้างตัวละคร…' : 'สร้างตัวละคร'}</button>
              </form>
            </div>}
            {selectedCharacter && <p className="selected-note">เลือกตัวละครแล้ว · พร้อมเชื่อมต่อเกมในขั้นตอนถัดไป</p>}
            <button className="secondary-button full-width" onClick={() => void loadCharacters(user)} disabled={characterLoading}>โหลดรายชื่อใหม่</button>
            <button className="text-button" onClick={() => void logout()} disabled={busy}>ออกจากระบบ</button>
          </> : <>
            <span className="kicker">{screen === 'register' ? 'CREATE PLAYER ACCOUNT' : 'PLAYER LOGIN'}</span>
            <h2>{screen === 'register' ? 'สมัครสมาชิก' : 'เข้าสู่ระบบ'}</h2>
            <p className="muted">ใช้บัญชี Supabase สำหรับเวอร์ชัน Next Generation</p>
            <form onSubmit={submit}>
              <label htmlFor="email">อีเมล</label><input id="email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="player@example.com" required />
              <label htmlFor="password">รหัสผ่าน</label><input id="password" type="password" autoComplete={screen === 'register' ? 'new-password' : 'current-password'} minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="อย่างน้อย 8 ตัวอักษร" required />
              <button className="primary-button" type="submit" disabled={busy}>{busy ? <><span className="spinner" /> กำลังดำเนินการ…</> : screen === 'register' ? 'สร้างบัญชีผู้เล่น' : 'เข้าสู่ระบบ'}</button>
            </form>
            {screen === 'login' && <button className="text-button" onClick={() => void resetPassword()} disabled={busy}>ลืมรหัสผ่าน?</button>}
            <div className="auth-switch">{screen === 'register' ? 'มีบัญชีอยู่แล้ว?' : 'ยังไม่มีบัญชี?'}<button onClick={() => { setScreen(screen === 'register' ? 'login' : 'register'); setNotice(null); }}>{screen === 'register' ? 'เข้าสู่ระบบ' : 'สมัครสมาชิก'}</button></div>
            {!authReady && <p className="small-note">กำลังตรวจสอบเซสชันเดิม คุณยังสามารถเตรียมกรอกข้อมูลได้</p>}
          </>}
          {notice && <p className={'notice ' + notice.kind} role="status" aria-live="polite">{notice.text}</p>}
        </section>
      </section>
      <footer className="footer"><span>POWERED BY MADCATZYAPP.INC</span><span>LOGIN FIRST · WORLD STREAMS AFTER CHARACTER SELECT</span></footer>
    </main>
  );
}
