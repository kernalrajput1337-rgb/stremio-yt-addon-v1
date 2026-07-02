import { NextResponse } from 'next/server'
import { normalizeCookie } from '@/lib/youtube'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Cookie names YouTube needs for authenticated playback.
const AUTH_COOKIES = new Set([
  'SID', 'HSID', 'SSID', 'APISID', 'SAPISID', 'LOGIN_INFO',
  '__Secure-3PSID', '__Secure-3PAPISID', '__Secure-1PSID',
])
const USEFUL_COOKIES = new Set([
  'SID', 'HSID', 'SSID', 'APISID', 'SAPISID', 'LOGIN_INFO',
  'VISITOR_INFO1_LIVE', 'PREF', '__Secure-1PSID', '__Secure-3PSID',
])

export async function POST(req: Request) {
  let body: { cookie?: string }
  try {
    body = (await req.json()) as { cookie?: string }
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON body' }, { status: 400 })
  }

  const raw = body.cookie || ''
  if (!raw.trim()) {
    return NextResponse.json({ ok: false, error: 'Empty cookie input' })
  }

  const normalized = normalizeCookie(raw)
  if (!normalized) {
    return NextResponse.json({ ok: false, error: 'Could not parse cookie' })
  }

  // Parse the normalized string back into name/value pairs for reporting.
  const pairs: Array<{ name: string; useful: boolean; auth: boolean }> = []
  const seen = new Set<string>()
  for (const part of normalized.split(';')) {
    const eq = part.indexOf('=')
    if (eq === -1) continue
    const name = part.slice(0, eq).trim()
    if (!name || seen.has(name)) continue
    seen.add(name)
    pairs.push({
      name,
      useful: USEFUL_COOKIES.has(name),
      auth: AUTH_COOKIES.has(name),
    })
  }

  const authCount = pairs.filter((p) => p.auth).length
  const usefulCount = pairs.filter((p) => p.useful).length

  return NextResponse.json({
    ok: true,
    format: raw.trim().startsWith('[')
      ? 'json'
      : raw.includes('\t') && !raw.includes('=')
        ? 'netscape'
        : 'header',
    totalCookies: pairs.length,
    authCookies: authCount,
    usefulCookies: usefulCount,
    hasAuth: authCount >= 2, // need at least SID + one other for real auth
    cookies: pairs.sort(
      (a, b) => Number(b.auth) - Number(a.auth) || Number(b.useful) - Number(a.useful)
    ),
    normalizedLength: normalized.length,
  })
}
