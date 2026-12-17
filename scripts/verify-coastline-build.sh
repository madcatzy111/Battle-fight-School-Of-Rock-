#!/usr/bin/env bash
set -euo pipefail
echo "Coastline 2.0 preflight"
test -f src/coast/main.js || { echo "Missing Coastline source: import the supplied ZIP first."; exit 1; }
test -f src/coast/ui.css || { echo "Missing Coastline CSS."; exit 1; }
test -f package-lock.json || { echo "Missing lockfile."; exit 1; }
node --version
npm ci
npm run build
test -f dist/index.html
test -d dist/assets
if grep -q 'src/coast/main.js' dist/index.html; then
  echo "ERROR: raw JS entrypoint survived build"
  exit 1
fi
echo "Build passed. Upload ONLY dist/ to static hosting, not the source ZIP."
