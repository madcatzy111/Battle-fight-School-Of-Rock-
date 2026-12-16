import { createClient, type Session } from '@supabase/supabase-js'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'

const url = import.meta.env.VITE_SUPABASE_URL || 'https://gvizccnudfrhasflgsst.supabase.co'
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_UR0xZSNr3GTf2Grn_s1lSA_v2XBH-Aq'
const client = key ? createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
}) : null

function friendlyAuthError(message: string) {
  const value = message.toLowerCase()
  if (value.includes('invalid login credentials')) return 'อีเมลหรือรหัสผ่านไม่ถูกต้อง'
  if (value.includes('email not confirmed')) return 'กรุณายืนยันอีเมลก่อนเข้าสู่ระบบ'
  if (value.includes('user already registered')) return 'อีเมลนี้มีบัญชีแล้ว กรุณาเข้าสู่ระบบ'
  if (value.includes('password should be at least')) return 'รหัสผ่านสั้นเกินไป กรุณาใช้รหัสผ่านอย่างน้อย 8 ตัวอักษร'
  if (value.includes('rate limit')) return 'ทำรายการถี่เกินไป กรุณารอสักครู่แล้วลองใหม่'
  if (value.includes('network')) return 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ต'
  return message
}

export function AuthGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [register, setRegister] = useState(false)
  const [recover, setRecover] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [nickname, setNickname] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!client) { setLoading(false); return }
    let alive = true
    const { data: listener } = client.auth.onAuthStateChange((_event, next) => {
      if (alive) {
        setSession(next)
        setLoading(false)
      }
    })
    client.auth.getSession().then(({ data, error }) => {
      if (alive) {
        if (!error) setSession(data.session)
        setLoading(false)
      }
    }).catch(() => { if (alive) setLoading(false) })
    return () => { alive = false; listener.subscription.unsubscribe() }
  }, [])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!client || busy) return
    if (!email.trim()) { setMessage('กรุณากรอกอีเมล'); return }
    if (!recover && password.length < 8) { setMessage('รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร'); return }
    if (register && !nickname.trim()) { setMessage('กรุณากรอกชื่อในเกม'); return }
    setBusy(true)
    setMessage('')
    try {
      const redirectTo = window.location.origin + window.location.pathname
      if (recover) {
        const { error } = await client.auth.resetPasswordForEmail(email.trim(), { redirectTo })
        setMessage(error ? friendlyAuthError(error.message) : 'ส่งลิงก์ตั้งรหัสผ่านใหม่ไปยังอีเมลแล้ว กรุณาตรวจสอบกล่องจดหมาย')
      } else if (register) {
        const { data, error } = await client.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { nickname: nickname.trim().slice(0, 32) },
            emailRedirectTo: redirectTo,
          },
        })
        if (error) setMessage(friendlyAuthError(error.message))
        else if (!data.session) setMessage('สมัครสมาชิกสำเร็จแล้ว กรุณากดยืนยันจากอีเมลก่อนเข้าสู่เกม')
        else setMessage('สร้างบัญชีสำเร็จ กำลังเข้าสู่เกม...')
      } else {
        const { error } = await client.auth.signInWithPassword({ email: email.trim(), password })
        if (error) setMessage(friendlyAuthError(error.message))
      }
    } catch (error) {
      setMessage(friendlyAuthError(error instanceof Error ? error.message : 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาลองใหม่'))
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <div className="auth-screen"><p>กำลังตรวจสอบบัญชี...</p></div>
  if (session && client) return <>{children}<button className="auth-logout" onClick={() => void client.auth.signOut()}>ออกจากระบบ</button></>
  return <div className="auth-screen"><form className="auth-card" onSubmit={submit}>
    <h1>BATTLE FIGHT SCHOOL OF ROCK</h1>
    <p>บัญชีผู้เล่นออนไลน์</p>
    {!client ? <p role="alert">ยังไม่ได้ตั้งค่า Publishable Key กรุณาเพิ่ม VITE_SUPABASE_PUBLISHABLE_KEY ใน GitHub Actions Variables และ Environment ของระบบ Deploy</p> : <>
      {!recover && <div className="auth-tabs">
        <button type="button" aria-pressed={!register} onClick={() => { setRegister(false); setMessage('') }}>เข้าสู่ระบบ</button>
        <button type="button" aria-pressed={register} onClick={() => { setRegister(true); setMessage('') }}>สมัครสมาชิก</button>
      </div>}
      {register && !recover && <label>ชื่อในเกม<input required maxLength={32} value={nickname} onChange={e => setNickname(e.target.value)} autoComplete="nickname" /></label>}
      <label>อีเมล<input type="email" required value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" /></label>
      {!recover && <label>รหัสผ่าน<input type="password" minLength={8} required value={password} onChange={e => setPassword(e.target.value)} autoComplete={register ? 'new-password' : 'current-password'} /></label>}
      {message && <p role="status">{message}</p>}
      <button className="auth-submit" disabled={busy} type="submit">{busy ? 'กรุณารอ...' : recover ? 'ส่งลิงก์ตั้งรหัสผ่านใหม่' : register ? 'สร้างบัญชี' : 'เข้าสู่เกม'}</button>
      <button type="button" onClick={() => { setRecover(v => !v); setMessage('') }} className="auth-recovery">{recover ? 'กลับไปเข้าสู่ระบบ' : 'ลืมรหัสผ่าน?'}</button>
    </>}
  </form></div>
}
