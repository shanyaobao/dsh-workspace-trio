import { mkdir } from 'node:fs/promises'
import { homedir } from 'node:os'
import path from 'node:path'

/**
 * Whether a workspace directory must never receive the layout folders:
 * empty/non-string, a filesystem root, or the user's home directory itself.
 * Subdirectories of home (a normal project) remain eligible.
 */
export function isUnsafeWorkspace(directory, { homeDir = homedir(), platform = process.platform } = {}) {
  if (typeof directory !== 'string' || directory.trim().length === 0) return true
  const resolved = path.resolve(directory)
  const root = path.parse(resolved).root
  const compare = value => platform === 'win32' ? value.toLocaleLowerCase('en-US') : value
  if (compare(resolved) === compare(root)) return true
  return compare(resolved) === compare(path.resolve(homeDir))
}

/**
 * Whether directory is one of the configured absolute excluded prefixes.
 * Exclusion is by directory boundary, never by a loose substring match.
 */
export function isExcluded(directory, excludePaths, platform = process.platform) {
  if (!Array.isArray(excludePaths) || excludePaths.length === 0) return false
  const compare = value => platform === 'win32' ? value.toLocaleLowerCase('en-US') : value
  const resolvedDirectory = compare(path.resolve(directory))
  return excludePaths.some(entry => {
    if (typeof entry !== 'string' || !path.isAbsolute(entry)) return false
    const resolvedEntry = path.resolve(entry)
    const prefix = compare(resolvedEntry)
    return resolvedDirectory === prefix
      || resolvedDirectory.startsWith(prefix.endsWith(path.sep) ? prefix : prefix + path.sep)
  })
}

/**
 * Create the three empty layout folders inside an already validated workspace.
 * Never writes, moves, reads, or deletes file contents. Each target is
 * independent: one failure (for example, a file already has that name) does
 * not prevent the other two folders from being attempted.
 *
 * @param {string} workspaceDir absolute workspace root
 * @param {{deliverables: string, backups: string, temp: string}} folders validated names
 * @returns {Promise<{failed: {key: string, name: string, path: string, error: unknown}[]}>}
 */
export async function ensureLayout(workspaceDir, folders, { mkdirImpl = mkdir } = {}) {
  const failed = []
  const root = path.resolve(workspaceDir)
  for (const key of ['deliverables', 'backups', 'temp']) {
    const name = folders[key]
    const target = path.join(root, name)
    try {
      await mkdirImpl(target, { recursive: true })
    } catch (error) {
      failed.push({ key, name, path: target, error })
    }
  }
  return { failed }
}
