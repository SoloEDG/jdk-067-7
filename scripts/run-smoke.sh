#!/usr/bin/env bash
# 用项目内 esbuild 打包 SSR 冒烟脚本并运行（不污染仓库：产物写到临时目录）。
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT_DIR="$(mktemp -d)"
OUT="$OUT_DIR/smoke-ssr.cjs"
"$ROOT/node_modules/.bin/esbuild" "$ROOT/scripts/smoke-ssr.tsx" \
  --bundle --platform=node --format=cjs --jsx=automatic \
  --outfile="$OUT" --log-level=warning
node "$OUT"
