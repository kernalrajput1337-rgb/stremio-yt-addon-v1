import { NextResponse } from 'next/server'
import { getConfig } from '@/lib/config'
import { getChannelRss, resolveChannelId } from '@/lib/youtube'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const url = new URL(req.url)
  const input = url.searchParams.get('input') || ''
  const config = await getConfig()

  if (!input.trim()) {
    return NextResponse.json({ ok: false, error: 'Missing input' }, { status: 400 })
  }

  // Try to resolve as a channel ID/handle/URL
  const resolved = await resolveChannelId(input)
  if (!resolved) {
    return NextResponse.json(
      { ok: false, error: 'Could not resolve channel. Paste a channel ID (UC...), @handle, or youtube.com/channel/... URL.' },
      { status: 404 }
    )
  }

  try {
    const ch = await getChannelRss(resolved.id)
    return NextResponse.json({
      ok: true,
      channel: {
        id: ch.id,
        name: ch.name,
        videoCount: ch.videos.length,
        recent: ch.videos.slice(0, 5).map((v) => ({
          id: v.id,
          title: v.title,
          thumbnail: v.thumbnailUrl,
          uploaded: v.uploaded,
        })),
      },
    })
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: `Resolved channel but RSS fetch failed: ${(e as Error).message}` },
      { status: 500 }
    )
  }
}
