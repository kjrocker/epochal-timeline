#!/usr/bin/env bash
set -euo pipefail

src="$(ls -t "$HOME"/Downloads/timelines*.json 2>/dev/null | head -1)"

if [ -z "${src:-}" ]; then
  echo "No timelines*.json found in ~/Downloads" >&2
  exit 1
fi

dest="$(cd "$(dirname "$0")/.." && pwd)/src/data/timelines.json"
mv "$src" "$dest"
echo "Moved $src -> $dest"
