#!/usr/bin/env bash
# Supervises server + tunnel; restarts either if it dies. Updates run/url.txt when the tunnel URL changes.
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; cd "$ROOT"
PORT="${PORT:-3100}"
alive(){ [ -f "$1" ] && kill -0 "$(cat "$1")" 2>/dev/null; }
while true; do
  if ! alive run/server.pid || ! curl -fs -m 5 -o /dev/null "http://127.0.0.1:$PORT/"; then
    alive run/server.pid && kill "$(cat run/server.pid)" 2>/dev/null
    echo "$(date -Is) restarting server" >> logs/watchdog.log
    NODE_ENV=production setsid nohup node node_modules/next/dist/bin/next start -p "$PORT" -H 127.0.0.1 >> logs/server.log 2>&1 < /dev/null &
    echo $! > run/server.pid; sleep 5
  fi
  if ! alive run/tunnel.pid; then
    echo "$(date -Is) restarting tunnel" >> logs/watchdog.log
    : > logs/tunnel.log
    setsid nohup cloudflared tunnel --no-autoupdate --url "http://127.0.0.1:$PORT" >> logs/tunnel.log 2>&1 < /dev/null &
    echo $! > run/tunnel.pid
    for i in $(seq 1 40); do
      U=$(grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' logs/tunnel.log | head -1)
      [ -n "$U" ] && { echo "$U" > run/url.txt; echo "$(date -Is) tunnel $U" >> logs/watchdog.log; break; }; sleep 1
    done
  fi
  sleep 10
done
