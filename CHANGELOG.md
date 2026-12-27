# Changelog

## 0.1.0 — 2026-12-27

- First release.
- Adds `交付物`, `备份`, and `临时` to eligible local workspaces on first working-directory access.
- Adds a conditional Chinese/English host prompt section describing where deliverables, backups, and temporary files belong.
- Supports disabling, custom folder names, and absolute directory exclusions.
- Keeps conflicts and failures non-blocking; never moves, overwrites, deletes, or reads existing file contents.
- Skips remote working directories, filesystem roots, home itself, and session-less assemblies.
