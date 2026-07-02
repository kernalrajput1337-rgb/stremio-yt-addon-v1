import vm from 'node:vm'
import { Innertube, Platform, UniversalCache } from 'youtubei.js'
import path from 'node:path'
import { promises as fs } from 'node:fs'

/**
 * youtubei.js v17+ ships without a JS interpreter by default. We provide one
 * using node:vm so YouTube's nsig/sig deciphering works. The script has a
 * top-level `return` so we wrap it in an IIFE.
 */
function evaluate(data: { output: string }, env: Record<string, string>): Record<string, unknown> {
  const sandbox: Record<string, unknown> = { ...env }
  vm.createContext(sandbox)
  const wrapped = `(function() {\n${data.output}\n})()`
  const result = vm.runInContext(wrapped, sandbox, { timeout: 5000 })
  if (typeof result !== 'object' || result === null) {
    throw new Error('youtubei.js evaluator returned non-object')
  }
  return result as Record<string, unknown>
}

export interface YtClientOpts {
  /** Cookie string OR JSON array (from Cookie-Editor extension export). */
  cookie?: string
}

/**
 * Normalize the cookie input into a single `name=value; name2=value2` header
 * string. Accepts:
 *   1. Cookie-Editor JSON export: [{"name":"SID","value":"xxx",...}, ...]
 *   2. Header string already: "SID=xxx; HSID=yyy; ..."
 *   3. Netscape cookie file format (one per line, tab-separated)
 */
export function normalizeCookie(input: string | undefined): string | undefined {
  if (!input) return undefined
  const trimmed = input.trim()
  if (!trimmed) return undefined

  // JSON array (Cookie-Editor default export)
  if (trimmed.startsWith('[')) {
    try {
      const arr = JSON.parse(trimmed) as Array<{ name?: string; value?: string }>
      const pairs = arr
        .filter((c) => c.name && c.value !== undefined)
        .map((c) => `${c.name}=${c.value}`)
      return pairs.join('; ')
    } catch {
      // fall through — maybe it's not actually JSON
    }
  }

  // Netscape format (tab-separated columns, comment lines start with #)
  if (trimmed.includes('\t') && !trimmed.includes('=')) {
    const pairs: string[] = []
    for (const line of trimmed.split('\n')) {
      const l = line.trim()
      if (!l || l.startsWith('#')) continue
      const cols = l.split('\t')
      if (cols.length >= 7) {
        pairs.push(`${cols[5]}=${cols[6]}`)
      }
    }
    if (pairs.length > 0) return pairs.join('; ')
  }

  // Already a header string
  return trimmed
}

let ytPromise: Promise<Innertube> | null = null
let lastCookieKey: string | undefined

async function ensureCacheDir() {
  const dir = path.join(process.cwd(), '.cache', 'youtubei.js')
  try {
    await fs.mkdir(dir, { recursive: true })
  } catch {
    /* ignore */
  }
  return dir
}

export async function getYT(opts: YtClientOpts = {}): Promise<Innertube> {
  const normalized = normalizeCookie(opts.cookie)
  // Recreate the client if the cookie changed.
  if (ytPromise && normalized === lastCookieKey) return ytPromise
  ytPromise = (async () => {
    const existing = Platform.shim
    Platform.load({
      ...existing,
      eval: evaluate as unknown as typeof existing.eval,
    })
    const cacheDir = await ensureCacheDir()
    const cache = new UniversalCache(true, cacheDir)
    return Innertube.create({
      cache,
      retrieve_player: true,
      cookie: normalized,
    })
  })()
  lastCookieKey = normalized
  return ytPromise
}

/** Force the next getYT() call to rebuild the client (e.g. after cookie change). */
export function bustYTClient() {
  ytPromise = null
  lastCookie = undefined
}

// --- Types -------------------------------------------------------------------

export interface YtVideoFormat {
  itag: number
  qualityLabel: string
  mimeType: string
  hasVideo: boolean
  hasAudio: boolean
  width?: number
  height?: number
  fps?: number
  url: string
  /** true if this is a muxed (progressive) format with both audio+video */
  muxed: boolean
}

