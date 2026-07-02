import { getConfig } from '@/lib/config'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const config = await getConfig()
  const origin = new URL(req.url).origin

  const catalogs: Array<Record<string, unknown>> = []

  // One catalog per configured channel (as a "series" so episodes list works).
  for (const ch of config.channels) {
    catalogs.push({
      type: 'series',
      id: `yt_channel_${ch.id}`,
      name: ch.name || ch.id,
    })
  }

  // Optional search catalog
  if (config.enableSearch) {
    catalogs.push({
      type: 'movie',
      id: 'yt_search',
      name: 'YouTube Search',
      extra: [{ name: 'search', isRequired: true }],
    })
  }

  const manifest = {
    id: 'stremio.ytstreams.addon',
    version: '1.0.0',
    name: config.addonName || 'YT Streams',
    description: 'Watch YouTube channels and videos in Stremio. Pick quality per video, no ads.',
    catalogs,
    resources: [
      { name: 'stream', types: ['movie', 'series'], idPrefixes: ['yt:'] },
      { name: 'catalog', types: ['movie', 'series'] },
      { name: 'meta', types: ['movie', 'series'], idPrefixes: ['yt:'] },
    ],
    types: ['movie', 'series'],
    idPrefixes: ['yt:'],
    behaviorHints: { configurable: true, configurationRequired: false },
    configJs: `${origin}/`,
    logo: `${origin}/logo.svg`,
  }

  return Response.json(manifest, {
    headers: { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' },
  })
}
