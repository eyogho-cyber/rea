#!/usr/bin/env bash
# SessionStart hook: put the image's Node 24 first on PATH in cloud sessions.
set -euo pipefail

[[ "${CLAUDE_CODE_REMOTE:-}" == "true" ]] || exit 0
[[ -n "${CLAUDE_ENV_FILE:-}" && -x /opt/node24/bin/node ]] || exit 0

line='export PATH="/opt/node24/bin:$PATH" TURBO_TELEMETRY_DISABLED=1 LANG=C.UTF-8 LC_ALL=C.UTF-8'
grep -qxF "$line" "$CLAUDE_ENV_FILE" 2>/dev/null || printf '%s\n' "$line" >>"$CLAUDE_ENV_FILE"
