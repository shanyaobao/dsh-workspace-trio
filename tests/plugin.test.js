import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, readdir, writeFile, stat, mkdir } from 'node:fs/promises'
import { tmpdir, homedir } from 'node:os'
import path from 'node:path'
import { apply } from '../index.js'

function harness({ directory, host = undefined, config = {} } = {}) {
  const state = { directory, host }
  const listeners = []
  const sections = []
  const warnings = []
  const infos = []
  const ctx = {
    logger: {
      warn: (...args) => warnings.push(args.join(' ')),
      info: (...args) => infos.push(args.join(' ')),
    },
    on(event, listener) {
      if (event === 'working-directory/access') listeners.push(listener)
      return () => {}
    },
    systemPrompt: {
      section(section) {
        sections.push(section)
        return () => {}
      },
    },
    workingDirectory: {
      host: () => state.host,
      get: () => state.directory,
    },
  }
  apply(ctx, config)
  return {
    state,
    listeners,
    sections,
    warnings,
    infos,
    async access(target = state.directory) {
      return listeners[0]({ agent: { session: { id: 'test-session' } }, path: null, signal: new AbortController().signal }, async () => target)
    },
    rules(session = { id: 'test-session' }) {
      return sections[0].text({ session })
    },
  }
}

async function withTemp(fn) {
  const root = await mkdtemp(path.join(tmpdir(), 'workspace-trio-plugin-'))
  try {
    return await fn(root)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

test('registers one access listener and one conditional, non-interpolated prompt section', async () => {
  await withTemp(async workspace => {
    const h = harness({ directory: workspace })
    assert.equal(h.listeners.length, 1)
    assert.equal(h.sections.length, 1)
    const section = h.sections[0]
    assert.equal(section.name, 'workspace-trio:rules')
    assert.equal(section.interpolate, false)
    assert.equal(typeof section.text, 'function')
    const rules = h.rules()
    assert.match(rules, /工作区三件套/)
    assert.match(rules, /交付物/)
    assert.match(rules, /备份/)
    assert.match(rules, /临时/)
  })
})

test('working-directory/access creates the folders and returns the directory; successes are cached', async () => {
  await withTemp(async workspace => {
    await writeFile(path.join(workspace, 'keep.txt'), 'hello')
    const h = harness({ directory: workspace })
    const returned = await h.access()
    assert.equal(returned, workspace)
    assert.deepEqual((await readdir(workspace)).sort(), ['keep.txt', '交付物', '备份', '临时'].sort())
    assert.deepEqual(await readdir(path.join(workspace, '交付物')), [])
    assert.deepEqual(h.warnings, [])
    // Cached success: a later access does not recreate a directory that the
    // user removed while this plugin instance stays loaded.
    await rm(path.join(workspace, '交付物'), { recursive: true, force: true })
    assert.equal(await h.access(), workspace)
    assert.deepEqual((await readdir(workspace)).sort(), ['keep.txt', '备份', '临时'].sort())
  })
})

test('concurrent first accesses share one preparation without errors', async () => {
  await withTemp(async workspace => {
    const h = harness({ directory: workspace })
    const results = await Promise.all([h.access(), h.access(), h.access()])
    assert.deepEqual(results, [workspace, workspace, workspace])
    assert.equal((await stat(path.join(workspace, '交付物'))).isDirectory(), true)
    assert.deepEqual(h.warnings, [])
  })
})

test('a conflicting same-name file yields one warning, never blocks access, and retries can succeed', async () => {
  await withTemp(async workspace => {
    const blocker = path.join(workspace, '交付物')
    await writeFile(blocker, 'keep me')
    const h = harness({ directory: workspace })
    assert.equal(await h.access(), workspace)
    assert.deepEqual((await readdir(workspace)).sort(), ['交付物', '备份', '临时'].sort())
    assert.equal(h.warnings.length, 1)
    assert.match(h.warnings[0], /could not create/)
    // Failure was not cached, but its warning is throttled.
    await rm(blocker)
    assert.equal(await h.access(), workspace)
    assert.equal((await stat(blocker)).isDirectory(), true)
    assert.deepEqual((await readdir(blocker)), [])
    assert.equal(h.warnings.length, 1)
  })
})

test('a rejected directory validation is propagated and runs no mkdir', async () => {
  await withTemp(async workspace => {
    const h = harness({ directory: workspace })
    await assert.rejects(
      () => h.listeners[0]({ agent: { session: {} }, path: null, signal: new AbortController().signal }, async () => { throw new Error('not found') }),
      /not found/,
    )
    assert.deepEqual(await readdir(workspace), [])
  })
})

test('remote working directories are skipped for folders and prompt rules', async () => {
  await withTemp(async workspace => {
    const h = harness({ directory: workspace })
    h.state.host = { id: 'remote-1', cwd: '/srv/project' }
    assert.equal(await h.access(), workspace)
    assert.deepEqual(await readdir(workspace), [])
    assert.equal(h.rules(), '')
  })
})

test('excluded prefixes receive no folders and no prompt rules', async () => {
  await withTemp(async base => {
    const excluded = path.join(base, 'skip')
    const sibling = path.join(base, 'skip-more')
    await mkdir(excluded)
    await mkdir(sibling)
    const h = harness({ directory: excluded, config: { exclude: [excluded] } })
    assert.equal(await h.access(), excluded)
    assert.deepEqual(await readdir(excluded), [])
    assert.equal(h.rules(), '')
    assert.equal(await h.access(sibling), sibling)
    assert.deepEqual((await readdir(sibling)).sort(), ['交付物', '备份', '临时'].sort())
  })
})

test('home itself is skipped; a project folder inside home is eligible', async () => {
  const home = homedir()
  const h = harness({ directory: home })
  assert.equal(h.rules(), '')
  assert.equal(await h.access(home), home)
  assert.deepEqual(h.warnings, [])
  await withTemp(async parent => {
    const project = path.join(parent, 'normal-project')
    await mkdir(project)
    const other = harness({ directory: project })
    assert.equal(await other.access(project), project)
    assert.deepEqual((await readdir(project)).sort(), ['交付物', '备份', '临时'].sort())
  })
})

test('registry-only assemblies get no rules; missing session gets no rules', async () => {
  await withTemp(async workspace => {
    const h = harness({ directory: workspace })
    assert.equal(h.sections[0].text({}), '')
  })
})

test('disabled config registers nothing and logs that choice', async () => {
  await withTemp(async workspace => {
    const h = harness({ directory: workspace, config: { enabled: false } })
    assert.equal(h.listeners.length, 0)
    assert.equal(h.sections.length, 0)
    assert.match(h.infos.join(' '), /disabled/)
  })
})

test('invalid config or relative exclude fails at activation before any registration', async () => {
  await withTemp(async workspace => {
    assert.throws(() => harness({ directory: workspace, config: { language: 'fr' } }), /language/)
    assert.throws(() => harness({ directory: workspace, config: { exclude: ['relative'] } }), /absolute/)
  })
})

test('English config changes both the prompt language and folder names', async () => {
  await withTemp(async workspace => {
    const h = harness({
      directory: workspace,
      config: { language: 'en', folders: { deliverables: 'Deliverables', backups: 'Backups', temp: 'Temp' } },
    })
    await h.access()
    assert.deepEqual((await readdir(workspace)).sort(), ['Backups', 'Deliverables', 'Temp'].sort())
    assert.match(h.rules(), /Workspace file conventions/)
    assert.match(h.rules(), /`Deliverables\/`/)
  })
})
