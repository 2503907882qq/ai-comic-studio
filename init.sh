#!/usr/bin/env bash
set -euo pipefail

PORT="${PORT:-3000}"
MODE="${1:-help}"

if [ ! -d "node_modules" ]; then
  npm install
fi

if [ ! -f ".env.local" ] && [ -f ".env.example" ]; then
  cp ".env.example" ".env.local"
fi

case "$MODE" in
  check)
    npm run check
    ;;
  smoke)
    npm run smoke
    ;;
  browser)
    npm run build
    npm run browser:test
    ;;
  verify)
    npm run verify
    ;;
  dev)
    npm run dev -- --port "$PORT"
    ;;
  help|*)
    echo "Usage: ./init.sh [check|smoke|browser|verify|dev]"
    ;;
esac
