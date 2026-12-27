import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_CONFIG, normalizeConfig } from '../src/config.js'

test('defaults are the Chinese three-folder layout', () => {
  const config = normalizeConfig({})
  assert.deepEqual(config, {
    enabled: true,
    language: 'zh',
    folders: { deliverables: '交付物', backups: '备份', temp: '临时' },
    exclude: [],
  })
  assert.equal(Object.isFrozen(config), true)
  assert.equal(Object.isFrozen(config.folders), true)
})

test('partial folders merge with defaults and accept an English layout', () => {
  const config = normalizeConfig({
    language: 'en',
    folders: { deliverables: 'Deliverables', temp: 'Temp' },
    exclude: ['D:\\scratch'],
  })
  assert.equal(config.enabled, true)
  assert.equal(config.language, 'en')
  assert.deepEqual(config.folders, {
    deliverables: 'Deliverables',
    backups: '备份',
    temp: 'Temp',
  })
  assert.deepEqual(config.exclude, ['D:\\scratch'])
})

test('disabled configs are accepted', () => {
  assert.equal(normalizeConfig({ enabled: false }).enabled, false)
})

test('malformed top-level values are rejected', () => {
  assert.throws(() => normalizeConfig([]), /config must be an object/)
  assert.throws(() => normalizeConfig('x'), /config must be an object/)
  assert.throws(() => normalizeConfig({ enabled: 'yes' }), /enabled must be true or false/)
  assert.throws(() => normalizeConfig({ language: 'fr' }), /language must be "zh" or "en"/)
  assert.throws(() => normalizeConfig({ folders: [] }), /folders must be an object/)
  assert.throws(() => normalizeConfig({ exclude: 'D:\\scratch' }), /exclude must be an array/)
  assert.throws(() => normalizeConfig({ exclude: [''] }), /exclude must be an array/)
  assert.throws(() => normalizeConfig({ typo: true }), /unknown config key "typo"/)
  assert.throws(() => normalizeConfig({ folders: { misc: 'x' } }), /unknown folders key "misc"/)
})

test('unsafe, duplicate, or non-string folder names are rejected', () => {
  const badNames = ['', ' 交付物', '交付物 ', '交付物.', '.', '..', 'a/b', 'a\\b', 'C:name', 'a:b', 'a*b', 'a?b', 'a|b', 'a`b', 'line\nbreak', 'CON', 'nul.txt', 'x'.repeat(101)]
  for (const name of badNames) {
    assert.throws(() => normalizeConfig({ folders: { temp: name } }), /folders\.temp|distinct/, `expected rejection for ${JSON.stringify(name)}`)
  }
  assert.throws(() => normalizeConfig({ folders: { temp: 42 } }), /folders\.temp must be a string/)
  assert.throws(() => normalizeConfig({ folders: { deliverables: 'output', backups: 'OUTPUT' } }), /must be distinct/)
  assert.throws(() => normalizeConfig({ folders: { backups: '交付物' } }), /must be distinct/)
  assert.equal(DEFAULT_CONFIG.folders.temp, '临时')
})
