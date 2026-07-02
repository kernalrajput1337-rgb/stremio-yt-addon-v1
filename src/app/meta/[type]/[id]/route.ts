import { getConfig } from '@/lib/config'
import { getChannelRss, getVideoInfo, searchVideos } from '@/lib/youtube'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function jsonHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
  }
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ type: string; id: string }> }
) {
  const { type, id: rawId } = await params
  const id = rawId.replace(/\.json$/, '')
  const config = await getConfig()

  if (!id.startsWith('yt:')) {
    return Response.json({ meta: null }, { headers: jsonHeaders() })
  }

  // For series meta with episode shape yt:<videoId>:1:1
  // For movie meta with shape yt:<videoId>
  const parts = id.split(':')
  const videoId = parts[1]

  try {
    // Try to find which channel this video belongs to for nicer metadata
    let channelName: string | undefined
    for (const ch of config.channels) {
      try {
        const rss = await getChannelRss(ch.id)
        if (rss.videos.some((v) => v.id === videoId)) {
          channelName = rss.name
          break
        }
      } catch {
        /* ignore */
      }
    }

    const info = await getVideoInfo(videoId, { cookie: config.youtubeCookie })

    if (type === 'series') {
      const meta = {
        id,
        type: 'series',
        name: info?.author || channelName || 'YouTube',
        poster: info?.thumbnailUrl || `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`,
        posterShape: 'landscape' as const,
        background: info?.thumbnailUrl,
        description: info?.description?.slice(0, 500) || '',
        videos: [
          {
            id,
            title: info?.title || videoId,
            thumbnail: info?.thumbnailUrl,
            released: info?.uploaded ? new Date(info.uploaded).toISOString() : undefined,
            overview: info?.author ? `by ${info.author}` : '',
            episode: 1,
            season: 1,
          },
        ],
      }
      return Response.json({ meta }, { headers: jsonHeaders() })
    }

    // movie
    const meta = {
      id,
      type: 'movie',
      name: info?.title || videoId,
      poster: info?.thumbnailUrl || `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`,
      posterShape: 'landscape' as const,
      background: info?.thumbnailUrl,
      description: info?.description?.slice(0, 500) || (info?.author ? `by ${info.author}` : ''),
      releaseInfo: info?.uploaded ? new Date(info.uploaded).getFullYear().toString() : '',
    }
    return Response.json({ meta }, { headers: jsonHeaders() })
  } catch (e) {
    console.error('[meta] failed', e)
    return Response.json({ meta: null }, { headers: jsonHeaders() })
  }
}
