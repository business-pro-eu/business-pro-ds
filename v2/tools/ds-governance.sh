#!/usr/bin/env bash
# Verificările de governance ale DS-ului (suportă canale paralele dev și v2 prin ds/channels.json).
# Fără argument: verifică dev și v2 (dacă există) + platformele fiecărui canal.
# Cu php/<nume>: rutează automat platforma către canalul ei (dev sau v2).
set -euo pipefail
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ds_repo="$(cd "$here/../.." && pwd)"
command -v node >/dev/null || { echo "ds-governance: node lipsește din PATH" >&2; exit 1; }

run_channel() {
  local ch="$1"
  local tools="$ds_repo/$ch/tools"
  [ -d "$tools" ] || return 0
  echo "── DS governance [$ch] ──"
  node "$tools/score-ds.js" | tail -1
  node "$tools/audit-ds.js" | tail -1
  node "$tools/audit-inventory.js"
  node "$tools/audit-consumers.js"
}

if [ $# -eq 0 ]; then
  run_channel dev
  [ -d "$ds_repo/v2/tools" ] && run_channel v2
else
  platform="$1"
  channel="$(node -e '
    const fs = require("fs");
    const f = process.argv[1], p = process.argv[2];
    const cfg = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : { default: "dev", platforms: {} };
    console.log((cfg.platforms && cfg.platforms[p]) || cfg.default || "dev");
  ' "$ds_repo/channels.json" "$platform")"
  node "$ds_repo/$channel/tools/audit-consumers.js" --platform="$platform"
fi
