#!/usr/bin/env bash
set -euo pipefail

echo "==> Type checking..."
pnpm exec tsc --noEmit

echo "==> Running tests..."
TZ=UTC pnpm exec vitest run

echo "==> Building..."
pnpm exec vite build

echo "==> CI passed."
