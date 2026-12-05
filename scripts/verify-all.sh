#!/usr/bin/env bash
set -euo pipefail

echo "==> [1/4] Typechecking monorepo..."
pnpm typecheck

echo "==> [2/4] Running shared, server, and web unit tests..."
pnpm test

echo "==> [3/4] Running production build..."
pnpm build

echo "==> [4/4] Running live HTTP smoke check against compiled server..."
PORT=3199 STORAGE_MODE=local node apps/server/dist/index.js > /tmp/pony-run-smoke.log 2>&1 &
SERVER_PID=$!
trap 'kill $SERVER_PID 2>/dev/null || true' EXIT

for _ in $(seq 1 20); do
  if curl -fsS http://127.0.0.1:3199/api/health > /dev/null 2>&1; then
    break
  fi
  sleep 0.3
done

curl -fsS http://127.0.0.1:3199/api/health | grep -q '"ok":true'
curl -fsS -H "x-user-id: u_cn_mom_01" http://127.0.0.1:3199/api/stable | grep -q '"pony_name"'
curl -fsS -H "x-user-id: u_cn_mom_01" "http://127.0.0.1:3199/api/plaza/feed?tab=global&viewerRegion=CN" | grep -q '"items"'
curl -fsS -H "x-user-id: u_cn_mom_01" http://127.0.0.1:3199/api/points/ledger | grep -q '"entries"'

echo "✓ All checks passed: typecheck + unit tests + production build + live HTTP smoke test!"
