import { db } from '@/lib/db'

/**
 * Addon configuration stored in SQLite. Values fall back to env vars so the
 * addon also works when configured purely through environment variables.
 */
export interface AddonConfig {
  addonName: string
  /** Optional YouTube cookie string (from a logged-in browser session). Bypasses bot detection. */
  youtubeCookie: string
  /** Comma-separated list of YouTube channel IDs to expose as Stremio catalogs. */
  channels: ChannelConfig[]
  /** Default quality when multiple are available (e.g. "1080p", "720p", "best"). */
  defaultQuality: string
  /** Include audio-only stream option. */
  enableAudioOnly: boolean
  /** Include search catalog (lets users search YouTube from Stremio). */
  enableSearch: boolean
}

export interface ChannelConfig {
  id: string // YouTube channel ID (UC...)
  name: string // display name (auto-fetched if empty)
}

const DEFAULT_CONFIG: AddonConfig = {
  addonName: 'YT Streams',
  youtubeCookie: '',
  channels: [],
  defaultQuality: 'best',
  enableAudioOnly: true,
  enableSearch: true,
}

let cache: AddonConfig | null = null
let cacheTime = 0
const CACHE_TTL = 3000

export async function getConfig(): Promise<AddonConfig> {
  if (cache && Date.now() - cacheTime < CACHE_TTL) return cache

  const rows = await db.setting.findMany()
  const map = new Map(rows.map((r) => [r.key, r.value]))

  const config: AddonConfig = { ...DEFAULT_CONFIG }
  if (map.has('addonName')) config.addonName = map.get('addonName')!
  if (map.has('youtubeCookie')) config.youtubeCookie = map.get('youtubeCookie')!
  if (map.has('defaultQuality')) config.defaultQuality = map.get('defaultQuality')!
  if (map.has('enableAudioOnly')) config.enableAudioOnly = map.get('enableAudioOnly') === 'true'
  if (map.has('enableSearch')) config.enableSearch = map.get('enableSearch') === 'true'
  if (map.has('channels')) {
    try {
      config.channels = JSON.parse(map.get('channels')!)
    } catch {
      config.channels = []
    }
  }

  // Env fallbacks (used when DB is empty — e.g. fresh Render deploy).
  // On Render's ephemeral filesystem, env vars are the source of truth.
  if (!config.addonName && process.env.ADDON_NAME) config.addonName = process.env.ADDON_NAME
  if (!config.youtubeCookie && process.env.YT_COOKIE) config.youtubeCookie = process.env.YT_COOKIE
  if (!config.defaultQuality && process.env.DEFAULT_QUALITY) config.defaultQuality = process.env.DEFAULT_QUALITY
  if (process.env.ENABLE_SEARCH !== undefined) config.enableSearch = process.env.ENABLE_SEARCH === 'true'
  if (process.env.ENABLE_AUDIO_ONLY !== undefined) config.enableAudioOnly = process.env.ENABLE_AUDIO_ONLY === 'true'
  // Channels env var: JSON array like [{"id":"UC...","name":"MKBHD"}]
  if (config.channels.length === 0 && process.env.CHANNELS) {
    try {
      config.channels = JSON.parse(process.env.CHANNELS)
    } catch {
      // try comma-separated channel IDs
      config.channels = process.env.CHANNELS
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((id) => ({ id, name: id }))
    }
  }

  cache = config
  cacheTime = Date.now()
  return config
}

export async function saveConfig(partial: Partial<AddonConfig>): Promise<AddonConfig> {
  const current = await getConfig()
  const merged: AddonConfig = { ...current, ...partial }

  const entries: Array<[string, string]> = [
    ['addonName', merged.addonName],
    ['youtubeCookie', merged.youtubeCookie],
    ['defaultQuality', merged.defaultQuality],
    ['enableAudioOnly', String(merged.enableAudioOnly)],
    ['enableSearch', String(merged.enableSearch)],
    ['channels', JSON.stringify(merged.channels)],
  ]

  for (const [key, value] of entries) {
    await db.setting.upsert({
      where: { key },
      create: { key, value },
      update: { value },
    })
  }

  cache = null
  return getConfig()
}

export function bustConfigCache() {
  cache = null
}

export function redactConfig(config: AddonConfig): AddonConfig {
  return {
    ...config,
    youtubeCookie: config.youtubeCookie ? '••••••••' : '',
  }
}
