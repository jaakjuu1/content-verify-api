#!/usr/bin/env bash
# Deploy ContentVerify API to Hetzner (teppo-server)
#
# Usage:
#   bash scripts/deploy.sh
#
# Prerequisites:
#   - SSH access to teppo-server
#   - PM2 running the process on port 4402

set -euo pipefail

REMOTE_HOST="teppo-server"
REMOTE_DIR="/home/clawdbot/apps/content-verify-api"
HEALTH_URL="https://verify.jaakkola.xyz/health"

echo "=== ContentVerify API Deploy ==="

# Step 1: Build TypeScript
echo "[1/4] Building TypeScript..."
npm run build
echo "Build complete."

# Step 2: Rsync to server (exclude dev files)
echo "[2/4] Syncing to $REMOTE_HOST..."
rsync -avz --delete \
  --exclude='node_modules' \
  --exclude='.env' \
  --exclude='.git' \
  --exclude='data/analytics.db' \
  ./ "$REMOTE_HOST:$REMOTE_DIR/"
echo "Sync complete."

# Step 3: Install production deps and restart PM2
echo "[3/4] Installing deps and restarting..."
ssh "$REMOTE_HOST" "cd $REMOTE_DIR && npm install --production && pm2 restart \$(pm2 jlist | python3 -c \"import sys,json; procs=json.load(sys.stdin); print(next(p['name'] for p in procs if any(str(p.get('pm2_env',{}).get('PORT','')) == '4402' or '4402' in str(p.get('pm2_env',{}).get('args','')) for _ in [1])), 'content-verify-api')\" 2>/dev/null || pm2 restart content-verify-api)"
echo "Restart complete."

# Step 4: Verify health check
echo "[4/4] Verifying health..."
sleep 3
HTTP_STATUS=$(curl -s -o /dev/null -w "%{http_code}" "$HEALTH_URL" || echo "000")

if [ "$HTTP_STATUS" = "200" ]; then
  echo "Health check passed (HTTP $HTTP_STATUS)"
  curl -s "$HEALTH_URL" | python3 -m json.tool 2>/dev/null || curl -s "$HEALTH_URL"
  echo ""
  echo "=== Deploy successful ==="
else
  echo "WARNING: Health check returned HTTP $HTTP_STATUS"
  echo "Check server logs: ssh $REMOTE_HOST 'pm2 logs content-verify-api --lines 20'"
  exit 1
fi
