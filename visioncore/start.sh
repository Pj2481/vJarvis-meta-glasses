#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")"
if ! command -v node >/dev/null || ! node -e 'process.exit(Number(process.versions.node.split(".")[0]) < 22 ? 1 : 0)'; then
  echo 'Install Node.js 22 or later from https://nodejs.org/ and run this script again.' >&2
  exit 1
fi
exec node --env-file-if-exists=.env server.js
