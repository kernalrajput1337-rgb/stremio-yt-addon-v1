import { getConfig } from '@/lib/config'
import { getVideoInfo, pickStreamFormats, type YtVideoFormat } from '@/lib/youtube'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function jsonHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
  }
}

function createStream(format: YtVideoFormat, config: { addonName: string }) {
  const isAudio = !format.hasVideo && format.hasAudio
  const name = isAudio
    ? `🎵 ${config.addonName} audio`
    : `${config.addonName} ${format.qualityLabel}${format.muxed ? ' (muxed)' : ''}`

  let description = `${format.mimeType.slice(0, 60)}`
  if (format.width && format.height) description += `\n📐 ${format.width}×${format.height}`
  if (format.fps) description += `\n🎞️ ${format.fps} fps`
  description += `\n${format.muxed ? 'Muxed (video+audio in one file)' : 'Video-only (no audio in this stream)'}`

  return {
    name,
    description,
    url: format.url,
    behaviorHints: {
      filename: `youtube_${format.itag}.${format.mimeType.includes('webm') ? 'webm' : 'mp4'}`,
      bingeGroup: `${config.addonName}|${format.qualityLabel}`,
    },
  }
}

function createErrorStream(description: string) {
  return {
    name: `[⚠️] YT`,
    description,
    externalUrl: 'https://youtube.com',
  }
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ type: string; id: string }> }
) {
  const { id: rawId } = await params
  const id = rawId.replace(/\.json$/, '')
  const config = await getConfig()

  if (!id.startsWith('yt:')) {
    return Response.json({ streams: [] }, { headers: jsonHeaders() })
  }
  const videoId = id.split(':')[1]
  if (!videoId) {
    return Response.json({ streams: [] }, { headers: jsonHeaders() })
  }

  try {
    const info = await getVideoInfo(videoId, { cookie: config.youtubeCookie })
    if (!info) {
      return Response.json(
        { streams: [createErrorStream('Could not load video info')] },
        { headers: jsonHeaders() }
      )
    }
    if (info.formats.length === 0) {
      return Response.json(
        {
          streams: [
            createErrorStream(
              'No playable streams found.\nThis is usually YouTube bot detection — add your YouTube cookie in the addon config page.'
            ),
          ],
        },
        { headers: jsonHeaders() }
      )
    }

    const picks = pickStreamFormats(info)
    const streams = picks.map((f) => createStream(f, config))

    if (streams.length === 0) {
      return Response.json(
        { streams: [createErrorStream('No decipherable streams found for this video')] },
        { headers: jsonHeaders() }
      )
    }

    return Response.json({ streams }, { headers: jsonHeaders() })
  } catch (e) {
    console.error('[stream] error', e)
    return Response.json(
      { streams: [createErrorStream(`Error: ${(e as Error).message}`)] },
      { headers: jsonHeaders() }
    )
  }
}
