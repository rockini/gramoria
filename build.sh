#!/bin/bash
# Full build: WebAssembly + single HTML page.
# The graphics atlas (web/assets.json) is pre-generated; to regenerate it from the
# PNG sheets see tools/README.md.
set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"
"$ROOT/build_wasm.sh"
python3 "$ROOT/web/build_html.py"
