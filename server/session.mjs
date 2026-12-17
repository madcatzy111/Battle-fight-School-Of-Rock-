// Optional Supabase identity check. Never expose an email, token or address to another player.
export function supabaseGate(env = process.env, request = fetch) {
  const url=env.SUPABASE_URL, key=env.SUPABASE_PUBLISHABLE_KEY
  if(!key && !url)return null
  if(!url || !key || new URL(url).protocol!=='https:')throw Error('Configure both Supabase variables with HTTPS')
  return async token=>{
    if(typeof token!=='string'||!token||token.length>7000)return null
    const res=await request(new URL('/auth/v1/user',url),{
      headers:{apikey:key,Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(5000)
    })
    if(!res.ok)return null
    const user=await res.json()
    return user?.email_confirmed_at && typeof user.id==='string' && user.id ? user.id : null
  }
}
