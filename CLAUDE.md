@AGENTS.md

## Claude Code cloud sessions

Setup (idempotent): `bash scripts/cloud/setup.sh`

Checks:

- `npm run build:cached`
- `npm run typecheck`
- `npm run lint`
- `npm test` (full suite), or `npm run test:local -- PATH...`
- `npm run test:python`

Pitfalls:

- The image's default `node` is 22; REA pins 24 (`.nvmrc`). Use `/opt/node24/bin`
  first on `PATH`. The SessionStart hook does this in cloud sessions.
- The image has Node 24.24.0, not the exact `.nvmrc` version. It satisfies
  `package.json#engines`; do not change `.nvmrc` to match the image.
- `.claude/` is listed in `.gitignore`. `.claude/settings.json` needs `git add -f`.
- `npm ci` installs Husky hooks: each commit runs `check:fast`.
- Turborepo may rewrite its managed block in `AGENTS.md`. Check `git status`.
- Submodules in `third_party/` are not initialized by the setup.
