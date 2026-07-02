# Deploy to Render (Free Tier)

This guide walks you through deploying the YouTube → Stremio addon to Render.
When done, you'll have a permanent public URL like `https://youtube-stremio-addon.onrender.com` that Stremio on any device (TV, phone, desktop) can reach 24/7.

## What you need

- A free [GitHub](https://github.com) account
- A free [Render](https://render.com) account (sign up with GitHub)
- The contents of this project (the ZIP you downloaded)

---

## Step 1 — Push the project to GitHub

1. Go to [github.com/new](https://github.com/new) and create a new repository.
   - Name it whatever you want (e.g. `youtube-stremio-addon`)
   - Set it to **Private** (recommended — it has your config)
   - Don't add a README (the project has one)
   - Click **Create repository**

2. Unzip the project on your computer, then in a terminal:

```bash
cd youtube-stremio-addon
git init
git add .
git commit -m "YouTube → Stremio addon"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/youtube-stremio-addon.git
git push -u origin main
```

(Replace `YOUR-USERNAME` with your GitHub username.)

> **No git?** Download GitHub Desktop from [desktop.github.com](https://desktop.github.com) — it's a free GUI that handles all of the above without the command line.

---

## Step 2 — Create the Render service

1. Go to [dashboard.render.com](https://dashboard.render.com) and sign in with GitHub.

2. Click **New +** → **Blueprint**.

3. Select your `youtube-stremio-addon` repository. Render will detect the `render.yaml` file and show a service called `youtube-stremio-addon`.

4. Click **Apply** — Render starts building the Docker image. This takes 2–3 minutes on the first build.

5. When the build finishes, Render gives you a URL like:
   ```
   https://youtube-stremio-addon.onrender.com
   ```

6. Test it: open `https://youtube-stremio-addon.onrender.com/manifest.json` in your browser. You should see the Stremio manifest JSON.

---

## Step 3 — Configure your channels and cookie

On Render's free tier, the filesystem is **ephemeral** — it resets on every deploy. So you configure the addon via **environment variables** in the Render dashboard (not the config page UI).

1. In your Render dashboard, click your `youtube-stremio-addon` service.

2. Go to **Environment** in the left sidebar.

3. Set these environment variables:

| Variable | Value | Notes |
|---|---|---|
| `ADDON_NAME` | `YT Streams` | Or any name you want |
| `CHANNELS` | `[{"id":"UCBJycsmduvYEL83R_U4JriQ","name":"Marques Brownlee"}]` | JSON array of channels. Add more channels to the array. |
| `YT_COOKIE` | *(paste your Cookie-Editor export here)* | Optional but recommended. Bypasses bot detection. |
| `ENABLE_SEARCH` | `true` | Enables YouTube search catalog |
| `ENABLE_AUDIO_ONLY` | `true` | Shows audio-only stream option |

4. Click **Save Changes**. Render redeploys automatically (takes ~1 minute).

### Finding channel IDs

- Go to a YouTube channel in your browser
- View page source and search for `UC` — the 24-character ID starting with `UC` is the channel ID
- Or use a site like [commentpicker.com](https://www.commentpicker.com/youtube-channel-id.php) to extract it from a URL

### Getting your YouTube cookie

1. Install the [Cookie-Editor](https://chromewebstore.google.com/detail/cookie-editor/hlkenndednhfkekhgcdicdfddnkalmdm) extension in Chrome
2. Open youtube.com, make sure you're logged in
3. Click the Cookie-Editor icon → **Export** → **Copy**
4. Paste the entire JSON array into the `YT_COOKIE` env var in Render

---

## Step 4 — Add to Stremio

1. Copy your Render URL: `https://youtube-stremio-addon.onrender.com/manifest.json`

2. Open Stremio on any device (TV, phone, desktop):
   - **Desktop/web**: Settings → Addons → Add addon → paste the URL
   - **Android TV / Fire Stick**: Settings → Addons → Add addon → paste the URL (use a keyboard or the Stremio mobile app to type it)

3. Install the addon. You'll now see your YouTube channel catalogs in Discover.

---

## Notes

- **Free tier cold starts**: Render free web services spin down after 15 minutes of inactivity. The first request after sleep takes ~30 seconds to wake up. Stremio might show "no streams" on the first try — just wait a few seconds and try again. For always-on, upgrade to the $7/mo plan.

- **Config changes**: Since the filesystem is ephemeral, **always set config via env vars** (Step 3). If you use the config page UI at `https://your-app.onrender.com/`, changes work but are lost on the next deploy.

- **Cookie expiry**: YouTube cookies expire when you log out or after a few weeks. If streams stop working, re-export from Cookie-Editor and update the `YT_COOKIE` env var.

- **Logs**: View real-time logs in Render dashboard → your service → **Logs** tab. Useful for debugging.

---

## Troubleshooting

**Build fails on Render**
- Check the build logs in Render dashboard. Common causes: missing files in git (make sure `prisma/` and `src/` are committed).

**`/manifest.json` returns 502 or times out**
- The service is spinning up from sleep. Wait 30 seconds and refresh.

**No streams found for videos**
- YouTube bot detection. Set the `YT_COOKIE` env var (Step 3).

**Channel catalog is empty**
- Check the channel ID is correct (24 characters starting with `UC`).
- Check the `CHANNELS` env var is valid JSON: `[{"id":"UC...","name":"..."}]`

**Want persistent config that survives deploys?**
- Use [Turso](https://turso.tech) (free SQLite-compatible cloud DB). Set `DATABASE_URL` to your Turso connection string. The Prisma schema works with libSQL out of the box.
