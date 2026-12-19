# Coms compact widget and Latte default

## Plan
- [x] Inspect theme overrides and pool widget.
- [x] Remove the project theme override; set the local coms default to catppuccin-latte.
- [x] Replace the local coms pool panel with one line: brand, peer count, current agent.
- [x] Verify peer filtering, deduplication, empty state, narrow widths, and Unicode names with Bun tests; review diff.

## Scope
Local `extensions/coms.ts` only; leave networked coms-net and messaging behavior unchanged. Keep detailed peer information available through coms_list.

## Review
- `bun test`: 7 passed, 0 failed. Tests execute the actual local renderPool with Pi's installed TUI width helpers, without starting sockets or contacting real peers.
- Active LSP probe: 3 changed TypeScript files clean, 0 errors.
- `git diff --check`: clean.
- Latte theme exists in the installed community-theme package.
- No live session reload was triggered; user can run `/reload` to apply the updated local extension.
- Detailed peer information remains available through `coms_list`; networked coms-net unchanged in the initial commit.

## NET follow-up
- [x] Inspect NET rendering and add regression tests.
- [x] Set coms-net default to catppuccin-latte and reduce its pool widget to one line.
- [x] Verify local and NET tests, terminal width handling, and diff.

Scope: NET display/theme only. Preserve explicit-peer filtering, SSE, heartbeat, authentication, and message tools. Details remain in `coms_net_list`.

Verification: `bun test` 12 passed, 0 failed; active LSP probe checked 3 files with 0 errors; `git diff --check` clean. Tests execute both actual renderers without contacting peers or opening sockets. Live NET session reload not performed.
