const registry = 'sor-local-v4'
const accounts = () => JSON.parse(localStorage.getItem(registry) || '[]')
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
    error = $('accountError')
  $('signin').onclick = () => {
    error.textContent = ''
    dialog.showModal()
  }
  $('recover').onclick = async () => {
    const user = $('accountName').value.trim().toLowerCase(),
      list = accounts(),
      a = list.find((a) => a.user === user)
    const token = prompt('กรอกรหัสกู้คืนที่ได้รับในเมนูตัวละคร')
    if (!token) return
    if (!a?.recovery || (await verify(token, a.salt)) !== a.recovery) {
      error.textContent = 'รหัสกู้คืนไม่ถูกต้อง'
      return
    }
    const pw = $('secret').value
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
    try {
      const user = $('accountName').value.trim().toLowerCase(),
        pw = $('secret').value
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
      error.textContent = e.message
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
