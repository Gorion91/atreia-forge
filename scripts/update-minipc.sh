#!/usr/bin/env bash
# Manual/cron updater for mini-PC when building locally from git pull:
#   chmod +x scripts/update-minipc.sh && ./scripts/update-minipc.sh
set -euo pipefail

cd "$(dirname "$0")/.."
echo "[Atreia Forge] Pulling latest changes from GitHub..."
git pull --ff-only

SHA="$(git rev-parse --short HEAD)"
echo "[Atreia Forge] Rebuilding Docker container at commit ${SHA}..."
VITE_GIT_SHA="${SHA}" docker compose up -d --build
docker image prune -f
echo "[Atreia Forge] Updated cleanly to ${SHA}."
