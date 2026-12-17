# Deploying Menu Builder

## Current setup: temporary public URL (pilot preview)

`scripts/start-public.sh` builds the app, seeds the demo restaurant, runs `next start` on
`127.0.0.1:3100` and opens a Cloudflare **quick tunnel** (`cloudflared tunnel --url ...`).
The public `https://*.trycloudflare.com` URL is printed and saved in `run/url.txt`.
`scripts/stop-public.sh` stops both. Logs are in `logs/`, pids in `run/`.

Limitations, be aware:
- **The URL is temporary.** It changes every time the tunnel restarts (and a new URL takes
  1-3 minutes to resolve in DNS). Printed QR codes/PDFs made from one URL stop working after a restart.
  Do not print QR codes for real customers from this setup.
- **This PC must stay on** (and awake, and connected) for the site to be reachable. Under WSL, a reboot or
  `wsl --shutdown` stops everything; re-run `scripts/start-public.sh`.
- Quick tunnels have no uptime guarantee or SLA. Fine for the owner to try it and for demos.
- Data lives in `./data` (SQLite + uploads) on this machine. Back it up (see below).

Configuration (`.env`, never committed, chmod 600):
- `SESSION_SECRET` - 64 hex chars, required in production (app refuses to run without >=32 chars).
- `DATA_DIR` - where `menu.db` and `uploads/` live.
- `APP_URL` - optional; fixes the base URL used in QR codes. Leave unset on the quick tunnel (taken from the request host).

Built-in protections: login rate limit (8 tries / 15 min per email, 20 / 15 min per IP), signup limit
(5 / hour per IP), `Secure; HttpOnly; SameSite=Lax` cookies, uploads limited to JPG/PNG/WebP, 3 MB, magic-byte checked,
authenticated only. The limiter is in-memory (resets on restart, single process only).

Demo login: `demo@menu.test` / `demo1234` (change or delete this account before a real pilot). Public menu: `/m/don-esteban`.

## Recommended durable path for the real pilot: small VPS + Caddy

A single 1 vCPU / 1-2 GB VPS (Hetzner CX22, DigitalOcean, Vultr; ~5 USD/month) is plenty for 10 restaurants.
SQLite on local disk is fine at this scale. Fly.io/Railway also work if you attach a **persistent volume** and mount it at `DATA_DIR`
(single instance only: SQLite and the in-memory limiter do not support multiple replicas).

1. **Domain**: buy one (e.g. `tumenu.app`), add an `A` record to the VPS IP (and `AAAA` if IPv6). Optionally `*.` for per-restaurant subdomains later.
2. **Server setup** (Ubuntu 24.04):
   ```
   adduser deploy && usermod -aG sudo deploy
   ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw enable
   curl -fsSL https://deb.nodesource.com/setup_22.x | bash - && apt install -y nodejs build-essential caddy sqlite3
   ```
3. **App**: as `deploy`, `git clone` the repo to `/srv/menu-builder`, then
   ```
   cd /srv/menu-builder && npm ci && cp .env.example .env
   # edit .env: SESSION_SECRET=$(openssl rand -hex 32), APP_URL=https://tumenu.app, DATA_DIR=/var/lib/menu-builder
   sudo mkdir -p /var/lib/menu-builder && sudo chown deploy /var/lib/menu-builder
   npm run build && npm run seed   # seed only if you want the demo
   ```
4. **systemd** `/etc/systemd/system/menu-builder.service`:
   ```
   [Unit]
   Description=Menu Builder
   After=network.target
   [Service]
   User=deploy
   WorkingDirectory=/srv/menu-builder
   Environment=NODE_ENV=production
   ExecStart=/usr/bin/node node_modules/next/dist/bin/next start -p 3100 -H 127.0.0.1
   Restart=always
   [Install]
   WantedBy=multi-user.target
   ```
   `systemctl enable --now menu-builder`
5. **Caddy** (`/etc/caddy/Caddyfile`) gives automatic HTTPS (Let's Encrypt):
   ```
   tumenu.app {
     encode gzip
     reverse_proxy 127.0.0.1:3100
     request_body { max_size 5MB }
   }
   ```
   `systemctl reload caddy`. Caddy sets `X-Forwarded-For/Proto`, which the rate limiter and QR base URL use.
6. **Backups** (SQLite, WAL-safe) - `/etc/cron.d/menu-backup`, daily:
   ```
   0 4 * * * deploy sqlite3 /var/lib/menu-builder/menu.db ".backup '/var/backups/menu/menu-$(date +\%F).db'" && tar czf /var/backups/menu/uploads-$(date +\%F).tgz -C /var/lib/menu-builder uploads && find /var/backups/menu -mtime +14 -delete
   ```
   Then copy off-box (`rclone`/`rsync` to Backblaze B2, S3 or another machine) and **test a restore**. Also enable VPS provider snapshots.
7. **Updates**: `git pull && npm ci && npm run build && systemctl restart menu-builder`.
8. **Monitoring**: free UptimeRobot/Better Stack check on `/m/don-esteban`; `journalctl -u menu-builder -f` for logs.

### Fly.io / Railway variant
Create a volume (1 GB), mount at `/data`, set secrets `SESSION_SECRET`, `APP_URL`, `DATA_DIR=/data`, run exactly 1 machine, use a Dockerfile
(`node:22-slim`, `npm ci`, `npm run build`, `CMD ["npm","start"]`; better-sqlite3 needs build tools or prebuilt binaries). Add the custom domain in the dashboard for automatic TLS. Back up the volume with the same `sqlite3 .backup` approach.

## Watchdog
`start-public.sh` launches `scripts/watchdog.sh`, which checks every 10 s and restarts the server and/or the cloudflared tunnel if either dies
(events in `logs/watchdog.log`). A restarted tunnel gets a NEW URL, always read the current one from `run/url.txt`.
The 13:02 outage was caused by the tunnel process receiving SIGTERM from outside (another process on this PC); the server was fine.

## Fonts, images and nutrition data
- Fonts are self-hosted (no Google Fonts requests): Playfair Display, Inter, Caveat, Bebas Neue and Courier Prime, all SIL OFL 1.1 (licences in `assets/fonts/licenses/`). Web files are in `public/fonts/` (latin woff2), PDF files in `assets/fonts/pdf/` (static TTF). The PDF embeds the same families as the web menu.
- Item images are re-encoded on upload (3 renditions per image in `data/uploads/<id>-240.webp|-800.webp|-pdf.jpg`); back up `data/uploads/` together with `menu.db`.
- `npm run migrate` is idempotent: it converts legacy single photos and the DB open step writes `data/backups/menu-pre-media-*.db` before the first schema change. `start-public.sh` runs it.
- Nutrition values and allergens are entered by each restaurant; the menu and PDF show a disclaimer. Have a lawyer review the wording before a commercial launch (labelling rules differ per country).
