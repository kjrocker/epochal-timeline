#!/usr/bin/env bash
set -euo pipefail

repo="$(cd "$(dirname "$0")/.." && pwd)"
src_dir="${KYOUNEN_DIR:-$repo/../kyounen}"

src_json="$src_dir/timelines.json"
src_dts="$src_dir/timelines.d.ts"

if [ ! -f "$src_json" ]; then
  echo "No timelines.json found at $src_json" >&2
  echo "Set KYOUNEN_DIR to override the source directory." >&2
  exit 1
fi

dest_dir="$repo/src/data"
cp "$src_json" "$dest_dir/timelines.json"
echo "Copied $src_json -> $dest_dir/timelines.json"

if [ -f "$src_dts" ]; then
  cp "$src_dts" "$dest_dir/timelines.d.ts"
  echo "Copied $src_dts -> $dest_dir/timelines.d.ts"
else
  echo "Warning: $src_dts not found; skipped" >&2
fi
