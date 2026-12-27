import test from 'node:test'
import assert from 'node:assert/strict'
import { buildPrompt } from '../src/prompt.js'
import { normalizeConfig } from '../src/config.js'

test('Chinese prompt uses configured names and states the three behaviours', () => {
  const text = buildPrompt(normalizeConfig({}))
  assert.match(text, /交付物\//)
  assert.match(text, /最终交付给用户的成果/)
  assert.match(text, /修改或覆盖用户已有的重要文件前，先把原文件复制为 `备份\/<原文件名>-YYYYMMDD-HHmm\.<扩展名>`/)
  assert.match(text, /临时\/<任务名>\//)
  assert.match(text, /未经用户同意，不要移动、重命名或删除用户已有文件/)
})

test('English prompt uses custom folder names and same boundaries', () => {
  const text = buildPrompt(normalizeConfig({
    language: 'en',
    folders: { deliverables: 'Outputs', backups: 'Archive', temp: 'Scratch' },
  }))
  assert.match(text, /`Outputs\/`/)
  assert.match(text, /`Archive\/<original-name>-YYYYMMDD-HHmm\.<ext>`/)
  assert.match(text, /`Scratch\/<task>\/`/)
  assert.match(text, /Do not move, rename, or delete existing user files without permission/)
})
