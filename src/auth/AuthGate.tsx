import { createClient, type Session } from '@supabase/supabase-js'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
const client = url && key ? createClient(url, key) : null
export function AuthGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [register, setRegister] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [nickname, setNickname] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!client) { setLoading(false); return }
    let alive = true
    client.auth.getSession().then(({ data }) => { if (alive) { setSession(data.session); setLoading(false) } }).catch(() => { if (alive) setLoading(false) })
    const { data: listener } = client.auth.onAuthStateChange((_event, next) => setSession(next))
    return () => { alive = false; listener.subscription.unsubscribe() }
  }, [])
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!client || busy) return
    if (password.length < 8) { setMessage('รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร'); return }
    setBusy(true); setMessage('')
    try {
      const result = register
        ? await client.auth.signUp({ email: email.trim(), password, options: { data: { nickname: nickname.trim().slice(0, 32) } } })
        : await client.auth.signInWithPassword({ email: email.trim(), password })
      if (result.error) setMessage(result.error.message)
      else if (register && !result.data.session) setMessage('สมัครสมาชิกแล้ว กรุณาตรวจสอบอีเมลเพื่อยืนยันบัญชี')
    } catch { setMessage('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาลองใหม่') }
    finally { setBusy(false) }
  }
  if (loading) return <div className="auth-screen"><p>กำลังตรวจสอบบัญชี...</p></div>
  if (session && client) return <>{children}<button className="auth-logout" onClick={() => void client.auth.signOut()}>ออกจากระบบ</button></>
  return <div className="auth-screen"><form className="auth-card" onSubmit={submit}>
    <h1>BATTLE FIGHT SCHOOL OF ROCK</h1>
    <p>บัญชีผู้เล่นออนไลน์</p>
    {!client ? <p role="alert">ยังไม่ได้ตั้งค่าเซิร์ฟเวอร์บัญชี กรุณากำหนด VITE_SUPABASE_URL และ VITE_SUPABASE_PUBLISHABLE_KEY ในระบบ Deploy</p> : <>
      <div className="auth-tabs"><button type="button" aria-pressed={!register} onClick={() => { setRegister(false); setMessage('') }}>เข้าสู่ระบบ</button><button type="button" aria-pressed={register} onClick={() => { setRegister(true); setMessage('') }}>สมัครสมาชิก</button></div>
      {register && <label>ชื่อในเกม<input required maxLength={32} value={nickname} onChange={e => setNickname(e.target.value)} autoComplete="nickname" /></label>}
      <label>อีเมล<input type="email" required value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" /></label>
      <label>รหัสผ่าน<input type="password" minLength={8} required value={password} onChange={e => setPassword(e.target.value)} autoComplete={register ? 'new-password' : 'current-password'} /></label>
      {message && <p role="status">{message}</p>}
      <button className="auth-submit" disabled={busy} type="submit">{busy ? 'กรุณารอ...' : register ? 'สร้างบัญชี' : 'เข้าสู่เกม'}</button>
    </>}
  </form></div>
}
