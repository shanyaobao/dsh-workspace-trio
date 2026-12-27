import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, readdir, readFile, writeFile, mkdir } from 'node:fs/promises'
import { tmpdir, homedir } from 'node:os'
import path from 'node:path'
import { ensureLayout, isExcluded, isUnsafeWorkspace } from '../src/layout.js'
import { normalizeConfig } from '../src/config.js'

const NAMES = normalizeConfig({}).folders

async function withTemp(fn) {
  const root = await mkdtemp(path.join(tmpdir(), 'workspace-trio-test-'))
  try {
    return await fn(root)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

test('creates exactly three empty folders without touching existing content', async () => {
  await withTemp(async workspace => {
    await writeFile(path.join(workspace, 'keep.txt'), 'original content')
    await mkdir(path.join(workspace, '备份'))
    await writeFile(path.join(workspace, '备份', 'old.txt'), 'old backup')

    const first = await ensureLayout(workspace, NAMES)
    assert.deepEqual(first.failed, [])
    const entries = (await readdir(workspace)).sort()
    assert.deepEqual(entries, ['keep.txt', '交付物', '备份', '临时'].sort())
    assert.equal(await readFile(path.join(workspace, 'keep.txt'), 'utf8'), 'original content')
    assert.equal(await readFile(path.join(workspace, '备份', 'old.txt'), 'utf8'), 'old backup')
    assert.deepEqual(await readdir(path.join(workspace, '交付物')), [])
    assert.deepEqual(await readdir(path.join(workspace, '临时')), [])

    const second = await ensureLayout(workspace, NAMES)
    assert.deepEqual(second.failed, [])
    assert.equal(await readFile(path.join(workspace, '备份', 'old.txt'), 'utf8'), 'old backup')
  })
})

test('a same-name file is reported, never overwritten, and other folders still continue', async () => {
  await withTemp(async workspace => {
    const blocker = path.join(workspace, '交付物')
    await writeFile(blocker, 'do not overwrite')
    const result = await ensureLayout(workspace, NAMES)
    assert.equal(result.failed.length, 1)
    assert.equal(result.failed[0].key, 'deliverables')
    assert.equal(result.failed[0].name, '交付物')
    assert.equal(result.failed[0].path, blocker)
    assert.equal(await readFile(blocker, 'utf8'), 'do not overwrite')
    assert.deepEqual((await readdir(workspace)).sort(), ['交付物', '备份', '临时'].sort())
  })
})

test('an injected failure on one folder does not stop the remaining mkdir attempts', async () => {
  const calls = []
  const result = await ensureLayout('D:\\some-workspace', NAMES, {
    mkdirImpl: async target => {
      calls.push(target)
      if (calls.length === 2) throw Object.assign(new Error('denied'), { code: 'EACCES' })
    },
  })
  assert.equal(calls.length, 3)
  assert.equal(result.failed.length, 1)
  assert.equal(result.failed[0].key, 'backups')
})

test('filesystem root and home itself are unsafe, a home subdirectory is a normal workspace', () => {
  const home = homedir()
  const root = process.env.SystemDrive ? process.env.SystemDrive + '\\' : path.parse(process.cwd()).root
  assert.equal(isUnsafeWorkspace(root), true)
  assert.equal(isUnsafeWorkspace(home), true)
  if (process.platform === 'win32') {
    assert.equal(isUnsafeWorkspace(home.toLowerCase()), true)
  }
  assert.equal(isUnsafeWorkspace(path.join(home, 'projects', 'demo')), false)
  assert.equal(isUnsafeWorkspace(''), true)
  assert.equal(isUnsafeWorkspace(null), true)
})

test('exclusion is by absolute directory boundary, not substring', () => {
  const root = path.resolve('D:\\scratch')
  const nested = path.join(root, 'sub')
  const sibling = path.resolve('D:\\scratch-more')
  assert.equal(isExcluded(root, [root]), true)
  assert.equal(isExcluded(nested, [root]), true)
  assert.equal(isExcluded(sibling, [root]), false)
  assert.equal(isExcluded(root, ['relative\\path']), false)
  assert.equal(isExcluded(root, []), false)
  if (process.platform === 'win32') {
    assert.equal(isExcluded(nested.toLowerCase(), [root]), true)
  }
})
