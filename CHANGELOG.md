# Changelog

## 0.1.1 — 2026-12-28

- Restores compatibility with DSH 0.4.0-rc.1 by widening `engines.dsh` to `^0.3.0-rc.4 || ^0.4.0-rc.1`.
- No runtime behavior changes; the host-only directory hook and prompt contribution are unchanged.
- Keeps support for DSH 0.3.0-rc.4 while adding the explicitly tested 0.4.0 release line.

## 0.1.0 — 2026-12-27

- First release.
- Adds `交付物`, `备份`, and `临时` to eligible local workspaces on first working-directory access.
- Adds a conditional Chinese/English host prompt section describing where deliverables, backups, and temporary files belong.
- Supports disabling, custom folder names, and absolute directory exclusions.
- Keeps conflicts and failures non-blocking; never moves, overwrites, deletes, or reads existing file contents.
- Skips remote working directories, filesystem roots, home itself, and session-less assemblies.
