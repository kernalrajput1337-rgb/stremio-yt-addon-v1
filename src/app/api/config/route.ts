import { NextResponse } from 'next/server'
import {
  getConfig,
  saveConfig,
  redactConfig,
  bustConfigCache,
  type AddonConfig,
} from '@/lib/config'
import { bustYTClient } from '@/lib/youtube'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  const config = await getConfig()
  return NextResponse.json(redactConfig(config))
}

export async function POST(req: Request) {
  let body: Partial<AddonConfig>
  try {
    body = (await req.json()) as Partial<AddonConfig>
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const current = await getConfig()

  // Treat redacted cookie as "leave unchanged"
  if (body.youtubeCookie === '••••••••') {
    body.youtubeCookie = current.youtubeCookie
  }

  // Merge channels if provided
  const merged: Partial<AddonConfig> = { ...body }
  if (merged.channels === undefined) merged.channels = current.channels

  await saveConfig(merged)
  bustConfigCache()
  bustYTClient()
  const fresh = await getConfig()
  return NextResponse.json(redactConfig(fresh))
}
