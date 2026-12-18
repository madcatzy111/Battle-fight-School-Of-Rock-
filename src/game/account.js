const SUPABASE_URL = 'https://gvizccnudfrhasflgsst.supabase.co'
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_UR0xZSNr3GTf2Grn_s1lSA_v2XBH-Aq'

let clientPromise
function withTimeout(promise, ms, label) {
  let timer
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(label)), ms)
    }),
  ]).finally(() => clearTimeout(timer))
}
let activeAccount = null
let roleCache = []
const saveQueues = new Map()

async function supabase() {
  if (!clientPromise) {
    clientPromise = import('https://esm.sh/@supabase/supabase-js@2').then(({ createClient }) =>
      createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
          storage: window.localStorage,
        },
      }),
    )
  }
  return clientPromise
}

async function accountFromSession(client, session) {
  if (!session?.user) return null
  const user = session.user
  const [{ data: roleRow }, { data: profile }, { data: character }, { data: inventory }] = await Promise.all([
    client.from('user_roles').select('role').eq('user_id', user.id).maybeSingle(),
    client.from('player_profiles').select('display_name').eq('user_id', user.id).maybeSingle(),
    client
      .from('characters')
      .select('id,character_name,institution,outfit,level,experience,currency,premium_currency,bank_balance,position,updated_at')
      .eq('user_id', user.id)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    client.from('player_inventory').select('sku,quantity').eq('user_id', user.id),
  ])
  const label = profile?.display_name || user.user_metadata?.display_name || user.email?.split('@')[0] || 'Player'
  const aliases = {
    weapon_pistol: 'Colt', weapon_revolver: 'ลูกโม่', weapon_rifle: 'M4A1',
    weapon_shotgun: 'Shotgun', weapon_smg: 'Uzi', weapon_rpg: 'RPG',
    weapon_minigun: 'Minigun', weapon_sniper: 'Sniper', weapon_bat: 'ไม้เบสบอล',
    weapon_grenade: 'ระเบิด', weapon_molotov: 'ระเบิดขวด', weapon_knuckles: 'สนับมือ',
    weapon_crystal: 'ผลึกแสง', weapon_knife: 'มีดพลังงาน',
    weapon_energy_blade: 'ดาบอรุณ',
  }
  const vehicleSkus = ['school_bus', 'police_bike']
  const saved = character?.outfit && typeof character.outfit === 'object' ? character.outfit : null
  const savedItems = Array.isArray(saved?.items) ? [...saved.items] : []
  const savedCounts = new Map()
  for (const item of savedItems) savedCounts.set(String(item), (savedCounts.get(String(item)) || 0) + 1)
  const inventoryItems = []
  for (const entry of inventory || []) {
    if (vehicleSkus.includes(entry.sku)) continue
    const itemName = aliases[entry.sku] || entry.sku
    const missing = Math.max(0, Math.min(100, entry.quantity || 1) - (savedCounts.get(itemName) || 0))
    for (let i = 0; i < missing; i++) inventoryItems.push(itemName)
  }
  const inventoryVehicles = (inventory || []).filter((entry) => vehicleSkus.includes(entry.sku)).map((entry) => entry.sku)
  activeAccount = {
    id: user.id,
    user: label.slice(0, 18),
    email: user.email || '',
    role: roleRow?.role || 'Player',
    characterId: character?.id || null,
    cloudSave: saved
      ? {
          ...saved,
          items: [...savedItems, ...inventoryItems],
          owned: [...new Set([...(Array.isArray(saved.owned) ? saved.owned : ['scooter']), ...inventoryVehicles])],
          level: character.level,
          xp: character.experience,
          money: character.currency,
          credits: character.premium_currency || 0,
          bank: character.bank_balance || 0,
        }
      : null,
  }
  roleCache = []
  return activeAccount
}

export function roles(active) {
  return active?.role === 'Owner' ? roleCache : []
}

export async function promote(active, id) {
  if (active?.role !== 'Owner' || !id) return false
  // Role changes are intentionally server-controlled; never grant staff privileges in the browser.
  return false
}

export async function saveCharacter(account, snapshot, schools = []) {
  if (!account?.id || !snapshot) return
  const previous = saveQueues.get(account.id) || Promise.resolve()
  const task = previous.catch(() => {}).then(async () => {
    const result = await gameControl({
      action: 'save_character',
      character_id: account.characterId,
      institution: String(schools[snapshot.school] || 'Riverside').slice(0, 80),
      snapshot,
    })
    account.characterId = result.id
    Object.assign(snapshot, {
      level: result.level,
      xp: result.xp,
      money: result.money,
      credits: result.credits,
      bank: result.bank,
    })
    account.cloudSave = { ...snapshot }
    return result.id
  })
  saveQueues.set(account.id, task)
  try {
    return await task
  } finally {
    if (saveQueues.get(account.id) === task) saveQueues.delete(account.id)
  }
}

