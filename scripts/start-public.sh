#!/usr/bin/env bash
# Build (if needed), start the app and a cloudflared quick tunnel, print the public URL.
# Usage: PORT=3100 scripts/start-public.sh   (set REBUILD=1 to force a rebuild)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
PORT="${PORT:-3100}"
mkdir -p logs run data

"$ROOT/scripts/stop-public.sh" >/dev/null 2>&1 || true

if [ ! -f .env ] || ! grep -q '^SESSION_SECRET=.\{32,\}' .env; then
  echo "SESSION_SECRET=$(openssl rand -hex 32)" >> .env
  chmod 600 .env
  echo "generated SESSION_SECRET in .env"
fi

if [ "${REBUILD:-0}" = "1" ] || [ ! -d .next ]; then npm run build >> logs/build.log 2>&1; fi
npm run migrate >> logs/seed.log 2>&1 || true
npm run seed >> logs/seed.log 2>&1 || true

rm -f run/url.txt
setsid nohup "$ROOT/scripts/watchdog.sh" >> logs/watchdog.log 2>&1 < /dev/null &
echo $! > run/watchdog.pid
for i in $(seq 1 90); do [ -s run/url.txt ] && break; sleep 1; done
URL=$(cat run/url.txt 2>/dev/null || true)
[ -n "$URL" ] || { echo "tunnel URL not found; see logs/tunnel.log"; exit 1; }
echo "Public URL: $URL   (demo: demo@menu.test / demo1234, menu: $URL/m/don-esteban)"
echo "Watchdog restarts server/tunnel if they die; the URL changes on tunnel restart (see run/url.txt)."
