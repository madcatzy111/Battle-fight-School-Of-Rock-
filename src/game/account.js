const registry = 'sor-local-v4'
const accounts = () => JSON.parse(localStorage.getItem(registry) || '[]')
async function verify(password, salt) {
  if(!globalThis.crypto?.subtle) throw Error('โปรดเปิดผ่าน HTTPS หรือ localhost เพื่อใช้บัญชี')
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
  const url=import.meta.env.VITE_SUPABASE_URL, publicKey=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
  const remote=!!(url&&publicKey)
  let client, resetting=false
  const address=()=> $('accountName').value.trim().toLowerCase()
  const target=location.origin+location.pathname
  function accept(a){
    onChange({role:a.role,id:a.id,user:a.user,session:remote?async()=> (await (await cloud()).auth.getSession()).data.session?.access_token:null})
    form.reset()
    dialog.close()
    $('signin').textContent=(a.user.includes('@')?'ผู้เล่น':a.user)+' · '+a.role
    $('signin').disabled=true
    $('logout').hidden=false
  }
  async function cloud(){
    if(!client)client=import('@supabase/supabase-js').then(({createClient})=>createClient(url,publicKey,{auth:{persistSession:false,autoRefreshToken:true,detectSessionInUrl:true}}))
    return client
  }
  $('logout').onclick=async()=>{
    try { if(client)await (await client).auth.signOut({scope:'local'}) }
    finally {location.replace(target.startsWith('http')?target:location.href)}
  }
  const dialog = $('account'),
    form = $('loginform'),
    error = $('accountError')
  if(remote){
    $('scope').textContent='บัญชีเกม • Supabase'
    $('authTip').textContent='ใช้อีเมลและรหัสผ่าน • เซฟตัวละครยังเก็บในเครื่องนี้'
    $('accountName').type='email'
    $('accountName').placeholder='อีเมล'
    if(location.hash.includes('type=recovery')){
      resetting=true
      $('accountName').disabled=true
      $('register').hidden=$('recover').hidden=true
      $('loginBtn').textContent='ตั้งรหัสผ่านใหม่'
      $('authTip').textContent='กรอกรหัสผ่านใหม่อย่างน้อย 8 ตัว'
      cloud().catch(()=>error.textContent='เชื่อมต่อไม่ได้')
      dialog.showModal()
    }
  }
  $('signin').onclick = () => {
    error.textContent = ''
    dialog.showModal()
  }
  $('recover').onclick = async () => {
    try {
    if(remote){
      if(!address()||!$('accountName').reportValidity())return $('accountName').focus()
      const {error:problem}=await (await cloud()).auth.resetPasswordForEmail(address(),{redirectTo:target})
      if(problem)throw problem
      error.textContent='หากพบอีเมลนี้ โปรดตรวจลิงก์ในกล่องจดหมาย'
      return
    }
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
    } catch(e){error.textContent=e.message}
  }
  $('accountClose').onclick = () => dialog.close()
  form.onsubmit = async (event) => {
    event.preventDefault()
    if (form.dataset.busy) return
    form.dataset.busy = '1'
    error.textContent='กำลังตรวจสอบบัญชี…'
    try {
      const user = $('accountName').value.trim().toLowerCase(),
        pw = $('secret').value
      if(remote){
        if(pw.length<8)throw Error('ใช้รหัสผ่านอย่างน้อย 8 ตัว')
        const {auth}=await cloud()
        if(resetting){
          const {error:issue}=await auth.updateUser({password:pw})
          if(issue)throw issue
          await auth.signOut({scope:'local'})
          location.replace(target)
          return
        }
        const params={email:user,password:pw}
        const {data,error:issue}=event.submitter?.id==='register'?await auth.signUp({...params,options:{emailRedirectTo:target}}):await auth.signInWithPassword(params)
        if(issue)throw issue
        if(!data.session){error.textContent='ตรวจอีเมลเพื่อยืนยัน แล้วกลับเข้าสู่ระบบ';return}
        return accept({user,id:'cloud-'+data.user.id,role:'Player'})
      }
      if (user.length < 3 || pw.length < 8) throw Error('ชื่ออย่างน้อย 3 ตัว • รหัสทดสอบอย่างน้อย 8 ตัว')
      let a = accounts().find((k) => k.user === user)
      if (event.submitter?.id === 'register') {
        if (a) throw Error('มีชื่อบัญชีนี้แล้ว')
        const salt = Array.from(crypto.getRandomValues(new Uint8Array(16))),
          hash = await verify(pw, salt)
        const list = accounts()
        if (list.some((k) => k.user === user)) throw Error('มีชื่อบัญชีนี้แล้ว')
        a = { salt, hash, user, id: crypto.randomUUID(), role: 'Player' }
        list.push(a)
        localStorage.setItem(registry, JSON.stringify(list))
      } else if (!a || (await verify(pw, a.salt)) !== a.hash) throw Error('ชื่อหรือรหัสทดสอบไม่ตรงกัน')
      accept(a)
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
