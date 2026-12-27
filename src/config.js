/**
 * Workspace Trio configuration. No schema dependency: the plugin validates
 * its own row so a mistyped folder name can never silently target another path.
 */

export const DEFAULT_CONFIG = Object.freeze({
  enabled: true,
  language: 'zh',
  folders: Object.freeze({
    deliverables: '交付物',
    backups: '备份',
    temp: '临时',
  }),
  exclude: Object.freeze([]),
})

const FOLDER_KEYS = ['deliverables', 'backups', 'temp']
const TOP_LEVEL_KEYS = new Set(['enabled', 'language', 'folders', 'exclude'])
// Reject characters that are invalid in common filesystems or that would
// complicate the literal prompt paths. Keep Unicode names (e.g. 交付物) valid.
const INVALID_NAME_CHAR = /[<>:"/\\|?*`\u0000-\u001f\u007f]/

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function validateFolderName(key, value) {
  if (typeof value !== 'string') {
    throw new TypeError(`workspace-trio: folders.${key} must be a string`)
  }
  if (value.length === 0) {
    throw new TypeError(`workspace-trio: folders.${key} must not be empty`)
  }
  if (value !== value.trim() || value.endsWith('.')) {
    throw new TypeError(`workspace-trio: folders.${key} (${JSON.stringify(value)}) must not have leading/trailing whitespace or a trailing dot`)
  }
  if (value === '.' || value === '..' || INVALID_NAME_CHAR.test(value)) {
    throw new TypeError(`workspace-trio: folders.${key} (${JSON.stringify(value)}) must be a single safe path segment`)
  }
  if (value.length > 100) {
    throw new TypeError(`workspace-trio: folders.${key} must be 100 characters or fewer`)
  }
  // Windows device names are unusable as directories regardless of extension.
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i.test(value)) {
    throw new TypeError(`workspace-trio: folders.${key} (${JSON.stringify(value)}) is a reserved Windows device name`)
  }
  return value
}

/**
 * Validate a raw bundle-row config and merge omissions with the defaults.
 * Unknown keys are rejected to catch typos early.
 * @param {unknown} raw config attached to the plugin row
 */
export function normalizeConfig(raw) {
  const input = raw === undefined || raw === null ? {} : raw
  if (!isPlainObject(input)) {
    throw new TypeError('workspace-trio: config must be an object')
  }
  for (const key of Object.keys(input)) {
    if (!TOP_LEVEL_KEYS.has(key)) {
      throw new TypeError(`workspace-trio: unknown config key "${key}" (allowed: ${[...TOP_LEVEL_KEYS].join(', ')})`)
    }
  }

  const enabled = input.enabled ?? DEFAULT_CONFIG.enabled
  if (typeof enabled !== 'boolean') {
    throw new TypeError('workspace-trio: enabled must be true or false')
  }

  const language = input.language ?? DEFAULT_CONFIG.language
  if (language !== 'zh' && language !== 'en') {
    throw new TypeError('workspace-trio: language must be "zh" or "en"')
  }

  const rawFolders = input.folders ?? {}
  if (!isPlainObject(rawFolders)) {
    throw new TypeError('workspace-trio: folders must be an object')
  }
  for (const key of Object.keys(rawFolders)) {
    if (!FOLDER_KEYS.includes(key)) {
      throw new TypeError(`workspace-trio: unknown folders key "${key}" (allowed: ${FOLDER_KEYS.join(', ')})`)
    }
  }
  const folders = {}
  for (const key of FOLDER_KEYS) {
    const value = rawFolders[key] ?? DEFAULT_CONFIG.folders[key]
    folders[key] = validateFolderName(key, value)
  }
  const foldedNames = new Set(FOLDER_KEYS.map(key => folders[key].toLocaleLowerCase('en-US')))
  if (foldedNames.size !== FOLDER_KEYS.length) {
    throw new TypeError('workspace-trio: folders.deliverables, folders.backups, and folders.temp must be distinct names')
  }

  const rawExclude = input.exclude ?? []
  if (!Array.isArray(rawExclude) || rawExclude.some(entry => typeof entry !== 'string' || entry.trim().length === 0)) {
    throw new TypeError('workspace-trio: exclude must be an array of non-empty strings')
  }
  // path.isAbsolute is platform-aware; validate in layout.js against the host
  // platform when the plugin actually runs.
  const exclude = [...rawExclude]

  return Object.freeze({
    enabled,
    language,
    folders: Object.freeze(folders),
    exclude: Object.freeze(exclude),
  })
}
