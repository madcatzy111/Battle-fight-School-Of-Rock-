import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.95.0'

const SUPABASE_URL = 'https://gvizccnudfrhasflgsst.supabase.co'
const SUPABASE_KEY = 'sb_publishable_UR0xZSNr3GTf2Grn_s1lSA_v2XBH-Aq'
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
})
const $ = (id) => document.getElementById(id)
let snapshot = null
let selected = null
let toastTimer

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[c])
}
function money(value) {
  return '฿' + Number(value || 0).toLocaleString('th-TH')
}
function gems(value) {
  return Number(value || 0).toLocaleString('th-TH') + ' ◆'
}
function time(value) {
  return value ? new Date(value).toLocaleString('th-TH') : '—'
}
function toast(message, error = false) {
  const node = $('toast')
  node.textContent = message
  node.className = 'toast show' + (error ? ' error' : '')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => node.classList.remove('show'), 3500)
}
async function api(payload) {
  const { data, error } = await supabase.functions.invoke('game-control', { body: payload })
  if (error) throw new Error(error.message || 'เชื่อมต่อ Backend ไม่สำเร็จ')
  if (data?.error) throw new Error(data.error)
  return data
}
function showLogin(message = '') {
  $('loginView').hidden = false
  $('adminApp').hidden = true
  $('loginMessage').textContent = message
}
function showDashboard() {
  $('loginView').hidden = true
  $('adminApp').hidden = false
}
async function refresh() {
  const data = await api({ action: 'dashboard' })
  snapshot = data
  $('staffIdentity').textContent = 'สิทธิ์ ' + data.role
  $('metricUsers').textContent = data.summary.users.toLocaleString('th-TH')
  $('metricOnline').textContent = data.summary.online.toLocaleString('th-TH')
  $('metricBans').textContent = data.summary.activeBans.toLocaleString('th-TH')
  $('metricOrders').textContent = data.summary.pendingPurchases.toLocaleString('th-TH')
  renderPlayers()
  renderProducts()
  renderOrders()
  renderModeration()
  renderServers()
  renderEvents()
}
function renderPlayers() {
  const q = $('playerSearch').value.trim().toLowerCase()
  const players = snapshot.players.filter((p) => {
    const chars = p.characters.map((c) => c.character_name + ' ' + c.institution).join(' ')
    return [p.email,p.display_name,chars].join(' ').toLowerCase().includes(q)
  })
  $('playerRows').innerHTML = players.map((p) => {
    const c = p.characters[0]
    const state = p.banned ? '<span class="pill bad">ถูกแบน</span>' :
      p.online ? '<span class="pill">ออนไลน์</span>' : '<span class="pill warn">ออฟไลน์</span>'
    return `<tr>
      <td><strong>${escapeHtml(p.display_name)}</strong><small>${escapeHtml(p.email)} · ${escapeHtml(c?.character_name || 'ยังไม่มีตัวละคร')}</small></td>
      <td>${state}</td><td>${c?.level ?? '—'}</td>
      <td>${money(c?.currency)}</td><td>${gems(c?.premium_currency)}</td><td>${escapeHtml(p.role)}</td>
      <td><button data-player="${p.user_id}">จัดการ</button></td></tr>`
  }).join('') || '<tr><td colspan="7">ไม่พบผู้เล่น</td></tr>'
  document.querySelectorAll('[data-player]').forEach((button) => {
    button.onclick = () => selectPlayer(button.dataset.player)
  })
}
function selectPlayer(id) {
  selected = snapshot.players.find((p) => p.user_id === id)
  if (!selected) return
  const c = selected.characters[0]
  $('playerDetail').hidden = false
  $('selectedName').textContent = selected.display_name
  $('selectedMeta').textContent = selected.email + ' · ' + selected.user_id
  $('selectedStatus').textContent = selected.banned ? 'ถูกแบน' : selected.online ? 'ออนไลน์' : 'ออฟไลน์'
  $('selectedStatus').className = 'status' + (selected.banned ? ' offline' : '')
  $('characterCards').innerHTML = selected.characters.map((ch) => `
    <div class="character-card"><b>${escapeHtml(ch.character_name)}</b>
      <div>${escapeHtml(ch.institution)} · LV ${ch.level}</div>
      <div>EXP ${Number(ch.experience || 0).toLocaleString('th-TH')}</div>
      <div>เงิน ${money(ch.currency)} · ธนาคาร ${money(ch.bank_balance)}</div>
      <div>เพชร ${gems(ch.premium_currency)}</div>
      <small>บันทึก ${time(ch.updated_at)}</small></div>`).join('') ||
    '<div class="character-card">ผู้เล่นยังไม่มีตัวละคร</div>'
  if (c) {
    $('newLevel').value = c.level
    $('balanceAmount').value = 100
  }
}
function renderProducts() {
  $('productRows').innerHTML = snapshot.products.map((p) => `
    <tr><td><strong>${escapeHtml(p.title)}</strong><small>${escapeHtml(p.description)}</small></td>
    <td>${escapeHtml(p.sku)}</td><td>${escapeHtml(p.product_type)}</td>
    <td>${money(Number(p.price_minor)/100)}</td><td>${p.active ? '<span class="pill">เปิดขาย</span>' : '<span class="pill warn">ปิดขาย</span>'}</td>
    <td><button data-product="${p.id}" data-active="${!p.active}">${p.active ? 'ปิดขาย' : 'เปิดขาย'}</button></td></tr>`).join('') ||
    '<tr><td colspan="6">ยังไม่มีสินค้า</td></tr>'
  document.querySelectorAll('[data-product]').forEach((button) => {
    button.onclick = async () => {
      try {
        await api({ action: 'toggle_product', product_id: button.dataset.product, active: button.dataset.active === 'true' })
        await refresh()
        toast('อัปเดตสถานะสินค้าแล้ว')
      } catch (e) { toast(e.message, true) }
    }
  })
}
function renderOrders() {
  $('orderRows').innerHTML = snapshot.purchases.map((p) => {
    const player = snapshot.players.find((x) => x.user_id === p.user_id)
    const status = p.status === 'paid' ? 'ชำระแล้ว' : p.status === 'pending' ? 'รอตรวจสอบ' : p.status
    return `<tr><td><small>${escapeHtml(p.id)}</small></td>
      <td>${escapeHtml(player?.display_name || p.user_id)}</td>
      <td>${money(Number(p.amount_minor)/100)}</td><td><span class="pill ${p.status === 'pending' ? 'warn' : ''}">${escapeHtml(status)}</span></td>
      <td>${time(p.created_at)}</td><td>${p.status === 'pending' ? `<button data-fail-order="${p.id}">ปิดคำสั่งซื้อ</button>` : ''}</td></tr>`
  }).join('') || '<tr><td colspan="6">ยังไม่มีคำสั่งซื้อ</td></tr>'
  document.querySelectorAll('[data-fail-order]').forEach((button) => {
    button.onclick = async () => {
      if (!confirm('ปิดคำสั่งซื้อ Pending นี้เป็น Failed ใช่หรือไม่?')) return
      try { await api({ action: 'fail_purchase', purchase_id: button.dataset.failOrder }); await refresh(); toast('อัปเดตคำสั่งซื้อแล้ว') }
      catch (e) { toast(e.message, true) }
    }
  })
}
function renderServers() {
  $('serverList').innerHTML = snapshot.servers.length ? snapshot.servers.map((s) => `
    <div class="server"><b>${escapeHtml(s.name)}</b><div class="status ${s.status === 'online' ? '' : 'offline'}">${escapeHtml(s.status)}</div>
    <small>${s.current_players}/${s.max_players} ผู้เล่น · heartbeat ${time(s.last_heartbeat)}</small></div>`).join('') :
    '<p class="muted">ยังไม่มี Game Server ที่ส่ง heartbeat เข้ามา</p>'
}
function eventLabel(e) {
  const labels = {
    player_join:'เข้าเกม', player_leave:'ออกจากเกม', player_kill:'ถูกสังหาร / สังหาร',
    player_death:'เสียชีวิต', suicide:'ฆ่าตัวตาย', drowning:'จมน้ำ',
    vehicle_collision:'รถชน', announcement:'ประกาศ', job_complete:'ทำงานสำเร็จ',
    warning:'คำเตือน', system:'ระบบ',
  }
  return labels[e] || e
}
function renderEvents() {
  const html = (snapshot.events || []).map((e) => `
    <div class="event"><div><b>${escapeHtml(eventLabel(e.event_type))}</b>
      <div>${escapeHtml(e.actor_name || 'ระบบ')}${e.target_name ? ' → ' + escapeHtml(e.target_name) : ''}</div>
      <small>${escapeHtml(JSON.stringify(e.details || {}))}</small></div><small>${time(e.created_at)}</small></div>`).join('')
  $('recentEvents').innerHTML = html || '<p class="muted">ยังไม่มีเหตุการณ์</p>'
  $('eventRows').innerHTML = html || '<p class="muted">ยังไม่มีเหตุการณ์</p>'
}
function renderModeration() {
  $('banRows').innerHTML = snapshot.bans.map((b) => {
    const p = snapshot.players.find((x) => x.user_id === b.user_id)
    return `<div class="event"><div><b>${escapeHtml(p?.display_name || b.user_id)}</b>
      <div>${escapeHtml(b.reason)}</div><small>${b.lifted_at ? 'ปลดแบนแล้ว' : 'ยังไม่ปลด'} · หมดอายุ ${time(b.expires_at)}</small></div>
      <small>${time(b.created_at)}</small></div>`
  }).join('') || '<p class="muted">ไม่มีประวัติการแบน</p>'
  $('announcementRows').innerHTML = snapshot.announcements.map((a) => `
    <div class="event"><div>${escapeHtml(a.message)}<small>${escapeHtml(a.channel)} · ${a.active ? 'กำลังแสดง' : 'ปิดแล้ว'}</small></div><small>${time(a.created_at)}</small></div>`).join('')
}
async function performAction(action) {
  if (!selected) throw new Error('เลือกผู้เล่นก่อน')
  const payload = { action, target_user_id: selected.user_id }
  if (action === 'ban') {
    payload.reason = $('actionReason').value
    payload.duration_hours = Number($('banHours').value || 0)
    if (!confirm('ยืนยันแบน ' + selected.display_name + ' ?')) return
  } else if (action === 'unban') {
    if (!confirm('ยืนยันปลดแบนผู้เล่นนี้?')) return
  } else if (action === 'kick') {
    payload.reason = $('actionReason').value || 'ผู้ดูแลตัดการเชื่อมต่อ'
  } else if (action === 'warn') {
    payload.message = $('actionReason').value
  } else if (action === 'teleport') {
    payload.x = Number($('teleportX').value)
    payload.z = Number($('teleportZ').value)
  } else if (action.endsWith('_cash') || action.endsWith('_gems')) {
    payload.amount = Number($('balanceAmount').value)
    payload.reason = $('balanceReason').value || 'ปรับยอดโดยผู้ดูแล'
  } else if (action === 'set_level') {
    payload.level = Number($('newLevel').value)
  } else if (action === 'set_role') {
    payload.role = $('newRole').value
  } else if (action.startsWith('grant_') && ['grant_item','grant_weapon','grant_vehicle'].includes(action)) {
    payload.sku = $('grantSku').value
    payload.quantity = Number($('grantQuantity').value)
  }
  const result = await api(payload)
  await refresh()
  selectPlayer(selected.user_id)
  toast(result.balance !== undefined ? 'บันทึกยอดใหม่: ' + result.balance : 'ส่งคำสั่งสำเร็จ')
}
$('loginForm').onsubmit = async (event) => {
  event.preventDefault()
  $('loginMessage').textContent = 'กำลังตรวจสอบบัญชี...'
  const { error } = await supabase.auth.signInWithPassword({
    email: $('loginEmail').value.trim(), password: $('loginPassword').value,
  })
  if (error) return showLogin(error.message)
  try {
    await refresh()
    showDashboard()
  } catch (e) {
    await supabase.auth.signOut()
    showLogin(e.message)
  }
}
$('logoutBtn').onclick = async () => { await supabase.auth.signOut(); showLogin('ออกจากระบบแล้ว') }
$('refreshBtn').onclick = async () => { try { await refresh(); toast('อัปเดตข้อมูลแล้ว') } catch (e) { toast(e.message, true) } }
$('playerSearch').oninput = renderPlayers
document.querySelectorAll('.tabs button').forEach((button) => {
  button.onclick = () => {
    document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('active', b === button))
    document.querySelectorAll('.page').forEach((page) => page.classList.toggle('active', page.id === button.dataset.tab))
  }
})
document.querySelectorAll('[data-action]').forEach((button) => {
  button.onclick = async () => {
    try { await performAction(button.dataset.action) }
    catch (e) { toast(e.message, true) }
  }
})
$('productForm').onsubmit = async (event) => {
  event.preventDefault()
  try {
    await api({
      action: 'create_product', sku: $('productSku').value.trim(), title: $('productTitle').value.trim(),
      product_type: $('productType').value, price_minor: Math.round(Number($('productPrice').value) * 100),
      description: $('productDescription').value,
    })
    event.target.reset()
    await refresh()
    toast('สร้างสินค้าแล้ว')
  } catch (e) { toast(e.message, true) }
}
$('announcementForm').onsubmit = async (event) => {
  event.preventDefault()
  try {
    await api({ action: 'announce', message: $('announcementText').value.trim(), channel: $('announcementChannel').value })
    event.target.reset()
    await refresh()
    toast('ส่งประกาศเข้าระบบแล้ว')
  } catch (e) { toast(e.message, true) }
}

const { data: sessionData } = await supabase.auth.getSession()
if (sessionData.session) {
  try { await refresh(); showDashboard() }
  catch (e) { await supabase.auth.signOut(); showLogin(e.message) }
} else showLogin()
