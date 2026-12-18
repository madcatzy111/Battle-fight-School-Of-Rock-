import { createClient } from 'npm:@supabase/supabase-js@2.95.0'

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json; charset=utf-8',
}
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers })

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers })
  if (req.method !== 'POST') return reply({ error: 'Method not allowed' }, 405)
  try {
    const url = Deno.env.get('SUPABASE_URL')
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!url || !serviceKey) return reply({ error: 'Server configuration incomplete' }, 500)
    const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '')
    if (!token) return reply({ error: 'กรุณาเข้าสู่ระบบก่อน' }, 401)

    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
    const { data: auth, error: authError } = await admin.auth.getUser(token)
    if (authError || !auth.user) return reply({ error: 'เซสชันหมดอายุ' }, 401)

    const body = await req.json().catch(() => ({}))
    const characterId = typeof body.character_id === 'string' ? body.character_id : ''
    const action = String(body.action || '')
    if (!characterId || !['inventory_list', 'resource_list', 'gather', 'craft', 'claim_gift'].includes(action)) {
      return reply({ error: 'คำขอไม่ถูกต้อง' }, 400)
    }
    const { data: character, error: characterError } = await admin.from('characters')
      .select('id').eq('id', characterId).eq('user_id', auth.user.id).maybeSingle()
    if (characterError) throw characterError
    if (!character) return reply({ error: 'ไม่พบตัวละครของบัญชีนี้' }, 404)

    if (action === 'resource_list') {
      const { data, error } = await admin.from('world_resource_nodes')
        .select('node_id,resource_type,zone_id,x,z,item_id,yield_min,yield_max,respawn_seconds,respawn_at')
        .eq('active', true).order('zone_id').order('node_id')
      if (error) throw error
      return reply({ nodes: data || [] })
    }

    if (action === 'gather') {
      const requestId = String(body.request_id || '')
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId)) {
        return reply({ error: 'ต้องมี request_id แบบ UUID เพื่อป้องกันการเก็บซ้ำ' }, 400)
      }
      const nodeId = String(body.node_id || '')
      if (!/^[a-z0-9_-]{3,80}$/.test(nodeId)) return reply({ error: 'จุดทรัพยากรไม่ถูกต้อง' }, 400)
      const { data, error } = await admin.rpc('inventory_gather_resource', {
        p_user_id: auth.user.id, p_character_id: characterId, p_node_id: nodeId, p_request_id: requestId,
      })
      if (error) return reply({ error: error.message }, 400)
      return reply(data || { ok: true })
    }

    if (action === 'inventory_list') {
      const { data, error } = await admin.from('character_inventory_items')
        .select('item_id,quantity,updated_at').eq('user_id', auth.user.id)
        .eq('character_id', characterId).gt('quantity', 0).order('item_id')
      if (error) throw error
      return reply({ items: data || [] })
    }

    const requestId = String(body.request_id || '')
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId)) {
      return reply({ error: 'ต้องมี request_id แบบ UUID เพื่อป้องกันการรับรางวัลซ้ำ' }, 400)
    }
    const { data, error } = await admin.rpc('inventory_process_action', {
      p_action: action,
      p_user_id: auth.user.id,
      p_character_id: characterId,
      p_request_id: requestId,
      p_npc_id: action === 'claim_gift' ? String(body.npc_id || '') : null,
      p_recipe_id: action === 'craft' ? String(body.recipe_id || '') : null,
    })
    if (error) return reply({ error: error.message }, 400)
    return reply(data || { ok: true })
  } catch (error) {
    console.error('[inventory-control]', error)
    return reply({ error: 'เกิดข้อผิดพลาดของเซิร์ฟเวอร์' }, 500)
  }
})
