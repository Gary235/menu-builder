#!/usr/bin/env bash
# Stop the public server and the cloudflared quick tunnel.
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
for n in watchdog tunnel server; do
  f="$ROOT/run/$n.pid"
  if [ -f "$f" ]; then
    pid=$(cat "$f")
    if kill -0 "$pid" 2>/dev/null; then kill "$pid"; echo "stopped $n ($pid)"; fi
    rm -f "$f"
  fi
done
rm -f "$ROOT/run/url.txt"
