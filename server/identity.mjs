import { createPublicKey, verify } from 'node:crypto'
// This module is never imported by the browser.
const owner = process.env.GAME_OWNER_EMAIL?.trim().toLowerCase()
let keys = [],
  deadline = 0
export async function ownerClaim(jwt, nonce, client = process.env.GOOGLE_CLIENT_ID) {
  if (!owner || !client || typeof jwt !== 'string' || !nonce) return false
  const [h, p, s, extra] = jwt.split('.')
  if (extra !== undefined || !s) return false
  const decode = (x) => JSON.parse(Buffer.from(x, 'base64url').toString())
  const head = decode(h),
    claims = decode(p)
  if (
    head.alg !== 'RS256' ||
    claims.nonce !== nonce ||
    claims.aud !== client ||
    !['accounts.google.com', 'https://accounts.google.com'].includes(claims.iss) ||
    claims.email_verified !== true ||
    claims.email?.toLowerCase() !== owner ||
    !Number.isFinite(claims.exp) ||
    claims.exp * 1000 <= Date.now()
  )
    return false
  if (Date.now() > deadline) {
    const res = await fetch('https://www.googleapis.com/oauth2/v3/certs', {
      signal: AbortSignal.timeout(4000),
    })
    if (!res.ok) return false
    keys = (await res.json()).keys
    deadline = Date.now() + 300000
  }
  const key = keys.find((k) => k.kid === head.kid && k.kty === 'RSA')
  return (
    !!key &&
    verify(
      'RSA-SHA256',
      Buffer.from(h + '.' + p),
      createPublicKey({ key, format: 'jwk' }),
      Buffer.from(s, 'base64url'),
    )
  )
}
