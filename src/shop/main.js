import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.95.0'
const supabase = createClient('https://gvizccnudfrhasflgsst.supabase.co','sb_publishable_UR0xZSNr3GTf2Grn_s1lSA_v2XBH-Aq',{
  auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true},
})
const $=id=>document.getElementById(id)
let toastTimer
function toast(message){const n=$('toast');n.textContent=message;n.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>n.classList.remove('show'),3200)}
function money(v){return '฿'+(Number(v||0)/100).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2})}
function date(v){return v?new Date(v).toLocaleString('th-TH'):'—'}
async function api(body){const {data,error}=await supabase.functions.invoke('game-control',{body});if(error)throw new Error(error.message);if(data?.error)throw new Error(data.error);return data}
function signedIn(email){$('loginPanel').hidden=true;$('storePanel').hidden=false;$('identity').textContent='บัญชี: '+email}
function signedOut(){$('loginPanel').hidden=false;$('storePanel').hidden=true}
async function load(){
  const [catalog,orders]=await Promise.all([api({action:'storefront'}),api({action:'my_purchases'})])
  $('products').innerHTML=catalog.products.map(p=>`<article class="product"><h3>${escapeHtml(p.title)}</h3><p>${escapeHtml(p.description||'')}</p><small>${escapeHtml(p.product_type)} · ${escapeHtml(p.sku)}</small><strong>${money(p.price_minor)}</strong><button data-buy="${p.id}">สร้างคำสั่งซื้อ</button></article>`).join('')||'<p>ยังไม่มีสินค้าเปิดขาย</p>'
  $('orders').innerHTML=orders.purchases.map(p=>`<tr><td><small>${escapeHtml(p.id)}</small></td><td>${money(p.amount_minor)}</td><td class="status">${escapeHtml(p.status)}</td><td>${date(p.created_at)}</td></tr>`).join('')||'<tr><td colspan="4">ยังไม่มีคำสั่งซื้อ</td></tr>'
  document.querySelectorAll('[data-buy]').forEach(b=>b.onclick=async()=>{
    b.disabled=true
    try{const result=await api({action:'create_purchase',product_id:b.dataset.buy});toast('สร้างคำสั่งซื้อ '+result.purchase.id+' แล้ว • สถานะ Pending');await load()}
    catch(e){toast(e.message);b.disabled=false}
  })
}
function escapeHtml(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
$('loginForm').onsubmit=async e=>{e.preventDefault();$('message').textContent='กำลังเข้าสู่ระบบ...';const {data,error}=await supabase.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value});if(error){$('message').textContent=error.message;return}signedIn(data.user.email||'Player');try{await load()}catch(err){$('message').textContent=err.message}}
$('logout').onclick=async()=>{await supabase.auth.signOut();signedOut()}
$('refresh').onclick=()=>load().then(()=>toast('อัปเดตข้อมูลร้านค้าแล้ว')).catch(e=>toast(e.message))
const {data:{session}}=await supabase.auth.getSession()
if(session){signedIn(session.user.email||'Player');try{await load()}catch(e){$('message').textContent=e.message}}else signedOut()
