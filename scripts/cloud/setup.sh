#!/usr/bin/env bash
# Install and build REA in a Claude Code cloud container. Safe to re-run.
set -euo pipefail

die() {
  printf 'cloud setup failed: %s\n' "$1" >&2
  exit 1
}

cd "$(dirname "${BASH_SOURCE[0]}")/../.."

node_bin="${REA_NODE_BIN:-/opt/node24/bin}"
[[ -x "$node_bin/node" ]] || die "no Node.js in $node_bin"
export PATH="$node_bin:$PATH"
export TURBO_TELEMETRY_DISABLED="${TURBO_TELEMETRY_DISABLED:-1}"

# The image ships Node 24.x. Accept it only inside package.json#engines.
node -e 'const [a, b, c] = process.versions.node.split(".").map(Number);
process.exit(a === 24 && (b > 22 || (b === 22 && c >= 1)) ? 0 : 1)' ||
  die "Node $(node -v) is outside ^24.22.1"

wanted_npm="$(node -p 'require("./package.json").packageManager.split("@")[1]')"
actual_npm="$(npm -v)"
[[ "$actual_npm" == "$wanted_npm" ]] || die "npm $actual_npm, expected $wanted_npm"

npm ci
npm run build:cached
printf 'cloud setup done: node %s, npm %s\n' "$(node -v)" "$actual_npm"
