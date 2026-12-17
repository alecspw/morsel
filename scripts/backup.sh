#!/bin/sh
# Archive the pb_data volume with a throwaway container. Usage: scripts/backup.sh [volume] [outdir]
# Default volume is <compose-project>_pb_data (project defaults to the repo directory name).
set -e
cd "$(dirname "$0")/.."
VOL="${1:-$(basename "$PWD" | tr 'A-Z' 'a-z')_pb_data}"
OUT="${2:-backups}"
mkdir -p "$OUT"
F="morsel-backup-$(date +%Y%m%d-%H%M%S).tgz"
# Stop briefly so the SQLite files are consistent, restart even if tar fails.
docker compose stop pocketbase >/dev/null
trap 'docker compose start pocketbase >/dev/null' EXIT
MSYS_NO_PATHCONV=1 docker run --rm -v "$VOL":/d:ro -v "$(pwd)/$OUT":/b alpine tar czf "/b/$F" -C /d .
echo "$OUT/$F"
