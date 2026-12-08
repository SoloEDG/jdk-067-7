#!/usr/bin/env bash
# 真实 DOM 交互冒烟：esbuild 打包 dom-smoke.tsx，用 jsdom 引导运行，结束后清理产物。
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BUNDLE="$ROOT/scripts/.dom-smoke-bundle.cjs"
trap 'rm -f "$BUNDLE"' EXIT
"$ROOT/node_modules/.bin/esbuild" "$ROOT/scripts/dom-smoke.tsx" \
  --bundle --platform=node --format=cjs --jsx=automatic \
  --outfile="$BUNDLE" --log-level=warning
cd "$ROOT"
node scripts/dom-bootstrap.cjs
