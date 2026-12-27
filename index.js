import { homedir } from 'node:os'
import path from 'node:path'
import { normalizeConfig } from './src/config.js'
import { ensureLayout, isExcluded, isUnsafeWorkspace } from './src/layout.js'
import { buildPrompt } from './src/prompt.js'

export const inject = ['workingDirectory', 'systemPrompt']

const PROMPT_SECTION_NAME = 'workspace-trio:rules'
const PROMPT_SECTION_ORDER = 900

/**
 * Host-only bundle for DeepSeek Harness.
 * On local working-directory access it idempotently creates the three layout
 * folders, and it contributes a system-prompt section explaining their use.
 * It never moves, deletes, or modifies existing files.
 */
export function apply(ctx, rawConfig = {}) {
  const config = normalizeConfig(rawConfig)
  if (!config.enabled) {
    ctx.logger.info('workspace-trio: disabled by config')
    return
  }

  const platform = process.platform
  const homeDir = homedir()
  for (const entry of config.exclude) {
    if (!path.isAbsolute(entry)) {
      throw new TypeError(`workspace-trio: exclude entry ${JSON.stringify(entry)} must be an absolute directory path`)
    }
  }
  const exclude = config.exclude.map(entry => path.resolve(entry))
  const ensured = new Set()
  const pending = new Map()
  const warned = new Set()

  const cacheKey = directory => {
    const resolved = path.resolve(directory)
    return platform === 'win32' ? resolved.toLocaleLowerCase('en-US') : resolved
  }

  const warnOnce = (key, message) => {
    if (warned.has(key)) return
    warned.add(key)
    ctx.logger.warn(message)
  }

  const eligible = directory => typeof directory === 'string'
    && directory.length > 0
    && !isUnsafeWorkspace(directory, { homeDir, platform })
    && !isExcluded(directory, exclude, platform)

  const ensureFor = directory => {
    if (!eligible(directory)) return Promise.resolve()
    const key = cacheKey(directory)
    if (ensured.has(key)) return Promise.resolve()
    const running = pending.get(key)
    if (running !== undefined) return running
    const task = ensureLayout(directory, config.folders)
      .then(result => {
        if (result.failed.length === 0) {
          ensured.add(key)
          return
        }
        for (const failure of result.failed) {
          const code = failure.error && typeof failure.error === 'object' && 'code' in failure.error
            ? failure.error.code
            : String(failure.error)
          warnOnce(
            `create:${key}:${failure.key}`,
            `workspace-trio: could not create "${failure.path}" (${String(code)}); other folders and the session continue`,
          )
        }
      })
      .catch(error => {
        warnOnce(`fatal:${key}`, `workspace-trio: could not prepare layout for "${directory}": ${String(error)}`)
      })
      .finally(() => {
        // Successes stay cached for this plugin instance. Partial failures are
        // retried on a later access, with warnings throttled per target.
        if (pending.get(key) === task) pending.delete(key)
      })
    pending.set(key, task)
    return task
  }

  ctx.on('working-directory/access', async (request, next) => {
    const directory = await next()
    try {
      const session = request && request.agent && request.agent.session
      const isRemote = session !== undefined
        && ctx.workingDirectory.host(session) !== undefined
      if (!isRemote) await ensureFor(directory)
    } catch (error) {
      // Folder preparation is a convenience and must never block directory access.
      ctx.logger.warn(`workspace-trio: layout check failed: ${String(error)}`)
    }
    return directory
  })

  ctx.systemPrompt.section({
    name: PROMPT_SECTION_NAME,
    order: PROMPT_SECTION_ORDER,
    interpolate: false,
    retirement: 'The Workspace Trio file-placement instructions no longer apply.',
    text: context => {
      const session = context.session
      if (session === undefined) return ''
      // Remote execution hosts keep their own filesystem; do not instruct the
      // model to use local folder conventions there.
      if (ctx.workingDirectory.host(session) !== undefined) return ''
      const directory = ctx.workingDirectory.get(session)
      if (!eligible(directory)) return ''
      return buildPrompt(config)
    },
  })
}
