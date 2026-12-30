#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

PLAYWRIGHT_VERSION=$(node -p "require('./node_modules/@playwright/test/package.json').version")
PNPM_SPEC=$(node -p "require('./package.json').packageManager")

docker run --rm --init --ipc=host \
  --platform linux/amd64 \
  -e CI=1 \
  -e PNPM_SPEC="$PNPM_SPEC" \
  -v "$PWD/..":/work \
  -v /work/node_modules \
  -v /work/widget-restructure/node_modules \
  -w /work \
  "mcr.microsoft.com/playwright:v${PLAYWRIGHT_VERSION}-noble" \
  bash -c 'set -euo pipefail
    npm ci --legacy-peer-deps --no-audit --no-fund
    npm run webpack
    cd widget-restructure
    npx --yes "$PNPM_SPEC" install --frozen-lockfile --store-dir /tmp/pnpm-store
    npx --yes "$PNPM_SPEC" exec playwright test "$@"' bash "$@"
