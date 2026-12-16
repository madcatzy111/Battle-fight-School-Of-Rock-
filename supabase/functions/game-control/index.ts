import { createClient } from 'npm:@supabase/supabase-js@2.95.0'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json; charset=utf-8',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: corsHeaders })

const fail = (message: string, status = 400) => json({ error: message }, status)

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return fail('Method not allowed', 405)

  try {
    const url = Deno.env.get('SUPABASE_URL')
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!url || !serviceKey) return fail('Server configuration is incomplete', 500)

    const authorization = req.headers.get('Authorization') || ''
    const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : ''
    if (!token) return fail('ต้องเข้าสู่ระบบก่อน', 401)

    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
    const { data: authData, error: authError } = await admin.auth.getUser(token)
    const user = authData?.user
    if (authError || !user) return fail('เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่', 401)

    const { data: roleRow, error: roleError } = await admin
      .from('user_roles').select('role').eq('user_id', user.id).maybeSingle()
    if (roleError) throw roleError
    const role = roleRow?.role || 'Player'
    const isStaff = ['Owner', 'Admin', 'Moderator'].includes(role)
    const isManager = ['Owner', 'Admin'].includes(role)
    const body = await req.json().catch(() => ({}))
    const action = String(body.action || '')

    const must = async (query: any) => {
      const { data, error } = await query
      if (error) throw error
      return data
    }
    const audit = async (name: string, target: string | null, details: Record<string, unknown> = {}) => {
      await must(admin.from('admin_audit_log').insert({
        actor_user_id: user.id, target_user_id: target, action: name, details,
      }))
    }
    const enqueue = async (target: string, command: string, payload: Record<string, unknown> = {}) =>
      must(admin.from('admin_commands').insert({
        target_user_id: target, action: command, payload, requested_by: user.id,
      }).select('id').single())

    if (action === 'player_presence') {
      const { data: activeBan, error: banError } = await admin.from('player_bans')
        .select('reason,expires_at').eq('user_id', user.id).is('lifted_at', null)
        .order('created_at', { ascending: false }).limit(1).maybeSingle()
      if (banError) throw banError
      if (activeBan && (!activeBan.expires_at || new Date(activeBan.expires_at).getTime() > Date.now())) {
        return json({ error: 'บัญชีนี้ถูกระงับ: ' + activeBan.reason, banned: true }, 403)
      }
      const character = body.character_id
        ? await must(admin.from('characters').select('id,character_name')
            .eq('id', body.character_id).eq('user_id', user.id).maybeSingle())
        : await must(admin.from('characters').select('id,character_name')
            .eq('user_id', user.id).order('updated_at', { ascending: false }).limit(1).maybeSingle())
      const session = await must(admin.from('player_sessions').insert({
        user_id: user.id,
        character_id: character?.id || null,
        device_label: String(body.device_label || 'Web').slice(0, 100),
        app_version: String(body.app_version || 'web').slice(0, 40),
        platform: String(body.platform || 'web').slice(0, 30),
        last_seen_at: new Date().toISOString(),
      }).select('id').single())
      await must(admin.from('game_events').insert({
        event_type: 'player_join', actor_user_id: user.id,
        actor_name: character?.character_name || user.email?.split('@')[0] || 'Player',
        details: { session_id: session.id },
      }))
      return json({ session_id: session.id, role })
    }

    if (action === 'heartbeat') {
      if (!body.session_id) return fail('session_id is required')
      await must(admin.from('player_sessions').update({ last_seen_at: new Date().toISOString() })
        .eq('id', body.session_id).eq('user_id', user.id).is('disconnected_at', null))
      return json({ ok: true })
    }

    if (action === 'player_leave') {
      if (!body.session_id) return fail('session_id is required')
      const session = await must(admin.from('player_sessions').update({
        disconnected_at: new Date().toISOString(), last_seen_at: new Date().toISOString(),
      }).eq('id', body.session_id).eq('user_id', user.id).is('disconnected_at', null)
        .select('character_id').maybeSingle())
      if (session) {
        const character = session.character_id
          ? await must(admin.from('characters').select('character_name').eq('id', session.character_id).maybeSingle())
          : null
        await must(admin.from('game_events').insert({
          event_type: 'player_leave', actor_user_id: user.id,
          actor_name: character?.character_name || user.email?.split('@')[0] || 'Player',
        }))
      }
      return json({ ok: true })
    }

    if (action === 'poll_commands') {
      const now = new Date().toISOString()
      const commands = await must(admin.from('admin_commands')
        .update({ status: 'delivered', delivered_at: now })
        .eq('target_user_id', user.id).eq('status', 'pending')
        .select('id,action,payload,created_at'))
      const announcements = await must(admin.from('game_announcements')
        .select('id,message,channel,starts_at,ends_at')
        .eq('active', true).lte('starts_at', now)
        .or('ends_at.is.null,ends_at.gt.' + now)
        .order('created_at', { ascending: false }).limit(20))
      return json({ commands, announcements })
    }

    if (action === 'ack_command') {
      if (!body.command_id || !['completed', 'failed'].includes(body.status)) return fail('Invalid command acknowledgement')
      await must(admin.from('admin_commands').update({
        status: body.status, completed_at: new Date().toISOString(),
        result: typeof body.result === 'object' && body.result ? body.result : {},
      }).eq('id', body.command_id).eq('target_user_id', user.id).eq('status', 'delivered'))
      return json({ ok: true })
    }

    if (action === 'player_event') {
      const allowed = ['player_kill','player_death','suicide','drowning','vehicle_collision','job_complete']
      if (!allowed.includes(body.event_type)) return fail('Unsupported game event')
      await must(admin.from('game_events').insert({
        event_type: body.event_type, actor_user_id: user.id,
        target_user_id: typeof body.target_user_id === 'string' ? body.target_user_id : null,
        actor_name: String(body.actor_name || '').slice(0, 32),
        target_name: String(body.target_name || '').slice(0, 32),
        details: typeof body.details === 'object' && body.details ? body.details : {},
      }))
      return json({ ok: true })
    }

    if (action === 'update_character_appearance') {
      const characterId = String(body.character_id || '')
      if (!/^[0-9a-f-]{36}$/i.test(characterId)) return fail('รหัสตัวละครไม่ถูกต้อง')
      const character = await must(admin.from('characters').select('id,outfit,gender')
        .eq('id', characterId).eq('user_id', user.id).maybeSingle())
      if (!character) return fail('ไม่พบตัวละครในบัญชีนี้', 404)
      const input = body.appearance && typeof body.appearance === 'object' ? body.appearance : {}
      const allowedGenders = ['male', 'female']
      const allowedHair = ['short', 'spiky', 'crew', 'long', 'ponytail', 'bald']
      const allowedTops = ['mechanic_uniform', 'school_uniform', 'streetwear', 'jacket']
      const allowedBottoms = ['work_pants', 'jeans', 'shorts']
      const allowedSkin = ['#f2c9a5', '#d9a078', '#b97850', '#8c563d', '#f5dfc5']
      const allowedColors = ['#263b66', '#a52c35', '#222831', '#e0b12c', '#f0f0f0', '#2b6b4b', '#7b4d9e']
      const pick = (value: unknown, allowed: string[], fallback: string) =>
        typeof value === 'string' && allowed.includes(value) ? value : fallback
      const current = character.outfit && typeof character.outfit === 'object' ? character.outfit : {}
      const appearance = {
        gender: pick(input.gender, allowedGenders, 'male'),
        hair: pick(input.hair, allowedHair, 'short'),
        top: pick(input.top, allowedTops, 'mechanic_uniform'),
        bottom: pick(input.bottom, allowedBottoms, 'work_pants'),
        skinColor: pick(input.skinColor, allowedSkin, '#d9a078'),
        hairColor: pick(input.hairColor, allowedColors, '#222831'),
        outfitColor: pick(input.outfitColor, allowedColors, '#263b66'),
      }
      const outfit = { ...current, appearance }
      await must(admin.from('characters').update({
        gender: appearance.gender, outfit, updated_at: new Date().toISOString(),
      }).eq('id', characterId).eq('user_id', user.id))
      return json({ ok: true, appearance })
    }

    if (action === 'save_character') {
      const snapshot = body.snapshot && typeof body.snapshot === 'object' ? body.snapshot : null
      if (!snapshot) return fail('ข้อมูลตัวละครไม่ถูกต้อง')
      const name = String(snapshot.name || user.email?.split('@')[0] || 'Player').trim().slice(0, 32)
      if (name.length < 2) return fail('ชื่อตัวละครต้องมีอย่างน้อย 2 ตัวอักษร')
      const x = Number(snapshot.x || 0), z = Number(snapshot.z || 0)
      if (!Number.isFinite(x) || !Number.isFinite(z) || Math.abs(x) > 10240 || Math.abs(z) > 10240) return fail('ตำแหน่งตัวละครอยู่นอกแผนที่')
      const requestedCash = Math.max(0, Math.floor(Number(snapshot.money) || 0))
      const requestedBank = Math.max(0, Math.floor(Number(snapshot.bank) || 0))
      const requestedLevel = Math.max(1, Math.min(1000, Math.floor(Number(snapshot.level) || 1)))
      const requestedXp = Math.max(0, Math.floor(Number(snapshot.xp) || 0))
      const characterId = typeof body.character_id === 'string' ? body.character_id : null
      let character = characterId
        ? await must(admin.from('characters').select('id,level,experience,currency,premium_currency,bank_balance,updated_at')
            .eq('id', characterId).eq('user_id', user.id).maybeSingle())
        : await must(admin.from('characters').select('id,level,experience,currency,premium_currency,bank_balance,updated_at')
            .eq('user_id', user.id).order('updated_at', { ascending: false }).limit(1).maybeSingle())
      const now = new Date()
      if (!character) {
        const cash = Math.min(650, requestedCash)
        const outfit = { ...snapshot, level: 1, xp: 0, money: cash, credits: 0, bank: 0 }
        const created = await must(admin.from('characters').insert({
          user_id: user.id, character_name: name,
          gender: 'male', institution: String(body.institution || 'Riverside').slice(0, 80),
          outfit, level: 1, experience: 0, currency: cash, premium_currency: 0, bank_balance: 0,
          position: { x, y: 0, z, district: 'Riverside City' }, updated_at: now.toISOString(),
        }).select('id,level,experience,currency,premium_currency,bank_balance').single())
        return json({ id: created.id, level: created.level, xp: created.experience, money: created.currency, credits: created.premium_currency, bank: created.bank_balance })
      }
      const elapsed = Math.max(1, Math.min(60, (now.getTime() - new Date(character.updated_at).getTime()) / 1000 || 1))
      const maxEarn = Math.max(500, Math.floor(elapsed * 100))
      const oldTotal = Number(character.currency) + Number(character.bank_balance)
      const requestedTotal = requestedCash + requestedBank
      const allowedTotal = oldTotal + maxEarn
      let cash = requestedCash
      let bank = requestedBank
      if (requestedTotal > allowedTotal) {
        const excess = requestedTotal - allowedTotal
        const reduceBank = Math.min(bank, excess)
        bank -= reduceBank
        cash = Math.max(0, cash - (excess - reduceBank))
      }
      let level = Number(character.level)
      let xp = Number(character.experience)
      let xpEarned = 0
      if (requestedLevel >= level) {
        let calcLevel = level
        let remaining = xp
        while (calcLevel < requestedLevel && calcLevel < 1000) {
          const threshold = calcLevel * 100
          xpEarned += Math.max(0, threshold - remaining)
          remaining = 0
          calcLevel++
        }
        xpEarned += requestedXp
        xpEarned -= xp
        const maxXpEarn = Math.max(500, Math.floor(elapsed * 120))
        if (xpEarned >= 0 && xpEarned <= maxXpEarn) {
          level = requestedLevel
          xp = requestedXp
        } else if (requestedLevel === Number(character.level) && requestedXp < Number(character.experience)) {
          // Keep current progression if a client sends a stale or regressed snapshot.
        }
      }
      const outfit = {
        ...snapshot, level, xp, money: cash,
        credits: Number(character.premium_currency), bank,
      }
      const updated = await must(admin.from('characters').update({
        character_name: name, institution: String(body.institution || 'Riverside').slice(0, 80),
        outfit, level, experience: xp, currency: cash, bank_balance: bank,
        position: { x, y: 0, z, district: 'Riverside City' }, updated_at: now.toISOString(),
      }).eq('id', character.id).eq('user_id', user.id)
        .select('id,level,experience,currency,premium_currency,bank_balance').single())
      const aliases = {
        weapon_pistol: 'Colt', weapon_revolver: 'ลูกโม่', weapon_rifle: 'M4A1',
        weapon_shotgun: 'Shotgun', weapon_smg: 'Uzi', weapon_rpg: 'RPG',
        weapon_minigun: 'Minigun', weapon_sniper: 'Sniper', weapon_bat: 'ไม้เบสบอล',
        weapon_grenade: 'ระเบิด', weapon_molotov: 'ระเบิดขวด', weapon_knuckles: 'สนับมือ',
        weapon_crystal: 'ผลึกแสง', weapon_knife: 'มีดพลังงาน', weapon_energy_blade: 'ดาบอรุณ',
      }
      const savedItems = Array.isArray(snapshot.items) ? snapshot.items : []
      const itemCounts = new Map<string, number>()
      for (const item of savedItems) itemCounts.set(String(item), (itemCounts.get(String(item)) || 0) + 1)
      const ownedVehicles = new Set(Array.isArray(snapshot.owned) ? snapshot.owned : [])
      const grants = await must(admin.from('player_inventory').select('id,sku,quantity')
        .eq('user_id', user.id).eq('source', 'admin_grant'))
      for (const grant of grants) {
        const isVehicle = ['school_bus','police_bike'].includes(grant.sku)
        const itemName = aliases[grant.sku] || grant.sku
        const available = isVehicle
          ? (ownedVehicles.has(grant.sku) ? 1 : 0)
          : Math.max(0, itemCounts.get(itemName) || 0)
        const keep = Math.min(Number(grant.quantity), available)
        if (keep <= 0) {
          await must(admin.from('player_inventory').delete().eq('id', grant.id).eq('user_id', user.id))
        } else {
          if (keep !== Number(grant.quantity)) await must(admin.from('player_inventory').update({ quantity: keep }).eq('id', grant.id).eq('user_id', user.id))
          if (!isVehicle) itemCounts.set(itemName, Math.max(0, available - keep))
        }
      }
      const cashDelta = cash - Number(character.currency)
      const bankDelta = bank - Number(character.bank_balance)
      if (cashDelta) await must(admin.from('economy_ledger').insert({
        user_id: user.id, character_id: character.id, currency: 'cash',
        delta: cashDelta, balance_after: cash, reason: 'game_progress_sync', actor_user_id: user.id,
      }))
      if (bankDelta) await must(admin.from('economy_ledger').insert({
        user_id: user.id, character_id: character.id, currency: 'bank',
        delta: bankDelta, balance_after: bank, reason: 'bank_transfer', actor_user_id: user.id,
      }))
      return json({ id: updated.id, level: updated.level, xp: updated.experience, money: updated.currency, credits: updated.premium_currency, bank: updated.bank_balance })
    }

    if (action === 'storefront') {
      const products = await must(admin.from('store_products')
        .select('id,sku,title,description,price_minor,currency,product_type,item_payload')
        .eq('active', true).order('created_at', { ascending: false }).limit(200))
      return json({ products })
    }

    if (action === 'my_purchases') {
      const purchases = await must(admin.from('purchases')
        .select('id,product_id,provider,amount_minor,currency,status,created_at,paid_at,fulfilled_at')
        .eq('user_id', user.id).order('created_at', { ascending: false }).limit(100))
      return json({ purchases })
    }

    if (action === 'create_purchase') {
      const productId = String(body.product_id || '')
      if (!/^[0-9a-f-]{36}$/i.test(productId)) return fail('เลือกสินค้าไม่ถูกต้อง')
      const product = await must(admin.from('store_products')
        .select('id,price_minor,currency,active').eq('id', productId).maybeSingle())
      if (!product || !product.active) return fail('สินค้านี้ปิดขายหรือไม่มีอยู่แล้ว', 404)
      const purchase = await must(admin.from('purchases').insert({
        user_id: user.id, product_id: product.id, provider: 'payment_not_configured',
        amount_minor: product.price_minor, currency: product.currency, status: 'pending',
      }).select('id,status,amount_minor,currency').single())
      await must(admin.from('game_events').insert({
        event_type: 'purchase', actor_user_id: user.id,
        details: { purchase_id: purchase.id, product_id: product.id, status: 'pending' },
      }))
      return json({ purchase })
    }

    if (!isStaff) return fail('ไม่มีสิทธิ์เข้าถึงส่วนผู้ดูแล', 403)

    if (action === 'dashboard') {
      const [usersResult, profiles, roles, characters, sessions, bans, products, purchases, events, announcements, servers] =
        await Promise.all([
          admin.auth.admin.listUsers({ page: 1, perPage: 500 }),
          must(admin.from('player_profiles').select('user_id,display_name')),
          must(admin.from('user_roles').select('user_id,role')),
          must(admin.from('characters').select('id,user_id,character_name,institution,level,experience,currency,premium_currency,bank_balance,position,updated_at')),
          must(admin.from('player_sessions').select('id,user_id,character_id,connected_at,disconnected_at,last_seen_at,device_label,platform').order('last_seen_at', { ascending: false }).limit(1000)),
          must(admin.from('player_bans').select('id,user_id,reason,created_at,expires_at,lifted_at').order('created_at', { ascending: false }).limit(300)),
          must(admin.from('store_products').select('id,sku,title,description,price_minor,currency,product_type,item_payload,active,created_at,updated_at').order('created_at', { ascending: false }).limit(300)),
          must(admin.from('purchases').select('id,user_id,product_id,provider,provider_reference,amount_minor,currency,status,created_at,paid_at,fulfilled_at').order('created_at', { ascending: false }).limit(300)),
          must(admin.from('game_events').select('id,event_type,actor_user_id,target_user_id,actor_name,target_name,details,created_at').order('created_at', { ascending: false }).limit(150)),
          must(admin.from('game_announcements').select('id,message,channel,active,created_by,starts_at,ends_at,created_at').order('created_at', { ascending: false }).limit(100)),
          must(admin.from('game_servers').select('*').order('updated_at', { ascending: false })),
        ])
      if (usersResult.error) throw usersResult.error
      const profilesById = new Map(profiles.map((x: any) => [x.user_id, x]))
      const rolesById = new Map(roles.map((x: any) => [x.user_id, x.role]))
      const charsById = new Map<string, any[]>()
      for (const c of characters) charsById.set(c.user_id, [...(charsById.get(c.user_id) || []), c])
      const sessionsById = new Map<string, any[]>()
      for (const s of sessions) sessionsById.set(s.user_id, [...(sessionsById.get(s.user_id) || []), s])
      const nowMs = Date.now()
      const players = (usersResult.data.users || []).map((u: any) => {
        const list = sessionsById.get(u.id) || []
        const latest = list[0]
        const online = !!latest && !latest.disconnected_at && nowMs - new Date(latest.last_seen_at || latest.connected_at).getTime() < 65000
        return {
          user_id: u.id, email: u.email || '',
          display_name: (profilesById.get(u.id) as any)?.display_name || u.email?.split('@')[0] || 'Player',
          role: rolesById.get(u.id) || 'Player',
          characters: charsById.get(u.id) || [],
          online, last_seen_at: latest?.last_seen_at || latest?.connected_at || null,
          device_label: latest?.device_label || null,
          banned: bans.some((b: any) => b.user_id === u.id && !b.lifted_at && (!b.expires_at || new Date(b.expires_at).getTime() > nowMs)),
        }
      })
      return json({
        role, summary: {
          users: players.length, online: players.filter((p: any) => p.online).length,
          activeBans: players.filter((p: any) => p.banned).length,
          pendingPurchases: purchases.filter((p: any) => p.status === 'pending').length,
        },
        players, bans, products, purchases, events, announcements, servers,
      })
    }

    if (!isManager && !['ban','unban','kick','warn','teleport'].includes(action)) {
      return fail('คำสั่งนี้สงวนสิทธิ์ Owner/Admin', 403)
    }

    const targetId = String(body.target_user_id || '')
    if (['ban','unban','kick','warn','teleport','grant_item','grant_weapon','grant_vehicle',
      'grant_cash','adjust_cash','set_cash','grant_gems','adjust_gems','set_gems','set_level','set_role'].includes(action)) {
      if (!/^[0-9a-f-]{36}$/i.test(targetId)) return fail('กรุณาเลือกผู้เล่น')
      const { data: targetUser, error: targetError } = await admin.auth.admin.getUserById(targetId)
      if (targetError || !targetUser?.user) return fail('ไม่พบผู้เล่น', 404)
      const targetRoleRow = await must(admin.from('user_roles').select('role').eq('user_id', targetId).maybeSingle())
      const targetRole = targetRoleRow?.role || 'Player'
      if (role === 'Admin' && ['Owner','Admin'].includes(targetRole)) return fail('ไม่สามารถจัดการบัญชี Owner/Admin ได้', 403)
      if (role === 'Moderator' && targetRole !== 'Player') return fail('Moderator จัดการได้เฉพาะผู้เล่นทั่วไป', 403)
      if (targetId === user.id && ['ban','kick','set_role'].includes(action)) return fail('ไม่สามารถจัดการบัญชีตัวเองด้วยคำสั่งนี้ได้')
    }

    if (action === 'ban') {
      const reason = String(body.reason || '').trim().slice(0, 500)
      if (reason.length < 3) return fail('กรุณาระบุเหตุผลการแบน')
      const durationHours = Number(body.duration_hours || 0)
      if (!Number.isInteger(durationHours) || durationHours < 0 || durationHours > 8760) return fail('ระยะเวลาแบนต้องอยู่ระหว่าง 0 ถึง 8760 ชั่วโมง')
      const expiresAt = durationHours ? new Date(Date.now() + durationHours * 3600000).toISOString() : null
      await must(admin.from('player_bans').update({ lifted_at: new Date().toISOString(), lifted_by: user.id })
        .eq('user_id', targetId).is('lifted_at', null))
      await must(admin.from('player_bans').insert({ user_id: targetId, reason, banned_by: user.id, expires_at: expiresAt }))
      await enqueue(targetId, 'kick', { reason: 'บัญชีถูกระงับ: ' + reason })
      await audit('ban_player', targetId, { reason, expires_at: expiresAt })
      return json({ ok: true })
    }

    if (action === 'unban') {
      const changed = await must(admin.from('player_bans').update({
        lifted_at: new Date().toISOString(), lifted_by: user.id,
      }).eq('user_id', targetId).is('lifted_at', null).select('id'))
      await audit('unban_player', targetId, { count: changed.length })
      return json({ ok: true, count: changed.length })
    }

    if (action === 'kick') {
      const command = await enqueue(targetId, 'kick', { reason: String(body.reason || 'ผู้ดูแลตัดการเชื่อมต่อ').slice(0, 240) })
      await audit('kick_player', targetId, { command_id: command.id })
      return json({ ok: true, command_id: command.id })
    }

    if (action === 'warn') {
      const message = String(body.message || '').trim().slice(0, 240)
      if (message.length < 2) return fail('กรุณากรอกข้อความตักเตือน')
      const command = await enqueue(targetId, 'warn', { message })
      await audit('warn_player', targetId, { message, command_id: command.id })
      return json({ ok: true, command_id: command.id })
    }

    if (action === 'teleport') {
      const x = Number(body.x), z = Number(body.z)
      if (!Number.isFinite(x) || !Number.isFinite(z) || Math.abs(x) > 10240 || Math.abs(z) > 10240) return fail('พิกัดอยู่นอกขอบเขตเมือง')
      const command = await enqueue(targetId, 'teleport', { x, z, district: String(body.district || 'Riverside City').slice(0, 80) })
      await audit('teleport_player', targetId, { x, z, command_id: command.id })
      return json({ ok: true, command_id: command.id })
    }

    if (['grant_item','grant_weapon','grant_vehicle'].includes(action)) {
      const sku = String(body.sku || '').trim()
      const quantity = Math.max(1, Math.min(action === 'grant_vehicle' ? 1 : 100, Math.floor(Number(body.quantity) || 1)))
      if (!/^[a-z0-9_-]{2,80}$/i.test(sku)) return fail('รหัสไอเทมไม่ถูกต้อง')
      const character = await must(admin.from('characters').select('id').eq('user_id', targetId)
        .order('updated_at', { ascending: false }).limit(1).maybeSingle())
      if (!character) return fail('ผู้เล่นยังไม่มีตัวละคร')
      await must(admin.from('player_inventory').insert({
        user_id: targetId, character_id: character.id, sku, quantity, source: 'admin_grant',
        source_reference: 'admin:' + user.id,
      }))
      const command = await enqueue(targetId, 'inventory_refresh', { sku, quantity, item_type: action.slice(6) })
      await audit(action, targetId, { sku, quantity, command_id: command.id })
      return json({ ok: true })
    }

    if (['grant_cash','adjust_cash','set_cash','grant_gems','adjust_gems','set_gems'].includes(action)) {
      const isGems = action.endsWith('gems')
      const field = isGems ? 'premium_currency' : 'currency'
      const currency = isGems ? 'gems' : 'cash'
      const character = await must(admin.from('characters').select('id,level,experience,currency,premium_currency,bank_balance,outfit')
        .eq('user_id', targetId).order('updated_at', { ascending: false }).limit(1).maybeSingle())
      if (!character) return fail('ผู้เล่นยังไม่มีตัวละคร')
      const current = Number(character[field] || 0)
      const amount = Number(body.amount)
      if (!Number.isSafeInteger(amount) || amount < 0 && action.startsWith('grant_')) return fail('จำนวนไม่ถูกต้อง')
      let next = action.startsWith('set_') ? amount : current + amount
      if (!Number.isSafeInteger(next) || next < 0 || next > 9000000000000) return fail('ยอดคงเหลืออยู่นอกขอบเขต')
      const delta = next - current
      const outfit = { ...(character.outfit || {}), money: isGems ? Number(character.currency) : next,
        credits: isGems ? next : Number(character.premium_currency), bank: Number(character.bank_balance),
        level: Number(character.level), xp: Number(character.experience) }
      await must(admin.from('characters').update({ [field]: next, outfit, updated_at: new Date().toISOString() }).eq('id', character.id))
      if (delta) await must(admin.from('economy_ledger').insert({
        user_id: targetId, character_id: character.id, currency, delta, balance_after: next,
        reason: String(body.reason || 'ปรับยอดโดยผู้ดูแล').slice(0, 240), actor_user_id: user.id,
      }))
      const command = await enqueue(targetId, 'stats_refresh', { [isGems ? 'credits' : 'money']: next })
      await audit(action, targetId, { previous: current, next, delta, reason: body.reason || '' })
      return json({ ok: true, balance: next, command_id: command.id })
    }

    if (action === 'set_level') {
      const level = Math.max(1, Math.min(1000, Math.floor(Number(body.level) || 1)))
      const character = await must(admin.from('characters').select('id,experience,currency,premium_currency,bank_balance,outfit')
        .eq('user_id', targetId).order('updated_at', { ascending: false }).limit(1).maybeSingle())
      if (!character) return fail('ผู้เล่นยังไม่มีตัวละคร')
      const outfit = { ...(character.outfit || {}), level, xp: 0,
        money: Number(character.currency), credits: Number(character.premium_currency), bank: Number(character.bank_balance) }
      await must(admin.from('characters').update({ level, experience: 0, outfit, updated_at: new Date().toISOString() }).eq('id', character.id))
      const command = await enqueue(targetId, 'stats_refresh', { level, xp: 0 })
      await audit('set_player_level', targetId, { level, command_id: command.id })
      return json({ ok: true, level })
    }

    if (action === 'announce') {
      const message = String(body.message || '').trim().slice(0, 240)
      if (message.length < 2) return fail('ข้อความประชาสัมพันธ์สั้นเกินไป')
      const announcement = await must(admin.from('game_announcements').insert({
        message, channel: ['global','system','department'].includes(body.channel) ? body.channel : 'global',
        created_by: user.id,
      }).select('id').single())
      await must(admin.from('game_events').insert({
        event_type: 'announcement', actor_user_id: user.id,
        actor_name: user.email?.split('@')[0] || 'Admin', details: { message },
      }))
      await audit('publish_announcement', null, { announcement_id: announcement.id, message })
      return json({ ok: true, announcement_id: announcement.id })
    }

    if (action === 'create_product') {
      if (!isManager) return fail('Owner/Admin เท่านั้นที่จัดการสินค้าได้', 403)
      const sku = String(body.sku || '').trim()
      const title = String(body.title || '').trim().slice(0, 100)
      const productType = ['item','weapon','vehicle','gems','bundle'].includes(body.product_type) ? body.product_type : 'item'
      const price = Number(body.price_minor)
      if (!/^[a-z0-9_-]{2,80}$/i.test(sku) || title.length < 2 || !Number.isSafeInteger(price) || price < 0) return fail('ข้อมูลสินค้าไม่ถูกต้อง')
      const product = await must(admin.from('store_products').insert({
        sku, title, description: String(body.description || '').slice(0, 1000),
        price_minor: price, currency: 'THB', product_type: productType,
        item_payload: typeof body.item_payload === 'object' && body.item_payload ? body.item_payload : {},
        active: true,
      }).select('id').single())
      await audit('create_store_product', null, { product_id: product.id, sku, product_type: productType })
      return json({ ok: true, product_id: product.id })
    }

    if (action === 'toggle_product') {
      if (!isManager) return fail('Owner/Admin เท่านั้นที่จัดการสินค้าได้', 403)
      await must(admin.from('store_products').update({ active: !!body.active, updated_at: new Date().toISOString() }).eq('id', body.product_id))
      await audit('toggle_store_product', null, { product_id: body.product_id, active: !!body.active })
      return json({ ok: true })
    }

    if (action === 'fail_purchase') {
      if (!isManager) return fail('Owner/Admin เท่านั้นที่จัดการคำสั่งซื้อได้', 403)
      await must(admin.from('purchases').update({ status: 'failed' })
        .eq('id', body.purchase_id).eq('status', 'pending'))
      await audit('fail_purchase', null, { purchase_id: body.purchase_id })
      return json({ ok: true })
    }

    if (action === 'set_role') {
      if (role !== 'Owner') return fail('Owner เท่านั้นที่กำหนดสิทธิ์ผู้ดูแลได้', 403)
      const nextRole = ['Player','Moderator','Admin'].includes(body.role) ? body.role : null
      if (!nextRole || !targetId || targetId === user.id) return fail('บทบาทหรือผู้เล่นไม่ถูกต้อง')
      await must(admin.from('user_roles').upsert({
        user_id: targetId, role: nextRole, granted_by: user.id, granted_at: new Date().toISOString(),
      }))
      await audit('set_user_role', targetId, { role: nextRole })
      return json({ ok: true })
    }

    return fail('ไม่รู้จักคำสั่งนี้')
  } catch (error) {
    console.error('game-control error:', error)
    return fail(error instanceof Error ? error.message : 'Internal server error', 500)
  }
})