export async function accessToken() {
  const client = await supabase()
  const { data, error } = await client.auth.getSession()
  if (error) throw error
  return data.session?.access_token || ''
}

export async function gameControl(payload) {
  const client = await supabase()
  const { data, error } = await client.functions.invoke('game-control', { body: payload })
  if (error) {
    try {
      const body = await error.context?.json?.()
      if (body?.error) throw new Error(body.error)
    } catch (detail) {
      if (detail instanceof Error && detail.message !== error.message) throw detail
    }
    throw error
  }
  if (data?.error) throw new Error(data.error)
  return data
}

export async function recovery(account) {
  if (!account?.email) return
  const client = await supabase()
  const { error } = await client.auth.resetPasswordForEmail(account.email, {
    redirectTo: window.location.href,
  })
  if (error) throw error
}

export function login($, onChange) {
  const dialog = $('account')
  const form = $('loginform')
  const error = $('accountError')
  const submitLogin = $('loginSubmit')
  const register = $('register')
  const recover = $('recover')
  const close = $('accountClose')
  const signout = $('accountLogout')
  let busy = false
  let client
  let lastId = ''
  let syncInFlight = null
  let passwordRecovery = false

  const message = (text, isError = false) => {
    error.textContent = text
    error.dataset.kind = isError ? 'error' : 'info'
  }
  const setBusy = (value) => {
    busy = value
    submitLogin.disabled = value
    register.disabled = value
    recover.disabled = value
    submitLogin.textContent = value ? 'กำลังดำเนินการ…' : passwordRecovery ? 'บันทึกรหัสผ่านใหม่' : 'เข้าสู่ระบบ'
  }
  const syncSession = async (session) => {
    if (!session?.user) {
      lastId = ''
      activeAccount = null
      roleCache = []
      $('signin').textContent = 'เข้าสู่ระบบ / สมัครสมาชิก'
      signout.hidden = true
      onChange(null)
      return
    }
    const userId = session.user.id
    if (lastId === userId) return
    if (syncInFlight?.userId === userId) return syncInFlight.promise
    const promise = (async () => {
      const account = await withTimeout(
        accountFromSession(client, session),
        15000,
        'ตรวจสอบโปรไฟล์เกิน 15 วินาที กรุณาลองเข้าสู่ระบบอีกครั้ง',
      )
      lastId = userId
      $('signin').textContent = account.email
      $('accountStatus').textContent = 'เข้าสู่ระบบแล้ว: ' + account.email
      signout.hidden = false
      onChange(account)
      if (dialog.open && !passwordRecovery) dialog.close()
    })()
    syncInFlight = { userId, promise }
    try {
      return await promise
    } finally {
      if (syncInFlight?.promise === promise) syncInFlight = null
    }
  }

  $('signin').onclick = async () => {
    message('')
    $('accountStatus').textContent = activeAccount
      ? 'เข้าสู่ระบบแล้ว: ' + activeAccount.email
      : 'เข้าสู่ระบบหรือสร้างบัญชีใหม่ด้วยอีเมล'
    if (!dialog.open) dialog.showModal()
  }
  close.onclick = () => dialog.close()
  signout.onclick = async () => {
    if (!client) return
    setBusy(true)
    const { error: signoutError } = await withTimeout(client.auth.signOut(), 15000, 'ออกจากระบบใช้เวลาเกิน 15 วินาที')
    setBusy(false)
    if (signoutError) return message(signoutError.message, true)
    message('ออกจากระบบแล้ว')
  }

  recover.onclick = async () => {
    if (!client) return message('กำลังเชื่อมต่อระบบบัญชี กรุณารอสักครู่')
    const email = $('accountEmail').value.trim()
    if (!email) return message('กรอกอีเมลก่อนขอรีเซ็ตรหัสผ่าน', true)
    setBusy(true)
    try {
      const { error: resetError } = await withTimeout(
        client.auth.resetPasswordForEmail(email, { redirectTo: window.location.href }),
        15000,
        'ส่งอีเมลรีเซ็ตรหัสผ่านใช้เวลาเกิน 15 วินาที',
      )
      if (resetError) throw resetError
      message('ส่งลิงก์ตั้งรหัสผ่านใหม่ไปที่อีเมลแล้ว')
    } catch (e) {
      message(e.message || 'ส่งอีเมลรีเซ็ตรหัสผ่านไม่สำเร็จ', true)
    } finally {
      setBusy(false)
    }
  }

  form.onsubmit = async (event) => {
    event.preventDefault()
    if (busy) return
    if (!client) {
      try {
        client = await withTimeout(supabase(), 12000, 'เชื่อมต่อระบบบัญชีเกิน 12 วินาที กรุณาตรวจสอบอินเทอร์เน็ต')
      } catch (e) {
        clientPromise = null
        message(e.message || 'ระบบบัญชียังไม่พร้อม กรุณาลองใหม่', true)
        return
      }
    }
    const email = $('accountEmail').value.trim().toLowerCase()
    const password = $('secret').value
    const isRegister = event.submitter?.id === 'register'
    if ((!email && !passwordRecovery) || password.length < 8) {
      message('กรอกอีเมลที่ถูกต้องและรหัสผ่านอย่างน้อย 8 ตัวอักษร', true)
      return
    }
    setBusy(true)
    message('')
    try {
      if (passwordRecovery) {
        const { error: updateError } = await withTimeout(
          client.auth.updateUser({ password }),
          15000,
          'เปลี่ยนรหัสผ่านใช้เวลาเกิน 15 วินาที',
        )
        if (updateError) throw updateError
        passwordRecovery = false
        $('accountEmail').disabled = false
        message('เปลี่ยนรหัสผ่านเรียบร้อยแล้ว')
        form.reset()
      } else if (isRegister) {
        const { data, error: signupError } = await withTimeout(
          client.auth.signUp({
            email,
            password,
            options: {
              data: { display_name: email.split('@')[0].slice(0, 32) },
              emailRedirectTo: window.location.href,
            },
          }),
          20000,
          'สมัครสมาชิกใช้เวลาเกิน 20 วินาที กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่',
        )
        if (signupError) throw signupError
        if (data.session) {
          await syncSession(data.session)
          dialog.close()
          form.reset()
        } else {
          message('สมัครสมาชิกแล้ว กรุณาเปิดอีเมลเพื่อยืนยันบัญชีก่อนเข้าสู่ระบบ')
        }
      } else {
        const { data, error: loginError } = await withTimeout(
          client.auth.signInWithPassword({ email, password }),
          20000,
          'เข้าสู่ระบบใช้เวลาเกิน 20 วินาที กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่',
        )
        if (loginError) throw loginError
        await syncSession(data.session)
        dialog.close()
        form.reset()
      }
    } catch (e) {
      message(e.message || 'ดำเนินการไม่สำเร็จ กรุณาลองอีกครั้ง', true)
    } finally {
      setBusy(false)
    }
  }

  ;(async () => {
    try {
      client = await withTimeout(supabase(), 12000, 'โหลดระบบบัญชีเกิน 12 วินาที')
      client.auth.onAuthStateChange((event, session) => {
        if (event === 'PASSWORD_RECOVERY') {
          passwordRecovery = true
          $('accountStatus').textContent = 'ตั้งรหัสผ่านใหม่ • กรอกรหัสผ่านใหม่ด้านล่าง'
          $('accountEmail').value = session?.user?.email || ''
          $('accountEmail').disabled = true
          submitLogin.textContent = 'บันทึกรหัสผ่านใหม่'
          if (!dialog.open) dialog.showModal()
        }
        queueMicrotask(() => syncSession(session).catch((e) => message(e.message, true)))
      })
      const { data, error: sessionError } = await withTimeout(
        client.auth.getSession(),
        10000,
        'ตรวจสอบเซสชันเกิน 10 วินาที',
      )
      if (sessionError) throw sessionError
      await syncSession(data.session)
    } catch (e) {
      if (!client) clientPromise = null
      // Keep the entry controls usable when auth is slow; the sign-in form can retry.
      if (!activeAccount) onChange(null)
      $('accountStatus').textContent = 'ระบบบัญชีกำลังตอบสนองช้า สามารถลองเข้าสู่ระบบใหม่ได้'
      message('เชื่อมต่อระบบบัญชีไม่สำเร็จ: ' + (e.message || 'ตรวจสอบอินเทอร์เน็ต'), true)
    }
  })()
}

export async function inventoryControl(payload) {
  const client = await supabase()
  const { data, error } = await client.functions.invoke('inventory-control', { body: payload })
  if (error) {
    try {
      const body = await error.context?.json?.()
      if (body?.error) throw new Error(body.error)
    } catch (detail) {
      if (detail instanceof Error && detail.message !== error.message) throw detail
    }
    throw error
  }
  if (data?.error) throw new Error(data.error)
  return data
}
