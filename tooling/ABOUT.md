# Setup Internals

This file documents how the setup and overlay integration work internally.
User-facing setup instructions live in the root `README.md`.

## Components

- `bin/setup-opencode-overlay`: interactive setup wizard.
- `bin/opencode-with-chess`: launcher wrapper that exports resolved paths and runs `opencode`.
- `bin/prompt-chess-overlay`: tmux popup controller (`up|down|status`).
- `opencode-plugin-prompt-chess-overlay/src/index.js`: OpenCode plugin event hook bridge.
- `tooling/platform-paths.js`: XDG/home/cache/config path detection with writable fallback.
- `tooling/setup-helpers.js`: setup helpers (binary resolution, config merge, install hints, backups).

## Setup Wizard Behavior

`bin/setup-opencode-overlay`:

1. Detects platform/arch (`darwin` and `linux` supported).
2. Resolves paths dynamically:
   - config root: `XDG_CONFIG_HOME` else `~/.config`
   - cache root: `XDG_CACHE_HOME` else `~/.cache`
   - temp fallback if preferred paths are not writable
3. Detects required binaries (`node`, `tmux`, `opencode`) and versions.
4. Detects Nix context (`IN_NIX_SHELL`, `/nix/store` paths, `nix` presence).
5. Writes config in idempotent mode with backups:
   - repo OpenCode config: `opencode.json`
   - optional global OpenCode config (scope=`global`)
   - Prompt Chess overlay config: `prompt-chess-opencode/config.json`
6. Regenerates `bin/opencode-with-chess` with resolved absolute command paths.

Flags:

- `--check`: diagnostics only, no file writes.
- `--yes`: accept defaults.
- `--scope repo|global`: choose plugin config scope.

## Plugin Event Flow

`opencode-plugin-prompt-chess-overlay` subscribes to OpenCode events:

- Active status (`session.status` with running/busy/etc) => schedule `up`.
- Idle status (`session.idle` or idle-like status) => schedule `down`.
- Debounced to reduce flicker.

At runtime, the plugin calls `prompt-chess-overlay` (or `PROMPT_CHESS_OVERLAY_CMD` if set).

## Overlay Controller

`bin/prompt-chess-overlay`:

- Requires OpenCode to run inside tmux for on-top popup behavior.
- Uses per-session state files in a cache directory.
- Opens popup with:
  - `tmux display-popup -E '<prompt-chess command>'`
- Closes popup with:
  - `tmux display-popup -C`

Commands:

- `prompt-chess-overlay up --session <id> --repo <path>`
- `prompt-chess-overlay down --session <id> --repo <path>`
- `prompt-chess-overlay status --session <id> --repo <path>`

## Config Contract

Prompt Chess config file:

`~/.config/prompt-chess-opencode/config.json` (or XDG/override equivalent)

```json
{
  "enabledByDefault": true,
  "repoAllowlist": [],
  "repoDenylist": []
}
```

Resolution order:

1. denylist match => disabled
2. allowlist non-empty => enabled only for allowlisted repos
3. fallback => `enabledByDefault`

## Nix Notes

- Setup avoids npm global assumptions (important for read-only Nix store prefixes).
- `shell.nix` provides a minimal reproducible dev shell.
- Wizard prints Nix-native install hints first when Nix is detected.
