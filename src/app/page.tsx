'use client'

import { useEffect, useState, useCallback } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Toaster } from '@/components/ui/sonner'
import { toast } from 'sonner'
import {
  CheckCircle2,
  Cloud,
  Download,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Tv,
  Youtube,
} from 'lucide-react'

interface ChannelConfig {
  id: string
  name: string
}

interface AddonConfig {
  addonName: string
  youtubeCookie: string
  channels: ChannelConfig[]
  defaultQuality: string
  enableAudioOnly: boolean
  enableSearch: boolean
}

const DEFAULTS: AddonConfig = {
  addonName: 'YT Streams',
  youtubeCookie: '',
  channels: [],
  defaultQuality: 'best',
  enableAudioOnly: true,
  enableSearch: true,
}

interface TestResult {
  ok: boolean
  videoTest?: { title?: string; formats?: number; error?: string }
  channelTest?: { name?: string; videos?: number; error?: string }
  searchTest?: { results?: number; error?: string }
}

interface PreviewResult {
  ok: boolean
  channel?: {
    id: string
    name: string
    videoCount: number
    recent: Array<{ id: string; title: string; thumbnail: string; uploaded: number }>
  }
  error?: string
}

export default function Home() {
  const [config, setConfig] = useState<AddonConfig>(DEFAULTS)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<TestResult | null>(null)
  const [origin, setOrigin] = useState('')

  // Channel add form
  const [channelInput, setChannelInput] = useState('')
  const [previewing, setPreviewing] = useState(false)
  const [previewResult, setPreviewResult] = useState<PreviewResult | null>(null)

  // Cookie helper
  const [showCookieHelp, setShowCookieHelp] = useState(false)
  const [validating, setValidating] = useState(false)
  const [cookieValidation, setCookieValidation] = useState<null | {
    ok: boolean
    format?: string
    totalCookies?: number
    authCookies?: number
    usefulCookies?: number
    hasAuth?: boolean
    cookies?: Array<{ name: string; useful: boolean; auth: boolean }>
    error?: string
  }>(null)

  const validateCookie = async () => {
    if (!isCookieSet) return
    setValidating(true)
    setCookieValidation(null)
    try {
      const res = await fetch('/api/cookie', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cookie: config.youtubeCookie }),
      })
      const data = await res.json()
      setCookieValidation(data)
      if (data.ok && data.hasAuth) {
        toast.success(`Valid — ${data.authCookies} auth cookies detected`)
      } else if (data.ok) {
        toast.warning('Parsed but no auth cookies found')
      } else {
        toast.error('Cookie validation failed', { description: data.error })
      }
    } catch (e) {
      toast.error('Validation failed', { description: (e as Error).message })
    } finally {
      setValidating(false)
    }
  }

  useEffect(() => {
    setOrigin(window.location.origin)
    fetch('/api/config')
      .then((r) => r.json())
      .then((c) => setConfig({ ...DEFAULTS, ...c, channels: c.channels || [] }))
      .finally(() => setLoading(false))
  }, [])

  const set = <K extends keyof AddonConfig>(key: K, value: AddonConfig[K]) =>
    setConfig((c) => ({ ...c, [key]: value }))

  const save = async () => {
    setSaving(true)
    try {
      const res = await fetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      })
      if (!res.ok) throw new Error(await res.text())
      const fresh = await res.json()
      setConfig({ ...DEFAULTS, ...fresh, channels: fresh.channels || [] })
      toast.success('Configuration saved')
    } catch (e) {
      toast.error('Save failed', { description: (e as Error).message })
    } finally {
      setSaving(false)
    }
  }

  const test = async () => {
    setTesting(true)
    setTestResult(null)
    try {
      const res = await fetch('/api/test')
      const data = (await res.json()) as TestResult
      setTestResult(data)
      if (data.ok) toast.success('All checks passed')
      else toast.error('Some checks failed', { description: 'See details below' })
    } catch (e) {
      toast.error('Test failed', { description: (e as Error).message })
    } finally {
      setTesting(false)
    }
  }

  const previewChannel = useCallback(async () => {
    if (!channelInput.trim()) return
    setPreviewing(true)
    setPreviewResult(null)
    try {
      const res = await fetch(`/api/preview?input=${encodeURIComponent(channelInput.trim())}`)
      const data = (await res.json()) as PreviewResult
      setPreviewResult(data)
      if (data.ok) toast.success(`Found: ${data.channel?.name} (${data.channel?.videoCount} videos)`)
      else toast.error('Channel not found', { description: data.error })
    } catch (e) {
      toast.error('Preview failed', { description: (e as Error).message })
    } finally {
      setPreviewing(false)
    }
  }, [channelInput])

  const addChannel = () => {
    if (!previewResult?.ok || !previewResult.channel) return
    const ch = previewResult.channel
    if (config.channels.some((c) => c.id === ch.id)) {
      toast.error('Channel already added')
      return
    }
    set('channels', [...config.channels, { id: ch.id, name: ch.name }])
    setChannelInput('')
    setPreviewResult(null)
    toast.success(`Added: ${ch.name}`)
  }

  const removeChannel = (id: string) => {
    set('channels', config.channels.filter((c) => c.id !== id))
  }

  const manifestUrl = origin ? `${origin}/manifest.json` : ''
  const installUrl = origin
    ? `https://web.stremio.com/#/addons?addon=${encodeURIComponent(manifestUrl)}`
    : ''

  const isCookieSet = config.youtubeCookie && config.youtubeCookie !== '••••••••'

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-zinc-50 to-zinc-100 dark:from-zinc-950 dark:to-zinc-900">
      <Toaster position="top-center" richColors />
      <header className="border-b bg-white/70 dark:bg-zinc-950/70 backdrop-blur sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center gap-3">
          <div className="size-9 rounded-lg bg-gradient-to-br from-red-500 to-rose-600 flex items-center justify-center text-white">
            <Youtube className="size-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold leading-tight">YouTube → Stremio</h1>
            <p className="text-xs text-muted-foreground">
              Self-hosted addon · channels as series · quality picker · no ads
            </p>
          </div>
          <Badge variant="secondary" className="ml-auto hidden sm:inline-flex">
            <Tv className="size-3 mr-1" /> Stremio addon
          </Badge>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-8 space-y-6">
        {/* Install card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Play className="size-5 text-red-600" /> Install in Stremio
            </CardTitle>
            <CardDescription>
              Add this manifest URL to Stremio. Configure channels first so they show up as catalogs.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <Input readOnly value={manifestUrl} placeholder="https://your-host/manifest.json" className="font-mono text-sm" />
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    if (manifestUrl) {
                      navigator.clipboard.writeText(manifestUrl)
                      toast.success('Manifest URL copied')
                    }
                  }}
                >
                  Copy
                </Button>
                {installUrl && (
                  <a href={installUrl} target="_blank" rel="noreferrer">
                    <Button size="sm" className="bg-red-600 hover:bg-red-700">Add to Stremio</Button>
                  </a>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Download + Deploy card */}
        <Card className="border-amber-300 dark:border-amber-800">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Download className="size-5 text-amber-600" /> Run it permanently
            </CardTitle>
            <CardDescription>
              The sandbox URL is temporary. For Stremio on your TV/phone 24/7, run the addon
              on your own PC or deploy to Render (free).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Option A: local PC */}
            <div className="space-y-2">
              <div className="text-sm font-medium">Option A — Run on your PC</div>
              <div className="flex flex-wrap gap-2">
                <a href="/download">
                  <Button variant="outline" size="sm">
                    <Download className="size-4 mr-2" /> Download ZIP
                  </Button>
                </a>
              </div>
              <div className="text-xs text-muted-foreground space-y-0.5">
                <div><strong>Windows:</strong> unzip → <code className="bg-muted px-1 rounded">setup.bat</code> → <code className="bg-muted px-1 rounded">start.bat</code></div>
                <div><strong>Mac/Linux:</strong> unzip → <code className="bg-muted px-1 rounded">./setup.sh</code> → <code className="bg-muted px-1 rounded">./start.sh</code></div>
              </div>
            </div>

            <Separator />

            {/* Option B: Render */}
            <div className="space-y-2">
              <div className="text-sm font-medium">Option B — Deploy to Render (free, permanent URL)</div>
              <div className="text-xs text-muted-foreground">
                Get a public URL like <code className="bg-muted px-1 rounded">https://your-app.onrender.com</code>.
                Works from any device. No PC needed.
              </div>
              <div className="flex flex-wrap gap-2">
                <a href="https://dashboard.render.com/blueprints" target="_blank" rel="noreferrer">
                  <Button size="sm" className="bg-amber-600 hover:bg-amber-700">
                    <Cloud className="size-4 mr-2" /> Go to Render
                  </Button>
                </a>
                <a href="/download">
                  <Button variant="outline" size="sm">
                    <Download className="size-4 mr-2" /> Download ZIP (includes Dockerfile + render.yaml)
                  </Button>
                </a>
              </div>
              <div className="text-xs text-muted-foreground space-y-0.5 pt-1">
                <div>1. Download the ZIP and push it to a GitHub repo</div>
                <div>2. In Render: New → Blueprint → connect your repo</div>
                <div>3. Set env vars: <code className="bg-muted px-1 rounded">CHANNELS</code>, <code className="bg-muted px-1 rounded">YT_COOKIE</code></div>
                <div>4. Add <code className="bg-muted px-1 rounded">https://your-app.onrender.com/manifest.json</code> to Stremio</div>
                <div className="pt-1">Full step-by-step guide in <code className="bg-muted px-1 rounded">DEPLOY.md</code> (in the ZIP)</div>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="grid lg:grid-cols-2 gap-6">
          {/* Channels */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Tv className="size-5 text-amber-600" /> YouTube channels
              </CardTitle>
              <CardDescription>
                Each channel appears as a Stremio &quot;series&quot; catalog. Latest ~15 videos show as episodes.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Add channel */}
              <div className="space-y-2">
                <Label className="text-xs">Add a channel</Label>
                <div className="flex gap-2">
                  <Input
                    value={channelInput}
                    onChange={(e) => setChannelInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && previewChannel()}
                    placeholder="UC..., @handle, or youtube.com/..."
                    className="font-mono text-xs"
                  />
                  <Button onClick={previewChannel} disabled={previewing || !channelInput.trim()} variant="outline" size="sm">
                    {previewing ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
                  </Button>
                </div>
                {previewResult && previewResult.ok && previewResult.channel && (
                  <div className="rounded-md border p-3 bg-muted/40 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-medium text-sm">{previewResult.channel.name}</div>
                        <div className="text-xs text-muted-foreground font-mono">{previewResult.channel.id}</div>
                        <div className="text-xs mt-1">{previewResult.channel.videoCount} recent videos</div>
                      </div>
                      <Button size="sm" onClick={addChannel}>
                        <Plus className="size-3 mr-1" /> Add
                      </Button>
                    </div>
                    {previewResult.channel.recent.length > 0 && (
                      <div className="flex gap-2 overflow-x-auto pt-1">
                        {previewResult.channel.recent.slice(0, 4).map((v) => (
                          <div key={v.id} className="flex-shrink-0 w-24 space-y-1">
                            <img src={v.thumbnail} alt={v.title} className="w-full aspect-video object-cover rounded" />
                            <div className="text-[10px] line-clamp-2">{v.title}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                {previewResult && !previewResult.ok && (
                  <div className="text-xs text-rose-600 p-2">{previewResult.error}</div>
                )}
              </div>

              <Separator />

              {/* Channel list */}
              {config.channels.length === 0 ? (
                <div className="text-sm text-muted-foreground text-center py-4">
                  No channels added yet. Add one above to see it in Stremio.
                </div>
              ) : (
                <div className="space-y-2">
                  {config.channels.map((ch) => (
                    <div key={ch.id} className="flex items-center justify-between gap-2 rounded-md border p-2">
                      <div className="min-w-0">
                        <div className="font-medium text-sm truncate">{ch.name}</div>
                        <div className="text-xs text-muted-foreground font-mono truncate">{ch.id}</div>
                      </div>
                      <Button size="sm" variant="ghost" onClick={() => removeChannel(ch.id)}>
                        <Trash2 className="size-3.5 text-rose-500" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Settings */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <RefreshCw className="size-5 text-sky-600" /> Settings
              </CardTitle>
              <CardDescription>Playback options and YouTube auth.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label className="text-xs">Addon name (shown in Stremio)</Label>
                <Input value={config.addonName} onChange={(e) => set('addonName', e.target.value)} />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs">YouTube cookie (optional but recommended)</Label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 text-[11px]"
                    onClick={() => setShowCookieHelp((v) => !v)}
                  >
                    {showCookieHelp ? 'Hide steps' : 'How to get this?'}
                  </Button>
                </div>

                {showCookieHelp && (
                  <div className="rounded-md border bg-muted/40 p-3 text-xs space-y-2">
                    <div className="font-medium text-amber-700 dark:text-amber-400">
                      Easiest way — using the Cookie-Editor extension:
                    </div>
                    <ol className="list-decimal pl-4 space-y-1">
                      <li>
                        Install{' '}
                        <a
                          className="underline"
                          href="https://chromewebstore.google.com/detail/cookie-editor/hlkenndednhfkekhgcdicdfddnkalmdm"
                          target="_blank"
                          rel="noreferrer"
                        >
                          Cookie-Editor
                        </a>{' '}
                        (Chrome) or{' '}
                        <a
                          className="underline"
                          href="https://addons.mozilla.org/firefox/addon/cookie-editor/"
                          target="_blank"
                          rel="noreferrer"
                        >
                          Cookie-Editor
                        </a>{' '}
                        (Firefox) if you don&apos;t have it.
                      </li>
                      <li>
                        Open{' '}
                        <a className="underline" href="https://www.youtube.com" target="_blank" rel="noreferrer">
                          youtube.com
                        </a>{' '}
                        and make sure you&apos;re logged in.
                      </li>
                      <li>
                        Click the <strong>Cookie-Editor</strong> icon in your toolbar (top-right).
                      </li>
                      <li>
                        Click <strong>Export</strong> (the icon looks like a download/export arrow).
                      </li>
                      <li>
                        The default export is JSON — that&apos;s fine. Just click <strong>Copy</strong>.
                      </li>
                      <li>Paste it into the box below and click <strong>Validate</strong>.</li>
                    </ol>
                    <div className="pt-1 border-t text-muted-foreground">
                      <strong>Don&apos;t have Cookie-Editor?</strong> Use DevTools instead: open youtube.com →
                      F12 → Application tab → Cookies → https://www.youtube.com → select all rows → copy.
                      Or run this in the console:{' '}
                      <code className="bg-background px-1 rounded">document.cookie</code>
                    </div>
                  </div>
                )}

                <textarea
                  className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-xs font-mono ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  rows={4}
                  value={isCookieSet ? config.youtubeCookie : ''}
                  onChange={(e) => set('youtubeCookie', e.target.value)}
                  placeholder={
                    config.youtubeCookie
                      ? '•••••••• (saved — paste new to replace)'
                      : 'Paste Cookie-Editor JSON export, or a name=value; name2=value2 string'
                  }
                />

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={validateCookie}
                    disabled={validating || !isCookieSet}
                  >
                    {validating ? <Loader2 className="size-3.5 mr-1 animate-spin" /> : <ShieldCheck className="size-3.5 mr-1" />}
                    Validate
                  </Button>
                  {config.youtubeCookie && (
                    <Badge variant={isCookieSet ? 'secondary' : 'outline'}>
                      {isCookieSet ? 'Cookie set (unsaved)' : 'Saved'}
                    </Badge>
                  )}
                </div>

                {cookieValidation && (
                  <div
                    className={`text-xs rounded-md p-3 border space-y-1.5 ${
                      cookieValidation.ok && cookieValidation.hasAuth
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
                        : cookieValidation.ok
                          ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200'
                          : 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200'
                    }`}
                  >
                    {cookieValidation.ok ? (
                      <>
                        <div className="font-medium">
                          {cookieValidation.hasAuth
                            ? `✓ Valid — ${cookieValidation.totalCookies} cookies, ${cookieValidation.authCookies} auth cookies detected`
                            : `⚠ Parsed ${cookieValidation.totalCookies} cookies but no auth cookies found — make sure you're logged into YouTube`}
                        </div>
                        <div className="opacity-80">
                          Format: {cookieValidation.format} · Useful cookies: {cookieValidation.usefulCookies}
                        </div>
                        {cookieValidation.cookies && cookieValidation.cookies.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-1">
                            {cookieValidation.cookies.slice(0, 12).map((c) => (
                              <span
                                key={c.name}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                                  c.auth
                                    ? 'bg-emerald-200 text-emerald-900 dark:bg-emerald-900 dark:text-emerald-100'
                                    : c.useful
                                      ? 'bg-amber-100 text-amber-900 dark:bg-amber-900 dark:text-amber-100'
                                      : 'bg-muted'
                                }`}
                                title={c.auth ? 'Auth cookie' : c.useful ? 'Useful cookie' : 'Other'}
                              >
                                {c.name}
                              </span>
                            ))}
                            {cookieValidation.cookies.length > 12 && (
                              <span className="text-[10px] opacity-60">
                                +{cookieValidation.cookies.length - 12} more
                              </span>
                            )}
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="font-medium">✕ {cookieValidation.error}</div>
                    )}
                  </div>
                )}

                <p className="text-[11px] text-muted-foreground">
                  Stored locally in this server&apos;s database. Used only to authenticate requests to YouTube.
                  Clearing your YouTube session invalidates it.
                </p>
              </div>

              <Separator />

              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium">Enable YouTube search</div>
                  <div className="text-[11px] text-muted-foreground">Search catalog in Stremio to find any video.</div>
                </div>
                <Switch checked={config.enableSearch} onCheckedChange={(v) => set('enableSearch', v)} />
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium">Audio-only option</div>
                  <div className="text-[11px] text-muted-foreground">Show an audio-only stream for music/podcasts.</div>
                </div>
                <Switch checked={config.enableAudioOnly} onCheckedChange={(v) => set('enableAudioOnly', v)} />
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <Button onClick={save} disabled={saving || loading}>
                  {saving ? <Loader2 className="size-4 mr-2 animate-spin" /> : null}
                  Save configuration
                </Button>
                <Button variant="outline" onClick={test} disabled={testing || loading}>
                  {testing ? <Loader2 className="size-4 mr-2 animate-spin" /> : <RefreshCw className="size-4 mr-2" />}
                  Test connection
                </Button>
              </div>

              {testResult && (
                <div className="text-xs rounded-md p-3 border space-y-1.5">
                  <div className="flex items-center gap-2 font-medium">
                    {testResult.ok ? (
                      <CheckCircle2 className="size-4 text-emerald-500" />
                    ) : (
                      <span className="size-4 text-rose-500">⚠</span>
                    )}
                    {testResult.ok ? 'All checks passed' : 'Some checks failed'}
                  </div>
                  {testResult.videoTest && (
                    <div>
                      <span className="opacity-60">Video formats: </span>
                      {testResult.videoTest.error ? (
                        <span className="text-rose-600">{testResult.videoTest.error}</span>
                      ) : (
                        <span>{testResult.videoTest.formats} formats ({testResult.videoTest.title?.slice(0, 40)})</span>
                      )}
                    </div>
                  )}
                  {testResult.channelTest && (
                    <div>
                      <span className="opacity-60">Channel RSS: </span>
                      {testResult.channelTest.error ? (
                        <span className="text-rose-600">{testResult.channelTest.error}</span>
                      ) : (
                        <span>{testResult.channelTest.name} ({testResult.channelTest.videos} videos)</span>
                      )}
                    </div>
                  )}
                  {testResult.searchTest && (
                    <div>
                      <span className="opacity-60">Search: </span>
                      {testResult.searchTest.error ? (
                        <span className="text-rose-600">{testResult.searchTest.error}</span>
                      ) : (
                        <span>{testResult.searchTest.results} results</span>
                      )}
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* How it works */}
        <Card>
          <CardHeader>
            <CardTitle>How it works &amp; quality notes</CardTitle>
          </CardHeader>
          <CardContent className="text-sm space-y-2 text-muted-foreground">
            <p>
              Each YouTube channel becomes a Stremio series catalog. Each video is a one-episode series. Click an episode
              and Stremio shows the available streams (1080p / 720p / 480p / audio) — pick one to play. The
              <code className="mx-1">yt_search</code>catalog lets you search all of YouTube from Stremio.
            </p>
            <p>
              <strong>Quality vs browser:</strong> at the same resolution the bytes are identical to free browser YouTube.
              You get no ads, no ABR downshifting, and full max resolution regardless of bandwidth. You do NOT get
              YouTube Premium&apos;s enhanced 1080p bitrate (that&apos;s behind Google auth).
            </p>
            <p>
              <strong>Bot detection:</strong> if some videos return no streams, YouTube has flagged the server IP. Add your
              YouTube cookie in the settings above to fix it. This is common on cloud/VPS IPs and rare on home connections.
            </p>
            <p>
              <strong>Quality availability:</strong> muxed (video+audio in one file) caps at 720p. For 1080p+ the addon uses
              video-only streams — Stremio&apos;s web player may not play those with synced audio. For best results use the
              Stremio desktop app with an external player (MPV) which handles DASH-style playback natively.
            </p>
          </CardContent>
        </Card>
      </main>

      <footer className="mt-auto border-t bg-white/70 dark:bg-zinc-950/70 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 py-4 text-xs text-muted-foreground">
          Self-hosted Stremio addon for YouTube. Uses youtubei.js + YouTube RSS. Not affiliated with YouTube.
        </div>
      </footer>
    </div>
  )
}
