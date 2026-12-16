import { createClient } from '@supabase/supabase-js'

const registry = 'sor-local-v4'
const accounts = () => JSON.parse(localStorage.getItem(registry) || '[]')
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
const ownerUserId = import.meta.env.VITE_SUPABASE_OWNER_USER_ID
const cloudAuth = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null

async function verify(password, salt) {
  const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, [
    'deriveBits',
  ])
  const key = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: new Uint8Array(salt), iterations: 600000, hash: 'SHA-256' },
    raw,
    256,
  )
  return [...new Uint8Array(key)].map((b) => b.toString(16).padStart(2, '0')).join('')
}
export function roles(active) {
  if (active?.role !== 'Owner') return []
  return accounts()
    .filter((a) => a.id !== active.id)
    .map((a) => ({ id: a.id, user: a.user, role: a.role }))
}
export function promote(active, id) {
  if (active?.role !== 'Owner') return
  const list = accounts(),
    record = list.find((a) => a.id === id)
  if (record && record.role !== 'Owner') {
    record.role = record.role === 'Admin' ? 'Player' : 'Admin'
    localStorage.setItem(registry, JSON.stringify(list))
  }
}

export function login($, onChange) {
  const dialog = $('account'),
    form = $('loginform'),
    error = $('accountError'),
    userInput = $('accountName'),
    passwordInput = $('secret'),
    registerButton = $('register'),
    recoverButton = $('recover')
  let activatedId = '', recoveryMode = false
  function activate(user) {
    if (!user?.id || activatedId === user.id) return
    activatedId = user.id
    const account = {
      role: user.id === ownerUserId ? 'Owner' : 'Player',
      id: user.id,
      user: user.email || user.user_metadata?.nickname || 'Player',
    }
    form.reset()
    dialog.close()
    $('signin').textContent = account.user + ' · ' + account.role
    onChange(account)
  }
  if (cloudAuth) {
    userInput.type = 'email'
    userInput.autocomplete = 'email'
    userInput.placeholder = 'อีเมล'
    passwordInput.autocomplete = 'current-password'
    registerButton.textContent = 'สมัครสมาชิกด้วยอีเมล'
    passwordInput.placeholder = 'รหัสผ่านอย่างน้อย 8 ตัวอักษร'
    dialog.querySelector('header').firstChild.textContent = 'บัญชีผู้เล่น • Email Auth '
    form.querySelector('p').textContent = 'ใช้อีเมลและรหัสผ่านเพื่อสมัครสมาชิกหรือเข้าสู่ระบบ ระบบจะกำหนดสิทธิ์ Owner จาก User ID ที่ผู้สร้างตั้งค่าไว้เท่านั้น'
    $('signin').textContent = 'เข้าสู่ระบบ / สมัครสมาชิกด้วยอีเมล'
    cloudAuth.auth.getSession().then(({ data }) => {
      if (data.session) activate(data.session.user)
    }).catch(() => {})
    cloudAuth.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        recoveryMode = true
        userInput.disabled = true
        registerButton.hidden = true
        recoverButton.hidden = true
        error.textContent = 'ตั้งรหัสผ่านใหม่อย่างน้อย 8 ตัวอักษร แล้วกดยืนยัน'
        dialog.showModal()
        return
      }
      if (session) activate(session.user)
    })
  } else {
    userInput.type = 'text'
    userInput.autocomplete = 'username'
    userInput.placeholder = 'ชื่อบัญชีในเครื่อง'
    registerButton.textContent = 'สมัครสมาชิกในเครื่อง'
  }
  $('signin').onclick = () => {
    error.textContent = ''
    dialog.showModal()
  }
  recoverButton.onclick = async () => {
    const user = userInput.value.trim().toLowerCase()
    if (cloudAuth) {
      if (!user) {
        error.textContent = 'กรอกอีเมลก่อนขอรีเซ็ตรหัสผ่าน'
        return
      }
      try {
        const { error: resetError } = await cloudAuth.auth.resetPasswordForEmail(user, {
          redirectTo: location.origin + location.pathname,
        })
        if (resetError) throw resetError
        error.textContent = 'ส่งลิงก์รีเซ็ตรหัสผ่านไปยังอีเมลแล้ว'
      } catch (e) {
        error.textContent = e.message || 'ส่งอีเมลรีเซ็ตไม่สำเร็จ'
      }
      return
    }
    const list = accounts(),
      a = list.find((a) => a.user === user)
    const token = prompt('กรอกรหัสกู้คืนที่ได้รับในเมนูตัวละคร')
    if (!token) return
    if (!a?.recovery || (await verify(token, a.salt)) !== a.recovery) {
      error.textContent = 'รหัสกู้คืนไม่ถูกต้อง'
      return
    }
    const pw = passwordInput.value
    if (pw.length < 8) {
      error.textContent = 'กรอกรหัสใหม่ในช่องรหัสผ่านอย่างน้อย 8 ตัว แล้วกดลืมรหัสอีกครั้ง'
      return
    }
    a.hash = await verify(pw, a.salt)
    delete a.recovery
    localStorage.setItem(registry, JSON.stringify(list))
    form.reset()
    error.textContent = 'เปลี่ยนรหัสแล้ว • เข้าสู่ระบบอีกครั้ง'
  }
  $('accountClose').onclick = () => dialog.close()
  form.onsubmit = async (event) => {
    event.preventDefault()
    if (form.dataset.busy) return
    form.dataset.busy = '1'
    error.textContent = ''
    try {
      const user = userInput.value.trim().toLowerCase(),
        pw = passwordInput.value
      if (cloudAuth) {
        if (pw.length < 8) throw Error('ใช้รหัสผ่านอย่างน้อย 8 ตัวอักษร')
        if (recoveryMode) {
          const { data, error: updateError } = await cloudAuth.auth.updateUser({ password: pw })
          if (updateError) throw updateError
          recoveryMode = false
          userInput.disabled = false
          registerButton.hidden = false
          recoverButton.hidden = false
          activate(data.user)
          return
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(user))
          throw Error('กรอกอีเมลให้ถูกต้อง')
        const registering = event.submitter?.id === 'register'
        const result = registering
          ? await cloudAuth.auth.signUp({
              email: user,
              password: pw,
              options: { data: { nickname: user.split('@')[0].slice(0, 32) } },
            })
          : await cloudAuth.auth.signInWithPassword({ email: user, password: pw })
        if (result.error) throw result.error
        if (registering && !result.data.session) {
          error.textContent = 'สมัครสมาชิกแล้ว กรุณายืนยันอีเมลจากกล่องจดหมาย แล้วจึงเข้าสู่ระบบ'
          return
        }
        if (!result.data.session) throw Error('ยังไม่ได้รับเซสชันเข้าสู่ระบบ กรุณาลองใหม่')
        activate(result.data.user || result.data.session.user)
        return
      }
      if (user.length < 3 || pw.length < 8) throw Error('ชื่ออย่างน้อย 3 ตัว • รหัสทดสอบอย่างน้อย 8 ตัว')
      let a = accounts().find((k) => k.user === user)
      if (event.submitter?.id === 'register') {
        if (a) throw Error('มีชื่อบัญชีนี้แล้ว')
        const salt = Array.from(crypto.getRandomValues(new Uint8Array(16))),
          hash = await verify(pw, salt)
        const list = accounts()
        if (list.some((k) => k.user === user)) throw Error('มีชื่อบัญชีนี้แล้ว')
        a = { salt, hash, user, id: crypto.randomUUID(), role: list.length ? 'Player' : 'Owner' }
        list.push(a)
        localStorage.setItem(registry, JSON.stringify(list))
      } else if (!a || (await verify(pw, a.salt)) !== a.hash) throw Error('ชื่อหรือรหัสทดสอบไม่ตรงกัน')
      form.reset()
      dialog.close()
      $('signin').textContent = a.user + ' · ' + a.role
      onChange({ role: a.role, id: a.id, user: a.user })
    } catch (e) {
      error.textContent = e.message || 'เข้าสู่ระบบไม่สำเร็จ'
    } finally {
      delete form.dataset.busy
    }
  }
}

export async function recovery(account) {
  if (!account) return
  const a = accounts().find((v) => v.id === account.id)
  if (!a) return
  const token = crypto.randomUUID()
  const hash = await verify(token, a.salt)
  const list = accounts(),
    target = list.find((v) => v.id === account.id)
  if (!target || target.hash !== a.hash) return
  target.recovery = hash
  localStorage.setItem(registry, JSON.stringify(list))
  prompt('คัดลอกรหัสกู้คืนเก็บไว้ส่วนตัว • ใช้ครั้งเดียวในเบราว์เซอร์นี้', token)
}
