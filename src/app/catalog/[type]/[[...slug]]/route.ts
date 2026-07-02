import { getConfig } from '@/lib/config'
import { getChannelRss, searchVideos, type YtVideoListItem } from '@/lib/youtube'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function jsonHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
  }
}

function videoToSeriesMeta(v: YtVideoListItem, channelName?: string) {
  return {
    id: `yt:${v.id}:1:1`, // series shape so Stremio shows it as an episode
    type: 'series',
    name: channelName || v.author || 'YouTube',
    poster: v.thumbnailUrl,
    posterShape: 'landscape',
    background: v.thumbnailUrl,
    description: v.title + (v.views ? `\n👁️ ${v.views.toLocaleString()} views` : ''),
    releaseInfo: v.uploaded ? new Date(v.uploaded).getFullYear().toString() : '',
    videos: [
      {
        id: `yt:${v.id}:1:1`,
        title: v.title,
        thumbnail: v.thumbnailUrl,
        released: v.uploaded ? new Date(v.uploaded).toISOString() : undefined,
        overview: channelName ? `${channelName} · ${v.title}` : v.title,
        episode: 1,
        season: 1,
      },
    ],
  }
}

function videoToMovieMeta(v: YtVideoListItem) {
  return {
    id: `yt:${v.id}`,
    type: 'movie',
    name: v.title,
    poster: v.thumbnailUrl,
    posterShape: 'landscape',
    background: v.thumbnailUrl,
    description: v.author ? `by ${v.author}` : '',
    releaseInfo: v.uploaded ? new Date(v.uploaded).getFullYear().toString() : '',
  }
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ type: string; slug?: string[] }> }
) {
  const { type, slug } = await params
  const config = await getConfig()

  if (!slug || slug.length === 0) {
    return Response.json({ metas: [] }, { headers: jsonHeaders() })
  }

  const catalogId = slug[0].replace(/\.json$/, '')
  const searchPart = slug.length >= 2 ? slug[1] : null
  const searchTerm = searchPart
    ? decodeURIComponent(searchPart.replace(/^search=/, '').replace(/\.json$/, ''))
    : null

  // Channel catalog (series type — each video becomes a one-episode "series")
  const channelConfig = config.channels.find((c) => `yt_channel_${c.id}` === catalogId)
  if (channelConfig) {
    try {
      const ch = await getChannelRss(channelConfig.id)
      const metas = ch.videos.map((v) => videoToSeriesMeta(v, ch.name))
      return Response.json({ metas }, { headers: jsonHeaders() })
    } catch (e) {
      console.error('[catalog] channel failed', e)
      return Response.json({ metas: [] }, { headers: jsonHeaders() })
    }
  }

  // Search catalog (movie type)
  if (catalogId === 'yt_search') {
    if (!searchTerm) {
      return Response.json({ metas: [] }, { headers: jsonHeaders() })
    }
    try {
      const videos = await searchVideos(searchTerm, 30, { cookie: config.youtubeCookie })
      const metas = videos.map((v) => videoToMovieMeta(v))
      return Response.json({ metas }, { headers: jsonHeaders() })
    } catch (e) {
      console.error('[catalog] search failed', e)
      return Response.json({ metas: [] }, { headers: jsonHeaders() })
    }
  }

  return Response.json({ metas: [] }, { headers: jsonHeaders() })
}