export interface YtVideoInfo {
  id: string
  title: string
  description: string
  author: string
  channelId?: string
  thumbnailUrl: string
  durationSeconds: number
  viewCount?: number
  uploaded?: number
  formats: YtVideoFormat[]
}

export interface YtVideoListItem {
  id: string
  title: string
  thumbnailUrl: string
  durationSeconds: number
  author?: string
  uploaded?: number
  views?: number
}

export interface YtChannel {
  id: string
  name: string
  avatarUrl?: string
  description?: string
  subscriberCount?: string
  videos: YtVideoListItem[]
}

// --- Helpers -----------------------------------------------------------------

function stripHtml(s: string): string {
  return s
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim()
}

function qualityRank(label: string): number {
  const m = label.match(/(\d+)/)
  return m ? parseInt(m[1], 10) : 0
}

// --- Channel (via RSS — simple & reliable) -----------------------------------

export async function getChannelRss(channelId: string): Promise<YtChannel> {
  const res = await fetch(
    `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`,
    { headers: { 'User-Agent': 'Mozilla/5.0' } }
  )
  if (!res.ok) throw new Error(`RSS fetch failed (${res.status})`)
  const xml = await res.text()

  const nameMatch = xml.match(/<title>([^<]+)<\/title>/)
  const name = nameMatch ? nameMatch[1] : channelId

  const videos: YtVideoListItem[] = []
  const entryRe = /<entry>[\s\S]*?<\/entry>/g
  for (const entry of xml.match(entryRe) || []) {
    const id = entry.match(/<yt:videoId>([^<]+)<\/yt:videoId>/)?.[1]
    const title = entry.match(/<media:title>([^<]*)<\/media:title>/)?.[1]
    const thumb = entry.match(/<media:thumbnail url="([^"]+)"/)?.[1]
    const published = entry.match(/<published>([^<]+)<\/published>/)?.[1]
    const author = entry.match(/<author>\s*<name>([^<]+)<\/name>/)?.[1]
    const viewsMatch = entry.match(/<media:statistics views="(\d+)"/)
    if (!id || !title) continue
    videos.push({
      id,
      title,
      thumbnailUrl: thumb || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      durationSeconds: 0,
      author,
      uploaded: published ? Date.parse(published) : undefined,
      views: viewsMatch ? parseInt(viewsMatch[1], 10) : undefined,
    })
  }

  return { id: channelId, name, videos }
}

// --- Video info + formats (youtubei.js) --------------------------------------

