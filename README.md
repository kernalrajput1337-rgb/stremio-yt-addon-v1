# YouTube → Stremio Addon

A self-hosted Stremio addon that turns YouTube channels into Stremio catalogs. Watch YouTube videos in Stremio with a quality picker and no ads.

## Quick start

### Windows
```bat
setup.bat
start.bat
```

### macOS / Linux
```bash
./setup.sh
./start.sh
```

Then open **http://localhost:3000** in your browser to:
1. Add YouTube channels (by ID, @handle, or URL)
2. Optionally paste your YouTube cookie (bypasses bot detection)
3. Click **"Add to Stremio"** or copy the manifest URL into Stremio

## How to use in Stremio

1. In Stremio, go to **Addons → Add addon** (or click "Add to Stremio" on the config page).
2. Paste: `http://localhost:3000/manifest.json`
3. Install the addon.
4. Go to **Discover** — you'll see:
   - One catalog per YouTube channel (as a "series" — each video is an episode)
   - A "YouTube Search" catalog (search all of YouTube from Stremio)
5. Click any video → pick a stream quality → play.

## Quality notes

- **360p/720p (muxed)** — video + audio in one file. Works in all Stremio players.
- **1080p+ (adaptive)** — video-only. Use Stremio desktop with MPV external player for audio+video at high res.
- **Audio-only** — for music/podcasts.

## YouTube cookie (optional but recommended)

If some videos fail with "Sign in to confirm you're not a bot", YouTube has flagged the server IP. Fix it:

1. Install the [Cookie-Editor](https://chromewebstore.google.com/detail/cookie-editor/hlkenndednhfkekhgcdicdfddnkalmdm) extension.
2. Open youtube.com, make sure you're logged in.
3. Click the Cookie-Editor icon → **Export** → **Copy**.
4. Paste into the config page → **Validate** → **Save**.

## Requirements

- [Bun](https://bun.sh) runtime (auto-installed by setup if missing)
- Internet access to YouTube

## Files

```
.
├── setup.bat / setup.sh    — one-time setup
├── start.bat / start.sh    — start the server
├── .env.example            — environment config template
├── src/                    — addon source code
├── prisma/                 — database schema
└── db/                     — SQLite database (auto-created)
```

## Troubleshooting

**"No streams found"** — YouTube bot detection. Add your cookie (see above).
**Channel not found** — make sure the channel ID starts with `UC` and is 24 characters.
**Port 3000 in use** — edit `package.json` and change the port in the `dev` script.

## Not affiliated with YouTube or Stremio. For personal use only.
