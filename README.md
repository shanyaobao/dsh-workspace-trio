# Workspace trio

[简体中文](README.zh.md)

A small host-only DeepSeek Harness plugin that gives every local workspace a clear file layout: three folders for **deliverables**, **backups**, and **temporary work**. It also tells the agent how to use them.

## What it does

When a session first accesses a local working directory, Workspace trio idempotently creates three folders inside that workspace:

| Folder | Purpose |
| --- | --- |
| `交付物/` (Deliverables) | Final deliverables for the user: documents, reports, finished files. |
| `备份/` (Backups) | Copy an existing important file here as `<original-name>-YYYYMMDD-HHmm.<ext>` before modifying or overwriting it. |
| `临时/<task>/` (Temp) | Scratch scripts, logs, drafts, and other process files that can be cleaned up after the task. |

It contributes a conditional host system-prompt section explaining the same rules. The section uses the configured folder names and appears only for eligible local sessions. Host-only means there is no custom chat UI, command, or model tool: the plugin works in the background and through the normal file and shell tools.

The default model-facing rules are deliberately narrow: do not move, rename, or delete existing user files without permission; do not reorganize unrelated files; do not clean up the folders on the agent's own initiative. The plugin itself **never reads file contents, writes files, moves or renames entries, or deletes anything**. Its only filesystem operation is `mkdir` on the three configured direct children, with `recursive: true`.

## Install

Search for **Workspace trio / 工作区三件套** in DeepSeek Harness's Plugin Manager, or install the package:

```text
dsh plugin --profile desktop add dsh-workspace-trio
```

The package is a pure host bundle: ESM JavaScript, no dependencies, no build step, no install scripts.

## Configuration

The bundle row is `id: workspace-trio`, `name: dsh-workspace-trio`. Its defaults match the patch in this package:

```yaml
config:
  enabled: true
  language: zh
  folders:
    deliverables: 交付物
    backups: 备份
    temp: 临时
  exclude: []
```

Change the values in the plugin's row in Plugin Manager or in a profile patch. Unknown keys, invalid names, duplicate names, and relative or empty `exclude` entries are rejected when the plugin activates.

| Key | Default | Notes |
| --- | --- | --- |
| `enabled` | `true` | `false` registers no folders and no prompt rules, and logs that it is disabled. |
| `language` | `zh` | `zh` or `en`; controls the prompt wording. It does **not** rename folders, so set `folders` explicitly if you want English folder names. |
| `folders.deliverables` | `交付物` | A single safe path segment. No `/` or `\`, no `..`, no control or invalid filename characters; 1–100 characters; Windows device names are rejected. |
| `folders.backups` | `备份` | Must be distinct from the other two names (case-insensitive). |
| `folders.temp` | `临时` | Must be distinct from the other two names (case-insensitive). |
| `exclude` | `[]` | Absolute directory paths. A directory and all its descendants are excluded; prefix lookalikes such as `D:\scratch-more` do not match `D:\scratch`. Matching is case-insensitive on Windows. |

English folder names example:

```yaml
config:
  language: en
  folders:
    deliverables: Deliverables
    backups: Backups
    temp: Temp
```

## Safety and limits

- **Local only.** Remote working directories (when `workingDirectory.host(session)` is defined) are skipped: no folders, no prompt rules. Registry-only or session-less prompt assemblies also get no rules.
- **Unsafe roots are skipped.** A filesystem root and the home directory itself never receive layout folders. A project subdirectory of home is eligible.
- **Same-name conflicts are left alone.** If `交付物` (or another configured name) already exists as a file, it is not overwritten or moved; the other folders are still attempted, a warning is logged, and directory access continues. A partial failure is retried on a later access; a repeated warning for the same target is logged once per plugin instance.
- **Once per workspace per plugin instance.** A successful preparation is cached for this plugin's lifetime. Creating the folders is idempotent. If the user manually removes or renames a folder while the same plugin instance stays loaded, it is not recreated until the bundle recomposes or reloads. A plugin reload also clears the cache.
- **Uninstall leaves data in place.** Disabling or removing the bundle stops new automatic preparation and prompt rules, but does not delete folders or files. Removing the workspace folders yourself is entirely manual.
- **No auto-classification or memory folder.** This version does not move files into the folders for you, does not schedule cleanup, and does not create a `记忆` folder. Those are deliberately outside v1.
- **Prompt rules are guidance.** The system prompt asks the agent to follow the layout; the plugin does not enforce file placement after creation.
- **No network, telemetry, credentials, or external services.** It uses only `node:fs/promises`, `node:os`, and `node:path`.

## Verification and compatibility

- Verified on Windows with Node 24 against both DSH **0.3.0-rc.4** and **0.4.0-rc.1**; declares `engines.dsh: ^0.3.0-rc.4 || ^0.4.0-rc.1` and `engines.node: >=22`.
- Version 0.1.1 only widens the host compatibility declaration; its runtime code is identical to 0.1.0. If DSH reports that the plugin is incompatible after an update, upgrade to 0.1.1.
- Path handling uses Node's platform-aware path functions and Windows device-name validation. Windows is the tested platform; macOS and Linux are not yet verified.
- The host integration uses the public working-directory/gate event `working-directory/access` and the host `systemPrompt.section` contribution. These APIs can change in a future DSH release; if so, the bundle row reports a load failure rather than silently writing outside the workspace.
- Unit tests cover config validation, folder creation, existing-file preservation, conflict and partial failure behavior, caching, concurrency, remote/home/root/excluded cases, and prompt wording.

Run the zero-dependency test suite with Node 22 or newer:

```text
npm test
```

The tests are local and use a temporary directory; they never create layout folders in your home directory or a filesystem root.

## License

MIT. See [LICENSE](LICENSE). The icon is original artwork for this project.