export async function getVideoInfo(videoId: string, opts: YtClientOpts = {}): Promise<YtVideoInfo | null> {
  const yt = await getYT(opts)
  // Try multiple clients — IOS/TV often return decipherable URLs, WEB sometimes
  // requires a PO token we don't have.
  const clients: Array<'IOS' | 'TV' | 'MWEB' | 'WEB'> = ['IOS', 'TV', 'MWEB', 'WEB']
  let info: Awaited<ReturnType<typeof yt.getInfo>> | null = null
  for (const c of clients) {
    try {
      info = await yt.getInfo(videoId, c)
      if (info.streaming_data?.formats?.length || info.streaming_data?.adaptive_formats?.length) break
    } catch (e) {
      console.error(`[yt] getInfo(${c}) failed:`, (e as Error).message)
    }
  }
  if (!info) return null

  const basic = info.basic_info
  const streaming = info.streaming_data
  const player = yt.session.player

  const formats: YtVideoFormat[] = []
  const seen = new Set<string>()

  const tryPush = async (f: any, muxed: boolean) => {
    try {
      const url = await f.decipher(player)
      if (!url) return
      const urlStr = typeof url === 'string' ? url : url.toString()
      const label = (f.quality_label || f.audio_quality || '').toString() || (muxed ? 'muxed' : 'audio')
      const key = `${label}-${f.itag}`
      if (seen.has(key)) return
      seen.add(key)
      formats.push({
        itag: f.itag,
        qualityLabel: label,
        mimeType: (f.mime_type as string) || '',
        hasVideo: !!f.has_video,
        hasAudio: !!f.has_audio,
        width: f.width,
        height: f.height,
        fps: f.fps,
        url: urlStr,
        muxed,
      })
    } catch {
      // skip formats that fail to decipher
    }
  }

  for (const f of streaming?.formats || []) await tryPush(f, true)
  for (const f of streaming?.adaptive_formats || []) await tryPush(f, false)

  return {
    id: videoId,
    title: basic.title || '(untitled)',
    description: stripHtml((info.primary_info as any)?.short_description?.text || ''),
    author: basic.author || '',
    channelId: basic.channel_id,
    thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`,
    durationSeconds: basic.duration || 0,
    viewCount: basic.view_count,
    uploaded: (basic.start_timestamp as number) || undefined,
    formats,
  }
}

/** Pick the best format per quality bucket for Stremio's stream picker. */
export function pickStreamFormats(info: YtVideoInfo): YtVideoFormat[] {
  const out: YtVideoFormat[] = []
  // Prefer muxed (single URL, simpler for players).
  const muxed = info.formats.filter((f) => f.muxed)
  // Group adaptive video-only by resolution.
  const adaptive = info.formats.filter((f) => f.hasVideo && !f.muxed)

  if (muxed.length > 0) {
    // Best muxed (usually 360p or 720p)
    muxed.sort((a, b) => qualityRank(b.qualityLabel) - qualityRank(a.qualityLabel))
    out.push(muxed[0])
  }

  // Add each unique adaptive resolution (prefer mp4 over webm for compatibility).
  const byRes = new Map<string, YtVideoFormat>()
  for (const f of adaptive) {
    const key = f.qualityLabel
    const existing = byRes.get(key)
    if (!existing || (f.mimeType.includes('mp4') && !existing.mimeType.includes('mp4'))) {
      byRes.set(key, f)
    }
  }
  const adaptiveSorted = [...byRes.values()].sort(
    (a, b) => qualityRank(b.qualityLabel) - qualityRank(a.qualityLabel)
  )
  out.push(...adaptiveSorted)

  // Audio-only fallback
  const audio = info.formats.find((f) => f.hasAudio && !f.hasVideo)
  if (audio) out.push(audio)

  return out
}

// --- Search (youtubei.js) ----------------------------------------------------

export async function searchVideos(query: string, limit = 30, opts: YtClientOpts = {}): Promise<YtVideoListItem[]> {
  const yt = await getYT(opts)
  const res = await yt.search(query, { type: 'video' })
  const arr = (res.videos as unknown as Array<any>) || []
  const out: YtVideoListItem[] = []
  for (const v of arr.slice(0, limit)) {
    if (!v.id) continue
    const title = typeof v.title === 'string' ? v.title : v.title?.text || '(no title)'
    const duration =
      typeof v.duration === 'number' ? v.duration : v.duration?.seconds || 0
    const thumbs = (v.thumbnails as unknown as { thumbnails?: Array<{ url?: string }> })?.thumbnails ||
      (v.thumbnails as unknown as Array<{ url?: string }>) || []
    const thumb = thumbs[thumbs.length - 1]?.url || `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`
    out.push({
      id: v.id,
      title,
      thumbnailUrl: thumb,
      durationSeconds: duration,
      author: v.author?.name,
      views: v.views,
    })
  }
  return out
}

// --- Channel ID resolution ---------------------------------------------------

export async function resolveChannelId(input: string): Promise<{ id: string; name?: string } | null> {
  const trimmed = input.trim()
  if (/^UC[A-Za-z0-9_-]{22}$/.test(trimmed)) return { id: trimmed }
  const urlMatch = trimmed.match(/channel\/(UC[A-Za-z0-9_-]{22})/)
  if (urlMatch) return { id: urlMatch[1] }
  // Handle @handle, /user/, /c/ — try fetching the page and extracting the channel ID
  const handleMatch = trimmed.match(/(?:youtube\.com\/)(?:@|user\/|c\/)([\w.-]+)/)
  const handle = handleMatch ? handleMatch[1] : trimmed
  if (handle && !trimmed.startsWith('http') && !trimmed.startsWith('UC')) {
    // Try as @handle
    try {
      const res = await fetch(`https://www.youtube.com/@${handle}`, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        redirect: 'follow',
      })
      const html = await res.text()
      const idMatch = html.match(/"channelId":"(UC[A-Za-z0-9_-]{22})"/)
      if (idMatch) return { id: idMatch[1] }
    } catch {
      /* ignore */
    }
  }
  return null
}
